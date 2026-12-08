import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, MONO } from "./theme.js";
import script from "../script.json";
import timings from "../public/audio/timings.json";

/** Frames at the start of every scene that overlap the previous scene's fade. */
export const OV = 10;

/** Seconds since this scene's narration began (narration starts OV frames into the scene). */
export const useTime = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (f - OV) / fps;
};

export const useSp = (startS, cfg = {}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - OV - Math.round(startS * fps), fps, config: { damping: cfg.damping ?? 16, stiffness: cfg.stiffness ?? 120, mass: cfg.mass ?? 0.8 } });
};

export const ease = (t, a, b, from = 0, to = 1) =>
  interpolate(t, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.2, 0.8, 0.2, 1) });

/** Springs in at `at` seconds. */
export const Pop = ({ at = 0, y = 28, scale = 0.96, style, extraOpacity = 1, children }) => {
  const s = useSp(at);
  return <div style={{ ...style, opacity: Math.min(1, Math.max(0, s) * 1.5) * extraOpacity, transform: `translateY(${(1 - s) * y}px) scale(${scale + (1 - scale) * s})` }}>{children}</div>;
};

const PATHS = {
  shield: '<path d="M12 3l8 3v6c0 4.4-3.4 8.2-8 9-4.6-.8-8-4.6-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  bag: '<path d="M7 7h10l-1 13H8z"/><path d="M9.5 7a2.5 2.5 0 015 0"/><path d="M10 13.5l1.5 1.5 3-3"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  dollar: '<path d="M12 2v20M17 6.5c-.9-1.4-2.7-2.2-5-2.2-2.9 0-5 1.4-5 3.6 0 5.2 10 2.7 10 7.9 0 2.2-2.2 3.7-5 3.7-2.5 0-4.4-.9-5.3-2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4-7 8-7s7 2.6 8 7"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.8 3.3-6 6.5-6s5.8 2.2 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M19 14.5c1.4.9 2.3 2.8 2.5 5.5"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  pause: '<path d="M9 7v10M15 7v10"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.2"/>',
  cart: '<path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6L5 3H2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9h18M10 20v-6h4v6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
  ext: '<path d="M7 17L17 7M9 7h8v8"/>',
  chain: '<rect x="3" y="7" width="8" height="10" rx="2"/><rect x="13" y="7" width="8" height="10" rx="2"/><path d="M11 12h2"/>',
  replay: '<path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  git: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M18 11.5c0 4-6 2-10.5 5"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 13h18M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 10l3 2-3 2M12 15h5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
};
export const Ic = ({ name, size = 28, color = "currentColor", stroke = 2 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} dangerouslySetInnerHTML={{ __html: PATHS[name] || "" }} />
);

const TONES = {
  ok: { bg: C.okBg, line: C.okLine, fg: C.ok, icon: "check" },
  warn: { bg: C.warnBg, line: C.warnLine, fg: C.warn, icon: "pause" },
  bad: { bg: C.badBg, line: C.badLine, fg: C.bad, icon: "x" },
  teal: { bg: C.soft, line: C.softLine, fg: C.primary, icon: null },
  unk: { bg: "#f3f4f6", line: C.line, fg: "#4b5563", icon: "alert" },
};
export const Pill = ({ tone = "ok", children, size = 30, icon = true }) => {
  const t = TONES[tone];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: size * 0.28, height: size * 1.9, padding: `0 ${size * 0.7}px`, borderRadius: 999, background: t.bg, border: `1.5px solid ${t.line}`, color: t.fg, fontWeight: 700, fontSize: size, letterSpacing: "0.03em", whiteSpace: "nowrap", fontFamily: FONT }}>
      {icon && t.icon && <Ic name={t.icon} size={size * 0.95} stroke={2.6} />}
      {children}
    </span>
  );
};

export const Card = ({ style, children }) => (
  <div style={{ background: C.card, border: `1.5px solid ${C.line}`, borderRadius: 26, boxShadow: "0 2px 4px rgba(16,24,40,.04), 0 18px 40px -24px rgba(16,24,40,.22)", ...style }}>{children}</div>
);

