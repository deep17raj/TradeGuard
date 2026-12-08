import React from "react";
import { Composition } from "remotion";
import { TradeGuardDemo, totalFrames } from "./TradeGuardDemo.jsx";
import { FPS, H, W } from "./theme.js";

export const Root = () => <Composition id="TradeGuardDemo" component={TradeGuardDemo} durationInFrames={totalFrames} fps={FPS} width={W} height={H} />;
