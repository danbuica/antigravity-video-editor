import React from "react";
import type { Shot, VisualProps } from "../ShortV2";
import { ExampleVisual, exampleShots } from "./example";

export type ShortModule = {
  shots: (variant?: "yt" | "ig") => Shot[];
  Visual: React.FC<VisualProps>;
};

export type TopCompProps = {
  t: number;
  segFrom: number;
  project: string;
  words: { w: string; start: number; end: number; src_i: number }[];
  variant?: "yt" | "ig";
};

/**
 * CUSTOMIZE:
 * Register per-short `ShortV2` modules here (`content: "<key>"` in `projects/<name>/shorts/<id>.json`).
 */
export const CONTENT: Record<string, ShortModule> = {
  example: { shots: exampleShots, Visual: ExampleVisual },
};

/**
 * Optional custom top-panel components for classic 2-panel `Short` (`topComp: "<key>"`).
 */
export const SHORT_TOP_COMPS: Record<string, React.FC<TopCompProps>> = {};
