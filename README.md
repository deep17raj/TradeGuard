# TradeGuard

**Marketplace agents that verify each other before money moves.** Telegraph Hackathon Season II, Apps & Agents track, **Mission 07: Consumer Platform** (buyer: social network with a peer-to-peer marketplace; example build "Marketplace agents that verify each other").

![TradeGuard web UI: a replayed trade that cleared at the counter-offer](docs/ui.png)

A used-goods listing goes to two autonomous agents:

- The **buyer agent** pays Telegraph to check the *item* (`PRODUCT_AUTHENTICITY_GENERAL`), the *retail price* (`LIVE_SHELF_PRICE_GENERAL`) and the *seller* (`FRAUD_RISK_GENERAL`). If there's a payment link, it also scans that link, as advice only (`URL_SCAN_VERDICT`).
- The **seller agent** pays Telegraph to check the *buyer* (`FRAUD_RISK_GENERAL`).

Both agents buy at the same time. Each one has its own spend line. Each answer is bought with an x402 payment and comes back with a receipt, a signal hash and a settlement transaction. A deterministic rule set then decides the trade:

| Outcome | When |
|---|---|
| **CLEARED** | Both agents proceed at the asking price |
| **CLEARED_AT_COUNTER** | Buyer finds the item overpriced against retail and counters at 70% of retail; the seller agent accepts because the counter is at or above its floor |
| **NO_DEAL** | Buyer countered below the seller's floor |
| **HOLD_FOR_REVIEW** | Something could not be verified (missing answer, unclear risk, unsafe link). The deal does not clear on its own and goes to escrow or an in-person check |
| **BLOCKED** | Either agent walks away: counterfeit item, high-risk seller, high-risk buyer, or a "too good to be true" price with an unverified seller |

> **Network:** Base Sepolia testnet only. Every payment is test USDC. Nothing here is mainnet, production traffic or paying customer demand.

**Mission problem → this app.** Verification on peer-to-peer marketplaces "currently costs more than the thing being verified" (Mission 07). Here it costs **$0.05 to $0.06 per trade, split across both agents**, and each check carries its price and proof.

## Live results (Base Sepolia, 7 Dec 2026)

All of these are saved in [`records/`](records). Each one can be replayed for free (`npm run replay`).

| Sample | Outcome | What decided it | Cost |
|---|---|---|---|
| Nintendo Switch OLED, $240, established seller | **CLEARED** | Authentic, seller 0.15, buyer 0.15; asking 69% of the buyer's reference price $349 (the paid shelf-price check came back empty) | $0.05 |
| Sony WH-1000XM5, $390, established seller | **CLEARED_AT_COUNTER** at $279.30 | Authentic, but asking 98% of the buyer's reference price $399 for a used item (shelf-price check empty), so the buyer countered at 70%; the seller's floor was $220 | $0.05 |
| AirPods Pro, $45, 3-day-old seller wanting gift cards | **BLOCKED** by the buyer agent | Likely counterfeit, seller risk 0.92 | $0.06 |
| Canon EOS R6 II, buyer with a cashier's-check overpayment scheme | **BLOCKED** by the seller agent | Buyer risk 0.92 | $0.05 |
| Sony WH-1000XM5, no buyer reference price | **HOLD_FOR_REVIEW** | Retail price could not be verified (see "Known miner defects") | $0.05 |
| AirPods Pro, $45, same scam listing, run live again on 8 Dec | **BLOCKED** by the buyer agent | Item judged *Authentic* this time, but seller risk 0.95 and a **verified** retail price of $249 (asking = 18% of retail) | $0.05 |

Totals across 14 saved trades (7 and 8 Dec): 72 paid asks, $0.72 test USDC, 64 distinct settlement transactions. All 72 signal hashes came back verified by the node (`GET /engine/v1/signal/:hash`).

**Important caveat:** in every 7 Dec live run above, the shelf-price miner returned no price (see "Known miner defects"). So the price comparisons in the CLEARED and CLEARED_AT_COUNTER rows used the buyer's own reference price, and the records label it `buyer-supplied`. Authenticity and both fraud-risk checks were real Telegraph answers. When a verified price does come back, it replaces the buyer's reference automatically.

## Quick start

You need **Node.js 20 or newer**.

```powershell
git clone <this repo>
cd tradeguard
npm install
npm run setup      # generates a throwaway testnet wallet in .env (the key is never printed)
```

Fund the printed address with **test USDC on Base Sepolia** at <https://faucet.circle.com> (choose Base Sepolia, then USDC). You don't need ETH: x402 `exact` payments are signed off-chain and the facilitator pays the gas.

```powershell
npm run balance                     # check the USDC arrived
npm run quote -- scam-listing       # FREE: shows the price of each check, pays nothing
npm run trade -- clean-trade        # about $0.05: runs both agents live
npm run serve                       # web UI at http://127.0.0.1:8788
                                    # open a saved trade directly: http://127.0.0.1:8788/#r=<record id>
npm run replay                      # FREE: recompute every saved decision from records/
npm test                            # 25 offline tests, no network, no spend
```

### Try your own listing

