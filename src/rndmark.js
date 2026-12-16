// K measurement for the slotted random-stream regions (detail_loop/rndk_measure.cjs). Under ?rndk, mb('id') / me('id') record the draws of the two seeded
// streams (textures.js rnd() and snow.js's LCG) between a begin and an end mark; otherwise they do nothing. The legacy code has them around every future slot.
import { rndCalls } from './textures.js';
import { snowCalls } from './snow.js';
export const rndkOn = typeof window !== 'undefined' && /[?&]rndk/.test(window.location.search);
if (rndkOn) window.__rndMarks = [];
export const mb = (id) => { if (rndkOn) window.__rndMarks.push(['b', id, rndCalls(), snowCalls()]); };
export const me = (id) => { if (rndkOn) window.__rndMarks.push(['e', id, rndCalls(), snowCalls()]); };