/** Soft app-style backdrop (light) or deep teal-ink backdrop (dark). */
export const Backdrop = ({ dark = false, children }) => {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 90) * 30;
  return (
    <AbsoluteFill style={{ background: dark ? C.deep : C.bg, fontFamily: FONT, color: dark ? "#fff" : C.ink, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", left: -300 + drift, top: -450, background: `radial-gradient(closest-side, ${dark ? "rgba(15,118,110,.38)" : "rgba(15,118,110,.14)"}, transparent)` }} />
      <div style={{ position: "absolute", width: 900, height: 900, borderRadius: "50%", right: -250 - drift, bottom: -420, background: `radial-gradient(closest-side, ${dark ? "rgba(180,35,24,.22)" : "rgba(154,52,18,.09)"}, transparent)` }} />
      <div style={{ position: "absolute", inset: 0, backgroundImage: `radial-gradient(${dark ? "rgba(255,255,255,.07)" : "rgba(17,24,39,.07)"} 1.4px, transparent 1.4px)`, backgroundSize: "44px 44px" }} />
      {children}
    </AbsoluteFill>
  );
};

/** Narration captions, from the same script the voice was generated from. */
export const Captions = ({ id, dark = false }) => {
  const t = useTime();
  const lines = script.scenes.find((s) => s.id === id).lines;
  const marks = timings[id].lines;
  const i = marks.findIndex((m) => t >= m.start - 0.05 && t <= m.end + 0.25);
  if (i < 0) return null;
  const m = marks[i];
  const op = Math.min(ease(t, m.start - 0.05, m.start + 0.25), 1 - ease(t, m.end, m.end + 0.25));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", opacity: op, transform: `translateY(${(1 - op) * 10}px)`, zIndex: 50 }}>
      <div style={{ maxWidth: 1480, textAlign: "center", fontSize: 34, lineHeight: 1.35, fontWeight: 500, padding: "14px 30px", borderRadius: 18, background: dark ? "rgba(0,0,0,.55)" : "rgba(17,24,39,.86)", color: "#fff", backdropFilter: "blur(6px)" }}>{lines[i]}</div>
    </div>
  );
};

/** A browser window around real app footage. */
export const BrowserFrame = ({ src, startFrom = 0, rate = 1, style, delay = 0 }) => {
  const s = useSp(delay, { damping: 18 });
  return (
    <div style={{ ...style, opacity: Math.min(1, s * 1.6), transform: `translateY(${(1 - s) * 40}px) scale(${0.95 + 0.05 * s})` }}>
      <div style={{ borderRadius: 22, overflow: "hidden", border: `1.5px solid ${C.line2}`, background: "#fff", boxShadow: "0 40px 90px -40px rgba(16,24,40,.5)" }}>
        <div style={{ height: 52, background: "#f3f4f6", display: "flex", alignItems: "center", gap: 10, padding: "0 20px", borderBottom: `1px solid ${C.line}` }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
          <div style={{ marginLeft: 18, height: 30, borderRadius: 15, background: "#fff", border: `1px solid ${C.line}`, flex: 1, maxWidth: 520, display: "flex", alignItems: "center", padding: "0 16px", fontFamily: MONO, fontSize: 17, color: C.muted }}>localhost:8788 · TradeGuard</div>
        </div>
        <OffthreadVideo src={staticFile(src)} startFrom={Math.round(startFrom * 30)} playbackRate={rate} muted style={{ width: "100%", display: "block" }} />
      </div>
    </div>
  );
};

export const Logo = ({ size = 64, dark = false }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.28 }}>
    <div style={{ width: size, height: size, borderRadius: size * 0.26, background: C.primary, display: "grid", placeItems: "center", color: "#fff", boxShadow: "0 12px 30px -10px rgba(15,118,110,.7)" }}><Ic name="bag" size={size * 0.52} stroke={2.2} /></div>
    <div style={{ fontSize: size * 0.62, fontWeight: 800, letterSpacing: "-0.02em", color: dark ? "#fff" : C.ink }}>TradeGuard</div>
  </div>
);

export const Counter = ({ to, from = 0, at = 0, dur = 1.2, format = (v) => v.toFixed(0) }) => {
  const t = useTime();
  return <>{format(from + (to - from) * ease(t, at, at + dur))}</>;
};
