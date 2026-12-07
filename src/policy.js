// Deterministic trade policy. No LLM, no network: given what each agent bought, decide.
// A field the miner did not answer ("missing", "rejected", null) is UNKNOWN, never a pass.

export const THRESHOLDS = {
  // Asking price below this share of the retail price is "too good to be true".
  tooCheapRatio: 0.35,
  // A used item asking more than this share of retail is overpriced; the buyer counters.
  overpricedRatio: 0.9,
  // The buyer's counter-offer, as a share of the verified retail price.
  counterRatio: 0.7,
  // Fraud risk score bands (0..1).
  riskBlock: 0.7,
  riskCaution: 0.4,
};

const AUTH_PASS = new Set(["authentic", "likely authentic"]);
const AUTH_FAIL = new Set(["counterfeit", "likely counterfeit"]);

export function classifyAuthenticity(leg) {
  if (!leg || !leg.ok) return { status: "unknown", note: leg?.error || "authenticity check not available" };
  const verdict = String(leg.value ?? "").trim();
  const v = verdict.toLowerCase();
  if (AUTH_FAIL.has(v)) return { status: "fail", note: `authenticity verdict: ${verdict}` };
  if (AUTH_PASS.has(v)) return { status: "pass", note: `authenticity verdict: ${verdict}` };
  return { status: "unknown", note: `authenticity verdict: ${verdict || "none"}` };
}

export function classifyRisk(leg, who) {
  if (!leg || !leg.ok) return { status: "unknown", score: null, note: leg?.error || `${who} fraud risk not available` };
  const score = Number(leg.value);
  if (!Number.isFinite(score) || score < 0 || score > 1) return { status: "unknown", score: null, note: `${who} fraud risk score unusable` };
  if (score >= THRESHOLDS.riskBlock) return { status: "fail", score, note: `${who} fraud risk ${score.toFixed(2)} (>= ${THRESHOLDS.riskBlock})` };
  if (score >= THRESHOLDS.riskCaution) return { status: "caution", score, note: `${who} fraud risk ${score.toFixed(2)} (>= ${THRESHOLDS.riskCaution})` };
  return { status: "pass", score, note: `${who} fraud risk ${score.toFixed(2)}` };
}

// referencePrice is the buyer's own number. It is used only when the paid lookup returned nothing,
// and the result says so (source: "buyer-supplied"), so it is never presented as verified.
export function classifyPrice(leg, askingPrice, referencePrice = null) {
  let retail = leg && leg.ok ? Number(leg.value) : NaN;
  let source = "verified";
  if (!Number.isFinite(retail) || retail <= 0) {
    if (referencePrice == null) return { status: "unknown", retail: null, ratio: null, source: null, note: leg?.error || "retail price not available" };
    retail = referencePrice;
    source = "buyer-supplied";
  }
  const ratio = askingPrice / retail;
  const pct = `${Math.round(ratio * 100)}% of ${source === "verified" ? "verified" : "buyer-supplied (unverified)"} retail ${retail.toFixed(2)}`;
  if (ratio < THRESHOLDS.tooCheapRatio) return { status: "too_cheap", retail, ratio, source, note: `asking price is ${pct}: too good to be true` };
  if (ratio > THRESHOLDS.overpricedRatio) {
    const counter = Math.round(retail * THRESHOLDS.counterRatio * 100) / 100;
    return { status: "overpriced", retail, ratio, source, counter, note: `asking price is ${pct}: overpriced for a used item, counter at $${counter.toFixed(2)}` };
  }
  return { status: "fair", retail, ratio, source, note: `asking price is ${pct}: fair` };
}

// URL scan is advisory: a "safe" answer never counts as a pass (see README, known miner defects),
// but an explicit "unsafe" holds the trade.
export function classifyUrl(leg) {
  if (!leg) return { status: "skipped", note: "no payment link supplied" };
  if (!leg.ok) return { status: "unknown", note: leg.error || "url scan not available" };
  if (leg.value === false) return { status: "fail", note: "payment link flagged unsafe" };
  return { status: "advisory", note: "payment link reported safe (advisory only, not trusted as a pass)" };
}

