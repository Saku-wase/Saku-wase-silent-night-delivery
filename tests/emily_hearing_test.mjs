// Pure-logic checks for Emily phase 1 (src/emilytune.js): hearing decisions and sight fill times.
// Run: npm run test:emily
import { EMILY_TUNE as T, hearingDecision, fillTimeFor } from '../src/emilytune.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) fails++; };
// loudness as hear() computes it, same floor
const v = (loud, d) => loud / (1 + d * T.distFalloff);
// the largest distance at which a sound of this loudness still reaches threshold th
const reach = (loud, th) => (loud / th - 1) / T.distFalloff;

// crouching
ok(hearingDecision('crouch', v(0.02, 0.5), 0.5, 1) === 'face', 'crouch right beside her: she only turns');
ok(hearingDecision('crouch', v(0.02, 2), 2, 9) === 'ignore', 'crouch at 2 m: ignored, however long');

// walking: one step turns her head, only a streak around one spot sends her
ok(hearingDecision('walk', v(0.1, 2), 2, 1) === 'face', 'one walking step at 2 m: she turns');
ok(hearingDecision('walk', v(0.1, 2), 2, T.walkRepeatCount - 1) === 'face', 'short walking streak: still only turns');
ok(hearingDecision('walk', v(0.1, 2), 2, T.walkRepeatCount) === 'investigate', `${T.walkRepeatCount} steps around one spot: she comes to look`);
ok(hearingDecision('walk', v(0.1, 4), 4, 9) === 'ignore', 'walking at 4 m: ignored');
ok(reach(0.1, T.walkFaceV) < 3, `walking is noticed only within ${reach(0.1, T.walkFaceV).toFixed(1)} m (< 3 m)`);

// running, bells and creaks
ok(hearingDecision('run', v(0.32, 3), 3, 1) === 'investigate', 'running at 3 m: she investigates');
ok(hearingDecision('run', v(0.32, 9), 9, 1) !== 'investigate', 'running at 9 m: not sent to investigate');
ok(reach(0.32, T.investigateV) < 8, `running sends her only within ${reach(0.32, T.investigateV).toFixed(1)} m (< 8 m)`);
ok(hearingDecision('bells', v(0.35, 5), 5, 1) === 'investigate', 'bells at 5 m: she investigates');
ok(hearingDecision('creak', v(0.5, 6), 6, 1) === 'investigate', 'creaking board at 6 m: she investigates');
ok(hearingDecision('creak', v(0.3 * 0.45, 8), 8, 1) !== 'investigate', 'quiet creak on the other floor at 8 m: not investigated');

// sight
ok(fillTimeFor(1) === T.fillNear && fillTimeFor(2) === T.fillMid && fillTimeFor(5) === T.fillFar, 'fill time by distance band');
ok(T.fillNear < T.fillMid && T.fillMid < T.fillFar, 'closer is faster');

console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
