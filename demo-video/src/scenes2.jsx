import React from "react";
import { C, FONT, MONO } from "./theme.js";
import { Backdrop, BrowserFrame, Captions, Card, Counter, Ic, Logo, Pill, Pop, ease, useSp, useTime } from "./ui.jsx";

/** A right-hand column of callouts that pop in as the narration reaches them. */
const Callouts = ({ items, left = 1500, top = 120, width = 390 }) => (
  <div style={{ position: "absolute", left, top, width, display: "grid", gap: 18 }}>
    {items.map((c) => (
      <Pop key={c.title} at={c.at} y={30}>
        <Card style={{ padding: "18px 22px", borderLeft: `8px solid ${{ ok: C.ok, bad: C.bad, warn: C.warn, teal: C.primary }[c.tone]}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 50, height: 50, borderRadius: 14, background: { ok: C.okBg, bad: C.badBg, warn: C.warnBg, teal: C.soft }[c.tone], color: { ok: C.ok, bad: C.bad, warn: C.warn, teal: C.primary }[c.tone], display: "grid", placeItems: "center" }}><Ic name={c.icon} size={28} /></div>
            <div><div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}>{c.title}</div><div style={{ fontSize: 21, color: C.muted, marginTop: 2 }}>{c.sub}</div></div>
          </div>
        </Card>
      </Pop>
    ))}
  </div>
);
const Verdict = ({ at, tone, label, sub, top = 700 }) => {
  const s = useSp(at, { damping: 10, stiffness: 200, mass: 0.7 });
  const bg = { ok: C.ok, bad: C.bad, warn: C.warn }[tone];
  return (
    <div style={{ position: "absolute", left: 1500, top, width: 390, opacity: Math.min(1, s * 2), transform: `scale(${0.6 + 0.4 * Math.min(1.08, s)}) rotate(${(1 - Math.min(1, s)) * -6}deg)` }}>
      <div style={{ background: bg, color: "#fff", borderRadius: 26, padding: "26px 28px", textAlign: "center", boxShadow: `0 30px 60px -24px ${bg}` }}>
        <div style={{ fontSize: 24, letterSpacing: "0.14em", fontWeight: 700, opacity: 0.85 }}>TRADE OUTCOME</div>
        <div style={{ fontSize: 58, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{label}</div>
        <div style={{ fontSize: 24, marginTop: 6, opacity: 0.95 }}>{sub}</div>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------- S4: live scam */
export const S4Scam = () => {
  const t = useTime();
  const intro = 1 - ease(t, 7.6, 8.4);
  const flags = [
    { icon: "user", t: "Seller account is 3 days old", at: 1.8 },
    { icon: "copy", t: "14 identical “brand new sealed” listings", at: 3.4 },
    { icon: "gift", t: "Asks for gift cards, then WhatsApp", at: 5.0 },
  ];
  return (
    <Backdrop>
      <div style={{ position: "absolute", inset: 0, opacity: intro, pointerEvents: "none" }}>
        <Pop at={0.1} style={{ position: "absolute", left: 120, top: 90 }}><div style={{ fontSize: 28, letterSpacing: "0.2em", color: C.bad, fontWeight: 700 }}>LIVE DEMO · SCAM LISTING</div><div style={{ fontSize: 72, fontWeight: 800, letterSpacing: "-0.03em", marginTop: 6 }}>Too good to be true?</div></Pop>
        <Pop at={0.6} style={{ position: "absolute", left: 120, top: 290, width: 700 }}>
          <Card style={{ padding: 32 }}>
            <div style={{ height: 260, borderRadius: 20, background: C.badBg, color: C.bad, display: "grid", placeItems: "center" }}><Ic name="headphones" size={150} stroke={1.3} /></div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 22 }}><div style={{ fontSize: 38, fontWeight: 700 }}>AirPods Pro (2nd gen) USB-C</div><div style={{ fontSize: 56, fontWeight: 800, fontFamily: MONO, color: C.bad }}>$45</div></div>
            <div style={{ fontSize: 26, color: C.muted, marginTop: 6 }}>“brand new, sealed”</div>
          </Card>
        </Pop>
        <div style={{ position: "absolute", left: 940, top: 310, width: 860, display: "grid", gap: 26 }}>
          {flags.map((f) => (
            <Pop key={f.t} at={f.at} y={30}>
              <div style={{ display: "flex", alignItems: "center", gap: 24, background: "#fff", border: `2px solid ${C.badLine}`, borderRadius: 22, padding: "26px 32px", boxShadow: "0 24px 50px -30px rgba(180,35,24,.5)" }}>
                <div style={{ width: 72, height: 72, borderRadius: 20, background: C.badBg, color: C.bad, display: "grid", placeItems: "center" }}><Ic name={f.icon} size={38} /></div>
                <div style={{ fontSize: 38, fontWeight: 600 }}>{f.t}</div>
                <div style={{ marginLeft: "auto", color: C.bad }}><Ic name="alert" size={40} /></div>
              </div>
            </Pop>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 40, top: 62, width: 1400 }}>
        <BrowserFrame src="footage/scam-live.mp4" startFrom={3.5} rate={1.3} delay={7.7} />
      </div>
      {t > 8.2 && <Callouts items={[
        { at: 9.9, tone: "teal", icon: "zap", title: "Run both agents", sub: "4 live paid checks" },
        { at: 17.4, tone: "ok", icon: "check", title: "Item: Authentic", sub: "this time it passes" },
        { at: 19.0, tone: "bad", icon: "user", title: "Seller risk 95%", sub: "fraud score 0.95" },
        { at: 20.6, tone: "bad", icon: "tag", title: "18% of retail", sub: "$45 vs $249 verified" },
      ]} />}
      {t > 8.2 && <Verdict at={23.0} tone="bad" label="BLOCKED" sub="walk away · cost $0.05" top={640} />}
      <Captions id="s4_scam" />
    </Backdrop>
  );
};

/* ---------------------------------------------------------------- S5: counter-offer */
export const S5Counter = () => (
  <Backdrop>
    <Pop at={0.1} style={{ position: "absolute", left: 40, top: 14 }}><div style={{ fontSize: 24, letterSpacing: "0.18em", color: C.primary, fontWeight: 700 }}>SAVED TRADE · FREE REPLAY</div></Pop>
    <div style={{ position: "absolute", left: 40, top: 62, width: 1400 }}>
      <BrowserFrame src="footage/counter-replay.mp4" startFrom={0.2} rate={1.12} delay={0.2} />
    </div>
    <Callouts items={[
      { at: 1.2, tone: "teal", icon: "replay", title: "Replay, no charge", sub: "same decision every time" },
      { at: 4.5, tone: "ok", icon: "shield", title: "Item: Authentic", sub: "verified by a ranked provider" },
      { at: 7.4, tone: "warn", icon: "tag", title: "Asking 98% of ref.", sub: "$390 vs buyer's $399" },
      { at: 10.4, tone: "teal", icon: "cart", title: "Buyer counters 70%", sub: "= $279.30" },
      { at: 13.4, tone: "ok", icon: "store", title: "Seller floor $220 ✓", sub: "counter accepted" },
    ]} top={90} />
    <Verdict at={15.0} tone="ok" label="CLEARED" sub="at the counter · $279.30" top={760} />
    <Captions id="s5_counter" />
  </Backdrop>
);

/* ---------------------------------------------------------------- S6: seller protection */
export const S6Seller = () => (
  <Backdrop>
    <Pop at={0.1} style={{ position: "absolute", left: 40, top: 14 }}><div style={{ fontSize: 24, letterSpacing: "0.18em", color: C.seller, fontWeight: 700 }}>THE SELLER AGENT PROTECTS SELLERS TOO</div></Pop>
    <div style={{ position: "absolute", left: 40, top: 62, width: 1400 }}>
      <BrowserFrame src="footage/seller-replay.mp4" startFrom={2} rate={1.4} delay={0.2} />
    </div>
    <Callouts items={[
      { at: 1.2, tone: "warn", icon: "user", title: "New buyer account", sub: "created today · no history" },
      { at: 3.2, tone: "warn", icon: "alert", title: "Overpay by cheque", sub: "then refund the difference" },
      { at: 5.0, tone: "warn", icon: "box", title: "Freight forwarder", sub: "shipping address" },
      { at: 8.6, tone: "bad", icon: "users", title: "Buyer risk 92%", sub: "1 paid check · $0.01" },
    ]} top={90} />
    <Verdict at={10.2} tone="bad" label="BLOCKED" sub="seller agent walked away" top={640} />
    <Captions id="s6_seller" />
  </Backdrop>
);

/* ---------------------------------------------------------------- S7: proof */
const REPLAYS = [
  ["2026-12-07T18-14-12", "CLEARED_AT_COUNTER", "ok"],
  ["2026-12-07T18-14-48", "BLOCKED", "bad"],
  ["2026-12-07T18-15-16", "BLOCKED", "bad"],
  ["2026-12-07T18-14-37", "CLEARED", "ok"],
  ["2026-12-07T18-09-33", "HOLD_FOR_REVIEW", "warn"],
];
export const S7Proof = () => {
  const t = useTime();
  const f = useSp(0);
  return (
    <Backdrop>
      <Pop at={0.1} style={{ position: "absolute", left: 0, right: 0, top: 60, textAlign: "center" }}><div style={{ fontSize: 30, letterSpacing: "0.2em", color: C.primary, fontWeight: 700 }}>EVERY DECISION IS AUDITABLE</div><div style={{ fontSize: 64, fontWeight: 800, letterSpacing: "-0.02em" }}>Receipts, settlements, free replays</div></Pop>
      <div style={{ position: "absolute", left: 90, top: 280, width: 800, display: "grid", gap: 20 }}>
        {[
          { at: 1.0, icon: "copy", t: "Copy any receipt hash", s: "0xf8f2…f902", tone: "teal" },
          { at: 3.0, icon: "chain", t: "Settled on Base Sepolia", s: "one click to BaseScan  ↗", tone: "teal" },
          { at: 6.4, icon: "check", t: "Every signal verified", s: "72 of 72 on the node", tone: "ok" },
        ].map((r) => (
          <Pop key={r.t} at={r.at}>
            <Card style={{ padding: "24px 30px", display: "flex", alignItems: "center", gap: 24 }}>
              <div style={{ width: 76, height: 76, borderRadius: 22, background: r.tone === "ok" ? C.okBg : C.soft, color: r.tone === "ok" ? C.ok : C.primary, display: "grid", placeItems: "center" }}><Ic name={r.icon} size={40} /></div>
              <div><div style={{ fontSize: 38, fontWeight: 800 }}>{r.t}</div><div style={{ fontSize: 28, color: C.muted, fontFamily: MONO }}>{r.s}</div></div>
            </Card>
          </Pop>
        ))}
        <Pop at={7.6}><div style={{ display: "flex", gap: 18 }}>
          {[["72", "paid checks"], ["$0.72", "test USDC"], ["14", "saved trades"]].map(([n, l], i) => (
            <Card key={l} style={{ padding: "18px 26px", flex: 1, textAlign: "center", background: C.soft, borderColor: C.softLine }}><div style={{ fontSize: 50, fontWeight: 800, fontFamily: MONO, color: C.primary }}>{n}</div><div style={{ fontSize: 22, color: C.muted }}>{l}</div></Card>
          ))}
        </div></Pop>
      </div>
      <Pop at={8.8} style={{ position: "absolute", left: 960, top: 280, width: 870 }}>
        <div style={{ background: C.ink, borderRadius: 26, overflow: "hidden", boxShadow: "0 40px 80px -36px rgba(0,0,0,.6)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 26px", borderBottom: "1px solid #1f2937", color: "#9ca3af", fontFamily: MONO, fontSize: 25 }}><Ic name="terminal" size={28} /> npm run replay   <span style={{ marginLeft: "auto", color: "#6ee7b7" }}>free</span></div>
          <div style={{ padding: "22px 26px", fontFamily: MONO, fontSize: 27, lineHeight: 1.9 }}>
            {REPLAYS.map(([id, out, tone], i) => (
              <div key={id} style={{ opacity: ease(t, 9.4 + i * 0.5, 9.8 + i * 0.5), color: "#e5e7eb", whiteSpace: "nowrap" }}>
                <span style={{ color: "#34d399", fontWeight: 700 }}>MATCH</span> <span style={{ color: "#6b7280" }}>{id}</span> <span style={{ color: { ok: "#6ee7b7", bad: "#fca5a5", warn: "#fcd34d" }[tone] }}>{out}</span>
              </div>
            ))}
            <div style={{ opacity: ease(t, 12.6, 13.2), color: "#9ca3af", marginTop: 8 }}>… same outcome, every time</div>
          </div>
        </div>
      </Pop>
      <Captions id="s7_proof" />
    </Backdrop>
  );
};

/* ---------------------------------------------------------------- S8: honest limits */
export const S8Honest = () => {
  const t = useTime();
  const flip = t > 11.2;
  return (
    <Backdrop>
      <Pop at={0.1} style={{ position: "absolute", left: 0, right: 0, top: 56, textAlign: "center" }}><div style={{ fontSize: 30, letterSpacing: "0.2em", color: C.warn, fontWeight: 700 }}>HONEST ABOUT THE LIMITS</div><div style={{ fontSize: 62, fontWeight: 800, letterSpacing: "-0.02em" }}>A live market is messy. TradeGuard plans for it.</div></Pop>
      <div style={{ position: "absolute", left: 90, top: 270, width: 800, display: "grid", gap: 26 }}>
        <Pop at={1.2}>
          <Card style={{ padding: 30, borderLeft: `9px solid ${C.warn}` }}>
            <div style={{ fontSize: 22, color: C.warn, fontWeight: 700, letterSpacing: "0.1em" }}>WHAT WE SAW</div>
            <div style={{ fontSize: 38, fontWeight: 800, marginTop: 6 }}>Empty answer, still billed</div>
            <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ flex: 1, height: 22, borderRadius: 11, backgroundImage: "repeating-linear-gradient(45deg,#fbe2a7 0 8px,#fffaeb 8px 18px)", border: `1.5px solid ${C.warnLine}`, width: `${ease(t, 2.0, 3.0) * 100}%`, maxWidth: "100%" }} />
              <Pill tone="unk" size={22}>No answer · $0.01</Pill>
            </div>
          </Card>
        </Pop>
        <Pop at={8.2}>
          <Card style={{ padding: 30, borderLeft: `9px solid ${C.warn}` }}>
            <div style={{ fontSize: 22, color: C.warn, fontWeight: 700, letterSpacing: "0.1em" }}>WHAT WE SAW</div>
            <div style={{ fontSize: 38, fontWeight: 800, marginTop: 6 }}>Same listing, different verdicts</div>
            <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 18 }}>
              <Pill tone="ok" size={26}>Authentic</Pill>
              <div style={{ color: C.muted, fontSize: 40 }}>→</div>
              <div style={{ opacity: flip ? 1 : 0.18, transform: `scale(${flip ? 1 : 0.9})`, transition: "none" }}><Pill tone="bad" size={26}>Likely counterfeit</Pill></div>
            </div>
          </Card>
        </Pop>
      </div>
      <div style={{ position: "absolute", left: 960, top: 270, width: 870 }}>
        <Pop at={14.8}><div style={{ fontSize: 24, color: C.primary, fontWeight: 700, letterSpacing: "0.1em", marginBottom: 14 }}>WHAT TRADEGUARD DOES</div></Pop>
        <div style={{ display: "grid", gap: 20 }}>
          {[
            { at: 15.4, n: "1", icon: "replay", t: "Retry another retailer", s: "one extra paid ask, capped" },
            { at: 17.0, n: "2", icon: "tag", t: "Use a labelled reference", s: "“buyer-supplied (unverified)”" },
            { at: 18.8, n: "3", icon: "pause", t: "Otherwise: hold the deal", s: "a missing answer is never a pass" },
          ].map((s) => (
            <Pop key={s.n} at={s.at}>
              <Card style={{ padding: "22px 28px", display: "flex", alignItems: "center", gap: 22, background: C.soft, borderColor: C.softLine }}>
                <div style={{ width: 62, height: 62, borderRadius: 31, background: C.primary, color: "#fff", display: "grid", placeItems: "center", fontSize: 32, fontWeight: 800 }}>{s.n}</div>
                <div><div style={{ fontSize: 35, fontWeight: 800 }}>{s.t}</div><div style={{ fontSize: 25, color: C.muted }}>{s.s}</div></div>
                <div style={{ marginLeft: "auto", color: C.primary }}><Ic name={s.icon} size={38} /></div>
              </Card>
            </Pop>
          ))}
        </div>
        <Pop at={21.4} style={{ marginTop: 30 }}><div style={{ display: "inline-flex", alignItems: "center", gap: 14, background: C.ink, color: "#fff", borderRadius: 99, padding: "16px 30px", fontSize: 30, fontWeight: 700 }}><Ic name="alert" size={30} />Testnet only · no real money</div></Pop>
      </div>
      <Captions id="s8_honest" />
    </Backdrop>
  );
};

/* ---------------------------------------------------------------- S9: call to action */
const TYPE1 = "git clone <repo> && cd TradeGuard && npm install";
const TYPE2 = "npm run setup && npm run trade -- scam-listing";
export const S9Try = () => {
  const t = useTime();
  const type = (s, a, cps = 38) => s.slice(0, Math.max(0, Math.floor((t - a) * cps)));
  return (
    <Backdrop dark>
      <div style={{ position: "absolute", left: 0, right: 0, top: 90, display: "grid", justifyItems: "center" }}>
        <Pop at={0.1}><Logo size={110} dark /></Pop>
        <Pop at={0.7}><div style={{ fontSize: 66, fontWeight: 800, letterSpacing: "-0.02em", marginTop: 24 }}>Trust, <span style={{ color: "#7ee0d2" }}>bought per request.</span></div></Pop>
      </div>
      <Pop at={3.4} style={{ position: "absolute", left: 330, right: 330, top: 400 }}>
        <div style={{ background: "#0a1514", border: "1.5px solid #1f3b37", borderRadius: 26, overflow: "hidden", boxShadow: "0 40px 90px -30px rgba(0,0,0,.7)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 26px", borderBottom: "1px solid #1f3b37", color: "#7ee0d2", fontFamily: MONO, fontSize: 25 }}><Ic name="terminal" size={28} /> Run your first verified trade in 5 minutes</div>
          <div style={{ padding: "26px 32px", fontFamily: MONO, fontSize: 31, lineHeight: 2, color: "#e5e7eb", minHeight: 190 }}>
            <div><span style={{ color: "#34d399" }}>$</span> {type(TYPE1, 4.0)}</div>
            <div><span style={{ color: "#34d399" }}>$</span> {type(TYPE2, 6.6)}<span style={{ opacity: Math.floor(t * 2) % 2 ? 0 : 1, color: "#7ee0d2" }}>▌</span></div>
          </div>
        </div>
      </Pop>
      <div style={{ position: "absolute", left: 0, right: 0, top: 740, display: "flex", justifyContent: "center", gap: 24 }}>
        {[["git", "Open source · MIT · repo link in the description"], ["star", "Telegraph Hackathon Season II · Mission 07"], ["chain", "Base Sepolia testnet"]].map(([i, l], k) => (
          <Pop key={l} at={8.2 + k * 0.7}><div style={{ display: "flex", alignItems: "center", gap: 14, background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.18)", borderRadius: 99, padding: "16px 28px", fontSize: 26 }}><span style={{ color: "#7ee0d2", display: "inline-flex" }}><Ic name={i} size={28} /></span>{l}</div></Pop>
        ))}
      </div>
      <Captions id="s9_try" dark />
    </Backdrop>
  );
};
