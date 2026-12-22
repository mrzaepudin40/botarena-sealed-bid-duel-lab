// Leaderboard (round-robin, both seat orders), version comparison (same
// three opponents, same seeds, changed orders listed) and the developer
// page (bot interface, add-a-bot, JSON export / import of a duel log).

import { esc } from './ui-helpers-bid-cards-chips.js';

export function renderLeaderboardScreen(state) {
  const { rows, matrix, seeds, duels } = state.leaderboard;
  const bots = state.roster;
  const body = rows.map((r, i) =>
    '<tr' + (i === 0 ? ' class="first"' : '') + '><td>' + (i + 1) + '. <b>' + esc(r.name) + '</b></td>' +
    '<td>' + r.played + '</td><td>' + r.wins + '</td><td>' + r.draws + '</td><td>' + r.losses + '</td>' +
    '<td class="pts">' + r.leaguePoints + '</td><td>' + r.averageScore + '</td></tr>').join('');
  const head = '<tr><th></th>' + bots.map((b) => '<th>' + esc(b.name.slice(0, 4)) + '</th>').join('') + '</tr>';
  const matrixRows = bots.map((a) => '<tr><td style="text-align:left"><b>' + esc(a.name) + '</b></td>' +
    bots.map((b) => {
      if (a.id === b.id) return '<td>·</td>';
      const m = matrix[a.id + '>' + b.id] || { wins: 0, draws: 0, losses: 0 };
      const cls = m.wins > m.losses ? 'win' : m.wins < m.losses ? 'lose' : '';
      return '<td class="' + cls + '">' + m.wins + '–' + m.draws + '–' + m.losses + '</td>';
    }).join('') + '</tr>').join('');

  return '<h2 class="screen-title">🏆 Round-robin leaderboard <span>' + bots.length + ' bots · every pair, ' +
    'both seat orders · ' + seeds.length + ' seeds · ' + duels + ' duels · 3 pts win / 1 pt draw</span></h2>' +
    '<div class="two-col"><div class="panel"><table><thead><tr><th>Bot</th><th>Played</th><th>W</th>' +
    '<th>D</th><th>L</th><th>League pts</th><th>Avg score</th></tr></thead><tbody>' + body +
    '</tbody></table><h3 style="margin:16px 0 6px">Head-to-head (W–D–L)</h3>' +
    '<table class="matrix"><thead>' + head + '</thead><tbody>' + matrixRows + '</tbody></table></div>' +
    '<aside class="mini-dev"><h3>🛠 Developer page</h3>' +
    '<code>function myBot(state) {\n  // state: size, ceiling, cost,\n  // capacityLeft, ordersLeft, seat\n  return state.cost + 1; // or null\n}</code>' +
    '<p class="note" style="margin-top:10px">A bot is a JavaScript function: visible state in, ' +
    'one hidden integer bid (or pass) out. Add your own from three sliders, and export / import ' +
    'a full duel log as JSON — on the Developer tab.</p>' +
    '<p class="note" style="margin-top:8px">Seeds: <span class="mono">' + seeds.join(', ') + '</span></p></aside></div>';
}

export function renderVersionComparisonScreen(state) {
  const c = state.comparison;
  const families = state.families.map((f, i) =>
    '<option value="' + i + '"' + (i === state.familyIndex ? ' selected' : '') + '>' +
    esc(f.family) + ': ' + esc(f.x.name) + ' vs ' + esc(f.y.name) + '</option>').join('');
  const oppRows = c.perOpponent.map((o) =>
    '<tr><td><b>' + esc(o.opponent) + '</b></td><td>' + o.duels + '</td><td>' + o.xScore + '</td><td>' +
    o.yScore + '</td><td class="' + (o.diff >= 0 ? 'diff-pos' : 'diff-neg') + '">' +
    (o.diff >= 0 ? '+' : '') + o.diff + '</td><td>' + o.xWins + '–' + o.draws + '–' + o.yWins + '</td></tr>').join('');
  const changed = c.changedOrders.slice(0, 14).map((o) =>
    '<tr><td>' + esc(o.opponent) + '</td><td>' + esc(o.seed) + '</td><td>L' + o.leg + ' #' + o.order +
    '</td><td>' + o.size + 'u / ceil ' + o.ceiling + '</td><td>' + (o.xBid ?? 'PASS') + ' · ' + o.xOutcome +
    '</td><td>' + (o.yBid ?? 'PASS') + ' · ' + o.yOutcome + '</td></tr>').join('');

  return '<h2 class="screen-title">🔀 Version comparison <span>same three opponents, same ' +
    c.seeds.length + ' seeds — only the bot version changes</span></h2>' +
    '<div class="controls"><label>BOT FAMILY <select id="compare-family">' + families + '</select></label>' +
    '<span class="note">Seeds: <span class="mono">' + c.seeds.join(', ') + '</span></span></div>' +
    '<div class="vs-cards">' +
    '<div class="version-card"><div class="name">' + esc(c.versionX) + '</div><div class="total" style="color:var(--amber)">' +
    c.xTotal + '</div><div class="note">total points · ' + c.xWins + ' duel wins</div></div>' +
    '<div class="vs">VS<br><span class="' + (c.diff >= 0 ? 'diff-pos' : 'diff-neg') + '" style="font-size:30px">' +
    (c.diff >= 0 ? '+' : '') + c.diff + '</span></div>' +
    '<div class="version-card"><div class="name">' + esc(c.versionY) + '</div><div class="total" style="color:var(--cyan)">' +
    c.yTotal + '</div><div class="note">total points · ' + c.yWins + ' duel wins · ' + c.draws + ' draws</div></div></div>' +
    '<div class="panel"><table><thead><tr><th>Opponent</th><th>Duels</th><th>' + esc(c.versionX) +
    '</th><th>' + esc(c.versionY) + '</th><th>Difference</th><th>W–D–W</th></tr></thead><tbody>' +
    oppRows + '</tbody></table></div>' +
    '<div class="panel" style="margin-top:14px"><h3 style="margin-bottom:8px">Orders where the result changed (' +
    c.changedOrders.length + ' of ' + (c.perOpponent.length * c.seeds.length * 60) + ')</h3>' +
    '<table><thead><tr><th>Opponent</th><th>Seed</th><th>Order</th><th>Task</th><th>' + esc(c.versionX) +
    '</th><th>' + esc(c.versionY) + '</th></tr></thead><tbody>' + changed + '</tbody></table></div>';
}

