import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyAuthenticity, classifyPrice, classifyRisk, classifyUrl, buyerDecision, sellerDecision, settleTrade } from "../src/policy.js";

const ok = (value) => ({ ok: true, value });
const missing = { ok: false, value: null, error: "miner returned no price (missing)" };

test("authenticity: counterfeit fails, authentic passes, inconclusive and missing are unknown", () => {
  assert.equal(classifyAuthenticity(ok("Counterfeit")).status, "fail");
  assert.equal(classifyAuthenticity(ok("Likely counterfeit")).status, "fail");
  assert.equal(classifyAuthenticity(ok("Authentic")).status, "pass");
  assert.equal(classifyAuthenticity(ok("Likely authentic")).status, "pass");
  assert.equal(classifyAuthenticity(ok("Inconclusive")).status, "unknown");
  assert.equal(classifyAuthenticity(missing).status, "unknown");
  assert.equal(classifyAuthenticity(undefined).status, "unknown");
});

test("risk bands and unusable scores", () => {
  assert.equal(classifyRisk(ok(0.92), "seller").status, "fail");
  assert.equal(classifyRisk(ok(0.5), "seller").status, "caution");
  assert.equal(classifyRisk(ok(0.15), "seller").status, "pass");
  assert.equal(classifyRisk(ok(7), "seller").status, "unknown");
  assert.equal(classifyRisk(ok("high"), "seller").status, "unknown");
  assert.equal(classifyRisk(missing, "seller").status, "unknown");
});

test("price: missing verified price is unknown unless the buyer supplied a reference, which is labelled", () => {
  assert.equal(classifyPrice(missing, 100).status, "unknown");
  const p = classifyPrice(missing, 240, 349);
  assert.equal(p.status, "fair");
  assert.equal(p.source, "buyer-supplied");
  assert.match(p.note, /unverified/);
  const v = classifyPrice(ok(349), 240, 999);
  assert.equal(v.source, "verified");
  assert.equal(v.retail, 349);
});

test("price bands: too cheap, overpriced with counter, fair", () => {
  assert.equal(classifyPrice(ok(249), 45).status, "too_cheap");
  const over = classifyPrice(ok(399), 390);
  assert.equal(over.status, "overpriced");
  assert.equal(over.counter, 279.3);
  assert.equal(classifyPrice(ok(349), 240).status, "fair");
});

test("url scan: safe never counts as a pass, unsafe holds", () => {
  assert.equal(classifyUrl(ok(true)).status, "advisory");
  assert.equal(classifyUrl(ok(false)).status, "fail");
  assert.equal(classifyUrl(undefined).status, "skipped");
});

const pass = {
  authenticity: { status: "pass", note: "" },
  price: { status: "fair", source: "verified", note: "" },
  sellerRisk: { status: "pass", note: "" },
  url: { status: "skipped", note: "" },
};

test("buyer: counterfeit or risky seller walks away", () => {
  assert.equal(buyerDecision({ ...pass, authenticity: { status: "fail", note: "" } }).decision, "WALK_AWAY");
  assert.equal(buyerDecision({ ...pass, sellerRisk: { status: "fail", note: "" } }).decision, "WALK_AWAY");
});

test("buyer: too cheap plus an unverified seller walks away; too cheap alone holds", () => {
  assert.equal(buyerDecision({ ...pass, price: { status: "too_cheap", note: "" }, sellerRisk: { status: "caution", note: "" } }).decision, "WALK_AWAY");
  assert.equal(buyerDecision({ ...pass, price: { status: "too_cheap", note: "" } }).decision, "HOLD");
});

test("buyer: unknowns hold, never proceed", () => {
  assert.equal(buyerDecision({ ...pass, authenticity: { status: "unknown", note: "" } }).decision, "HOLD");
  assert.equal(buyerDecision({ ...pass, price: { status: "unknown", note: "" } }).decision, "HOLD");
  assert.equal(buyerDecision({ ...pass, sellerRisk: { status: "unknown", note: "" } }).decision, "HOLD");
  assert.equal(buyerDecision({ ...pass, url: { status: "fail", note: "" } }).decision, "HOLD");
});

test("buyer: overpriced renegotiates, all clear proceeds", () => {
  const r = buyerDecision({ ...pass, price: { status: "overpriced", source: "verified", counter: 279.3, note: "" } });
  assert.equal(r.decision, "RENEGOTIATE");
  assert.equal(r.counter, 279.3);
  assert.equal(buyerDecision(pass).decision, "PROCEED");
});

test("seller agent", () => {
  assert.equal(sellerDecision({ buyerRisk: { status: "fail", note: "" } }).decision, "WALK_AWAY");
  assert.equal(sellerDecision({ buyerRisk: { status: "unknown", note: "" } }).decision, "HOLD");
  assert.equal(sellerDecision({ buyerRisk: { status: "pass", note: "" } }).decision, "PROCEED");
});

test("settlement: both must agree; counter clears only above the seller floor", () => {
  const P = { decision: "PROCEED" };
  assert.equal(settleTrade({ buyer: P, seller: P, askingPrice: 240 }).outcome, "CLEARED");
  assert.equal(settleTrade({ buyer: P, seller: { decision: "WALK_AWAY", why: "x" }, askingPrice: 240 }).outcome, "BLOCKED");
  assert.equal(settleTrade({ buyer: { decision: "HOLD", why: "x" }, seller: P, askingPrice: 240 }).outcome, "HOLD_FOR_REVIEW");
  const R = { decision: "RENEGOTIATE", counter: 279.3 };
  const won = settleTrade({ buyer: R, seller: P, askingPrice: 390, sellerFloor: 220 });
  assert.equal(won.outcome, "CLEARED_AT_COUNTER");
  assert.equal(won.price, 279.3);
  assert.equal(settleTrade({ buyer: R, seller: P, askingPrice: 390, sellerFloor: 300 }).outcome, "NO_DEAL");
  assert.equal(settleTrade({ buyer: R, seller: P, askingPrice: 390 }).outcome, "NO_DEAL");
});
