import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, FONT, MONO } from "./theme.js";
import { Backdrop, Captions, Card, Counter, Ic, Logo, Pill, Pop, ease, useSp, useTime } from "./ui.jsx";

/* ---------------------------------------------------------------- S1: the problem (dark) */
const LISTINGS = [
  { icon: "phone", name: "iPhone 14 Pro", price: "$520", seller: "new account · 0 reviews", stamp: "FAKE SELLER", at: 8.2 },
  { icon: "camera", name: "Canon EOS R6", price: "$1,650", seller: "pay by cheque, ship to a forwarder", stamp: "BAD CHEQUE", at: 10.4 },
  { icon: "headphones", name: "AirPods Pro", price: "$45", seller: "“brand new, sealed”", stamp: "COUNTERFEIT", at: 12.6 },
];
const Stamp = ({ at, text }) => {
  const s = useSp(at, { damping: 9, stiffness: 220, mass: 0.6 });
  return (
    <div style={{ position: "absolute", left: 36, right: 36, top: 150, display: "grid", placeItems: "center", opacity: Math.min(1, s * 3), transform: `rotate(-9deg) scale(${2.2 - 1.2 * Math.min(1, s)})` }}>
      <div style={{ border: "7px solid #ff6b5e", color: "#ff6b5e", fontWeight: 900, fontSize: 54, letterSpacing: "0.06em", padding: "8px 26px", borderRadius: 14, background: "rgba(11,31,29,.82)" }}>{text}</div>
    </div>
  );
};
export const S1Problem = () => {
  const t = useTime();
  const cardsOut = ease(t, 14.9, 15.7);
  const bars = ease(t, 15.5, 16.6);
  return (
    <Backdrop dark>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: 1 - ease(t, 14.4, 15.2) }}>
        <Pop at={0.1}><div style={{ fontSize: 26, letterSpacing: "0.22em", color: "#7ee0d2", fontWeight: 700 }}>USED GOODS · ONLINE · EVERY DAY</div></Pop>
        <Pop at={0.4}><div style={{ fontSize: 86, fontWeight: 800, letterSpacing: "-0.03em", marginTop: 8 }}>Some of these deals <span style={{ color: "#ff8a7f" }}>are scams.</span></div></Pop>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, display: "flex", justifyContent: "center", gap: 48, opacity: 1 - cardsOut, transform: `scale(${1 - 0.06 * cardsOut})` }}>
        {LISTINGS.map((l, i) => {
          const shake = t > l.at && t < l.at + 0.5 ? Math.sin((t - l.at) * 70) * 7 * (1 - (t - l.at) / 0.5) : 0;
          const hit = t > l.at;
          return (
            <Pop key={l.name} at={0.9 + i * 1.1} y={60}>
              <div style={{ position: "relative", width: 480, transform: `translateX(${shake}px)` }}>
                <div style={{ background: "#fff", color: C.ink, borderRadius: 28, padding: 30, border: `4px solid ${hit ? "#ff6b5e" : "transparent"}`, boxShadow: "0 40px 80px -30px rgba(0,0,0,.6)" }}>
                  <div style={{ height: 170, borderRadius: 18, background: hit ? "#fef2f2" : C.soft, display: "grid", placeItems: "center", color: hit ? C.bad : C.primary }}><Ic name={l.icon} size={96} stroke={1.5} /></div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 20 }}>
                    <div style={{ fontSize: 34, fontWeight: 700 }}>{l.name}</div>
                    <div style={{ fontSize: 40, fontWeight: 800, fontFamily: MONO }}>{l.price}</div>
                  </div>
                  <div style={{ fontSize: 24, color: C.muted, marginTop: 6 }}>{l.seller}</div>
                  <div style={{ marginTop: 16, display: "inline-flex", alignItems: "center", gap: 8, fontSize: 22, color: hit ? C.bad : C.primary, fontWeight: 700 }}><Ic name={hit ? "alert" : "check"} size={26} stroke={2.4} />{hit ? "Not what it seems" : "Looks great!"}</div>
                </div>
                {hit && <Stamp at={l.at} text={l.stamp} />}
              </div>
            </Pop>
          );
        })}
      </div>
      {t > 14.6 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", opacity: bars }}>
          <div style={{ fontSize: 30, letterSpacing: "0.2em", color: "#7ee0d2", fontWeight: 700 }}>THE REAL PROBLEM</div>
          <div style={{ fontSize: 74, fontWeight: 800, letterSpacing: "-0.03em", marginTop: 6 }}>Checking costs more than the item.</div>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 120, marginTop: 56, height: 360 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ width: 260, height: 90 * ease(t, 15.8, 16.8), background: "#fff", borderRadius: "16px 16px 0 0", display: "grid", placeItems: "center", color: C.ink, fontSize: 44, fontWeight: 800, fontFamily: MONO }}>$45</div>
              <div style={{ fontSize: 28, marginTop: 12, color: "#b6c4c2" }}>the item</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ width: 260, height: 330 * ease(t, 16.4, 17.8), background: "linear-gradient(#ff8a7f,#d9453a)", borderRadius: "16px 16px 0 0", display: "grid", placeItems: "center", fontSize: 44, fontWeight: 800 }}>$$$</div>
              <div style={{ fontSize: 28, marginTop: 12, color: "#b6c4c2" }}>a proper check</div>
            </div>
          </div>
          <div style={{ fontSize: 46, fontWeight: 700, marginTop: 26, opacity: ease(t, 18.6, 19.4), color: "#7ee0d2" }}>So almost nobody checks.</div>
        </div>
      )}
      <Captions id="s1_problem" dark />
    </Backdrop>
  );
};

