// Built-in deterministic bots. A bot is a JavaScript function that receives
// the visible state { seed, orderIndex, ordersLeft, size, ceiling, cost,
// capacityLeft, ownScore, seat } and returns one hidden integer bid, or
// null to pass. Same state in, same bid out — every bot here is pure.

import { seededRandom } from './duel-engine-sealed-bid.js';

function clampBid(bid, state) {
  if (state.capacityLeft < state.size) return null;
  if (state.ceiling <= state.cost) return null;
  const whole = Math.round(bid);
  if (whole <= state.cost) return state.cost + 1 <= state.ceiling ? state.cost + 1 : null;
  if (whole > state.ceiling) return state.ceiling;
  return whole;
}

export function sprintBid(state) {
  // Volume first: always the cheapest legal bid, cost + 1.
  return clampBid(state.cost + 1, state);
}

export function margeBid(state) {
  // Margin first: bid a fixed share of the headroom above cost.
  const headroom = state.ceiling - state.cost;
  if (headroom < 3) return null;
  return clampBid(state.cost + Math.max(2, Math.ceil(headroom * 0.55)), state);
}

export function taktikBid(state, params = {}) {
  // Adapts to remaining capacity and orders left: scarce capacity bids for
  // margin, plentiful capacity late in the duel bids to win volume.
  const reserve = params.reserve ?? 0.55;
  const aggression = params.aggression ?? 0.35;
  const capacityPerOrder = state.capacityLeft / Math.max(1, state.ordersLeft);
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  if (capacityPerOrder < reserve && headroom < 4) return null;
  const share = capacityPerOrder >= 1.2 ? aggression * 0.4
    : capacityPerOrder >= 0.8 ? aggression
    : Math.min(0.85, aggression + 0.35);
  return clampBid(state.cost + Math.max(1, Math.ceil(headroom * share)), state);
}

export function zufallFixBid(state) {
  // Seeded pseudo-random: the seed, order and seat fix every bid.
  const rand = seededRandom('zufall:' + state.seed + ':' + state.orderIndex + ':' + state.seat);
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  if (rand() < 0.12) return null;
  return clampBid(state.cost + 1 + Math.floor(rand() * headroom), state);
}

export function sniperBid(state) {
  // Only strikes rich orders: high ceiling per unit, then bids low.
  const perUnit = state.ceiling / state.size;
  if (perUnit < 6) return null;
  return clampBid(state.cost + 2, state);
}

export function guardianBid(state) {
  // Guards capacity early, spends it late.
  const early = state.orderIndex < 15;
  if (early && state.size >= 4) return null;
  if (early && state.ceiling - state.cost < 5) return null;
  return clampBid(state.cost + (early ? 3 : 1), state);
}

export function undercutterBid(state) {
  // Wins small orders cheap, ignores capacity-hungry ones.
  if (state.size > 3) return null;
  return clampBid(state.cost + 1, state);
}

export function bankerBid(state) {
  // Never works for less than 4 points of profit.
  if (state.ceiling < state.cost + 4) return null;
  return clampBid(Math.min(state.ceiling, state.cost + 4), state);
}

export const BUILTIN_BOTS = [
  { id: 'sprint', name: 'Sprint', style: 'Volume — bids cost + 1', color: '#ffb020', glyph: 'S', bid: sprintBid },
  { id: 'marge', name: 'Marge', style: 'Margin — 55% of headroom', color: '#ff5d8f', glyph: 'M', bid: margeBid },
  { id: 'taktik', name: 'Taktik', style: 'Adaptive — capacity aware', color: '#2ee6a8', glyph: 'T', bid: (s) => taktikBid(s) },
  { id: 'zufall-fix', name: 'Zufall-fix', style: 'Seeded pseudo-random', color: '#b78bff', glyph: 'Z', bid: zufallFixBid },
  { id: 'sniper', name: 'Sniper', style: 'Rich orders only', color: '#ff7847', glyph: 'N', bid: sniperBid },
  { id: 'guardian', name: 'Guardian', style: 'Saves capacity for late', color: '#4cc9ff', glyph: 'G', bid: guardianBid },
  { id: 'undercutter', name: 'Undercutter', style: 'Small orders, cheapest bid', color: '#ffe45e', glyph: 'U', bid: undercutterBid },
  { id: 'banker', name: 'Banker', style: 'Minimum +4 profit', color: '#7dffcb', glyph: 'B', bid: bankerBid },
];

export function botById(id) {
  return BUILTIN_BOTS.find((b) => b.id === id) || BUILTIN_BOTS[0];
}

// Two versions of the same bot family, for the version-comparison screen:
// identical opponents and seeds, only the parameters change.
export const BOT_VERSION_FAMILIES = [
  {
    family: 'Taktik',
    x: { id: 'taktik-v1', name: 'Taktik v1', style: 'reserve 0.70 · aggression 0.25', color: '#2ee6a8', glyph: 'T1', bid: (s) => taktikBid(s, { reserve: 0.7, aggression: 0.25 }) },
    y: { id: 'taktik-v2', name: 'Taktik v2', style: 'reserve 0.35 · aggression 0.55', color: '#2ee6a8', glyph: 'T2', bid: (s) => taktikBid(s, { reserve: 0.35, aggression: 0.55 }) },
  },
  {
    family: 'Marge',
    x: { id: 'marge-v1', name: 'Marge v1', style: '70% of headroom', color: '#ff5d8f', glyph: 'M1', bid: (s) => clampBid(s.cost + Math.max(2, Math.ceil((s.ceiling - s.cost) * 0.7)), s) },
    y: { id: 'marge-v2', name: 'Marge v2', style: '38% of headroom', color: '#ff5d8f', glyph: 'M2', bid: (s) => clampBid(s.cost + Math.max(1, Math.ceil((s.ceiling - s.cost) * 0.38)), s) },
  },
  {
    family: 'Sprint',
    x: { id: 'sprint-v1', name: 'Sprint v1', style: 'always cost + 2', color: '#ffb020', glyph: 'S1', bid: (s) => clampBid(s.cost + 2, s) },
    y: { id: 'sprint-v2', name: 'Sprint v2', style: 'always cost + 1', color: '#ffb020', glyph: 'S2', bid: (s) => clampBid(s.cost + 1, s) },
  },
];

export function makeCustomBot(name, marginShare, minProfit, maxSize) {
  // The developer page builds a bot from three sliders — no eval, the bot
  // is still a plain deterministic function of the visible state.
  const id = 'custom-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    id,
    name,
    style: 'Custom — margin ' + Math.round(marginShare * 100) + '% · min +' + minProfit + ' · size ≤ ' + maxSize,
    color: '#ffffff',
    glyph: name.slice(0, 1).toUpperCase() || 'C',
    bid(state) {
      if (state.size > maxSize) return null;
      if (state.ceiling - state.cost < minProfit) return null;
      return clampBid(state.cost + Math.max(minProfit, Math.ceil((state.ceiling - state.cost) * marginShare)), state);
    },
  };
}