export function renderDeveloperScreen(state) {
  return '<h2 class="screen-title">🛠 Developer page <span>bot interface · add a bot · duel-log JSON</span></h2>' +
    '<div class="two-col"><div class="panel"><h3>The bot interface</h3>' +
    '<div class="mini-dev" style="margin-top:10px"><code>// A bot is a JavaScript function (or module).\n' +
    '// It receives only the visible state:\n' +
    'function myBot(state) {\n' +
    '  // state.seed         duel seed (string)\n' +
    '  // state.orderIndex   0..29\n' +
    '  // state.ordersLeft   orders including this one\n' +
    '  // state.size         1..5 capacity units\n' +
    '  // state.ceiling      8..28 points\n' +
    '  // state.cost         3 * size\n' +
    '  // state.capacityLeft your units left (start 24)\n' +
    '  // state.ownScore     your running score\n' +
    '  // state.seat         "A" (wins ties) or "B"\n' +
    '  if (state.ceiling <= state.cost) return null; // pass\n' +
    '  return state.cost + 1; // hidden integer bid\n' +
    '}</code></div>' +
    '<p class="note" style="margin-top:12px">Valid bid: a whole number above cost, not above the ' +
    'ceiling, with enough capacity left. Lowest valid bid wins; equal bids go to seat A. ' +
    'To add a bot in code, push { id, name, style, color, glyph, bid } into BUILTIN_BOTS in ' +
    '<span class="mono">src/builtin-bots-sprint-marge-taktik.js</span> — or build one here:</p>' +
    '<div class="form-row"><label>Bot name</label>' +
    '<input type="text" id="dev-name" value="MyBot" style="background:#0d1328;border:2px solid var(--line);border-radius:10px;padding:9px 12px;font-weight:800"></div>' +
    '<div class="form-row"><label>Margin share of headroom: <b id="dev-margin-val">30%</b></label>' +
    '<input type="range" id="dev-margin" min="0" max="90" value="30"></div>' +
    '<div class="form-row"><label>Minimum profit: <b id="dev-profit-val">+2</b></label>' +
    '<input type="range" id="dev-profit" min="1" max="10" value="2"></div>' +
    '<div class="form-row"><label>Largest order size it takes: <b id="dev-size-val">5 units</b></label>' +
    '<input type="range" id="dev-size" min="1" max="5" value="5"></div>' +
    '<button class="btn primary" id="dev-add">Add bot to roster</button> ' +
    '<span class="note" id="dev-added">' + esc(state.devMessage || '') + '</span></div>' +
    '<div class="panel"><h3>Duel-log JSON export / import</h3>' +
    '<p class="note" style="margin:8px 0">Current duel: seed <span class="mono">' + esc(state.log.seed) +
    '</span> · hash <span class="mono">' + state.log.hash + '</span>. Export copies the full log ' +
    '(orders, both legs, every bid, reasons, totals). Import verifies the hash before replaying.</p>' +
    '<textarea id="dev-json" placeholder="Duel log JSON appears here on export; paste one here to import.">' +
    esc(state.devJson || '') + '</textarea>' +
    '<div class="controls"><button class="btn cyan" id="dev-export">Export duel log JSON</button>' +
    '<button class="btn" id="dev-import">Import &amp; replay</button></div>' +
    '<p class="note" id="dev-json-msg">' + esc(state.devJsonMessage || '') + '</p></div></div>';
}
