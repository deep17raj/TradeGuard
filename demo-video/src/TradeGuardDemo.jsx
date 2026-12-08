import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import durations from "../public/audio/durations.json";
import { FPS } from "./theme.js";
import { OV } from "./ui.jsx";
import { S1Problem, S2Solution, S3How } from "./scenes1.jsx";
import { S4Scam, S5Counter, S6Seller, S7Proof, S8Honest, S9Try } from "./scenes2.jsx";

export const SCENES = [
  { id: "s1_problem", Comp: S1Problem },
  { id: "s2_solution", Comp: S2Solution },
  { id: "s3_how", Comp: S3How },
  { id: "s4_scam", Comp: S4Scam },
  { id: "s5_counter", Comp: S5Counter },
  { id: "s6_seller", Comp: S6Seller },
  { id: "s7_proof", Comp: S7Proof },
  { id: "s8_honest", Comp: S8Honest },
  { id: "s9_try", Comp: S9Try },
];

const PAD_S = 0.7; // breathing room after each scene's narration
export const sceneFrames = SCENES.map((s) => OV + Math.ceil((durations[s.id] + PAD_S) * FPS));
export const totalFrames = sceneFrames.reduce((a, b) => a + b, 0) - (SCENES.length - 1) * OV;
const starts = SCENES.reduce((acc, _, i) => { acc.push(i === 0 ? 0 : acc[i - 1] + sceneFrames[i - 1] - OV); return acc; }, []);

export const TradeGuardDemo = () => {
  const children = [];
  SCENES.forEach(({ id, Comp }, i) => {
    children.push(
      <TransitionSeries.Sequence key={id} durationInFrames={sceneFrames[i]}>
        <Comp />
      </TransitionSeries.Sequence>,
    );
    if (i < SCENES.length - 1) children.push(<TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={linearTiming({ durationInFrames: OV })} />);
  });
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <TransitionSeries>{children}</TransitionSeries>
      {SCENES.map(({ id }, i) => (
        <Sequence key={`a-${id}`} from={starts[i] + OV} durationInFrames={Math.ceil(durations[id] * FPS) + 2}>
          <Audio src={staticFile(`audio/${id}.wav`)} volume={1.25} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
