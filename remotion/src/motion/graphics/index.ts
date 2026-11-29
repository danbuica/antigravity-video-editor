import React from "react";
import { MotionItem } from "../types";
import { CalloutSample } from "./CalloutSample";
import { SceneHeadlineSample } from "./SceneHeadlineSample";

/**
 * CUSTOMIZE (`setup-editor`):
 * Motion graphics registry (`motion.json` item `type` -> Remotion component).
 *
 * Ships with two minimal starter components so `projects/example` renders out of the box.
 * During `setup-editor`, build your custom graphic components in this folder, register them here,
 * and document their schema + usage rules in `.agents/skills/motion/SKILL.md`.
 */
export const GRAPHICS: Record<string, React.FC<{ item: MotionItem }>> = {
  callout: CalloutSample,
  "scene-headline": SceneHeadlineSample,
};
