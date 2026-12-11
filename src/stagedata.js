// The market ruin layout as data. Source of truth: stage/market.blend (edited in Blender, exported by tools/stage_export.py to src/stage/market.json).
// Vite inlines the JSON into the build, so there is no fetch and the single-file build keeps working.
import MARKET_JSON from './stage/market.json';
import { deriveMarket } from './stagerules.js';
export const MARKET = deriveMarket(MARKET_JSON);
