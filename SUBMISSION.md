# TradeGuard: submission pack

Everything below is a draft for **you** to paste or post. Nothing here has been posted.

Deadline: **Tue 08 Dec 2026, 08:00 UTC**.

## 0. Checklist

- [ ] Create a **public** GitHub repo (e.g. `deep17raj/TradeGuard`) and push this folder (see section 6)
- [ ] Star <https://github.com/telegraphprotocol/bounties> with the GitHub username you submit
- [ ] Upload the demo video (`demo-video/out/tradeguard-demo-final.mp4`, about 3 minutes, made with Remotion + Kokoro voiceover; see section 3) to YouTube (unlisted is fine) and paste the link in the form
- [ ] Post the `/claim` + `/submit` comment on [Mission 07, telegraphprotocol/bounties#195](https://github.com/telegraphprotocol/bounties/issues/195)
- [ ] Open the miner bug report (section 5)
- [ ] Post at least one public update on X tagging @Telegraphprotoc (section 4)
- [ ] Submit through the official form before the deadline

## 1. Form fields

- **Project:** TradeGuard
- **Track:** Apps & Agents
- **Mission:** 07 Consumer Platform: "Marketplace agents that verify each other" (Facebook / P2P marketplace buyer)
- **Intents bought:** `PRODUCT_AUTHENTICITY_GENERAL`, `LIVE_SHELF_PRICE_GENERAL`, `FRAUD_RISK_GENERAL` (bought by both agents), `URL_SCAN_VERDICT` (advisory)
- **Network:** Base Sepolia testnet, x402 `exact`, test USDC
- **Repo:** https://github.com/deep17raj/TradeGuard
- **Payer wallet:** `0x0EAa767D70D81DdD4Ab3acD901Dda2d504C3AA38` (shared with our Mission 05 entry, Alpha Intelligence; disclosed)
- **Evidence:** `records/` holds 14 live trades with 72 paid asks, $0.72 test USDC, 64 settlement txs on Base Sepolia, and 72/72 signal hashes verified on the node. `npm run replay` reproduces every decision for free.

## 2. Short public summary

> **TradeGuard** puts two AI agents on either side of a used-goods marketplace trade. Before any money moves, the buyer agent pays Telegraph to check the item's authenticity, its retail price and the seller's fraud risk. The seller agent pays to check the buyer. A deterministic, auditable rule set then clears the deal, counters on price, holds it for review, or blocks it. Each check costs about $0.01 through x402 on Base Sepolia, so verifying a whole trade costs about $0.05, and every check carries a receipt and a settlement tx. It serves Telegraph Mission 07 (Consumer Platform). Try it with `npm install && npm run setup && npm run trade -- scam-listing`, or the local web UI. It also documents real miner defects we hit (a shelf-price miner billed for 18 empty answers; a URL scanner calling a phishing test page safe), with workarounds.

## 3. Demo video

The finished video is `demo-video/out/tradeguard-demo-final.mp4` (about 3 minutes, 1920x1080, voiceover, captions). It is generated from this repo: `demo-video/script.json` (narration), `demo-video/scripts/capture.mjs` (records real footage of the running app: one live paid scam run plus two free replays) and `demo-video/src/` (Remotion scenes in the app's teal theme). The MP4 and raw footage are not committed (large); regenerate with `npm run voice`, `npm run capture -- scam|counter|seller` and `npm run render` inside `demo-video/`.

If you would rather record your own screen, here is the script the video follows (about 3 minutes):

Tip: live miner answers vary between runs (the Switch listing has come back both "Authentic" and "Likely counterfeit"). If a live run gives a different outcome than you planned to show, keep it and say so, then click the saved trade in "Saved trades" to show that outcome as a free replay.

1. **Problem (20 s):** "P2P marketplaces lose billions to fraud because verification costs more than the item. Mission 07 asks for agents that verify each other before money moves."
2. **Free quote (15 s):** `npm run quote -- scam-listing` shows about $0.01 per check and $0.06 per trade, with nothing paid.
3. **Scam (45 s):** In the UI (`npm run serve`), click *scam listing* and then *Run both agents*. Watch the checks fill in live. Point out: Likely counterfeit, seller risk 0.92, BLOCKED by the buyer agent. Show the per-agent spend and click one settlement tx to open BaseScan.
4. **Negotiation (40 s):** Click *overpriced* and run it. The item is authentic. The paid shelf-price check comes back empty, so the buyer agent falls back to its own labelled reference price ($399). Asking is 98% of that, so it counters at 70% and the seller agent accepts above its $220 floor: CLEARED_AT_COUNTER.
5. **Seller side (20 s):** Click *risky buyer*. Seller agent risk is 0.92 and the seller walks away: BLOCKED.
6. **Honesty (25 s):** "On 7 December the rank-1 shelf-price miner returned empty prices 22 times in a row and was billed each time (by 8 December the ranking had changed and most asks returned a price). TradeGuard never treats a missing answer as a pass: it retries, falls back to the buyer's labelled reference price, or holds."
7. **Reproduce (15 s):** Run `npm run replay` (MATCH on every record) and `npm test` (25 passing). "Clone it, fund a faucet wallet, try your own listing."

## 4. Public update drafts (X / LinkedIn)

Every post should disclose the hackathon and its prize.

**Post 1 (problem plus build):**
> Built TradeGuard for @Telegraphprotoc Hackathon Season II (Mission 07, prize-eligible entry): a buyer agent and a seller agent on a used-goods listing each *buy* verification (authenticity, retail price, counterparty fraud risk) per request via x402 before the trade clears. About $0.05 per trade on Base Sepolia testnet, with a receipt on every check.
> Repo + how to run: https://github.com/deep17raj/TradeGuard · Mission: https://hackathon.telegraphprotocol.com/missions/consumer-platform

**Post 2 (technical lesson):**
> Lesson from building on @Telegraphprotoc: treat the node's `field_status` as part of the answer. A billed answer whose price is "missing", or a fraud score whose `risk_level` is "rejected", is *unknown*, not a pass. TradeGuard retries once on another retailer, then holds the trade. Code: <repo>/blob/main/src/trade.js (hackathon entry)

**Post 3 (invite):**
> Want to try a machine-to-machine purchase on @Telegraphprotoc in 5 minutes? Clone TradeGuard, `npm run setup`, grab faucet test USDC, `npm run trade -- scam-listing`. If you reproduce it, or it breaks, please open an issue on the repo. Docs: https://docs.telegraphprotocol.com/ (hackathon entry)

## 5. Bug report draft for telegraphprotocol/bounties

**Title:** `[App] LIVE_SHELF_PRICE_GENERAL: rank-1 miner 6121 (TxLens) returns price: null for every ask and is billed`

> **Intent:** LIVE_SHELF_PRICE_GENERAL · **Network:** Base Sepolia (x402 exact) · **Date:** 7 Dec 2026, 18:05–18:20 UTC
>
> **What happened:** on 7 Dec (18:05 to 18:35 UTC), 26 of 26 paid asks (22 in the repo's `records/`, 4 from earlier probes) were routed to miner 6121 (TxLens). By 8 Dec the ranking had changed and 3 of 4 asks returned a price, so this may be fixed; please check the current ranking before triaging. Each returned `price: null` with `field_status.price = "missing"` (and `currency`/`date` missing), and each was settled at 10000 uusdc.
>
> **Inputs tried:** `{product: "Nintendo Switch OLED Model, white", store: "Walmart"}`, `{product: "Nintendo Switch OLED", store: "walmart.com"}`, `{product: "045496883843", store: "Walmart"}`, `{product: "https://www.bestbuy.com/site/sony-wh-1000xm5/6505727.p", store: "Best Buy"}` (product/store were *rejected* here), plus Amazon and Best Buy for AirPods Pro, Sony WH-1000XM5 and Canon EOS R6 II.
>
> **Example receipts:** see `legs[].attempts[].purchase.receipt` for `shelfPrice` in any file in `records/`.
>
> **Expected:** a price, or a pre-payment refusal. An answer with the scored field missing shouldn't keep the miner at rank 1 or be billed.
>
> **Repro:** https://github.com/deep17raj/TradeGuard: `npm run trade -- clean-trade`. Full records with receipts are in `records/`.

## 6. Push to GitHub (you run this)

Create an empty **public** repo named `TradeGuard` on github.com (no README), then:

```powershell
cd C:\Users\Deep\Documents\TelegraphApp2
git remote add origin https://github.com/deep17raj/TradeGuard.git
git branch -M main
git push -u origin main
```

`.env` is gitignored. Check with `git ls-files | Select-String env`: it should list only `.env.example`.
