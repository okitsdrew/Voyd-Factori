import type { Pen } from './Pen';

export interface LookInfo {
  /** Seconds, for gentle movement. */
  time: number;
  working: boolean;
  /** How far through the current craft, from 0 to 1. */
  progress: number;
  /** Ways an Apprentice reaches, as turns from up. */
  reach: readonly (0 | 1 | 2 | 3)[];
}

const STONE = '#6a6570';
const DARK = '#1d1519';

/** Code-drawn stand-ins until real art exists. A kind that isn't listed gets its flat colour. */
export const LOOKS: Record<string, (pen: Pen, info: LookInfo) => void> = {
  copperGate: (pen, { time }) => {
    pen.rect(0.1, 0.1, 0.8, 0.8, STONE).rect(0.18, 0.18, 0.64, 0.64, '#4d4954');
    pen.circle(0.5, 0.5, 0.28, DARK);
    pen.circle(0.5, 0.5, 0.21 + 0.02 * Math.sin(time * 2), '#d98a52').circle(0.5, 0.5, 0.12, '#f4c67e');
  },
  apprentice: (pen, { time, reach }) => {
    const bob = reach.length > 0 ? 0.03 * Math.sin(time * 6.3) : 0;
    for (const turn of reach) pen.turned(turn).line(0.5, 0.45, 0.5, 0.06 + bob, 0.09, '#8f6fc4');
    pen.circle(0.5, 0.6, 0.27, '#6b4fa0').circle(0.5, 0.42 + bob, 0.23, '#8f6fc4').circle(0.5, 0.45 + bob, 0.15, '#f1cfa6');
    pen.rect(0.43, 0.42 + bob, 0.04, 0.06, DARK).rect(0.53, 0.42 + bob, 0.04, 0.06, DARK);
  },
  forge: (pen, { time, working, progress }) => {
    pen.rect(0.1, 0.1, 0.8, 0.8, '#7d5a50').rect(0.16, 0.16, 0.68, 0.68, '#5b4039');
    pen.rect(0.28, 0.34, 0.44, 0.36, DARK);
    if (!working) return;
    const flicker = 0.04 * Math.sin(time * 17);
    pen.triangle([0.32, 0.7, 0.68, 0.7, 0.5, 0.38 + flicker], '#ef8a3c').triangle([0.41, 0.7, 0.59, 0.7, 0.5, 0.52 - flicker], '#ffd97a');
    pen.rect(0.28, 0.75, 0.44 * progress, 0.05, '#f4c67e');
  },
  vault: (pen) => {
    pen.rect(0.1, 0.1, 0.8, 0.8, '#a8833f').rect(0.17, 0.17, 0.66, 0.66, '#7d5f2b');
    pen.circle(0.5, 0.5, 0.2, '#d4a95a').circle(0.5, 0.5, 0.12, '#7d5f2b');
    pen.rect(0.47, 0.26, 0.06, 0.48, '#f0d49a').rect(0.26, 0.47, 0.48, 0.06, '#f0d49a');
  },
};