Any listing works. Pass a JSON file, or set the fields as flags:

```powershell
npm run trade -- --item "iPhone 14 Pro 128GB" --identifier "F2LXK0ABCD12" --askingPrice 520 --store "Apple" --sellerProfile "Account 2 years old, 14 sales, 4.7 rating, local pickup" --buyerProfile "Account 5 years old, 60 purchases, pays through platform checkout" --sellerFloor 480 --referencePrice 799
```

| Field | Required | Meaning |
|---|---|---|
| `item` | yes | What is being sold (3 to 160 characters) |
| `askingPrice` | yes | Listing price in USD |
| `sellerProfile` | yes | What the buyer agent knows about the seller (10 to 400 characters) |
| `buyerProfile` | yes | What the seller agent knows about the buyer (10 to 400 characters) |
| `identifier` | no | Serial number, GTIN or other ID, sent with the authenticity check |
| `store` / `fallbackStore` | no | Retailers to price against (defaults: Amazon, then Best Buy) |
| `sellerFloor` | no | Lowest counter-offer the seller agent will accept |
| `referencePrice` | no | The buyer's own idea of retail. Used **only** if the paid price lookup returns nothing, and labelled "buyer-supplied (unverified)" wherever it appears |
| `paymentLink` | no | A link the seller sent. It gets scanned, but a "safe" answer is never treated as a pass |

Samples are in [`samples/`](samples): `clean-trade`, `overpriced`, `scam-listing`, `risky-buyer`.

## How the Telegraph integration works

```
listing ─┬─ buyer agent ──► POST /engine/v1/ask  PRODUCT_AUTHENTICITY_GENERAL  {product}
         │                 ──► POST /engine/v1/ask  LIVE_SHELF_PRICE_GENERAL     {product, store}   (1 retry with fallbackStore)
         │                 ──► POST /engine/v1/ask  FRAUD_RISK_GENERAL           {subject: seller}
         │                 ──► POST /engine/v1/ask  URL_SCAN_VERDICT             {url}  (advisory, optional)
         └─ seller agent ──► POST /engine/v1/ask  FRAUD_RISK_GENERAL           {subject: buyer}
                 each: 402 challenge → signed x402 "exact" payment → answer + X-Telegraph-Receipt
         ─► GET /engine/v1/signal/:hash  (free check that each signal exists on the node)
         ─► deterministic policy (src/policy.js) ─► outcome + per-agent ledger + record JSON
```

- **Telegraph picks the miner.** The app sends `intent` + `params` and the node sends each request to the highest-ranked miner. The app never chooses or hardcodes a miner.
- **Payment:** `@x402/fetch` handles the `402 Payment Required` challenge, signs an `exact` USDC payment on Base Sepolia, and retries. The receipt (`receipt_hash`, `tx_hash`, `amount_uusdc`, `miner`) is decoded from the `X-Telegraph-Receipt` header and stored.
- **Field status is respected.** A field the node marks `missing` or `rejected` counts as *unknown*, never as a pass, even when a value is present ([`src/trade.js`](src/trade.js)).
- **Batched settlement:** one on-chain transaction can cover several asks. The ledger counts receipts and lists unique settlement transactions separately, so no payment is counted twice.

## Safety and spend controls

- Hard cap per payment: `MAX_AMOUNT_PER_PAYMENT` (default $0.02; the current price is $0.01). The x402 client won't sign anything above it.
- Session cap: `SPEND_CAP_USDC` (default $1.00 per process). The client refuses to start an ask that could push spend over the cap. That covers at least 15 trades per server run (tested); raise it in `.env`.
- Bad input (missing fields, negative price, non-http link) is rejected **before** any request, so nothing is charged. Tests cover this.
- Params are clipped to the node's 256-byte on-chain string slot.
- The web UI binds to `127.0.0.1` and has no login. Don't expose it publicly: anyone who can reach it can spend from the wallet.
- `.env` (the private key) is gitignored. Use a throwaway testnet wallet only.

## Failure cases you can try

| Try | What happens | Charged? |
|---|---|---|
| `npm run trade -- --item "x" --askingPrice -5 ...` | Rejected: input validation | No |
| `npm run trade -- clean-trade --paymentLink "javascript:alert(1)"` | Rejected: link must be http(s) | No |
| Drop `referencePrice` from `samples/overpriced.json` | Price unverified, so **HOLD_FOR_REVIEW** (record `2026-12-07T18-09-33-867Z-1dfbfc`) | Yes, about $0.05 |
| Empty wallet | Node answers 402; the app explains it's a balance problem | No |
| Set `SPEND_CAP_USDC=15000` | Refuses before paying once the cap is reached | No |
| Telegraph node down (502/503/504) | That check becomes *unknown*, so the trade holds instead of crashing | No |

## Known miner defects observed (honest results)

