// BotArena duel engine: sealed-bid delivery orders, seat-swap replay,
// deterministic seeds and a short hash of every duel log.
// Rules: 30 orders, 1-5 capacity units each, price ceiling 8-28 points,
// each bot starts each playing with 24 capacity, cost is 3 points per unit,
// a hidden integer bid is valid only above cost and not above the ceiling,
// the lowest valid bid wins, seat A wins ties, seats swap for the replay.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const MIN_ORDER_SIZE = 1;
export const MAX_ORDER_SIZE = 5;
export const MIN_CEILING = 8;
export const MAX_CEILING = 28;

export function hashSeedString(text) {
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
}

export function seededRandom(seedText) {
  let a = hashSeedString(seedText) % 4294967296;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrdersFromSeed(seed) {
  const rand = seededRandom('botarena-orders:' + String(seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = MIN_ORDER_SIZE + Math.floor(rand() * (MAX_ORDER_SIZE - MIN_ORDER_SIZE + 1));
    const ceiling = MIN_CEILING + Math.floor(rand() * (MAX_CEILING - MIN_CEILING + 1));
    orders.push({ index: i, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

export function validateBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return { valid: false, reason: 'passed' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'bid is not a whole number' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity left' };
  if (bid <= order.cost) return { valid: false, reason: 'bid not above cost ' + order.cost };
  if (bid > order.ceiling) return { valid: false, reason: 'bid above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid bid' };
}

function visibleStateForBot(order, capacityLeft, ownScore, seat, seed) {
  return {
    seed: String(seed),
    orderIndex: order.index,
    ordersLeft: ORDERS_PER_DUEL - order.index,
    size: order.size,
    ceiling: order.ceiling,
    cost: order.cost,
    capacityLeft,
    ownScore,
    seat,
  };
}

export function playOneLeg(orders, seatABot, seatBBot, seed, legIndex) {
  const bots = [seatABot, seatBBot];
  const capacity = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const steps = [];
  for (const order of orders) {
    const bids = bots.map((bot, seat) =>
      bot.bid(visibleStateForBot(order, capacity[seat], score[seat], seat === 0 ? 'A' : 'B', seed)));
    const checks = bids.map((bid, seat) => validateBid(bid, order, capacity[seat]));
    let winnerSeat = -1;
    let reason;
    if (checks[0].valid && checks[1].valid) {
      if (bids[0] < bids[1]) { winnerSeat = 0; reason = 'lowest valid bid wins'; }
      else if (bids[1] < bids[0]) { winnerSeat = 1; reason = 'lowest valid bid wins'; }
      else { winnerSeat = 0; reason = 'equal bids — fixed seat priority: seat A wins the tie'; }
    } else if (checks[0].valid || checks[1].valid) {
      winnerSeat = checks[0].valid ? 0 : 1;
      reason = 'only valid bid wins';
    } else {
      reason = 'no valid bid — order goes to nobody';
    }
    let profit = 0;
    if (winnerSeat >= 0) {
      profit = bids[winnerSeat] - order.cost;
      capacity[winnerSeat] -= order.size;
      score[winnerSeat] += profit;
    }
    steps.push({
      leg: legIndex,
      index: order.index,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      bids: { A: bids[0], B: bids[1] },
      bidNotes: { A: checks[0].reason, B: checks[1].reason },
      winnerSeat: winnerSeat === -1 ? null : (winnerSeat === 0 ? 'A' : 'B'),
      winnerId: winnerSeat === -1 ? null : bots[winnerSeat].id,
      reason,
      profit,
      capacityAfter: { A: capacity[0], B: capacity[1] },
      scoreAfter: { A: score[0], B: score[1] },
    });
  }
  return {
    leg: legIndex,
    seatA: seatABot.id,
    seatB: seatBBot.id,
    seatPriority: 'A',
    steps,
    legScore: { A: score[0], B: score[1] },
    capacityLeft: { A: capacity[0], B: capacity[1] },
  };
}

export function runSealedBidDuel(botA, botB, seed) {
  const orders = generateOrdersFromSeed(seed);
  const leg1 = playOneLeg(orders, botA, botB, seed, 1);
  const leg2 = playOneLeg(orders, botB, botA, seed, 2);
  const totals = {
    [botA.id]: leg1.legScore.A + leg2.legScore.B,
    [botB.id]: leg1.legScore.B + leg2.legScore.A,
  };
  const winnerId = totals[botA.id] > totals[botB.id] ? botA.id
    : totals[botB.id] > totals[botA.id] ? botB.id : null;
  const log = {
    app: 'BotArena',
    discipline: 'sealed-bid delivery orders',
    seed: String(seed),
    bots: [
      { id: botA.id, name: botA.name },
      { id: botB.id, name: botB.name },
    ],
    rules: {
      orders: ORDERS_PER_DUEL,
      startCapacity: START_CAPACITY,
      costPerUnit: COST_PER_UNIT,
      tieBreak: 'fixed seat priority: seat A wins equal bids',
      seatSwap: 'same 30 orders played twice, seats swapped, capacity reset to 24',
    },
    orders,
    legs: [leg1, leg2],
    totals,
    winnerId,
    result: winnerId === null ? 'draw' : winnerId + ' wins ' + totals[botA.id] + '-' + totals[botB.id],
  };
  log.hash = hashDuelLog(log);
  return log;
}

export function canonicalDuelLogText(log) {
  const { hash, ...rest } = log;
  return JSON.stringify(rest);
}

export function hashDuelLog(log) {
  const text = canonicalDuelLogText(log);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}

export function verifyDuelLogHash(log) {
  return typeof log.hash === 'string' && log.hash === hashDuelLog(log);
}

export function roundRobinLeaderboard(bots, seeds) {
  const table = new Map(bots.map((b) => [b.id, {
    id: b.id, name: b.name, played: 0, wins: 0, draws: 0, losses: 0,
    leaguePoints: 0, totalScore: 0, averageScore: 0,
  }]));
  const matrix = {};
  for (let i = 0; i < bots.length; i++) {
    for (let j = 0; j < bots.length; j++) {
      if (i === j) continue;
      for (const seed of seeds) {
        const log = runSealedBidDuel(bots[i], bots[j], seed);
        const a = table.get(bots[i].id);
        const b = table.get(bots[j].id);
        a.played++; b.played++;
        a.totalScore += log.totals[bots[i].id];
        b.totalScore += log.totals[bots[j].id];
        if (log.winnerId === bots[i].id) { a.wins++; b.losses++; a.leaguePoints += 3; }
        else if (log.winnerId === bots[j].id) { b.wins++; a.losses++; b.leaguePoints += 3; }
        else { a.draws++; b.draws++; a.leaguePoints += 1; b.leaguePoints += 1; }
        const key = bots[i].id + '>' + bots[j].id;
        matrix[key] = matrix[key] || { wins: 0, draws: 0, losses: 0 };
        if (log.winnerId === bots[i].id) matrix[key].wins++;
        else if (log.winnerId === bots[j].id) matrix[key].losses++;
        else matrix[key].draws++;
      }
    }
  }
  for (const row of table.values()) {
    row.averageScore = row.played ? Math.round((row.totalScore / row.played) * 10) / 10 : 0;
  }
  const rows = [...table.values()].sort((x, y) =>
    y.leaguePoints - x.leaguePoints || y.averageScore - x.averageScore || x.name.localeCompare(y.name));
  return { rows, matrix, seeds: seeds.map(String), duels: rows.reduce((n, r) => n + r.played, 0) / 2 };
}

export function compareBotVersions(versionX, versionY, opponents, seeds) {
  const perOpponent = [];
  const changedOrders = [];
  let xTotal = 0;
  let yTotal = 0;
  let xWins = 0;
  let yWins = 0;
  let draws = 0;
  for (const opponent of opponents) {
    let xScore = 0;
    let yScore = 0;
    let xW = 0;
    let yW = 0;
    let d = 0;
    for (const seed of seeds) {
      const logX = runSealedBidDuel(versionX, opponent, seed);
      const logY = runSealedBidDuel(versionY, opponent, seed);
      xScore += logX.totals[versionX.id];
      yScore += logY.totals[versionY.id];
      if (logX.winnerId === versionX.id) xW++; else if (logX.winnerId === opponent.id) yW++; else d++;
      if (logY.winnerId === versionY.id) yW++; else if (logY.winnerId === opponent.id) xW++; else d++;
      for (let leg = 0; leg < 2; leg++) {
        for (let i = 0; i < ORDERS_PER_DUEL; i++) {
          const sx = logX.legs[leg].steps[i];
          const sy = logY.legs[leg].steps[i];
          const xWon = sx.winnerId === versionX.id;
          const yWon = sy.winnerId === versionY.id;
          const xBid = leg === 0 ? sx.bids.A : sx.bids.B;
          const yBid = leg === 0 ? sy.bids.A : sy.bids.B;
          if (xWon !== yWon || xBid !== yBid) {
            changedOrders.push({
              opponent: opponent.name,
              seed: String(seed),
              leg: leg + 1,
              order: i + 1,
              size: sx.size,
              ceiling: sx.ceiling,
              xBid, yBid,
              xOutcome: xWon ? 'won +' + sx.profit : 'lost',
              yOutcome: yWon ? 'won +' + sy.profit : 'lost',
            });
          }
        }
      }
    }
    perOpponent.push({
      opponent: opponent.name, xScore, yScore, diff: yScore - xScore,
      xWins: xW, yWins: yW, draws: d, duels: seeds.length * 2,
    });
    xTotal += xScore; yTotal += yScore; xWins += xW; yWins += yW; draws += d;
  }
  return {
    versionX: versionX.name, versionY: versionY.name,
    seeds: seeds.map(String), perOpponent,
    xTotal, yTotal, diff: yTotal - xTotal, xWins, yWins, draws,
    changedOrders,
  };
}

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (!log || log.app !== 'BotArena' || !Array.isArray(log.legs) || log.legs.length !== 2) {
    throw new Error('Not a BotArena duel log: expected app, seed, two legs of 30 orders.');
  }
  for (const leg of log.legs) {
    if (!Array.isArray(leg.steps) || leg.steps.length !== ORDERS_PER_DUEL) {
      throw new Error('Duel log leg must hold exactly 30 orders.');
    }
  }
  if (!verifyDuelLogHash(log)) {
    throw new Error('Duel log hash does not match its contents — the log was changed after export.');
  }
  return log;
}
