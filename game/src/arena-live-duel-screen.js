// Arena screen: pick bot A, bot B and a seed, then play the sealed-bid duel
// order by order — both bids, the winner, capacity left, running score.

import { esc, capacityPips, bidLabel, flatSteps, orderChips, scoreChartSvg, runningTotalsAt }
  from './ui-helpers-bid-cards-chips.js';

function botCard(bot, side, score, capacity, bid, note, profit, seat, isWinner) {
  const priority = seat === 'A';
  return '<section class="bot-card ' + side + (isWinner ? ' winner' : '') + '">' +
    '<div class="bot-head"><div class="avatar" style="background:' + bot.color + '">' + esc(bot.glyph) + '</div>' +
    '<div><div class="bot-name">' + esc(bot.name) + '</div><div class="bot-style">' + esc(bot.style) + '</div></div>' +
    '<span class="seat-badge' + (priority ? ' priority' : '') + '">SEAT ' + seat +
    (priority ? ' · wins ties' : '') + '</span></div>' +
    '<div class="big-score">' + score + '</div><div class="score-lbl">RUNNING SCORE</div>' +
    '<div class="cap-row"><span class="cap-num">' + capacity + '</span>' +
    '<span class="cap-lbl">CAPACITY LEFT<br>OF 24 UNITS</span></div>' + capacityPips(capacity) +
    '<div class="bid-box"><span class="bid-lbl">SEALED<br>BID</span>' +
    '<span class="bid-val">' + bidLabel(bid) + '</span>' +
    '<span class="bid-note">' + esc(note) + '</span>' +
    (profit > 0 ? '<span class="profit">+' + profit + '</span>' : '') + '</div></section>';
}

export function renderArenaScreen(state) {
  const { log, revealed, botA, botB, playing } = state;
  const steps = flatSteps(log);
  const current = revealed > 0 ? steps[revealed - 1] : null;
  const next = revealed < 60 ? steps[revealed] : null;
  const shown = current || next;
  const totals = runningTotalsAt(log, revealed);
  const leg = shown.leg;
  const aSeat = leg === 1 ? 'A' : 'B';
  const bSeat = leg === 1 ? 'B' : 'A';
  const aBid = current ? (leg === 1 ? current.bids.A : current.bids.B) : null;
  const bBid = current ? (leg === 1 ? current.bids.B : current.bids.A) : null;
  const aNote = current ? (leg === 1 ? current.bidNotes.A : current.bidNotes.B) : 'sealed…';
  const bNote = current ? (leg === 1 ? current.bidNotes.B : current.bidNotes.A) : 'sealed…';
  const winnerName = current && current.winnerId
    ? (current.winnerId === botA.id ? botA.name : botB.name) : null;
  const verdict = !current
    ? 'Press play — both bots bid in secret, then the envelopes open.'
    : winnerName
      ? winnerName + ' wins order ' + (current.index + 1) + ' · +' + current.profit +
        ' profit (' + bidLabel(current.winnerId === botA.id ? aBid : bBid) + ' bid − ' + current.cost + ' cost) · ' + current.reason
      : 'Order ' + (current.index + 1) + ' unclaimed · ' + current.reason;
  const finished = revealed >= 60;
  const finalLine = finished
    ? '<div class="verdict">🏆 ' + (log.winnerId
        ? esc(log.winnerId === botA.id ? botA.name : botB.name) + ' wins the duel ' +
          log.totals[botA.id] + '–' + log.totals[botB.id]
        : 'Draw ' + log.totals[botA.id] + '–' + log.totals[botB.id]) +
      ' · seed ' + esc(log.seed) + ' · log hash ' + log.hash + '</div>'
    : '';

  const options = (selected) => state.roster.map((b) =>
    '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');

  return '<div class="controls">' +
    '<label>BOT A <select id="arena-a">' + options(botA.id) + '</select></label>' +
    '<label>BOT B <select id="arena-b">' + options(botB.id) + '</select></label>' +
    '<label>SEED <input type="text" id="arena-seed" value="' + esc(log.seed) + '" size="10"></label>' +
    '<button class="btn primary" id="arena-new">▶ New duel</button>' +
    '<button class="btn" id="arena-back">⏮ Step back</button>' +
    '<button class="btn cyan" id="arena-play">' + (playing ? '⏸ Pause' : '▶ Play') + '</button>' +
    '<button class="btn" id="arena-step">Step forward ⏭</button>' +
    '<label>SPEED <select id="arena-speed">' +
    [0.5, 1, 2, 4].map((s) => '<option value="' + s + '"' + (state.speed === s ? ' selected' : '') + '>' + s + '×</option>').join('') +
    '</select></label></div>' +
    '<div class="duel-grid">' +
    botCard(botA, 'left', totals.a, totals.capA, aBid, aNote,
      current && current.winnerId === botA.id ? current.profit : 0, aSeat,
      current && current.winnerId === botA.id) +
    '<section class="order-card"><div class="order-kicker">LEG ' + leg + ' OF 2 · ' +
    (leg === 1 ? 'SEATS AS DRAWN' : 'SEATS SWAPPED · SAME 30 ORDERS') + '</div>' +
    '<div class="order-num">ORDER ' + (shown.index + 1) + '<small> / 30</small></div>' +
    '<div class="units">' + Array.from({ length: 5 }, (_, i) =>
      '<span class="unit' + (i < shown.size ? '' : ' empty') + '">' + (i < shown.size ? '▣' : '·') + '</span>').join('') + '</div>' +
    '<div class="order-facts">' +
    '<span class="fact"><span class="v">' + shown.size + '</span><br><span class="k">CAPACITY UNITS</span></span>' +
    '<span class="fact"><span class="v">' + shown.ceiling + '</span><br><span class="k">PRICE CEILING</span></span>' +
    '<span class="fact"><span class="v">' + shown.cost + '</span><br><span class="k">COST · 3 / UNIT</span></span></div>' +
    '<div class="verdict' + (current && !winnerName ? ' none' : '') + '">' + esc(verdict) + '</div>' +
    '<div class="leg-banner">Leg 1: <b>' + log.legs[0].legScore.A + '–' + log.legs[0].legScore.B + '</b>' +
    ' · Leg 2: <b>' + log.legs[1].legScore.A + '–' + log.legs[1].legScore.B + '</b>' +
    ' (seat A first) · revealed <b>' + revealed + ' / 60</b> orders</div></section>' +
    botCard(botB, 'right', totals.b, totals.capB, bBid, bNote,
      current && current.winnerId === botB.id ? current.profit : 0, bSeat,
      current && current.winnerId === botB.id) +
    '</div>' + finalLine + orderChips(log, revealed, botA.id, botB.id) +
    '<div class="panel" style="margin-top:14px">' + scoreChartSvg(log, revealed, botA, botB) + '</div>';
}
