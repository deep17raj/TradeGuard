import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { config, ROOT } from "./config.js";
import { createClient } from "./telegraph.js";
import { runTrade, validateInput, planLegs, replayRecord, InputError } from "./trade.js";

const EXPLORER = { "eip155:84532": "https://sepolia.basescan.org/tx/", "eip155:11155111": "https://sepolia.etherscan.io/tx/" }[config.network];

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) out[key] = true;
      else {
        out[key] = next;
        i++;
      }
    } else out._.push(a);
  }
  return out;
}

function loadInput(args) {
  let base = {};
  const file = args.file || (args._[0] && !args._[0].startsWith("--") ? args._[0] : null);
  if (file) {
    const p = existsSync(file) ? file : join(ROOT, "samples", file.endsWith(".json") ? file : `${file}.json`);
    if (!existsSync(p)) throw new InputError(`input file not found: ${file}. Samples: ${readdirSync(join(ROOT, "samples")).join(", ")}`);
    base = JSON.parse(readFileSync(p, "utf8"));
  }
  for (const k of ["item", "identifier", "askingPrice", "store", "fallbackStore", "sellerProfile", "buyerProfile", "sellerFloor", "referencePrice", "paymentLink"]) {
    if (args[k] !== undefined && args[k] !== true) base[k] = args[k];
  }
  return base;
}

const usd = (n) => `$${Number(n).toFixed(2)}`;
const label = { buyer: "BUYER AGENT ", seller: "SELLER AGENT" };

function printRecord(r) {
  console.log(`\n${r.input.item} @ ${usd(r.input.askingPrice)}   (${r.network})`);
  console.log("-".repeat(78));
  for (const l of r.legs) {
    const last = l.attempts[l.attempts.length - 1];
    const p = last.purchase;
    const who = p ? `miner ${p.minerId} ${p.minerName ? `(${p.minerName.slice(0, 28)})` : ""}` : "no purchase";
    const val = l.ok ? JSON.stringify(l.value) : `UNKNOWN: ${l.error}`;
    console.log(`${label[l.agent]}  ${l.intent.padEnd(30)} ${val}`);
    console.log(`              ${who}${l.attempts.length > 1 ? `  [${l.attempts.length} attempts]` : ""}`);
  }
  console.log("-".repeat(78));
  console.log(`Buyer agent : ${r.buyer.decision.padEnd(12)} ${r.buyer.why}`);
  console.log(`Seller agent: ${r.seller.decision.padEnd(12)} ${r.seller.why}`);
  console.log(`\nOUTCOME     : ${r.trade.outcome}   ${r.trade.summary}`);
  console.log(`\nSpend       : buyer ${usd(r.ledger.buyer.spentUsdc)} (${r.ledger.buyer.paidAsks} asks) + seller ${usd(r.ledger.seller.spentUsdc)} (${r.ledger.seller.paidAsks} asks) = ${usd(r.ledger.totalUsdc)} test USDC`);
  const verified = Object.values(r.signalVerified).filter(Boolean).length;
  console.log(`Signals     : ${verified}/${Object.keys(r.signalVerified).length} verified on the node`);
  for (const tx of r.ledger.settlementTxs) console.log(`Settlement  : ${EXPLORER ? EXPLORER + tx : tx}`);
  console.log(`Record      : records/${r.id}.json   (replay free: npm run replay -- records/${r.id}.json)\n`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);

  if (cmd === "quote") {
    const input = validateInput(loadInput(args));
    const client = createClient({ readOnly: true });
    console.log(`Free price check on ${config.networkLabel} (nothing is paid):`);
    let total = 0;
    for (const leg of planLegs(input)) {
      const q = await client.quote(leg.intent, leg.params);
      total += q.amount || 0;
      console.log(`  ${leg.agent.padEnd(6)} ${leg.intent.padEnd(30)} ${q.amount == null ? "no exact offer on this network" : usd(q.amount / 1e6)}`);
    }
    console.log(`  Total for one trade: about ${usd(total / 1e6)} (plus one retry of the shelf price leg if the first retailer returns no price)`);
    return;
  }

  if (cmd === "trade") {
    const raw = loadInput(args);
    validateInput(raw);
    const client = createClient();
    console.log(`Running both agents (wallet ${client.address}, cap ${usd(config.maxAmountPerPayment / 1e6)} per ask, ${usd(config.spendCapUsdc / 1e6)} per process)...`);
    const record = await runTrade(client, raw, {
      onProgress: (ev) => {
        if (ev.type === "leg" && ev.state === "retrying") console.log(`  ${ev.name}: ${ev.note}`);
        else if (ev.type === "leg" && ev.state !== "buying") console.log(`  ${ev.agent} bought ${ev.intent}: ${ev.state}`);
      },
    });
    if (args.json) console.log(JSON.stringify(record, null, 2));
    else printRecord(record);
    return;
  }

  if (cmd === "replay") {
    const files = args._.length ? args._ : readdirSync(join(ROOT, "records")).filter((f) => f.endsWith(".json")).map((f) => join("records", f));
    let bad = 0;
    for (const f of files) {
      const rec = JSON.parse(readFileSync(resolve(f), "utf8"));
      const r = replayRecord(rec);
      if (!r.match) bad++;
      console.log(`${r.match ? "MATCH   " : "MISMATCH"} ${r.id}  ${r.original} -> ${r.replayed}  (buyer ${r.buyer}, seller ${r.seller})`);
      if (files.length === 1 && !args.quiet) printRecord(rec);
    }
    if (bad) process.exitCode = 1;
    return;
  }

  console.log(`Usage:
  npm run quote -- <sample|file.json> [--askingPrice 45 ...]   free: what one trade costs
  npm run trade -- <sample|file.json> [--item "..." --askingPrice 45 --sellerProfile "..." --buyerProfile "..."]
  npm run replay -- [records/<id>.json]                       free: recompute decisions from saved records
Samples: ${readdirSync(join(ROOT, "samples")).join(", ")}`);
}

main().catch((err) => {
  console.error(`\nError: ${err.message}`);
  if (err instanceof InputError) console.error("Nothing was bought: the input was rejected before any request.");
  process.exitCode = 1;
});
