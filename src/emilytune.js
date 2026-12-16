// Emily phase 1: difficulty numbers and the pure decisions built on them.
// No imports, so node tests can load it directly (tests/emily_hearing_test.mjs).

// Phase-1 difficulty tuning (playtest: change one number at a time).
// Intent: she looks smart but reacts a little slower and a little less accurately than the player.
// One mistake should not catch you; two stacked mistakes can; the reason is always readable.
// Exception: hiding where she clearly saw you hide is fatal once she opens it — no escape grace.
export const EMILY_TUNE = {
  // sight: seconds of clear view to fill the gauge, by distance band
  fillNear: 0.6, fillMid: 1.0, fillFar: 1.4, nearDist: 1.4, midDist: 3,
  gaugeDecay: 0.5,          // gauge lost per second unseen
  glimpseGauge: 0.35,       // below this she only turns towards you, never pursues
  clearGauge: 0.55,         // at/above this she remembers the spot and walks to it when she loses you
  lookAround: 2.5,          // seconds looking around at a remembered sound / last-seen spot
  // hearing: effective loudness v = loud * (other floor ? otherFloorMul : 1) / (1 + dist * distFalloff)
  distFalloff: 0.45, otherFloorMul: 0.45,
  wakeNoise: 1,             // accumulated noise that gets her up (unchanged from before)
  faceSoundV: 0.03,         // a sound this clear turns her head (lying: a stir/roll towards it)
  investigateV: 0.08,       // run / bells / creak this clear sends her to the sound's nearest waypoint (run ~6.7 m, bells ~7.5 m, creak ~10 m on her floor)
  walkFaceV: 0.045,         // ordinary walking this clear turns her head (~2.7 m)...
  walkRepeatCount: 5,       // ...and this many such steps around one spot within walkRepeatWindow sends her to look
  walkRepeatWindow: 5, walkRepeatRadius: 2,   // radius is around the FIRST step of the streak: walking past her only turns her head
  crouchFaceDist: 1.2,      // crouch-walking is safe unless this close (then she only turns)
  listenPause: 0.7,         // how long she stops to listen before resuming what she was doing
  // witnessed hiding
  witnessFovMul: 0.6,       // entering a hide spot must be well inside her view, not a peripheral glimpse
  witnessGauge: 0.2,        // ...and she must already be noticing you (or have seen you last frame)
  openPause: 1.0,           // she stands in front of the hide spot this long before opening it
  hideCooldown: 20,         // the same hide spot is not rechecked for this long
  reactCooldown: 4,         // minimum seconds between her spoken reactions of the same kind
};
export function fillTimeFor(dist) {
  return dist < EMILY_TUNE.nearDist ? EMILY_TUNE.fillNear : dist < EMILY_TUNE.midDist ? EMILY_TUNE.fillMid : EMILY_TUNE.fillFar;
}
// Pure hearing decision for when she is up: 'ignore' | 'face' | 'investigate'.
// streak = how many recent nearby walking steps (including this one) she has registered.
export function hearingDecision(kind, v, dist, streak) {
  const T = EMILY_TUNE;
  if (kind === 'crouch') return dist < T.crouchFaceDist ? 'face' : 'ignore';
  if (kind === 'run' || kind === 'bells' || kind === 'creak') {
    if (v >= T.investigateV) return 'investigate';
    return v >= T.faceSoundV ? 'face' : 'ignore';
  }
  // walk / stair / anything else quiet: face it, investigate only if it keeps happening nearby
  if (v < T.walkFaceV) return 'ignore';
  return streak >= T.walkRepeatCount ? 'investigate' : 'face';
}
