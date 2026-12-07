import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { config } from "./config.js";

export class TelegraphError extends Error {
  constructor(message, { status, body, paymentFailed = false, intent } = {}) {
    super(message);
    this.name = "TelegraphError";
    this.status = status;
    this.body = body;
    this.paymentFailed = paymentFailed;
    this.intent = intent;
  }
}

export function decodeHeaderJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

// Statuses that mean no payment settled: documented pre-payment errors, a bare 402 after
// signing (the payload did not verify), and gateway outages.
const NOTHING_CHARGED = new Set([400, 402, 404, 422, 429, 502, 503, 504]);

function describeError(status, body) {
  if (status === 402) {
    return "Payment was not accepted by the node (HTTP 402). The most likely cause is insufficient test USDC: run `npm run balance`.";
  }
  if ([502, 503, 504].includes(status) && !(body && typeof body === "object" && body.error)) {
    return `Telegraph node unavailable (HTTP ${status}). This is a platform outage, not a problem with your request.`;
  }
  if (body && typeof body === "object") {
    if (Array.isArray(body.problems) && body.problems.length) {
      return `${body.error || "error"}: ${body.problems.map((p) => `${p.param} ${p.code}`).join(", ")}`;
    }
    if (body.error) return `${body.error}${body.message ? `: ${body.message}` : ""}`;
  }
  return `HTTP ${status}`;
}

function describeThrown(err, intent, cfg) {
  const msg = String(err?.message || err);
  if (/No network\/scheme registered/i.test(msg)) {
    return {
      message: `The node did not offer an x402 "exact" payment option on ${cfg.network} for ${intent}. Run \`npm run quote\` to see the networks it currently offers.`,
      charged: false,
      retryable: false,
    };
  }
  if (/Failed to create payment payload|allowedAssets|spendControls/i.test(msg)) {
    return { message: `Payment refused before signing for ${intent}: ${msg.slice(0, 200)}`, charged: false, retryable: false };
  }
  const retryable = /nonce|authorization|already used|replay|expired|timeout/i.test(msg);
  return { message: `Payment or network failure for ${intent}: ${msg.slice(0, 200)}`, charged: true, retryable };
}

export function createClient({ cfg = config, fetchWithPayment, plainFetch = fetch, readOnly = false } = {}) {
  let paidFetch = fetchWithPayment;
  let account = null;

  if (readOnly) {
    paidFetch = async () => {
      throw new Error("client is read-only");
    };
  } else if (!paidFetch) {
    if (!cfg.privateKey) {
      throw new TelegraphError("EVM_PRIVATE_KEY is not set. Run `npm run setup` first.");
    }
    account = privateKeyToAccount(cfg.privateKey);
    paidFetch = wrapFetchWithPaymentFromConfig(fetch, {
      schemes: [{ network: cfg.network, client: new ExactEvmScheme(account) }],
      spendControls: {
        allowedAssets: [
          { network: cfg.network, asset: cfg.asset, maxAmountPerPayment: String(cfg.maxAmountPerPayment) },
        ],
      },
    });
  }

  let committed = 0;
  const askBody = (intent, params) => {
    const body = { intent, params };
    if (cfg.maxBudgetUsdc > 0) body.max_budget_usdc = cfg.maxBudgetUsdc;
    return JSON.stringify(body);
  };

  async function ask(intent, params) {
    const reserve = cfg.maxAmountPerPayment;
    if (committed + reserve > cfg.spendCapUsdc) {
      throw new TelegraphError(
        `Spend cap reached (${committed}/${cfg.spendCapUsdc} micro-USDC committed). Refusing to buy ${intent}.`,
        { intent },
      );
    }
    committed += reserve;

    let res;
    try {
      res = await paidFetch(`${cfg.baseUrl}/engine/v1/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: askBody(intent, params),
      });
    } catch (err) {
      const d = describeThrown(err, intent, cfg);
      if (!d.charged) committed -= reserve;
      throw new TelegraphError(d.message, { intent, paymentFailed: d.retryable });
    }

    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text.slice(0, 300) };
    }

    if (!res.ok) {
      if (NOTHING_CHARGED.has(res.status)) committed -= reserve;
      throw new TelegraphError(describeError(res.status, body), {
        status: res.status,
        body,
        intent,
        paymentFailed: res.status === 402,
      });
    }

    const receipt = decodeHeaderJson(res.headers.get("x-telegraph-receipt"));
    const paid = Number(receipt?.amount_uusdc);
    if (Number.isFinite(paid)) committed += paid - reserve;

    const fieldStatus = body.field_status || {};
    const statuses = Object.values(fieldStatus);
    const degraded = statuses.length > 0 && !statuses.includes("ok");

    return {
      intent,
      result: body.result ?? null,
      fieldStatus,
      degraded,
      signalHash: body.signal_hash || null,
      echoedInput: body.input ?? null,
      minerId: body.miner_id ?? null,
      minerName: body.miner_name ?? null,
      costUsd: typeof body.cost_usd === "number" ? body.cost_usd : null,
      durationMs: typeof body.duration_ms === "number" ? body.duration_ms : null,
      receipt,
      settled: Boolean(res.headers.get("payment-response")),
    };
  }

  async function quote(intent, params) {
    const res = await plainFetch(`${cfg.baseUrl}/engine/v1/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: askBody(intent, params),
    });
    if (res.status !== 402) {
      const body = await res.json().catch(() => ({}));
      throw new TelegraphError(describeError(res.status, body), { status: res.status, body, intent });
    }
    const challenge = decodeHeaderJson(res.headers.get("payment-required"));
    const accepts = (challenge?.accepts || []).map((a) => ({ scheme: a.scheme, network: a.network, amount: Number(a.amount) }));
    const mine = accepts.find((a) => a.network === cfg.network && a.scheme === "exact");
    return { intent, amount: mine ? mine.amount : null, accepts };
  }

  async function verifySignal(hash) {
    try {
      const res = await plainFetch(`${cfg.baseUrl}/engine/v1/signal/${encodeURIComponent(hash)}`);
      return { verified: res.ok, status: res.status };
    } catch (err) {
      return { verified: false, status: 0, error: err.message };
    }
  }

  return {
    ask,
    quote,
    verifySignal,
    address: account?.address ?? null,
    committed: () => committed,
  };
}
