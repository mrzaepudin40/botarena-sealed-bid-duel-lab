// App shell: five screens (Arena, Replay, Leaderboard, Versions, Developer)
// driven by one deterministic duel engine. Screenshot presets via ?shot=.

import { runSealedBidDuel, roundRobinLeaderboard, compareBotVersions,
  exportDuelLogJson, importDuelLogJson } from './duel-engine-sealed-bid.js';
import { BUILTIN_BOTS, BOT_VERSION_FAMILIES, makeCustomBot } from './builtin-bots-sprint-marge-taktik.js';
import { renderArenaScreen } from './arena-live-duel-screen.js';
import { renderReplayScreen } from './replay-seed-hash-screen.js';
import { renderLeaderboardScreen, renderVersionComparisonScreen, renderDeveloperScreen }
  from './leaderboard-version-developer-screens.js';

const LEADERBOARD_SEEDS = [11, 42, 77, 101, 2026, 555, 9001, 31415];
const COMPARE_SEEDS = [42, 77, 101, 2026, 555, 9001];
const COMPARE_OPPONENTS = ['sprint', 'marge', 'zufall-fix'];

const state = {
  screen: 'arena',
  roster: [...BUILTIN_BOTS],
  botA: BUILTIN_BOTS[2],
  botB: BUILTIN_BOTS[3],
  seed: '58',
  log: null,
  revealed: 0,
  playing: false,
  speed: 1,
  timer: null,
  replayStep: 12,
  familyIndex: 0,
  families: BOT_VERSION_FAMILIES,
  leaderboard: null,
  comparison: null,
  devMessage: '',
  devJson: '',
  devJsonMessage: '',
};

function botFromRoster(id) {
  return state.roster.find((b) => b.id === id) || state.roster[0];
}

function newDuel(aId, bId, seed, revealed = 0) {
  state.botA = botFromRoster(aId);
  state.botB = botFromRoster(bId);
  state.seed = String(seed || '42');
  state.log = runSealedBidDuel(state.botA, state.botB, state.seed);
  state.revealed = revealed;
  stopPlaying();
}

function refreshDerived() {
  state.leaderboard = roundRobinLeaderboard(state.roster, LEADERBOARD_SEEDS);
  const family = BOT_VERSION_FAMILIES[state.familyIndex];
  const opponents = COMPARE_OPPONENTS.map((id) => BUILTIN_BOTS.find((b) => b.id === id));
  state.comparison = compareBotVersions(family.x, family.y, opponents, COMPARE_SEEDS);
}

function stopPlaying() {
  state.playing = false;
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
}

function startPlaying() {
  stopPlaying();
  state.playing = true;
  state.timer = setInterval(() => {
    if (state.revealed >= 60) { stopPlaying(); render(); return; }
    state.revealed++;
    render();
  }, 900 / state.speed);
}

const SCREENS = [
  ['arena', '⚔ Arena'],
  ['replay', '⏪ Replay'],
  ['leaderboard', '🏆 Leaderboard'],
  ['compare', '🔀 Versions'],
  ['developer', '🛠 Developer'],
];

function render() {
  const app = document.getElementById('app');
  const tabs = SCREENS.map(([id, label]) =>
    '<button data-screen="' + id + '"' + (state.screen === id ? ' class="active"' : '') + '>' + label + '</button>').join('');
  let body = '';
  if (state.screen === 'arena') body = renderArenaScreen(state);
  else if (state.screen === 'replay') {
    body = renderReplayScreen({ ...state, step: state.replayStep });
  } else if (state.screen === 'leaderboard') body = renderLeaderboardScreen(state);
  else if (state.screen === 'compare') body = renderVersionComparisonScreen(state);
  else body = renderDeveloperScreen(state);

  app.innerHTML =
    '<header class="top"><div><div class="logo"><span class="bot">BOT</span><span class="arena">ARENA</span></div>' +
    '<div class="tagline">Replayable sealed-bid duels for autonomous bots</div></div>' +
    '<nav class="tabs">' + tabs + '</nav>' +
    '<div class="seedhash"><span class="lbl">SEED</span><span class="val">' + state.log.seed + '</span>' +
    '<span class="lbl">LOG HASH</span><span class="val">' + state.log.hash + '</span></div></header>' +
    '<div class="rules-strip">⚖ <b>30 orders</b> · 1–5 units · ceiling 8–28 · cost <b>3/unit</b> · ' +
    'hidden bid or pass · <span class="c">lowest valid bid wins</span> · seat A wins ties · ' +
    'start 24 capacity · <b>same orders replayed with seats swapped</b></div>' +
    '<main class="screen active">' + body + '</main>' +
    '<footer>BotArena · deterministic engine · same seed + same bots = same duel log, every time · works offline, no network</footer>';
  wire();
}

function on(id, event, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, handler);
}

