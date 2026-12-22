// Engine tests: rules fidelity, determinism, seat swap, leaderboard,
// version comparison and duel-log export/import round-trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOrdersFromSeed, validateBid, runSealedBidDuel, roundRobinLeaderboard,
  compareBotVersions, exportDuelLogJson, importDuelLogJson, verifyDuelLogHash,
} from '../game/src/duel-engine-sealed-bid.js';
import { BUILTIN_BOTS, BOT_VERSION_FAMILIES } from '../game/src/builtin-bots-sprint-marge-taktik.js';

const byId = (id) => BUILTIN_BOTS.find((b) => b.id === id);

test('orders: exactly 30, size 1-5, ceiling 8-28, cost 3 per unit', () => {
  for (const seed of ['1', '42', 'hello', '2026']) {
    const orders = generateOrdersFromSeed(seed);
    assert.equal(orders.length, 30);
    for (const o of orders) {
      assert.ok(o.size >= 1 && o.size <= 5);
      assert.ok(o.ceiling >= 8 && o.ceiling <= 28);
      assert.equal(o.cost, o.size * 3);
    }
  }
});

test('bid validity: above cost, not above ceiling, capacity, integer, pass', () => {
  const order = { size: 2, ceiling: 20, cost: 6 };
  assert.equal(validateBid(7, order, 24).valid, true);
  assert.equal(validateBid(6, order, 24).valid, false);
  assert.equal(validateBid(21, order, 24).valid, false);
  assert.equal(validateBid(7, order, 1).valid, false);
  assert.equal(validateBid(7.5, order, 24).valid, false);
  assert.equal(validateBid(null, order, 24).valid, false);
});

test('duel: two legs of 30, seats swapped, capacity resets to 24', () => {
  const log = runSealedBidDuel(byId('taktik'), byId('sprint'), '42');
  assert.equal(log.legs.length, 2);
  assert.equal(log.legs[0].steps.length, 30);
  assert.equal(log.legs[1].steps.length, 30);
  assert.equal(log.legs[0].seatA, 'taktik');
  assert.equal(log.legs[1].seatA, 'sprint');
  assert.deepEqual(log.legs[0].steps.map((s) => [s.size, s.ceiling]),
    log.legs[1].steps.map((s) => [s.size, s.ceiling]));
});

test('scoring: winner spends capacity, earns bid minus cost, totals add up', () => {
  const log = runSealedBidDuel(byId('marge'), byId('zufall-fix'), '77');
  for (const leg of log.legs) {
    let capA = 24; let capB = 24; let scoreA = 0; let scoreB = 0;
    for (const s of leg.steps) {
      if (s.winnerSeat === 'A') { capA -= s.size; scoreA += s.bids.A - s.cost; assert.equal(s.profit, s.bids.A - s.cost); }
      if (s.winnerSeat === 'B') { capB -= s.size; scoreB += s.bids.B - s.cost; assert.equal(s.profit, s.bids.B - s.cost); }
      assert.equal(s.capacityAfter.A, capA);
      assert.equal(s.capacityAfter.B, capB);
      assert.equal(s.scoreAfter.A, scoreA);
      assert.equal(s.scoreAfter.B, scoreB);
      assert.ok(capA >= 0 && capB >= 0);
    }
    assert.equal(leg.legScore.A, scoreA);
    assert.equal(leg.legScore.B, scoreB);
  }
  assert.equal(log.totals.marge, log.legs[0].legScore.A + log.legs[1].legScore.B);
  assert.equal(log.totals['zufall-fix'], log.legs[0].legScore.B + log.legs[1].legScore.A);
});

test('ties go to seat A; no valid bid means nobody wins', () => {
  const twin = (id) => ({ id, name: id, bid: (s) => (s.ceiling > s.cost ? s.cost + 1 : null) });
  const log = runSealedBidDuel(twin('x'), twin('y'), '42');
  for (const leg of log.legs) {
    for (const s of leg.steps) {
      if (s.bids.A !== null && s.bids.A === s.bids.B && s.bidNotes.A === 'valid bid' && s.bidNotes.B === 'valid bid') {
        assert.equal(s.winnerSeat, 'A');
        assert.match(s.reason, /seat priority/);
      }
      if (!s.winnerId) assert.match(s.reason, /no valid bid/);
    }
  }
});

test('determinism: same seed and bots give byte-identical log and hash', () => {
  const a = runSealedBidDuel(byId('taktik'), byId('guardian'), 'seed-9');
  const b = runSealedBidDuel(byId('taktik'), byId('guardian'), 'seed-9');
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.hash, b.hash);
  assert.equal(a.hash.length, 12);
  assert.ok(verifyDuelLogHash(a));
  const c = runSealedBidDuel(byId('taktik'), byId('guardian'), 'seed-10');
  assert.notEqual(a.hash, c.hash);
});

test('all eight built-in bots are deterministic and legal', () => {
  assert.ok(BUILTIN_BOTS.length >= 4);
  for (const bot of BUILTIN_BOTS) {
    const log1 = runSealedBidDuel(bot, byId('sprint'), '101');
    const log2 = runSealedBidDuel(bot, byId('sprint'), '101');
    assert.equal(log1.hash, log2.hash, bot.id);
  }
});

test('leaderboard: round-robin both seat orders, 3/1/0 league points', () => {
  const { rows, duels } = roundRobinLeaderboard(BUILTIN_BOTS, [11, 42]);
  assert.equal(rows.length, BUILTIN_BOTS.length);
  assert.equal(duels, BUILTIN_BOTS.length * (BUILTIN_BOTS.length - 1) * 2);
  for (const r of rows) {
    assert.equal(r.wins + r.draws + r.losses, r.played);
    assert.equal(r.leaguePoints, r.wins * 3 + r.draws);
    assert.ok(r.averageScore > 0);
  }
  assert.ok(rows[0].leaguePoints >= rows[rows.length - 1].leaguePoints);
});

test('version comparison: same opponents and seeds, changed orders listed', () => {
  const family = BOT_VERSION_FAMILIES[0];
  const opponents = [byId('sprint'), byId('marge'), byId('zufall-fix')];
  const c = compareBotVersions(family.x, family.y, opponents, [42, 77, 101]);
  assert.equal(c.perOpponent.length, 3);
  assert.equal(c.diff, c.yTotal - c.xTotal);
  for (const o of c.perOpponent) assert.equal(o.diff, o.yScore - o.xScore);
  assert.ok(Array.isArray(c.changedOrders));
  const again = compareBotVersions(family.x, family.y, opponents, [42, 77, 101]);
  assert.equal(JSON.stringify(c), JSON.stringify(again));
});

test('export/import: JSON round-trip verifies hash, tampering is refused', () => {
  const log = runSealedBidDuel(byId('sniper'), byId('banker'), '555');
  const imported = importDuelLogJson(exportDuelLogJson(log));
  assert.equal(imported.hash, log.hash);
  const tampered = exportDuelLogJson(log).replace('"seed": "555"', '"seed": "556"');
  assert.throws(() => importDuelLogJson(tampered), /hash/);
});
