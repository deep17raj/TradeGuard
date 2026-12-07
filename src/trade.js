import { mkdirSync, writeFileSync, readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { config, INTENTS } from "./config.js";
import { classifyAuthenticity, classifyPrice, classifyRisk, classifyUrl, buyerDecision, sellerDecision, settleTrade, THRESHOLDS } from "./policy.js";

export class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

const MAX_PARAM_BYTES = 256; // the node's on-chain request slot limit for string params

function clip(s, max = MAX_PARAM_BYTES) {
  const buf = Buffer.from(s, "utf8");
  if (buf.length <= max) return s;
  return buf.subarray(0, max - 3).toString("utf8").replace(/�+$/, "") + "...";
}

function text(raw, name, { min = 0, max = 400, required = false } = {}) {
  const v = String(raw ?? "").trim();
  if (!v) {
    if (required) throw new InputError(`${name} is required.`);
    return "";
  }
  if (v.length < min) throw new InputError(`${name} must be at least ${min} characters.`);
  if (v.length > max) throw new InputError(`${name} must be at most ${max} characters.`);
  return v;
}

function money(raw, name, { required = false } = {}) {
  if (raw === undefined || raw === null || raw === "") {
    if (required) throw new InputError(`${name} is required.`);
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) throw new InputError(`${name} must be a positive number (USD).`);
  return Math.round(n * 100) / 100;
}

export function validateInput(raw = {}) {
  const input = {
    item: text(raw.item, "item", { min: 3, max: 160, required: true }),
    identifier: text(raw.identifier, "identifier", { max: 64 }),
    askingPrice: money(raw.askingPrice, "askingPrice", { required: true }),
    store: text(raw.store, "store", { max: 60 }) || "Amazon",
    fallbackStore: text(raw.fallbackStore, "fallbackStore", { max: 60 }) || "Best Buy",
    sellerProfile: text(raw.sellerProfile, "sellerProfile", { min: 10, max: 400, required: true }),
    buyerProfile: text(raw.buyerProfile, "buyerProfile", { min: 10, max: 400, required: true }),
    sellerFloor: money(raw.sellerFloor, "sellerFloor"),
    referencePrice: money(raw.referencePrice, "referencePrice"),
    paymentLink: text(raw.paymentLink, "paymentLink", { max: 300 }),
  };
  if (input.paymentLink) {
    let u;
    try {
      u = new URL(input.paymentLink);
    } catch {
      throw new InputError("paymentLink must be a full URL (http or https).");
    }
    if (!["http:", "https:"].includes(u.protocol)) throw new InputError("paymentLink must be http or https.");
  }
  if (input.fallbackStore.toLowerCase() === input.store.toLowerCase()) input.fallbackStore = "";
  return input;
}

// Each leg: which agent pays, which intent, the params, and which result field decides it.
export function planLegs(input) {
  const legs = [
    {
      name: "authenticity",
      agent: "buyer",
      intent: INTENTS.authenticity,
      field: "verdict",
      params: {
        // Item and serial only: this intent is a registry/identifier check. Price has its own leg,
        // and mixing it in here made miners judge "cheap" as "counterfeit" (double counting).
        product: clip(`${input.item}${input.identifier ? `, serial/ID ${input.identifier}` : ""}`),
      },
    },
    { name: "shelfPrice", agent: "buyer", intent: INTENTS.shelfPrice, field: "price", params: { product: clip(input.item), store: input.store } },
    { name: "sellerRisk", agent: "buyer", intent: INTENTS.fraudRisk, field: "risk_score", params: { subject: clip(`Peer-to-peer marketplace seller: ${input.sellerProfile}`) } },
    { name: "buyerRisk", agent: "seller", intent: INTENTS.fraudRisk, field: "risk_score", params: { subject: clip(`Peer-to-peer marketplace buyer: ${input.buyerProfile}`) } },
  ];
  if (input.paymentLink) legs.push({ name: "paymentLink", agent: "buyer", intent: INTENTS.urlScan, field: "safe", params: { url: input.paymentLink } });
  return legs;
}

function summarizeBought(b) {
  return {
    minerId: b.minerId,
    minerName: b.minerName,
    ownMiner: b.minerId != null && config.ownMinerIds.includes(String(b.minerId)),
    costUsd: b.costUsd,
    durationMs: b.durationMs,
    signalHash: b.signalHash,
    result: b.result,
    fieldStatus: b.fieldStatus,
    receipt: b.receipt,
    settled: b.settled,
  };
}

// Buy one leg and judge whether the field that matters actually came back.
async function buyOnce(client, leg, params) {
  const startedAt = Date.now();
  try {
    const b = await client.ask(leg.intent, params);
    const value = b.result && typeof b.result === "object" ? b.result[leg.field] : undefined;
    const status = b.fieldStatus?.[leg.field];
    let error = null;
    if (value === null || value === undefined) error = `miner returned no ${leg.field}${status ? ` (${status})` : ""}`;
    else if (status && status !== "ok") error = `miner's ${leg.field} was ${status} by the node`;
    else if (leg.field === "price" && b.result.currency && String(b.result.currency).toUpperCase() !== "USD") {
      error = `price came back in ${b.result.currency}, not USD`;
    }
    return { params, ok: !error, value: error ? null : value, error, paid: true, purchase: summarizeBought(b) };
  } catch (err) {
    return {
      params,
      ok: false,
      value: null,
      error: err.message,
      paid: !(err.status && [400, 402, 404, 422, 429, 502, 503, 504].includes(err.status)) && !/Spend cap|refused before signing/i.test(err.message),
      purchase: null,
      ms: Date.now() - startedAt,
    };
  }
}

async function buyLeg(client, leg, input, emit) {
  emit({ type: "leg", name: leg.name, agent: leg.agent, intent: leg.intent, state: "buying" });
  const attempts = [await buyOnce(client, leg, leg.params)];
  // A billed answer with no price is common on this intent; try one more retailer, once.
  if (leg.name === "shelfPrice" && !attempts[0].ok && input.fallbackStore) {
    emit({ type: "leg", name: leg.name, agent: leg.agent, intent: leg.intent, state: "retrying", note: `${attempts[0].error}; trying ${input.fallbackStore}` });
    attempts.push(await buyOnce(client, leg, { ...leg.params, store: input.fallbackStore }));
  }
  const final = attempts[attempts.length - 1];
  const out = { name: leg.name, agent: leg.agent, intent: leg.intent, field: leg.field, ok: final.ok, value: final.value, error: final.ok ? null : final.error, attempts };
  emit({ type: "leg", name: leg.name, agent: leg.agent, intent: leg.intent, state: out.ok ? "done" : "failed", leg: out });
  return out;
}

function ledger(legs, agent) {
  const purchases = legs.filter((l) => l.agent === agent).flatMap((l) => l.attempts.map((a) => ({ leg: l.name, intent: l.intent, ...a })));
  const paid = purchases.filter((p) => p.purchase);
  const uusdc = paid.reduce((s, p) => s + (Number(p.purchase.receipt?.amount_uusdc) || Math.round((p.purchase.costUsd || 0) * 1e6)), 0);
  return {
    asks: purchases.length,
    paidAsks: paid.length,
    spentUsdc: uusdc / 1e6,
    receipts: paid.map((p) => ({ leg: p.leg, intent: p.intent, receiptHash: p.purchase.receipt?.receipt_hash ?? null, txHash: p.purchase.receipt?.tx_hash ?? null, amountUusdc: p.purchase.receipt?.amount_uusdc ?? null, minerId: p.purchase.minerId })),
  };
}

// Pure: from bought legs to both agents' decisions and the trade outcome. Used live and by replay.
export function decide(input, legs) {
  const by = Object.fromEntries(legs.map((l) => [l.name, l]));
  const authenticity = classifyAuthenticity(by.authenticity);
  const price = classifyPrice(by.shelfPrice, input.askingPrice, input.referencePrice ?? null);
  const sellerRisk = classifyRisk(by.sellerRisk, "seller");
  const buyerRisk = classifyRisk(by.buyerRisk, "buyer");
  const url = classifyUrl(by.paymentLink);
  const buyer = buyerDecision({ authenticity, price, sellerRisk, url });
  const seller = sellerDecision({ buyerRisk });
  const trade = settleTrade({ buyer, seller, askingPrice: input.askingPrice, sellerFloor: input.sellerFloor, priceSource: price.source });
  return { signals: { authenticity, price, sellerRisk, buyerRisk, url }, buyer, seller, trade };
}

export async function runTrade(client, rawInput, { onProgress } = {}) {
  const input = validateInput(rawInput);
  const emit = (ev) => onProgress?.(ev);
  const startedAt = new Date();
  const plan = planLegs(input);
  emit({ type: "plan", legs: plan.map((l) => ({ name: l.name, agent: l.agent, intent: l.intent })) });

  // Both agents buy at the same time; neither waits for the other.
  const legs = await Promise.all(plan.map((leg) => buyLeg(client, leg, input, emit)));

  const signalHashes = legs.flatMap((l) => l.attempts).map((a) => a.purchase?.signalHash).filter(Boolean);
  const checks = await Promise.all(signalHashes.map(async (h) => [h, (await client.verifySignal(h)).verified]));
  const signalVerified = Object.fromEntries(checks);

  const decision = decide(input, legs);
  const buyerLedger = ledger(legs, "buyer");
  const sellerLedger = ledger(legs, "seller");
  const txs = [...new Set([...buyerLedger.receipts, ...sellerLedger.receipts].map((r) => r.txHash).filter(Boolean))];

  const record = {
    id: `${startedAt.toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}`,
    app: "TradeGuard",
    mission: "07 Consumer Platform: marketplace agents that verify each other",
    createdAt: startedAt.toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    network: config.networkLabel,
    chain: config.network,
    node: config.baseUrl,
    payer: client.address,
    thresholds: THRESHOLDS,
    input,
    legs,
    signalVerified,
    ...decision,
    ledger: {
      buyer: buyerLedger,
      seller: sellerLedger,
      totalUsdc: Math.round((buyerLedger.spentUsdc + sellerLedger.spentUsdc) * 1e6) / 1e6,
      settlementTxs: txs,
      note: "One on-chain settlement transaction can cover several asks (batched). Count receipts, not transactions.",
    },
  };
  saveRecord(record);
  emit({ type: "decision", record });
  return record;
}

export function saveRecord(record, dir = config.recordsDir) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${record.id}.json`), JSON.stringify(record, null, 2));
}

export const validRecordId = (id) => typeof id === "string" && /^[0-9TZ-]+-[0-9a-f]{6}$/.test(id);

export function loadRecord(id, dir = config.recordsDir) {
  if (!validRecordId(id)) return null;
  const p = join(dir, `${id}.json`);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

export function listRecords(limit = 20, dir = config.recordsDir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .reverse()
    .slice(0, limit)
    .map((f) => {
      const r = JSON.parse(readFileSync(join(dir, f), "utf8"));
      return { id: r.id, createdAt: r.createdAt, item: r.input.item, askingPrice: r.input.askingPrice, outcome: r.trade.outcome, totalUsdc: r.ledger.totalUsdc };
    });
}

// Free: recompute both agents' decisions from a saved record and compare.
export function replayRecord(record) {
  const again = decide(record.input, record.legs);
  const same = again.trade.outcome === record.trade.outcome && again.buyer.decision === record.buyer.decision && again.seller.decision === record.seller.decision;
  return { id: record.id, original: record.trade.outcome, replayed: again.trade.outcome, buyer: again.buyer.decision, seller: again.seller.decision, match: same };
}
