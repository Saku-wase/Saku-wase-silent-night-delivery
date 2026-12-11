// The stage layouts as data. Source of truth: stage/<area>.blend (edited in Blender, exported by tools/stage_export.py to src/stage/<area>.json).
// Vite inlines the JSON into the build, so there is no fetch and the single-file build keeps working. One import line per area (tools/stage_check.mjs keeps them equal to tools/stage_areas.json).
import MARKET_JSON from './stage/market.json';
import { deriveMarket } from './stagerules.js';
export const MARKET = deriveMarket(MARKET_JSON);
export const AREAS = { market: MARKET };