1. **`LIVE_SHELF_PRICE_GENERAL`: on 7 Dec (18:05 to 18:35 UTC) the rank-1 miner (6121, TxLens) returned no price for 22 of 22 asks in `records/` (26 counting our earlier probes) and every one was billed. On 8 Dec the ranking had changed and 3 of 4 asks returned a verified price (for example $249 from PREFLIGHT Infrastructure Signals); one was still empty.** We tried product names, a UPC and a retailer URL across Amazon, Walmart and Best Buy. TradeGuard handles this by retrying one other retailer, then using the buyer's own reference price (clearly labelled) or holding the trade.
2. **`URL_SCAN_VERDICT` called Google's Safe Browsing phishing test page "safe".** This is the same failure as [telegraphprotocol/bounties#226](https://github.com/telegraphprotocol/bounties/issues/226), so TradeGuard treats a "safe" answer as advice only, never as a pass.
3. **`PRODUCT_AUTHENTICITY_GENERAL` is sensitive to phrasing.** When the price was included in the question ("used, listed for $240"), the miner judged a normal Switch "Likely counterfeit". The intent is defined as a serial/registry check, so we now send only the item and its ID; price is judged by its own check. The earlier records are kept in `records/` as evidence. Answers also vary between runs: the same Switch listing came back "Authentic" (CLEARED, record `2026-12-07T18-14-37-401Z-40fc39`) and later "Likely counterfeit" (BLOCKED, record `2026-12-07T18-34-19-263Z-73e126`). TradeGuard reports whatever the ranked miner answers and never overrides it.
4. **`FRAUD_RISK_GENERAL` `risk_level` is often `rejected` by the node.** TradeGuard uses `risk_score` (0 to 1), which is consistently `ok`.

## Commercial summary

1. **Who is it for?** Peer-to-peer marketplaces (Facebook Marketplace, OfferUp, Vinted, Mercari), and the buyers and sellers on them. Fraud checks matter on every trade, many times a day per user.
2. **What does it improve?** Today either nobody checks, or a platform pays for one in-house fraud model. TradeGuard lets *both* sides buy independent checks for about $0.05 a trade, so checking every trade is affordable.
3. **What does it do today?** Two agents buy four or five checks through Telegraph on Base Sepolia, negotiate a price, and clear, counter, hold or block the deal, with a receipt for every check.
4. **Why would someone adopt it?** It's cheap, explainable (fixed rules, no black-box score), and both sides can audit it: every decision is saved with receipts and can be replayed for free. Platforms can embed it before checkout or escrow release.
5. **How can someone try it?** Clone the repo, `npm install`, `npm run setup`, get faucet test USDC, then `npm run trade -- scam-listing` or `npm run serve`.

**Limitations.** Testnet only. One wallet pays for both agents, and the app keeps a separate ledger for each; separate wallets per agent is the next step. Answer quality depends on which miner Telegraph currently ranks first. The policy thresholds are starting values, not calibrated on real fraud data. There are no real users yet.

## Project layout

| Path | What |
|---|---|
| [`src/policy.js`](src/policy.js) | Pure, deterministic rules for the buyer agent, the seller agent and settlement |
| [`src/trade.js`](src/trade.js) | Input validation, the purchase plan for both agents, retries, ledgers, records, replay |
| [`src/telegraph.js`](src/telegraph.js) | Telegraph x402 client: ask, free quote, signal check, spend cap |
| [`src/cli.js`](src/cli.js), [`src/server.js`](src/server.js), [`public/index.html`](public/index.html) | CLI, local API (streams progress as NDJSON) and web UI |
| [`test/`](test) | 25 offline tests: policy, pipeline, failure paths, spend cap, replay |
| [`records/`](records) | Every live trade: input, both agents' purchases, receipts, decisions |

**Reused code (disclosed):** `src/telegraph.js`, `src/config.js` and `scripts/` are adapted from the authors' own Season II entry, [Alpha Intelligence](https://github.com/deep17raj/Alpha) (Mission 05). Both apps pay from the same testnet wallet, `0x0EAa767D70D81DdD4Ab3acD901Dda2d504C3AA38`. The trade policy, the two-agent flow, the negotiation, the UI and the tests are new.

Links: [Telegraph docs](https://docs.telegraphprotocol.com/) · [Mission 07](https://hackathon.telegraphprotocol.com/missions/consumer-platform) · [Bounties repo](https://github.com/telegraphprotocol/bounties) · [Mission 07 issue](https://github.com/telegraphprotocol/bounties/issues/195)

License: MIT.

## Deploy on Render (optional public demo)

The repo includes a [`render.yaml`](render.yaml) Blueprint. In Render: **New, Blueprint**, pick this repo, then paste a value for the one secret, `EVM_PRIVATE_KEY`.

- Use a **separate throwaway testnet wallet** funded with about $1 of Base Sepolia test USDC. Never reuse a key that holds anything of value.
- The site has no login: anyone who opens it can run a live trade that spends from that wallet. Guards: each ask is capped at $0.02, the server stops spending after `SPEND_CAP_USDC` ($0.60, about 10 trades) until it restarts, and each visitor gets one live trade per `LIVE_COOLDOWN_S` (45 s). Replaying the saved trades in `records/` is always free.
- Free-tier services sleep after inactivity (the first load can take about a minute) and the disk is not persistent, so trades run on the deployed site are not kept after a restart. The committed `records/` are always available for replay.
