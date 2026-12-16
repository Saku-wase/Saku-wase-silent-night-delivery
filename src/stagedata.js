// The stage layouts as data. Source of truth: stage/<area>.blend (edited in Blender, exported by tools/stage_export.py to src/stage/<area>.json).
// Vite inlines the JSON into the build, so there is no fetch and the single-file build keeps working. One import line per area (tools/stage_check.mjs keeps them equal to tools/stage_areas.json).
import MARKET_JSON from './stage/market.json';
import LANE_JSON from './stage/lane.json';
import ALLEY_JSON from './stage/alley.json';
import ROAD_JSON from './stage/road.json';
import STATION_JSON from './stage/station.json';
import HOUSE_JSON from './stage/house.json';
import RULES from './stage/rules.json';
import { deriveMarket, deriveArea } from './stagerules.js';
import { deriveHouse } from './houserules.js';
export const MARKET = deriveMarket(MARKET_JSON);
export const LANE = deriveArea(LANE_JSON, RULES.lane);   // lane.js, clutter.js, exterior.js, main.js: props, lanterns, litter, wash lines, stranger, passer-by, stash
export const ALLEY = deriveArea(ALLEY_JSON, RULES.alley);   // stage.js alleyN / alleyS (clusters, litter, lamps, laundry), tutorial.js (spots, constable, hide barrel)
export const ROADA = deriveArea(ROAD_JSON, RULES.road);   // stage.js road1 / road2 / road3 (props, lamps, festoon, dray anchor)
export const STATION = deriveArea(STATION_JSON, RULES.station);   // stage.js stn chunk (bench, churns, litter, luggage cluster, cart, the 3 lamps)
export const HOUSE = deriveHouse(HOUSE_JSON);   // level.js (furniture offsets, hides, lights, the stocking and the tree present), models.js (the placed GLBs), child.js through level.refs
export const AREAS = { market: MARKET, lane: LANE, alley: ALLEY, road: ROADA, station: STATION };
