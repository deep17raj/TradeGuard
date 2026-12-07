import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config } from "../src/config.js";
import { runTrade, validateInput, replayRecord, InputError, planLegs } from "../src/trade.js";
import { createClient, TelegraphError } from "../src/telegraph.js";

config.recordsDir = mkdtempSync(join(tmpdir(), "tradeguard-"));

const sample = {
  item: "Nintendo Switch OLED Model, white",
  askingPrice: 240,
  sellerProfile: "seller with 52 sales and a 4.9 rating",
  buyerProfile: "buyer with 37 purchases and a 4.9 rating",
  sellerFloor: 200,
};

let n = 0;
function fakeClient(answers) {
  const calls = [];
  return {
    calls,
    address: "0xTEST",
    committed: () => 0,
    verifySignal: async () => ({ verified: true }),
    async ask(intent, params) {
      calls.push({ intent, params });
      const a = answers(intent, params, calls.length);
      if (a instanceof Error) throw a;
      n++;
      return {
        intent,
        result: a.result,
        fieldStatus: a.fieldStatus || Object.fromEntries(Object.keys(a.result).map((k) => [k, a.result[k] == null ? "missing" : "ok"])),
        signalHash: `0xsig${n}`,
        minerId: "1",
        minerName: "fake",
        costUsd: 0.01,
        receipt: { receipt_hash: `0xr${n}`, tx_hash: `0xtx${n % 2}`, amount_uusdc: "10000" },
        settled: true,
      };
    },
  };
}

const good = (intent, params) => {
  if (intent === "PRODUCT_AUTHENTICITY_GENERAL") return { result: { verdict: "Authentic", authentic: true } };
  if (intent === "LIVE_SHELF_PRICE_GENERAL") return { result: { price: 349, currency: "USD" } };
  if (intent === "FRAUD_RISK_GENERAL") return { result: { risk_score: 0.1 } };
  return { result: { safe: true } };
};

test("input validation rejects before any purchase", () => {
  assert.throws(() => validateInput({ ...sample, askingPrice: -5 }), InputError);
  assert.throws(() => validateInput({ ...sample, item: "" }), InputError);
  assert.throws(() => validateInput({ ...sample, sellerProfile: "x" }), InputError);
  assert.throws(() => validateInput({ ...sample, paymentLink: "javascript:alert(1)" }), InputError);
  assert.throws(() => validateInput({ ...sample, paymentLink: "not a url" }), InputError);
});

test("an invalid input never calls the network", async () => {
  const c = fakeClient(good);
  await assert.rejects(runTrade(c, { ...sample, askingPrice: "abc" }), InputError);
  assert.equal(c.calls.length, 0);
});

test("params respect the node's 256-byte string slot", () => {
  const legs = planLegs(validateInput({ ...sample, sellerProfile: "x".repeat(400), buyerProfile: "y".repeat(400) }));
  for (const l of legs) for (const v of Object.values(l.params)) assert.ok(Buffer.byteLength(v) <= 256, `${l.name} too long`);
});

test("clean trade clears; seller agent pays for the buyer check; ledgers split by agent", async () => {
  const c = fakeClient(good);
  const r = await runTrade(c, sample);
  assert.equal(r.trade.outcome, "CLEARED");
  assert.equal(r.ledger.buyer.paidAsks, 3);
  assert.equal(r.ledger.seller.paidAsks, 1);
  assert.equal(r.ledger.totalUsdc, 0.04);
  assert.equal(r.ledger.settlementTxs.length, 2, "batched settlement txs are de-duplicated");
  const buyerRiskCall = c.calls.find((x) => x.intent === "FRAUD_RISK_GENERAL" && x.params.subject.startsWith("Peer-to-peer marketplace buyer"));
  assert.ok(buyerRiskCall);
  assert.equal(readdirSync(config.recordsDir).length >= 1, true);
});

test("billed answer with no price retries one other store, then holds", async () => {
  const c = fakeClient((intent, params) => (intent === "LIVE_SHELF_PRICE_GENERAL" ? { result: { price: null, currency: null } } : good(intent, params)));
  const r = await runTrade(c, sample);
  const shelf = c.calls.filter((x) => x.intent === "LIVE_SHELF_PRICE_GENERAL");
  assert.deepEqual(shelf.map((x) => x.params.store), ["Amazon", "Best Buy"]);
  assert.equal(r.signals.price.status, "unknown");
  assert.equal(r.trade.outcome, "HOLD_FOR_REVIEW");
  assert.equal(r.ledger.buyer.paidAsks, 4, "both billed price attempts are in the ledger");
});

test("missing price with a buyer reference clears, labelled buyer-supplied", async () => {
  const c = fakeClient((intent, params) => (intent === "LIVE_SHELF_PRICE_GENERAL" ? { result: { price: null } } : good(intent, params)));
  const r = await runTrade(c, { ...sample, referencePrice: 349 });
  assert.equal(r.signals.price.source, "buyer-supplied");
  assert.equal(r.trade.outcome, "CLEARED");
});

