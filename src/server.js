import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { config, ROOT } from "./config.js";
import { createClient } from "./telegraph.js";
import { runTrade, validateInput, listRecords, loadRecord, replayRecord, InputError } from "./trade.js";

const MAX_BODY = 16 * 1024;
const EXPLORERS = { "eip155:84532": "https://sepolia.basescan.org/tx/", "eip155:11155111": "https://sepolia.etherscan.io/tx/" };
const pagePath = join(ROOT, "public", "index.html");
const samplesDir = join(ROOT, "samples");

let client = null;
let clientError = null;
try {
  client = createClient();
} catch (err) {
  clientError = err.message;
}

let busy = false;
// Public deploys: one live (paid) trade per visitor per cooldown. Free replays are never limited.
const COOLDOWN_MS = Number(process.env.LIVE_COOLDOWN_S ?? (process.env.RENDER ? 45 : 0)) * 1000;
const lastRun = new Map();
const visitor = (req) => (process.env.RENDER ? String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() : "") || req.socket.remoteAddress || "?";

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
  });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new InputError("request body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new InputError("body must be valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function samples() {
  return readdirSync(samplesDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ name: f.replace(/\.json$/, ""), input: JSON.parse(readFileSync(join(samplesDir, f), "utf8")) }));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, readFileSync(pagePath, "utf8"), "text/html; charset=utf-8");

    if (req.method === "GET" && url.pathname === "/api/config") {
      return send(res, 200, {
        network: config.networkLabel,
        explorerTx: EXPLORERS[config.network] ?? null,
        node: config.baseUrl,
        wallet: client?.address ?? null,
        walletError: clientError,
        maxPaymentUsdc: config.maxAmountPerPayment,
        spendCapUsdc: config.spendCapUsdc,
        committedUsdc: client?.committed() ?? 0,
      });
    }

    if (req.method === "GET" && url.pathname === "/api/samples") return send(res, 200, samples());
    if (req.method === "GET" && url.pathname === "/api/records") return send(res, 200, listRecords(30));

    const rec = url.pathname.match(/^\/api\/records\/([^/]+)$/);
    if (req.method === "GET" && rec) {
      const r = loadRecord(rec[1]);
      if (!r) return send(res, 404, { error: "record not found" });
      return send(res, 200, { record: r, replay: replayRecord(r) });
    }

    if (req.method === "POST" && url.pathname === "/api/trade") {
      if (!client) return send(res, 503, { error: clientError || "client unavailable", chargedAnything: false });
      if (busy) return send(res, 429, { error: "A trade is already running. Try again in a moment.", chargedAnything: false });
      const input = await readJson(req);
      validateInput(input); // bad input is rejected (400, nothing charged) before it can use the cooldown
      const who = visitor(req);
      const wait = COOLDOWN_MS - (Date.now() - (lastRun.get(who) || 0));
      if (wait > 0) return send(res, 429, { error: `This public demo allows one live trade per visitor every ${Math.round(COOLDOWN_MS / 1000)} seconds. Try again in ${Math.ceil(wait / 1000)} s, or replay a saved trade for free.`, chargedAnything: false });
      busy = true;
      lastRun.set(who, Date.now());
      try {
        if (url.searchParams.get("stream") !== "1") return send(res, 200, await runTrade(client, input));
        res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        const emit = (ev) => res.write(JSON.stringify(ev) + "\n");
        try {
          await runTrade(client, input, { onProgress: emit });
        } catch (err) {
          emit({ type: "error", error: err.message, chargedAnything: err instanceof InputError ? false : undefined });
        }
        return res.end();
      } finally {
        busy = false;
      }
    }

    return send(res, 404, { error: "not found" });
  } catch (err) {
    if (err instanceof InputError) return send(res, 400, { error: err.message, chargedAnything: false });
    return send(res, 500, { error: err.message });
  }
});

server.listen(config.port, config.host, () => {
  console.log(`TradeGuard UI: http://${config.host}:${config.port}`);
  console.log(client ? `Wallet ${client.address} on ${config.networkLabel}` : `No wallet: ${clientError}`);
});
