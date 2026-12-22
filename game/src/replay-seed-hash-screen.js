// Replay screen: reopen any finished duel from its seed, step through every
// order, and see exactly why each order was won or lost. The seed and the
// short duel-log hash sit at the top in large type.

import { esc, bidLabel, flatSteps, orderChips } from './ui-helpers-bid-cards-chips.js';

export function explainStep(step, botA, botB) {
  const aName = step.leg === 1 ? botA.name : botB.name;
  const bName = step.leg === 1 ? botB.name : botA.name;
  const head = 'Order ' + (step.index + 1) + ' needs <b>' + step.size + ' units</b>, ceiling <b>' +
    step.ceiling + '</b>, cost <b>' + step.cost + '</b> (3 per unit). ';
  const bids = aName + ' (seat A) bid <b>' + bidLabel(step.bids.A) + '</b> (' + esc(step.bidNotes.A) +
    '), ' + bName + ' (seat B) bid <span class="c">' + bidLabel(step.bids.B) + '</span> (' +
    esc(step.bidNotes.B) + '). ';
  if (!step.winnerId) {
    return head + bids + '<span class="g">Nobody wins it</span> — ' + esc(step.reason) + '.';
  }
  const winnerName = step.winnerSeat === 'A' ? aName : bName;
  const winBid = step.winnerSeat === 'A' ? step.bids.A : step.bids.B;
  return head + bids + '<span class="g">' + esc(winnerName) + ' wins</span> — ' + esc(step.reason) +
    '. Profit = bid ' + winBid + ' − cost ' + step.cost + ' = <b>+' + step.profit + '</b>; capacity ' +
    'spent ' + step.size + ' units.';
}

export function renderReplayScreen(state) {
  const { log, step, botA, botB } = state;
  const steps = flatSteps(log);
  const current = steps[Math.min(step, 59)];
  const options = (selected) => state.roster.map((b) =>
    '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
  const rows = steps.map((s, i) => {
    const winner = s.winnerId === botA.id ? botA.name : s.winnerId === botB.id ? botB.name : '—';
    return '<tr' + (i === step ? ' class="current"' : '') + '><td>L' + s.leg + ' #' + (s.index + 1) +
      '</td><td>' + s.size + '</td><td>' + s.ceiling + '</td><td>' + s.cost + '</td><td>' +
      bidLabel(s.bids.A) + '</td><td>' + bidLabel(s.bids.B) + '</td><td>' + esc(winner) +
      '</td><td>' + (s.profit ? '+' + s.profit : '0') + '</td><td>' + s.scoreAfter.A + '–' +
      s.scoreAfter.B + '</td><td style="text-align:left">' + esc(s.reason) + '</td></tr>';
  }).join('');

  return '<div class="big-seedhash"><span><span class="k">SEED</span><br><span class="v">' +
    esc(log.seed) + '</span></span><span><span class="k">DUEL-LOG HASH</span><br><span class="v">' +
    log.hash + '</span></span><span><span class="k">RESULT</span><br><span class="v" style="color:var(--amber)">' +
    log.totals[botA.id] + '–' + log.totals[botB.id] + '</span></span></div>' +
    '<div class="controls"><label>BOT A <select id="replay-a">' + options(botA.id) + '</select></label>' +
    '<label>BOT B <select id="replay-b">' + options(botB.id) + '</select></label>' +
    '<label>SEED <input type="text" id="replay-seed" value="' + esc(log.seed) + '" size="10"></label>' +
    '<button class="btn primary" id="replay-open">Open replay from seed</button>' +
    '<button class="btn" id="replay-back">⏮ Prev order</button>' +
    '<button class="btn cyan" id="replay-step">Next order ⏭</button>' +
    '<label>ORDER <input type="range" id="replay-range" min="0" max="59" value="' + step + '" style="width:220px"></label></div>' +
    '<div class="panel"><h2 class="screen-title">Leg ' + current.leg + ' · Order ' + (current.index + 1) +
    ' of 30 <span>— why this order was won or lost</span></h2>' +
    '<p class="why">' + explainStep(current, botA, botB) + '</p>' +
    orderChips(log, step + 1, botA.id, botB.id) + '</div>' +
    '<div class="panel log-scroll" style="margin-top:14px"><table><thead><tr>' +
    '<th>Order</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>Bid A</th><th>Bid B</th>' +
    '<th>Winner</th><th>Profit</th><th>Score A–B</th><th style="text-align:left">Reason</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div>' +
    '<p class="note" style="margin-top:10px">Determinism check: same seed + same two bots always ' +
    'rebuild this exact log — recompute it and the hash <span class="mono">' + log.hash +
    '</span> must match. Export the full JSON on the Developer page.</p>';
}