function wire() {
  document.querySelectorAll('nav.tabs button').forEach((btn) =>
    btn.addEventListener('click', () => { state.screen = btn.dataset.screen; stopPlaying(); render(); }));

  on('arena-new', 'click', () => {
    newDuel(document.getElementById('arena-a').value,
      document.getElementById('arena-b').value,
      document.getElementById('arena-seed').value, 0);
    render();
  });
  on('arena-step', 'click', () => { stopPlaying(); state.revealed = Math.min(60, state.revealed + 1); render(); });
  on('arena-back', 'click', () => { stopPlaying(); state.revealed = Math.max(0, state.revealed - 1); render(); });
  on('arena-play', 'click', () => {
    if (state.playing) { stopPlaying(); render(); }
    else { if (state.revealed >= 60) state.revealed = 0; startPlaying(); render(); }
  });
  on('arena-speed', 'change', (e) => {
    state.speed = Number(e.target.value);
    if (state.playing) startPlaying();
  });

  on('replay-open', 'click', () => {
    newDuel(document.getElementById('replay-a').value,
      document.getElementById('replay-b').value,
      document.getElementById('replay-seed').value, 60);
    state.replayStep = 0;
    render();
  });
  on('replay-step', 'click', () => { state.replayStep = Math.min(59, state.replayStep + 1); render(); });
  on('replay-back', 'click', () => { state.replayStep = Math.max(0, state.replayStep - 1); render(); });
  on('replay-range', 'input', (e) => { state.replayStep = Number(e.target.value); render(); });

  on('compare-family', 'change', (e) => {
    state.familyIndex = Number(e.target.value);
    refreshDerived();
    render();
  });

  const slider = (id, labelId, format) => on(id, 'input', (e) => {
    document.getElementById(labelId).textContent = format(Number(e.target.value));
  });
  slider('dev-margin', 'dev-margin-val', (v) => v + '%');
  slider('dev-profit', 'dev-profit-val', (v) => '+' + v);
  slider('dev-size', 'dev-size-val', (v) => v + ' units');
  on('dev-add', 'click', () => {
    const name = document.getElementById('dev-name').value.trim() || 'MyBot';
    const bot = makeCustomBot(name,
      Number(document.getElementById('dev-margin').value) / 100,
      Number(document.getElementById('dev-profit').value),
      Number(document.getElementById('dev-size').value));
    state.roster = [...state.roster.filter((b) => b.id !== bot.id), bot];
    state.devMessage = '✅ ' + bot.name + ' added — pick it in the Arena, it is in the leaderboard too.';
    refreshDerived();
    render();
  });
  on('dev-export', 'click', () => {
    state.devJson = exportDuelLogJson(state.log);
    state.devJsonMessage = 'Exported seed ' + state.log.seed + ' · hash ' + state.log.hash + ' · ' +
      state.devJson.length + ' bytes of JSON.';
    render();
  });
  on('dev-import', 'click', () => {
    try {
      const log = importDuelLogJson(document.getElementById('dev-json').value);
      state.log = log;
      state.botA = botFromRoster(log.bots[0].id);
      state.botB = botFromRoster(log.bots[1].id);
      state.revealed = 60;
      state.replayStep = 0;
      state.screen = 'replay';
      state.devJsonMessage = '';
    } catch (err) {
      state.devJsonMessage = '⚠ ' + err.message;
    }
    render();
  });

  document.onkeydown = (e) => {
    if (e.target.matches('input,textarea,select')) return;
    if (state.screen === 'arena') {
      if (e.key === 'ArrowRight') { stopPlaying(); state.revealed = Math.min(60, state.revealed + 1); render(); }
      if (e.key === 'ArrowLeft') { stopPlaying(); state.revealed = Math.max(0, state.revealed - 1); render(); }
      if (e.key === ' ') { e.preventDefault(); state.playing ? (stopPlaying(), render()) : (startPlaying(), render()); }
    }
    if (state.screen === 'replay') {
      if (e.key === 'ArrowRight') { state.replayStep = Math.min(59, state.replayStep + 1); render(); }
      if (e.key === 'ArrowLeft') { state.replayStep = Math.max(0, state.replayStep - 1); render(); }
    }
  };
}

export function bootBotArena() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = params.get('seed') || '58';
  newDuel(params.get('a') || 'taktik', params.get('b') || 'zufall-fix', seed, 0);
  refreshDerived();
  if (shot === 'arena') { state.screen = 'arena'; state.revealed = 13; }
  else if (shot === 'replay') { state.screen = 'replay'; state.revealed = 60; state.replayStep = 12; }
  else if (shot === 'leaderboard') state.screen = 'leaderboard';
  else if (shot === 'compare') state.screen = 'compare';
  else if (shot === 'developer') state.screen = 'developer';
  else state.revealed = 13;
  render();
}