// Buyer agent: PROCEED | RENEGOTIATE | HOLD | WALK_AWAY
export function buyerDecision({ authenticity, price, sellerRisk, url }) {
  const reasons = [authenticity.note, price.note, sellerRisk.note, url.note];
  if (authenticity.status === "fail") return { decision: "WALK_AWAY", reasons, why: "item judged counterfeit" };
  if (sellerRisk.status === "fail") return { decision: "WALK_AWAY", reasons, why: "seller fraud risk too high" };
  if (price.status === "too_cheap" && (sellerRisk.status !== "pass" || authenticity.status !== "pass")) {
    return { decision: "WALK_AWAY", reasons, why: "price too good to be true and the seller or item is not verified" };
  }
  if (url.status === "fail") return { decision: "HOLD", reasons, why: "payment link flagged unsafe: pay only through platform escrow" };
  if (authenticity.status === "unknown") return { decision: "HOLD", reasons, why: "authenticity could not be verified: inspect in person" };
  if (sellerRisk.status !== "pass") return { decision: "HOLD", reasons, why: "seller risk not clearly low: use escrow" };
  if (price.status === "unknown") return { decision: "HOLD", reasons, why: "retail price could not be verified" };
  if (price.status === "too_cheap") return { decision: "HOLD", reasons, why: "price far below retail: confirm in person" };
  const priceWord = price.source === "verified" ? "verified" : "buyer-supplied";
  if (price.status === "overpriced") return { decision: "RENEGOTIATE", reasons, why: `overpriced against ${priceWord} retail`, counter: price.counter };
  return { decision: "PROCEED", reasons, why: price.source === "verified" ? "item, price and seller all verified" : "item and seller verified; price checked against the buyer's own reference" };
}

// Seller agent: PROCEED | HOLD | WALK_AWAY
export function sellerDecision({ buyerRisk }) {
  const reasons = [buyerRisk.note];
  if (buyerRisk.status === "fail") return { decision: "WALK_AWAY", reasons, why: "buyer fraud risk too high" };
  if (buyerRisk.status !== "pass") return { decision: "HOLD", reasons, why: "buyer risk not clearly low: require escrow" };
  return { decision: "PROCEED", reasons, why: "buyer verified" };
}

// Combine both agents. Outcomes: CLEARED | CLEARED_AT_COUNTER | NO_DEAL | HOLD_FOR_REVIEW | BLOCKED
export function settleTrade({ buyer, seller, askingPrice, sellerFloor, priceSource = "verified" }) {
  if (buyer.decision === "WALK_AWAY" || seller.decision === "WALK_AWAY") {
    const who = buyer.decision === "WALK_AWAY" ? "buyer" : "seller";
    return { outcome: "BLOCKED", price: null, summary: `Blocked by the ${who} agent: ${(who === "buyer" ? buyer : seller).why}.` };
  }
  if (buyer.decision === "HOLD" || seller.decision === "HOLD") {
    const why = [buyer.decision === "HOLD" && `buyer: ${buyer.why}`, seller.decision === "HOLD" && `seller: ${seller.why}`].filter(Boolean).join("; ");
    return { outcome: "HOLD_FOR_REVIEW", price: null, summary: `Not cleared automatically (${why}).` };
  }
  if (buyer.decision === "RENEGOTIATE") {
    const counter = buyer.counter;
    if (sellerFloor == null) {
      return { outcome: "NO_DEAL", price: null, counter, summary: `Buyer countered at $${counter.toFixed(2)}; the seller set no floor, so the counter goes back to the seller.` };
    }
    if (counter >= sellerFloor) {
      const basis = priceSource === "buyer-supplied" ? " The counter is based on the buyer's own reference price, not a verified retail price." : "";
      return { outcome: "CLEARED_AT_COUNTER", price: counter, counter, summary: `Seller agent accepted the buyer's counter of $${counter.toFixed(2)} (floor $${sellerFloor.toFixed(2)}).${basis}` };
    }
    return { outcome: "NO_DEAL", price: null, counter, summary: `Buyer countered at $${counter.toFixed(2)}, below the seller's floor of $${sellerFloor.toFixed(2)}.` };
  }
  const caveat = priceSource === "buyer-supplied" ? " The price was checked against the buyer's own reference, not a verified retail price." : "";
  return { outcome: "CLEARED", price: askingPrice, summary: `Both agents agreed at $${askingPrice.toFixed(2)}.${caveat}` };
}
