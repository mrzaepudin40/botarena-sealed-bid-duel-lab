// Small shared render helpers: capacity pips, order chips, bid labels.

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function capacityPips(left, total = 24) {
  let html = '<div class="pips" aria-label="capacity ' + left + ' of ' + total + '">';
  for (let i = 0; i < total; i++) html += '<span class="pip' + (i < left ? ' on' : '') + '"></span>';
  return html + '</div>';
}

export function bidLabel(bid) {
  return bid === null || bid === undefined ? 'PASS' : String(bid);
}

export function flatSteps(log) {
  return [...log.legs[0].steps, ...log.legs[1].steps];
}

export function orderChips(log, revealed, botAId, botBId) {
  const rows = log.legs.map((leg, legIdx) => {
    let chips = '';
    for (const step of leg.steps) {
      const flat = legIdx * 30 + step.index;
      let cls = 'chip';
      let mark = String(step.index + 1);
      if (flat < revealed) {
        if (step.winnerId === botAId) { cls += ' a'; mark = 'A'; }
        else if (step.winnerId === botBId) { cls += ' b'; mark = 'B'; }
        else { cls += ' none'; mark = '×'; }
      }
      if (flat === revealed - 1) cls += ' now';
      chips += '<span class="' + cls + '" title="Order ' + (step.index + 1) + '">' + mark + '</span>';
    }
    return '<div class="tl-row"><span class="tl-lbl">LEG ' + (legIdx + 1) +
      (legIdx === 0 ? ' · A seat A' : ' · seats swapped') + '</span><div class="chips">' + chips + '</div></div>';
  });
  return '<div class="timeline">' + rows.join('') + '</div>';
}

export function scoreChartSvg(log, revealed, botA, botB) {
  const steps = flatSteps(log).slice(0, revealed);
  const width = 1160;
  const height = 110;
  const maxScore = Math.max(40, ...steps.map((s) => Math.max(
    s.leg === 1 ? s.scoreAfter.A : log.legs[0].legScore.A + s.scoreAfter.B,
    s.leg === 1 ? s.scoreAfter.B : log.legs[0].legScore.B + s.scoreAfter.A)));
  const point = (i, v) => (20 + (i / 59) * (width - 40)).toFixed(1) + ',' +
    (height - 12 - (v / maxScore) * (height - 30)).toFixed(1);
  const seriesA = ['20,' + (height - 12)];
  const seriesB = ['20,' + (height - 12)];
  steps.forEach((s, i) => {
    const a = s.leg === 1 ? s.scoreAfter.A : log.legs[0].legScore.A + s.scoreAfter.B;
    const b = s.leg === 1 ? s.scoreAfter.B : log.legs[0].legScore.B + s.scoreAfter.A;
    seriesA.push(point(i, a));
    seriesB.push(point(i, b));
  });
  return '<svg class="score-chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" ' +
    'aria-label="Running score chart">' +
    '<line x1="20" y1="' + (height - 12) + '" x2="' + (width - 20) + '" y2="' + (height - 12) + '" stroke="#2a3760" stroke-width="2"/>' +
    '<line x1="' + (width / 2) + '" y1="8" x2="' + (width / 2) + '" y2="' + (height - 12) + '" stroke="#2a3760" stroke-dasharray="5 5"/>' +
    '<text x="' + (width / 2 + 8) + '" y="22" fill="#9fb0d8" font-size="15" font-weight="700">seats swap · capacity resets to 24</text>' +
    '<polyline fill="none" stroke="#ffb020" stroke-width="4" points="' + seriesA.join(' ') + '"/>' +
    '<polyline fill="none" stroke="#2fd4ff" stroke-width="4" points="' + seriesB.join(' ') + '"/>' +
    '<text x="24" y="22" fill="#ffb020" font-size="16" font-weight="900">' + esc(botA.name) + '</text>' +
    '<text x="24" y="44" fill="#2fd4ff" font-size="16" font-weight="900">' + esc(botB.name) + '</text></svg>';
}

export function runningTotalsAt(log, revealed) {
  const steps = flatSteps(log).slice(0, revealed);
  if (!steps.length) return { a: 0, b: 0, capA: 24, capB: 24 };
  const s = steps[steps.length - 1];
  if (s.leg === 1) {
    return { a: s.scoreAfter.A, b: s.scoreAfter.B, capA: s.capacityAfter.A, capB: s.capacityAfter.B };
  }
  return {
    a: log.legs[0].legScore.A + s.scoreAfter.B,
    b: log.legs[0].legScore.B + s.scoreAfter.A,
    capA: s.capacityAfter.B,
    capB: s.capacityAfter.A,
  };
}