/* ---------------------------------------------------------------- S2: the solution */
const AgentCard = ({ at, side, title, sub, icon, checks, color, bg }) => {
  const t = useTime();
  return (
    <Pop at={at} y={50} style={{ width: 760 }}>
      <Card style={{ padding: 34, borderTop: `7px solid ${color}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 80, height: 80, borderRadius: 22, background: bg, color, display: "grid", placeItems: "center" }}><Ic name={icon} size={42} /></div>
          <div><div style={{ fontSize: 42, fontWeight: 800 }}>{title}</div><div style={{ fontSize: 25, color: C.muted }}>{sub}</div></div>
        </div>
        <div style={{ marginTop: 24, display: "grid", gap: 14 }}>
          {checks.map((c, i) => {
            const on = t > c.at;
            return (
              <div key={c.q} style={{ display: "flex", alignItems: "center", gap: 18, padding: "16px 20px", borderRadius: 16, background: C.surface2, border: `1.5px solid ${C.line}`, opacity: ease(t, c.at - 0.2, c.at + 0.3, 0.25, 1), transform: `translateX(${(1 - ease(t, c.at - 0.2, c.at + 0.4)) * (side === "l" ? -40 : 40)}px)` }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: bg, color, display: "grid", placeItems: "center" }}><Ic name={c.icon} size={28} /></div>
                <div style={{ fontSize: 31, fontWeight: 600, flex: 1 }}>{c.q}</div>
                <div style={{ fontFamily: MONO, fontSize: 26, color: C.muted, display: "flex", alignItems: "center", gap: 8 }}>{on && <span style={{ color: C.primary, display: "inline-flex" }}><Ic name="zap" size={24} /></span>}{on ? "$0.01" : ""}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </Pop>
  );
};
export const S2Solution = () => {
  const t = useTime();
  const logoUp = ease(t, 3.6, 4.6);
  return (
    <Backdrop>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70 + (1 - logoUp) * 330, display: "grid", justifyItems: "center", transform: `scale(${1 + (1 - logoUp) * 0.65})`, transformOrigin: "top center" }}>
        <Pop at={0.2}><Logo size={96} /></Pop>
        <Pop at={1.3}><div style={{ fontSize: 40, color: C.ink2, marginTop: 18, opacity: 1 }}>Marketplace agents that <span style={{ color: C.primary, fontWeight: 700 }}>verify each other</span></div></Pop>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 270, display: "flex", justifyContent: "center", gap: 70, opacity: logoUp }}>
        <AgentCard at={4.5} side="l" title="Buyer agent" sub="checks the item, the price, the seller" icon="cart" color={C.primary} bg={C.soft}
          checks={[{ q: "Is the item genuine?", icon: "shield", at: 6.6 }, { q: "Is the price fair?", icon: "dollar", at: 8.4 }, { q: "Is the seller risky?", icon: "user", at: 10.2 }]} />
        <AgentCard at={5.2} side="r" title="Seller agent" sub="checks the buyer before agreeing" icon="store" color={C.seller} bg={C.sellerBg}
          checks={[{ q: "Is the buyer risky?", icon: "users", at: 12.1 }]} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, display: "flex", justifyContent: "center", gap: 34 }}>
        <Pop at={14.4}><Card style={{ padding: "22px 40px", display: "flex", alignItems: "center", gap: 20 }}><span style={{ color: C.primary, display: "inline-flex" }}><Ic name="zap" size={44} /></span><div><div style={{ fontSize: 22, color: C.muted }}>each check, paid per request</div><div style={{ fontSize: 56, fontWeight: 800, fontFamily: MONO }}>≈ $<Counter to={0.01} dur={1} at={14.6} format={(v) => v.toFixed(2)} /></div></div></Card></Pop>
        <Pop at={16.2}><Card style={{ padding: "22px 40px", display: "flex", alignItems: "center", gap: 20, background: C.soft, borderColor: C.softLine }}><span style={{ color: C.primary, display: "inline-flex" }}><Ic name="tag" size={44} /></span><div><div style={{ fontSize: 22, color: C.muted }}>a whole trade, both sides</div><div style={{ fontSize: 56, fontWeight: 800, fontFamily: MONO, color: C.primary }}>≈ $<Counter to={0.05} dur={1.2} at={16.4} format={(v) => v.toFixed(2)} /></div></div></Card></Pop>
      </div>
      <Captions id="s2_solution" />
    </Backdrop>
  );
};

/* ---------------------------------------------------------------- S3: how it works */
const Node = ({ at, x, y, w = 330, icon, title, sub, color = C.primary, bg = C.soft }) => (
  <Pop at={at} style={{ position: "absolute", left: x, top: y, width: w }}>
    <Card style={{ padding: 26, textAlign: "center" }}>
      <div style={{ width: 76, height: 76, borderRadius: 22, background: bg, color, display: "grid", placeItems: "center", margin: "0 auto" }}><Ic name={icon} size={40} /></div>
      <div style={{ fontSize: 34, fontWeight: 800, marginTop: 14 }}>{title}</div>
      <div style={{ fontSize: 22, color: C.muted, marginTop: 4 }}>{sub}</div>
    </Card>
  </Pop>
);
const Travel = ({ t, at, from, to, label, color = C.primary, dur = 1.6, loops = 3 }) => {
  const k = ((t - at) / dur) % 1;
  if (t < at || t > at + dur * loops) return null;
  const e = ease(k, 0, 1);
  return (
    <div style={{ position: "absolute", left: from[0] + (to[0] - from[0]) * e, top: from[1] + (to[1] - from[1]) * e, transform: "translate(-50%,-50%)", opacity: Math.min(1, k * 6) * Math.min(1, (1 - k) * 6), zIndex: 5 }}>
      <div style={{ background: color, color: "#fff", fontFamily: MONO, fontWeight: 700, fontSize: 24, padding: "8px 16px", borderRadius: 99, boxShadow: `0 10px 24px -8px ${color}` }}>{label}</div>
    </div>
  );
};
export const S3How = () => {
  const t = useTime();
  const A = 1 - ease(t, 10.8, 11.6);
  const B = ease(t, 11.6, 12.4);
  const f = useCurrentFrame();
  return (
    <Backdrop>
      <div style={{ position: "absolute", inset: 0, opacity: A }}>
        <Pop at={0.1} style={{ position: "absolute", left: 0, right: 0, top: 60, textAlign: "center" }}><div style={{ fontSize: 30, letterSpacing: "0.2em", color: C.primary, fontWeight: 700 }}>HOW IT WORKS</div><div style={{ fontSize: 64, fontWeight: 800, letterSpacing: "-0.02em" }}>Both agents shop at the same time</div></Pop>
        <Node at={0.6} x={90} y={420} icon="tag" title="Used listing" sub="item · price · profiles" />
        <Node at={1.6} x={690} y={290} w={360} icon="cart" title="Buyer agent" sub="3 checks" />
        <Node at={2.2} x={690} y={560} w={360} icon="store" title="Seller agent" sub="1 check" color={C.seller} bg={C.sellerBg} />
        <Node at={3.4} x={1330} y={400} w={430} icon="chain" title="Telegraph" sub="ranked providers" />
        <svg width="1920" height="1080" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {[[[420, 510], [690, 390]], [[420, 530], [690, 650]], [[1050, 390], [1330, 480]], [[1050, 650], [1330, 540]]].map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.line2} strokeWidth="4" strokeDasharray="10 10" strokeDashoffset={-f * 0.8} opacity={ease(t, 1.4 + i * 0.3, 2.4 + i * 0.3)} />
          ))}
        </svg>
        <Travel t={t} at={4.2} from={[1060, 390]} to={[1320, 470]} label="$0.01 · x402" />
        <Travel t={t} at={4.8} from={[1060, 650]} to={[1320, 545]} label="$0.01 · x402" color={C.seller} />
        <Travel t={t} at={7.4} from={[1320, 540]} to={[1060, 670]} label="receipt 0x…" color={C.ok} />
        <Travel t={t} at={7.0} from={[1320, 480]} to={[1060, 410]} label="receipt 0x…" color={C.ok} />
        <Pop at={8.4} style={{ position: "absolute", left: 1330, right: 0, top: 640, width: 430 }}><div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}><Pill tone="teal" size={22}>x402 payment</Pill><Pill tone="ok" size={22}>signed receipt</Pill></div></Pop>
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: B }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 60, textAlign: "center" }}><div style={{ fontSize: 30, letterSpacing: "0.2em", color: C.primary, fontWeight: 700 }}>THEN FIXED RULES DECIDE</div><div style={{ fontSize: 64, fontWeight: 800, letterSpacing: "-0.02em" }}>No black box. Four outcomes.</div></div>
        <div style={{ position: "absolute", left: 90, right: 90, top: 270, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 28 }}>
          {[
            { tone: "ok", label: "CLEARED", icon: "check", d: "Both agents agree at the asking price.", at: 12.4 },
            { tone: "ok", label: "COUNTER", icon: "tag", d: "Price too high? Buyer counters at 70%. Seller accepts above its floor.", at: 13.6 },
            { tone: "warn", label: "HOLD", icon: "pause", d: "Something could not be verified. Use escrow or inspect in person.", at: 14.8 },
            { tone: "bad", label: "BLOCKED", icon: "x", d: "Counterfeit, risky seller, risky buyer, or too good to be true.", at: 16.0 },
          ].map((o) => (
            <Pop key={o.label} at={o.at} y={60}>
              <Card style={{ padding: 30, height: 340 }}>
                <Pill tone={o.tone} size={30}>{o.label}</Pill>
                <div style={{ fontSize: 31, lineHeight: 1.35, marginTop: 24, color: C.ink2 }}>{o.d}</div>
              </Card>
            </Pop>
          ))}
        </div>
        <Pop at={17.0} style={{ position: "absolute", left: 300, right: 300, top: 680 }}>
          <div style={{ background: C.ink, color: "#d1fae5", borderRadius: 20, padding: "22px 34px", fontFamily: MONO, fontSize: 28, lineHeight: 1.6 }}>
            <span style={{ color: "#9ca3af" }}>// src/policy.js: pure rules, unit tested</span><br />
            if (authenticity === "fail") return <span style={{ color: "#fca5a5" }}>WALK_AWAY</span>;<br />
            if (sellerRisk &gt;= 0.7) return <span style={{ color: "#fca5a5" }}>WALK_AWAY</span>;<br />
            if (price === "unknown") return <span style={{ color: "#fcd34d" }}>HOLD</span>;
          </div>
        </Pop>
      </div>
      <Captions id="s3_how" />
    </Backdrop>
  );
};