test("a field the node rejected is not trusted even if a value is present", async () => {
  const c = fakeClient((intent, params) =>
    intent === "PRODUCT_AUTHENTICITY_GENERAL" ? { result: { verdict: "Authentic" }, fieldStatus: { verdict: "rejected" } } : good(intent, params),
  );
  const r = await runTrade(c, sample);
  assert.equal(r.signals.authenticity.status, "unknown");
  assert.equal(r.trade.outcome, "HOLD_FOR_REVIEW");
});

test("scam: counterfeit and high-risk seller is blocked", async () => {
  const c = fakeClient((intent, params) => {
    if (intent === "PRODUCT_AUTHENTICITY_GENERAL") return { result: { verdict: "Counterfeit" } };
    if (intent === "FRAUD_RISK_GENERAL" && params.subject.includes("seller")) return { result: { risk_score: 0.92 } };
    return good(intent, params);
  });
  const r = await runTrade(c, { ...sample, askingPrice: 45 });
  assert.equal(r.trade.outcome, "BLOCKED");
  assert.equal(r.buyer.decision, "WALK_AWAY");
});

test("a failed purchase becomes unknown and the trade holds instead of crashing", async () => {
  const c = fakeClient((intent, params) => (intent === "FRAUD_RISK_GENERAL" && params.subject.includes("buyer:") ? new TelegraphError("Telegraph node unavailable (HTTP 503)", { status: 503 }) : good(intent, params)));
  const r = await runTrade(c, sample);
  assert.equal(r.seller.decision, "HOLD");
  assert.equal(r.trade.outcome, "HOLD_FOR_REVIEW");
  assert.equal(r.ledger.seller.paidAsks, 0);
});

test("overpriced listing: buyer counters, seller agent accepts above its floor", async () => {
  const c = fakeClient((intent, params) => (intent === "LIVE_SHELF_PRICE_GENERAL" ? { result: { price: 399, currency: "USD" } } : good(intent, params)));
  const r = await runTrade(c, { ...sample, askingPrice: 390, sellerFloor: 220 });
  assert.equal(r.trade.outcome, "CLEARED_AT_COUNTER");
  assert.equal(r.trade.price, 279.3);
});

test("replay reproduces the saved decision for free", async () => {
  const c = fakeClient(good);
  const r = await runTrade(c, sample);
  const saved = JSON.parse(readFileSync(join(config.recordsDir, `${r.id}.json`), "utf8"));
  assert.equal(replayRecord(saved).match, true);
  saved.legs.find((l) => l.name === "authenticity").value = "Counterfeit";
  assert.equal(replayRecord(saved).match, false, "a tampered record no longer replays to the same outcome");
});

test("spend cap refuses before paying", async () => {
  let paid = 0;
  const client = createClient({
    cfg: { ...config, spendCapUsdc: 15000, maxAmountPerPayment: 10000, maxBudgetUsdc: 0 },
    fetchWithPayment: async () => {
      paid++;
      return new Response(JSON.stringify({ result: { risk_score: 0.1 }, field_status: { risk_score: "ok" } }), { status: 200 });
    },
  });
  await client.ask("FRAUD_RISK_GENERAL", { subject: "a" });
  await assert.rejects(client.ask("FRAUD_RISK_GENERAL", { subject: "b" }), /Spend cap reached/);
  assert.equal(paid, 1);
});

test("default caps allow at least 15 back-to-back trades on one client (parallel legs reserve the cap)", async () => {
  const receipt = Buffer.from(JSON.stringify({ amount_uusdc: "10000", receipt_hash: "0xr", tx_hash: "0xt" })).toString("base64");
  const answer = { PRODUCT_AUTHENTICITY_GENERAL: { verdict: "Authentic" }, LIVE_SHELF_PRICE_GENERAL: { price: 349, currency: "USD" }, FRAUD_RISK_GENERAL: { risk_score: 0.1 }, URL_SCAN_VERDICT: { safe: true } };
  const client = createClient({
    cfg: { ...config, maxAmountPerPayment: 20000, spendCapUsdc: 1000000, maxBudgetUsdc: 0 },
    plainFetch: async () => new Response("{}", { status: 404 }),
    fetchWithPayment: async (_url, init) => {
      const { intent } = JSON.parse(init.body);
      await new Promise((r) => setTimeout(r, 1));
      const result = answer[intent];
      return new Response(JSON.stringify({ result, field_status: Object.fromEntries(Object.keys(result).map((k) => [k, "ok"])) }), { status: 200, headers: { "x-telegraph-receipt": receipt } });
    },
  });
  for (let i = 0; i < 15; i++) {
    const r = await runTrade(client, { ...sample, paymentLink: "https://example.com/pay" });
    assert.equal(r.trade.outcome, "CLEARED", `trade ${i + 1} should not hit the spend cap`);
  }
  assert.equal(client.committed(), 15 * 5 * 10000);
});

test("a deal cleared on the buyer's own reference price says so", async () => {
  const c = fakeClient((intent, params) => (intent === "LIVE_SHELF_PRICE_GENERAL" ? { result: { price: null } } : good(intent, params)));
  const r = await runTrade(c, { ...sample, referencePrice: 349 });
  assert.match(r.trade.summary, /buyer's own reference/);
  const v = await runTrade(fakeClient(good), sample);
  assert.doesNotMatch(v.trade.summary, /reference/);
});
