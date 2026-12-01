/* app.js — Trading Calculator (大六壬 / Da Liu Ren).
 * Builds the chart from a date/time/longitude through the pipeline:
 *   lunar.js → solar-time.js (XKDGSolarTime) → jieqi-gmt.js (XKDGJieQiGMT) → daliuren.js (XKDGDaLiuRen)
 * Pure UI here; all metaphysics live in the engine libraries.
 */
'use strict';

var METHOD_EN = {
  '元首': 'Beginning Leader', '重審': 'Re-examination', '比用': 'Knowing One', '涉害': 'Wading Harm',
  '遙剋·蒿矢': 'Distant Control: Arrow', '遙剋·彈射': 'Distant Control: Shooting',
  '遙剋·蒿矢·比用': 'Distant Control: Arrow', '遙剋·彈射·比用': 'Distant Control: Shooting',
  '昴星': 'Hairy Head', '別責': 'Other Responsibility', '八專': 'Eight Specialty', '伏吟': 'Hidden Hum',
  '返吟·重審': 'Fan Yin: Re-examination', '返吟·元首': 'Fan Yin: Beginning Leader',
  '返吟·比用': 'Fan Yin: Knowing One', '返吟·涉害': 'Fan Yin: Wading Harm', '返吟·驛馬': 'Fan Yin: Post Horse'
};

function $(id) { return document.getElementById(id); }
// REGOLE A SCHERMO (Edu, 19/11/2026: "Nascondi le regole, servono solo a me e a te"). Senza lo sblocco
// l'app mostra solo cross, direzione, forza e posizione: niente racconto di Leggo io, niente voci,
// niente motivi dei fermi. Lo sblocco sta in localStorage REGOLE=1 e si accende aprendo una volta
// l'app con ?regole=<parola> (nel codice c'e' solo l'impronta SHA-256 della parola); ?regole=0 lo spegne.
var REGOLE = false;
try { REGOLE = typeof localStorage !== 'undefined' && localStorage.getItem('REGOLE') === '1'; } catch (e) {}
// VISTA DELLE REGOLE (Edu, 19/11/2026: "anche per me sono confuse... uno switch per farle scomparire e
// metterle in ordine con numeri progressivi una sopra all'altra"). Le regole di ogni trade escono come
// elenco numerato, una per riga; il pulsante "Regole: nascondi / mostra" le toglie e le rimette
// (localStorage REGOLE_VISTA, '0' = nascoste).
var REGOLE_VISTA = true;
try { REGOLE_VISTA = !(typeof localStorage !== 'undefined' && localStorage.getItem('REGOLE_VISTA') === '0'); } catch (e) {}
function spezzaVoci(t) {                       // taglia su " · " e " ‖ " solo fuori dalle parentesi
  var out = [], cur = '', prof = 0, i = 0;
  while (i < t.length) {
    var ch = t.charAt(i);
    if (ch === '(') prof++; else if (ch === ')' && prof > 0) prof--;
    if (prof === 0 && (t.substr(i, 3) === ' · ' || t.substr(i, 3) === ' ‖ ')) { if (cur.trim()) out.push(cur.trim()); cur = ''; i += 3; continue; }
    cur += ch; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function listaRegole(t) {
  if (!t) return '';
  var voci = spezzaVoci(String(t).replace(/<[^>]+>/g, '').replace(/^LEGGO IO: /, ''));
  if (!voci.length) return '';
  return '<ol class="regole" style="flex-basis:100%;width:100%;margin:6px 0 4px;padding-left:28px;font-size:12px;line-height:1.55;opacity:.8' +
    (REGOLE_VISTA ? '' : ';display:none') + '">' + voci.map(function (v) { return '<li style="margin:2px 0">' + v + '</li>'; }).join('') + '</ol>';
}
var REGOLE_IMPRONTA = '7451e09da57973f536229065cd428e874edb998e68eafc238581ae3487cae736';
function sbloccaRegole() {
  try {
    var m = /[?&]regole=([^&#]*)/.exec(location.search || '');
    if (!m) return Promise.resolve();
    var parola = decodeURIComponent(m[1]);
    var pulisci = function () { try { history.replaceState(null, '', location.pathname); } catch (e) {} };
    if (parola === '0') { localStorage.removeItem('REGOLE'); REGOLE = false; pulisci(); return Promise.resolve(); }
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.resolve();
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(parola)).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      if (hex === REGOLE_IMPRONTA) { localStorage.setItem('REGOLE', '1'); REGOLE = true; }
      pulisci();
    }).catch(function () {});
  } catch (e) { return Promise.resolve(); }
}
function pad(n) { return String(n).padStart(2, '0'); }
function showErr(msg) { var e = $('err'); e.style.display = 'block'; e.innerHTML = msg; }
function clearErr() { $('err').style.display = 'none'; }
function genCell(g) { return g.cn + '<em>' + g.en + '</em>'; }

function setNow() {
  var d = new Date();
  $('date').value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  $('time').value = pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function build() {
  clearErr();
  var _tp = $('trendpanel'); if (_tp) _tp.style.display = 'none';
  var _fb = $('forexbar'); if (_fb) _fb.style.display = 'none';
  var _ly = $('lypanel'); if (_ly) _ly.style.display = 'none';
  var _db = $('dlrblock'); if (_db) _db.style.display = '';   // manual mode: the DLR chart is all there is
  var _di = $('date'); if (_di) { _di.readOnly = false; _di.title = ''; }
  if (!window.XKDGSolarTime || !window.XKDGJieQiGMT || !window.XKDGDaLiuRen || !(window.Solar || window.Lunar)) {
    return showErr('<b>Engine not loaded.</b> This page needs lunar.js, solar-time.js, jieqi-gmt.js and daliuren.js (in that order) in the same folder.');
  }
  var dv = $('date').value, tv = $('time').value;
  if (!dv || !tv) return showErr('<b>Enter a date and time.</b>');
  var dp = dv.split('-').map(Number), tp = tv.split(':').map(Number);
  var y = dp[0], mo = dp[1], d = dp[2], h = tp[0], mi = tp[1];
  var lon = parseFloat($('longitude').value);
  var utcH = parseFloat($('utc-offset').value) || 0, dst = $('dst').checked;
  if (!isFinite(lon)) return showErr('<b>Enter a longitude</b> (degrees East, e.g. 16.3738 for Vienna).');
  var tzOffsetMin = -(utcH * 60 + (dst ? 60 : 0));

  var pillars, chart;
  try {
    var utcMs = window.XKDGSolarTime.utcFromCivil(y, mo, d, h, mi, 0, tzOffsetMin);
    pillars = window.XKDGSolarTime.pillarsFromUtc(utcMs, lon);
    chart = window.XKDGDaLiuRen.buildChartFromInstant(utcMs, lon);
  } catch (e) {
    return showErr('<b>Compute error:</b> ' + e.message);
  }
  if (!pillars || !chart || chart.error) {
    return showErr('<b>Could not build the chart:</b> ' + ((chart && chart.error) || 'missing lunar-javascript Solar'));
  }
  render(pillars, chart);
}

function render(pillars, c) {
  // four pillars header
  var cols = [['Hour 時', pillars.hour, false], ['Day 日', pillars.day, true],
              ['Month 月', pillars.month, false], ['Year 年', pillars.year, false]];
  $('pillars').innerHTML = cols.map(function (col) {
    return '<div class="pillar ' + (col[2] ? 'dayMaster' : '') + '"><div class="plab">' +
      col[0] + '</div><div class="gz">' + col[1] + '</div></div>';
  }).join('');

  // three transmissions (stacked vertically)
  var stages = [['初傳', 'Initial', 'chu'], ['中傳', 'Middle', 'zhong'], ['末傳', 'Final', 'mo']];
  $('three').innerHTML = stages.map(function (s) {
    var m = c.transmission.threeDetailed[s[2]], bird = m.general.cn === '朱雀';
    var col = bird ? 'color:var(--cinnabar)' : (m.isVoid ? 'color:var(--void)' : '');
    return '<div class="msg ' + (m.isVoid ? 'void' : '') + '">' +
      '<div class="stage"><span class="scn">' + s[0] + '</span><span class="sen">' + s[1] + ' Message</span></div>' +
      '<div class="glyph" style="' + col + '">' + m.branch + '</div>' +
      '<div class="meta"><div class="gen">' + genCell(m.general) + '</div>' +
      '<div class="rel">' + m.relation.cn + ' ' + m.relation.en + (m.isVoid ? ' · 空' : '') + '</div></div></div>';
  }).join('');

  // method banner
  var t = c.transmission, en = METHOD_EN[t.method] || '';
  $('methodWrap').innerHTML = '<span class="method ' + (t.needsValidation ? 'flag' : '') + '">' +
    '<span class="cn">' + t.method + '</span>' + en +
    (t.needsValidation ? '<span class="warn">· rule-coded, confirm vs reference</span>' : '') + '</span>';

  // four lessons, 1st on the right
  var order = [3, 2, 1, 0], labels = { 0: '1st', 1: '2nd', 2: '3rd', 3: '4th' };
  $('lessons').innerHTML = order.map(function (i) {
    var L = c.fourLessons[i];
    var mark = L.zei ? '<b style="color:var(--cinnabar)">賊</b> Zei'
             : (L.ke ? '<b style="color:var(--azure)">克</b> Ke' : '');
    var bird = L.top.general.cn === '朱雀';
    var col = (bird ? 'color:var(--cinnabar)' : '') + (L.top.isVoid ? ';color:var(--void)' : '');
    return '<div class="lesson"><div class="lgen">' + L.top.general.cn + '<em>' + L.top.general.en + '</em></div>' +
      '<div class="ltop" style="' + col + '">' + L.top.branch + '</div>' +
      '<div class="lbot">' + (L.stem || L.bottom) + '</div>' +
      '<div class="lnum">' + labels[i] + ' ' + mark + '</div></div>';
  }).join('');

  // 12-palace square: 巳午未申 / 辰··酉 / 卯··戌 / 寅丑子亥
  var layout = [['巳', '午', '未', '申'], ['辰', null, null, '酉'], ['卯', null, null, '戌'], ['寅', '丑', '子', '亥']];
  var pmap = {}; c.generals.palaces.forEach(function (p) { pmap[p.earth] = p; });
  var cells = '';
  for (var r = 0; r < 4; r++) for (var col2 = 0; col2 < 4; col2++) {
    var e = layout[r][col2];
    if (e === null) { if (r === 1 && col2 === 1) cells += centerCell(c); continue; }
    var p = pmap[e];
    var cls = [p.general.cn === '貴人' ? 'nobleman' : '', p.general.cn === '朱雀' ? 'bird' : '', p.isVoid ? 'void' : ''].join(' ');
    cells += '<div class="cell ' + cls + '" style="grid-row:' + (r + 1) + ';grid-column:' + (col2 + 1) + '">' +
      '<span class="earth">' + e + '</span><div class="gen">' + genCell(p.general) + '</div>' +
      '<div class="rel">' + p.relation.cn + ' ' + p.relation.en + '</div>' +
      '<div class="heaven">' + p.heaven + '</div></div>';
  }
  $('grid').innerHTML = cells;

  var tst = c.source ? c.source.tst : null;
  $('note').textContent =
    (tst ? 'TST ' + tst.y + '-' + pad(tst.mo) + '-' + pad(tst.d) + ' ' + pad(tst.h) + ':' + pad(tst.mi) + ' · ' : '') +
    '占時 hour ' + c.hourBranch + ' · ' + c.generals.dayNight + ' → 貴人 Nobleman ' + c.generals.nobleman +
    ', arrives at earth ' + c.generals.earthPalace + ', generals run ' + c.generals.direction +
    '. 驛馬 Post-Horse ' + c.postHorse + '.';

  renderDuello(c);

  ['pillars', 'three', 'methodWrap', 'lessons', 'grid'].forEach(function (id) {
    var n = $(id); n.classList.remove('fade'); void n.offsetWidth; n.classList.add('fade');
  });
}

/* ============================================================================
 * DUELLO HOST/GUEST — lettura del DLR dettata da Edu il 01/09/2026 (S33).
 * Host = stelo del giorno nel suo palazzo (癸→丑, 庚→申, 辛→戌): per EURUSD è EUR.
 * Guest = ramo del giorno: per EURUSD è USD.
 * Ogni lato si legge sulla terna SEDE · CAVALIERE · ARRIVO (1ª-2ª lezione per lo
 * host, 3ª-4ª per il guest). Il pannello MOSTRA la lettura, non decide il trade:
 * nessuna di queste regole è nel segnale, sono tutte in osservazione.
 * ========================================================================== */
function renderDuello(c) {
  var box = $('duello'); if (!box) return;
  var WXB = { '子':'Water','丑':'Earth','寅':'Wood','卯':'Wood','辰':'Earth','巳':'Fire',
              '午':'Fire','未':'Earth','申':'Metal','酉':'Metal','戌':'Earth','亥':'Water' };
  var GENN = { Wood:'Fire', Fire:'Earth', Earth:'Metal', Metal:'Water', Water:'Wood' };
  var CTRLL = { Wood:'Earth', Earth:'Water', Water:'Fire', Fire:'Metal', Metal:'Wood' };
  var STEMEL = { '甲':'Wood','乙':'Wood','丙':'Fire','丁':'Fire','戊':'Earth','己':'Earth',
                 '庚':'Metal','辛':'Metal','壬':'Water','癸':'Water' };
  var TOMBA = { Wood:'未', Fire:'戌', Metal:'丑', Water:'辰' };
  var LU = { '甲':'寅','乙':'卯','丙':'巳','戊':'巳','丁':'午','己':'午','庚':'申','辛':'酉','壬':'亥','癸':'子' };
  var TRI = { '申子辰':'Water', '亥卯未':'Wood', '寅午戌':'Fire', '巳酉丑':'Metal' };
  var DIR = { '寅卯辰':'Wood', '巳午未':'Fire', '申酉戌':'Metal', '亥子丑':'Water' };
  var IT = { Wood:'Legno', Fire:'Fuoco', Earth:'Terra', Metal:'Metallo', Water:'Acqua' };
  var BR = '子丑寅卯辰巳午未申酉戌亥';
  var L = c.fourLessons; if (!L || L.length < 4) { box.innerHTML = ''; return; }
  var vuoti = c.hourVoid || [];
  var vuota = function (b) { return vuoti.indexOf(b) >= 0; };

  function figura(rami) {
    var out = [];
    [[TRI, '三合 trigono'], [DIR, '方合 direzionale']].forEach(function (par) {
      for (var t in par[0]) {
        var dentro = 0, pieni = 0;
        for (var i = 0; i < 3; i++) {
          if (rami.indexOf(t.charAt(i)) >= 0) { dentro++; if (!vuota(t.charAt(i))) pieni++; }
        }
        if (dentro >= 2) out.push({ fig: t, el: par[0][t], grado: (dentro === 3 && pieni === 3) ? 3 : 2, tipo: par[1] });
      }
    });
    out.sort(function (a, b) { return b.grado - a.grado; });
    return out[0] || null;
  }
  function moto(cav, arr) {
    if (WXB[cav] !== WXB[arr]) return null;
    var d = (BR.indexOf(arr) - BR.indexOf(cav) + 12) % 12, p = (WXB[cav] === 'Earth') ? 3 : 1;
    return d === p ? 'avanza' : (d === 12 - p ? 'retrocede' : null);
  }
  function lato(nome, sede, cav, arr) {
    var note = [];
    if (vuota(sede)) note.push('sede vuota');
    if (cav.isVoid) note.push('cavaliere vuoto');
    else {
      if (GENN[WXB[cav.branch]] === WXB[arr.branch] && arr.relation.cn === '妻財') note.push('genera Ricchezza');
      if (cav.branch === LU[c.dayStem]) note.push('祿 Lu del giorno in sella');
    }
    var f = figura([sede, cav.branch, arr.branch]);
    if (f) note.push(f.tipo + ' ' + f.fig + ' ' + IT[f.el] + (f.grado === 3 ? ' COMPLETO' : ' incompleto'));
    var m = moto(cav.branch, arr.branch);
    if (m) {
      var dove = [];
      if (arr.branch === c.monthGeneral.branch) dove.push('sul 月將');
      if (arr.branch === c.postHorse) dove.push('sul 驛馬 Cavallo');
      note.push('il ' + cav.relation.cn + ' ' + m + (dove.length ? ' ' + dove.join(' e ') : ''));
    }
    return { nome: nome, sede: sede, cav: cav, arr: arr, fig: f, note: note };
  }
  var H = lato('HOST · stelo del giorno ' + c.dayStem, L[0].bottom, L[0].top, L[1].top);
  var G = lato('GUEST · ramo del giorno ' + c.dayBranch, L[2].bottom, L[2].top, L[3].top);

  var verdetto = '—', perche = 'nessuna figura decide';
  if (H.fig && G.fig && H.fig.grado === 3 && G.fig.grado === 3) {
    if (CTRLL[H.fig.el] === G.fig.el) { verdetto = 'HOST'; perche = IT[H.fig.el] + ' controlla ' + IT[G.fig.el]; }
    else if (CTRLL[G.fig.el] === H.fig.el) { verdetto = 'GUEST'; perche = IT[G.fig.el] + ' controlla ' + IT[H.fig.el]; }
  } else if (H.fig && H.fig.grado === 3 && (!G.fig || G.fig.grado < 3)) { verdetto = 'HOST'; perche = 'figura completa contro incompleta'; }
  else if (G.fig && G.fig.grado === 3 && (!H.fig || H.fig.grado < 3)) { verdetto = 'GUEST'; perche = 'figura completa contro incompleta'; }

  // ora e giorno: il carattere dello stelo dell'ora e la sua tomba nel ramo del giorno
  var oraRiga = '';
  if (c.hourStem) {
    var eO = STEMEL[c.hourStem], eD = STEMEL[c.dayStem], ch;
    if (eD === eO) ch = 'B Fratelli';
    else if (GENN[eD] === eO) ch = 'C Figli';
    else if (GENN[eO] === eD) ch = 'P Genitori';
    else if (CTRLL[eD] === eO) ch = 'W Ricchezza';
    else ch = 'G Ufficiale';
    oraRiga = 'ora ' + c.hourStem + ' = ' + ch + ' per lo host' +
      (TOMBA[eO] === c.dayBranch ? ' · va in TOMBA 墓 nel ramo del guest' : '');
  }
  var cel = 'padding:6px 8px;vertical-align:top;font-size:13px;line-height:1.45';
  box.innerHTML =
    '<div style="margin-top:14px;border:1px solid rgba(128,128,128,.35);border-radius:8px;overflow:hidden">' +
    '<div style="padding:6px 8px;font-weight:600;background:rgba(128,128,128,.12);font-size:13px">' +
      'Duello host/guest · lettura in osservazione (non entra nel segnale)</div>' +
    '<table style="width:100%;border-collapse:collapse">' +
    [H, G].map(function (S) {
      return '<tr><td style="' + cel + ';width:38%"><b>' + S.nome + '</b><br>' +
        S.sede + ' → ' + S.cav.branch + ' → ' + S.arr.branch + '</td>' +
        '<td style="' + cel + '">' + (S.note.length ? S.note.join('<br>') : '—') + '</td></tr>';
    }).join('') +
    '<tr><td style="' + cel + '"><b>Verdetto delle figure</b></td><td style="' + cel + '">' +
      (verdetto === '—' ? '—' : 'vince ' + verdetto + ' (' + perche + ')') +
      (oraRiga ? '<br>' + oraRiga : '') + '</td></tr>' +
    '</table></div>';
}

function centerCell(c) {
  var v = c.hourVoid ? c.hourVoid.join(' ') : '—';
  var season = (c.source && c.source.zhongQi) || '';
  return '<div class="center" style="grid-row:2/4;grid-column:2/4">' +
    '<div><span class="k">Season 中氣</span><div class="v">' + season + '</div></div><hr>' +
    '<div><span class="k">Month General 月將</span><div class="v mg">' + c.monthGeneral.branch +
      '<em>' + c.monthGeneral.name + '</em></div></div><hr>' +
    '<div><span class="k">Hour Void 旬空</span><div class="v void">' + v + '</div></div></div>';
}

/* ---------- Forex mode: daily 00:00 GMT seeds from the Worker ---------- */
var WORKER_URL = 'https://trading-forex-seed.decumano16.workers.dev/';
var FOREX_LON = 0;          // 0° Greenwich for the day pillar & 月將 at 00:00 GMT
var forexData = null;
var METHOD = 'pb';          // 'dlr' | 'pb' (default PB, 17/08/2026) — chosen with the toggle, re-renders the trend panel
var lastTrendArgs = null;   // remember the last renderTrend inputs so the toggle can re-render
var pbManual = null;        // {sup, inf, linea} when the user overrides the trigrams by hand, else null

async function loadForex() {
  clearErr();
  var bar = $('forexbar'); bar.style.display = 'block';
  bar.innerHTML = '<span class="fxdate">Loading forex feed…</span>';
  try {
    var res = await fetch(WORKER_URL, { cache: 'no-store' });
    forexData = await res.json();
  } catch (e) {
    bar.style.display = 'none';
    return showErr('<b>Could not reach the forex feed.</b> ' + e.message);
  }
  if (!forexData || !forexData.rows) {
    bar.style.display = 'none';
    return showErr('<b>Feed returned no data.</b> ' + ((forexData && forexData.error) || ''));
  }
  renderForexBar();
  var tg = $('fxtag'); if (tg) tg.textContent = 'Forex · ' + forexData.date + ' 00:00 GMT · ' + forexData.rows.filter(function (r) { return r.status === 'ok'; }).length + ' cross nel feed';
}

function renderForexBar() {
  var bar = $('forexbar');
  var ok = forexData.rows.filter(function (r) { return r.status === 'ok'; });
  var errs = forexData.rows.filter(function (r) { return r.status !== 'ok'; }).map(function (r) { return r.cross; });
  // keep the DATE field honest: in forex mode the date comes from the feed, not from the input
  var fd = forexData.date.split('-');
  var di = $('date');
  if (di) { di.value = forexData.date; di.readOnly = true; di.title = 'In Forex mode the date comes from the feed (00:00 GMT of the trading day). Press "Build chart" to go back to manual mode.'; }
  var head = '<span class="fxdate">Forex · ' + forexData.date + ' 00:00 GMT · 0° Greenwich · date driven by the feed</span>';
  var pills = ok.map(function (r) {
    var known = (r.emaConsolidated === true || r.emaConsolidated === false);
    var choppy = (r.emaConsolidated === false);
    var fragile = (r.seedFragile === true);                       // seed boundary guard
    var arrow = r.direction === 'up' ? '↑' : r.direction === 'down' ? '↓' : '';
    var tip = !known
      ? 'Consolidation filter unavailable — the feed has no EMA history for this cross.'
      : (choppy
        ? 'EMA not consolidated — ' + r.emaChanges + ' reversals in the last 10 days. Filtered out, but still clickable.'
        : 'EMA consolidated — ' + r.emaChanges + ' reversals in the last 10 days.');
    if (fragile) {
      tip = 'NO TRADE — the 00:00 price is only ' + r.seedEdgePips + ' pip from the seed-bucket edge, ' +
        'so another data source could give a different 地支 (Earthly Branch) and a different chart. ' +
        'The day is not well defined. || ' + tip;
    }
    var cls = (!known ? ' unknown' : (choppy ? ' choppy' : '')) + (fragile ? ' fragile' : '');
    return '<button class="pill' + cls + '" data-cross="' + r.cross +
      '" data-branch="' + r.branch + '" data-choppy="' + (choppy ? '1' : '0') +
      '" data-fragile="' + (fragile ? '1' : '0') + '" title="' + tip + '">' +
      r.cross + ' <b>' + r.branch + '</b>' +
      (arrow ? ' <i class="dir ' + r.direction + '">' + arrow + '</i>' : '') +
      (fragile ? ' <i class="warn">⛔</i>' : '') +
      (choppy ? ' <i class="warn">⚠</i>' : '') + (!known ? ' <i class="warn">?</i>' : '') + '</button>';
  }).join('');
  var nChoppy = ok.filter(function (r) { return r.emaConsolidated === false; }).length;
  var nUnknown = ok.filter(function (r) { return r.emaConsolidated !== true && r.emaConsolidated !== false; }).length;
  var nFragile = ok.filter(function (r) { return r.seedFragile === true; }).length;
  // Fail loudly, never silently: an older Worker does not send the field at all, and a missing
  // field must not be read as "the seed is safe".
  var guardMissing = ok.filter(function (r) { return !('seedEdgePips' in r); }).length;
  var legend = '';
  if (guardMissing) {
    legend += '<span class="fxstale">⛔ SEED BOUNDARY GUARD NOT ACTIVE — this feed was produced by an older Worker ' +
      '(generated ' + (forexData.generatedAt || '?') + ') that does not send seedEdgePips. ' +
      'No cross is being checked against the seed edge: the signals below are NOT the ones the backtest measured. ' +
      'Redeploy the Worker and call /run.</span>';
  }
  if (nUnknown) {
    legend += '<span class="fxstale">⚠ Consolidation filter NOT ACTIVE — this feed was produced by an older Worker ' +
      '(generated ' + (forexData.generatedAt || '?') + '). Redeploy the Worker and call /run. ' +
      'Until then no cross is being filtered.</span>';
  }
  if (nFragile) {
    legend += '<span class="fxlegend">⛔ = 00:00 price within 3 pip of the seed-bucket edge — the 地支 is not ' +
      'reproducible across data sources, so the day is NO TRADE.</span>';
  }
  if (!nUnknown && nChoppy) {
    legend += '<span class="fxlegend">⚠ = EMA not consolidated (3+ reversals in 10 days) — not recommended, but you can still open them.</span>';
  }
  bar.innerHTML = head + '<div class="pills">' + pills + '</div>' + legend +
    (errs.length ? '<span class="fxerr">no data (market closed?): ' + errs.join(', ') + '</span>' : '');
  bar.querySelectorAll('.pill').forEach(function (b) {
    b.addEventListener('click', function () { selectForexCross(b.dataset.cross, b.dataset.branch, b); });
  });
  // prefer the first genuinely tradable cross: consolidated EMA and a reproducible seed
  var pillsEls = bar.querySelectorAll('.pill');
  var first = null;
  for (var i = 0; i < pillsEls.length; i++) {
    if (pillsEls[i].dataset.choppy === '0' && pillsEls[i].dataset.fragile === '0') { first = pillsEls[i]; break; }
  }
  if (!first) for (var i2 = 0; i2 < pillsEls.length; i2++) { if (pillsEls[i2].dataset.choppy === '0') { first = pillsEls[i2]; break; } }
  if (!first) first = pillsEls[0];
  if (first) selectForexCross(first.dataset.cross, first.dataset.branch, first);
}

function selectForexCross(cross, branch, btn) {
  clearErr();
  pbManual = null;   // choosing another cross drops any manual trigram override
  if (!window.XKDGDaLiuRen || !window.XKDGSolarTime) return showErr('<b>Engine not loaded.</b>');
  // La carta si costruisce nell'istante in cui a Greenwich entra il nuovo giorno in TEMPO
  // SOLARE VERO: le 00:00 GMT corrette per l'equazione del tempo, che nell'anno oscilla di
  // circa un quarto d'ora. Da quell'istante escono tutti i pilastri.
  // (Prima si campionava a mezzogiorno GMT per aggirare lo scatto del pilastro del giorno
  //  a 00:00:00 esatte; quella scorciatoia leggeva il 節 dodici ore troppo tardi e sbagliava
  //  il ramo del mese nei giorni in cui il passaggio cade fra mezzanotte e mezzogiorno —
  //  per esempio il 07/12/2023, Daxue alle 09:32 GMT. Corretto l'08/08/2026.)
  var d = forexData.date.split('-').map(Number);
  var utcMs = (function () {
    var approx = Date.UTC(d[0], d[1] - 1, d[2], 0, 0, 0), ms = approx;
    for (var i = 0; i < 3; i++)
      ms = approx - window.XKDGSolarTime.equationOfTimeMinutes(new Date(ms)) * 60000;
    return ms;
  })();
  var p = window.XKDGSolarTime.pillarsFromUtc(utcMs, FOREX_LON);
  var chart = window.XKDGDaLiuRen.buildChartFromForexSeed(utcMs, FOREX_LON, branch);
  if (!p || !chart || chart.error) {
    return showErr('<b>Could not build chart:</b> ' + ((chart && chart.error) || 'pillars failed'));
  }
  var pillars = { year: p.year, month: p.month, day: p.day, hour: chart.source.hourPillar };
  var bar = $('forexbar');
  bar.querySelectorAll('.pill').forEach(function (x) { x.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  render(pillars, chart);
  $('note').textContent = cross + ' · seed ' + branch + ' → 占時 (Divination-Hour) · ' + $('note').textContent;
  var row = (forexData.rows || []).filter(function (r) { return r.cross === cross; })[0] || null;
  renderTrend(cross, chart, d, row);
}

/* ---------------- REPORT GIORNALIERO — tutti e nove i cross insieme ----------------
 * Un solo bottone analizza ogni cross del feed e stampa in fondo alla pagina cosa
 * tradare e come, evidenziando i cross da NON tradare con il motivo.
 * La catena e' identica a quella del pannello a schermo, cross per cross:
 *   seme del feed -> carta -> Plum Blossom -> Liu Yao -> verdetto S9 (PB + LY + rafforzativi).
 * Non tocca la selezione corrente ne' l'inserimento manuale dei trigrammi.
 */
function istanteUtcDelGiorno(dArr) {
  // 00:00 GMT corrette per l'equazione del tempo (stesso istante per tutti i cross)
  var approx = Date.UTC(dArr[0], dArr[1] - 1, dArr[2], 0, 0, 0), ms = approx;
  for (var i = 0; i < 3; i++)
    ms = approx - window.XKDGSolarTime.equationOfTimeMinutes(new Date(ms)) * 60000;
  return ms;
}

function analizzaCrossPerReport(r, utcMs, dateStr) {
  var out = { cross: (r && r.cross) || '—', branch: (r && r.branch) || null,
              signal: null, segue: null, motivo: '', decisore: '', avviso: '' };
  if (!r || r.status !== 'ok') { out.signal = 'NO TRADE'; out.motivo = 'nessun dato dal feed (mercato chiuso?)'; return out; }
  // gli stessi tre filtri del pannello: seme sul bordo, EMA non consolidata, trend assente
  if (r.seedFragile === true) {
    out.signal = 'NO TRADE';
    out.motivo = 'seme a ' + r.seedEdgePips + ' pip dal bordo: un altro dato darebbe un altro ramo, il giorno non e\' definito';
    return out;
  }
  if (r.emaConsolidated === false) {
    out.signal = 'NO TRADE';
    out.motivo = 'EMA non consolidata (' + r.emaChanges + ' inversioni negli ultimi 10 giorni)';
    return out;
  }
  if (!(r.emaConsolidated === true)) out.avviso = 'filtro di consolidamento non attivo su questo feed';
  var dir = r.direction === 'up' ? 'up' : r.direction === 'down' ? 'down' : null;
  if (!dir) { out.signal = 'NO TRADE'; out.motivo = 'trend EMA assente o piatto'; return out; }
  out.trend = dir === 'up' ? 'LONG' : 'SHORT';

  try {
    var chart = window.XKDGDaLiuRen.buildChartFromForexSeed(utcMs, FOREX_LON, r.branch);
    if (!chart || chart.error) { out.signal = 'NO TRADE'; out.motivo = 'carta non costruibile'; return out; }
    var yearBranch = (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(1) : null;

    // --- Plum Blossom: dice se il trend va seguito o no
    var pb = window.XKDGPlumBlossom.read(r.seed, chart.dayBranch, chart.monthBranch,
      yearBranch, chart.dayStem || null, (r.emaRun != null) ? r.emaRun : null);
    if (!pb || pb.error) { out.signal = 'NO TRADE'; out.motivo = 'lettura Plum Blossom non disponibile'; return out; }
    // PB CHE NON SCIOGLIE (24/10/2026). Scritta la lettura col PB muto (Edu: "Correggi assolutamente"): il pareggio non
    // sciolto o il clash giorno/mese fanno tacere solo il PB e Leggo io legge con gli altri metodi. MISURA (misura_vivo.js
    // ORARIO=full1h.json, 1.527 cross-giorno 2020-26): su quelle carte TUTTI i metodi stanno al 50% (LY 49,4 · lettura 49,6 ·
    // DLR 51,7 · D 48,6 · PBF 50,1%); Lio 2020-23 729 trade 51,4% +61 · 2024-26 610 50,7% +772 · conclusione forte 48,5/45,0%.
    // La carta che il PB non scioglie non si legge nemmeno con gli altri metodi: il fermo resta (default). In attesa di Edu:
    // localStorage PB_MUTO_LEGGE=1 accende la lettura col PB muto (solo con SCALA=LEGGOIO).
    var pbNullo = (pb.segue === null);
    var scalaPB = (typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('SCALA')) || 'LEGGOIO';
    var pbMutoLegge = typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('PB_MUTO_LEGGE') === '1';
    if (pbNullo) {
      out.pbMuto = pb.noTradeClash ? 'clash giorno/mese: la carta non scioglie' : 'pareggio non sciolto nella carta';
      if (scalaPB !== 'LEGGOIO' || !pbMutoLegge) { out.signal = 'NO TRADE'; out.motivo = out.pbMuto; return out; }
    }
    var pbDir = pbNullo ? null : (dir === 'up') ? (pb.segue ? 'LONG' : 'SHORT') : (pb.segue ? 'SHORT' : 'LONG');

    // --- Liu Yao: verdetto AUTONOMO del termometro sulla stessa carta.
    // POLITICA C→S2 (Edu, 28/08/2026): si opera la CONVALIDA (PB e LY concordano).
    // Il CONTRASTO (PB e LY opposti) non si opera mai. Dove il LY TACE, il PB e' la
    // RISERVA S2: diventa operativo solo nei giorni senza nessuna convalida.
    var finale = pbDir, decisore = 'solo Plum Blossom (Liu Yao non disponibile)';
    out.classe = 'tace';
    var LYM = window.XKDGLiuYao;
    if (LYM) {
      var ly = LYM.read(r.seed, chart.dayBranch, chart.monthBranch, yearBranch, chart.dayStem || null);
      if (ly && !ly.error) {
        // TERMOMETRO CANONICO (Edu, 27/08/2026): il report usa SOLO le vie cablate e decise,
        // niente altro. Gli interruttori del termometro a schermo (localStorage) servono per
        // le prove e NON devono entrare qui: se ne resta uno spento per distrazione, il report
        // del giorno dopo darebbe un verdetto diverso da quello del sistema senza avvisare.
        var oraB0 = LYM.oraDalSeme(r.seed);
        var stD = steliDiData(dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, oraB0);
        var ctxT = { oraBranch: oraB0, emaDir: dir, capolineaEl: capolineaDelFlusso(chart),
                     corpoEl: pb.trend ? pb.trend.el : null, date: dateStr,
                     yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem,
                     yearBranch: yearBranch };   // (S36-bis) serve alla §137 e alle vie del Tai Sui
        var t = LYM.termometro(ly, ctxT, {}, {});
        var lyDir = (t && t.dir) || null;
        out.lyDir = lyDir;
        out.lySez = (t && t.sezione) || null;
        // MOTORE DI LETTURA (S47): dal 16/09/2026 (S48) conta nella scala come livello D, col DLR.
        var lett = letturaMotore(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, dir);
        out.lettDir = lett.dir; out.lettGradino = lett.gradino; out.lettPerche = lett.perche; out.lettRacconto = lett.racconto;
        // SISTEMA-TREND (S51, Edu 19-20/09/2026): voce informativa, NON conta nella scala. Legge se il
        // mercato segue il trend EMA dalla mobile e dal tocco della data (trend_ly.js). Ha bisogno
        // del giorno che ha iniziato il trend: la corsa della EMA (emaRun del feed) portata indietro
        // sui giorni di mercato (si saltano i sabati).
        var st = letturaTrend(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, r, dir);
        out.stDir = st.dir; out.stPunti = st.punti; out.stVerdetto = st.verdetto; out.stRacconto = st.racconto; out.stInizio = st.inizio;
        // METODO DEL TREND (S54, Edu 09/10/2026, lettura_trend.js): la carta LY letta SOLO col sistema del trend
        // (S = trend, Y = contro-trend, 12 regole di Edu). Voce informativa, NON conta nella scala: sulle 3.309
        // carte parla su 1.123 al 48%; col DLR concorde 60%. Da studiare nella prossima chat sulle carte perse.
        var mt = metodoTrend(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, dir);
        out.mtDir = mt.dir; out.mtPunti = mt.punti; out.mtVerdetto = mt.verdetto; out.mtRacconto = mt.racconto;
        out.osserva = osservaBestie(ly, chart.monthBranch);
        // SISTEMA D (S57, Edu 17/10/2026): la regola della carta (esagramma + linea mobile) dal catalogo livello_d.js.
        var sd = sistemaD(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, dir);
        out.dDir = sd.dir; out.dRegola = sd.regola; out.dForma = sd.forma;
        // COLPO DEL MESE (S58, Edu 19/10/2026 "devi cablarlo"): la bestia del mese che controlla una sede, o il mese che la
        // combina e la controlla -> quella sede perde (colpo_mese.js; 307 carte, 58,6%; 2024-26 fuori campione 57,9% su 145).
        var cmo = colpoMese(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, dir);
        out.cmDir = cmo.dir; out.cmPerche = cmo.perche;
        // METODO SEMPLIFICATO (S58, Edu 20/10/2026 "deve entrare nella piramide"): solo la linea mobile letta rispetto al trend,
        // 62 regole su tutto il backtest (semplificato.js). Ultimo gradino della piramide DLR, sulle carte che nessuno prende.
        try { if (window.Semplificato && ly && !ly.error) { var smp = window.Semplificato.leggi(ly, chart.dayBranch, chart.monthBranch, dir); out.sempDir = smp.dir; out.sempRegola = smp.regola; } } catch (eS) { out.sempRegola = 'semplificato non disponibile: ' + eS.message; }
        // SISTEMA LY PER FORMA (S58, Edu 17/10/2026): la regola della forma dice alto o basso (livello_ly.js), senza il trend.
        var sly = sistemaLY(ly, dateStr, yearBranch, chart.monthBranch, chart.dayStem || null, chart.dayBranch, oraB0, dir);
        out.lyfDir = sly.dir; out.lyfRegola = sly.regola; out.lyfForma = sly.forma;
        // SISTEMA PB PER FORMA (S58, Edu 17/10/2026): la regola della carta Plum Blossom dice se segue il trend (livello_pb.js).
        try { var spb = window.SistemaPB ? window.SistemaPB.leggi(pb, dir) : {}; out.pbfDir = spb.dir || null; out.pbfRegola = spb.regola || null; out.pbfForma = spb.forma || null; }
        catch (ePB) { out.pbfDir = null; out.pbfRegola = 'sistema PB per forma non disponibile: ' + ePB.message; }
        // --- TRE SISTEMI (Edu, 03/09/2026 S36): oltre a PB e LY si annotano il verdetto del
        // SISTEMA ATTUALE (PB + LY + rafforzativi, canonico = combinaS9 con tutte le vie accese)
        // e il verdetto del motore DA LIU REN (motore_dlr.js, stessa carta del pannello).
        out.pbDir = pbDir; out.pbHu = pb.huGua || null; out.pbYongApice = !!pb.yongApice;   // Hu Gua del PB: via del PB in Leggo io (Edu, 23/10/2026)
        try { var cmb = LYM.combinaS9(ly, ctxT, pbDir, {}, {}, {}); out.attuale = (cmb && cmb.finale) || pbDir; }
        catch (e2) { out.attuale = pbDir; }
        out.dlrDir = null; out.dlrVia = null;
        try {
          var MD = window.XKDGMotoreDLR, L4 = chart.fourLessons, t3 = chart.transmission && chart.transmission.three;
          if (MD && L4 && L4.length >= 4 && t3) {
            var cartaD = { steloGiorno: chart.dayStem, ramoGiorno: chart.dayBranch,
              palazzoHost: (L4[0].bottom && L4[0].bottom.branch) || L4[0].bottom,
              R1: L4[0].top.branch, R2: L4[1].top.branch, R3: L4[2].top.branch, R4: L4[3].top.branch,
              metodo: chart.transmission.method, vuoti: chart.hourVoid || [],
              generaleMese: chart.monthGeneral && chart.monthGeneral.branch, oraRamo: chart.hourBranch, treMessaggi: t3,
              spiritoR1: (L4[0].top.general && L4[0].top.general.cn) || null,
              ramoMese: chart.monthBranch || null, generaleOra: generaleSopraOra(chart),
              // S39: l'anno entra nella carta (influenza degli istituzionali). Per ora
              // nessuna via lo usa: serve a poterlo cablare senza rompere la parita'.
              // S40: il seme entra nella carta (diviso per 60 da' un pilastro del ciclo).
              seme: (r && r.seed != null) ? r.seed : null,
              ramoAnno: (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(1) : null,
              steloAnno: (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(0) : null };
            var ld = MD.leggi(cartaD);
            out.dlrDir = (ld && ld.dir) || null; out.dlrVia = (ld && ld.via) || null;
            // SISTEMA DLR PER FORMA (S58, Edu 17/10/2026): la regola delle quattro lezioni dice alto o basso (livello_dlr.js).
            if (window.SistemaDLR) { var cartaF = Object.assign({}, cartaD, { spiritoR2: (L4[1].top.general && L4[1].top.general.cn) || null,
                spiritoR3: (L4[2].top.general && L4[2].top.general.cn) || null, spiritoR4: (L4[3].top.general && L4[3].top.general.cn) || null });
              var sdl = window.SistemaDLR.leggi(cartaF); out.dlrfDir = sdl.dir || null; out.dlrfRegola = sdl.regola || null; out.dlrfForma = sdl.forma || null; }
            // S41: distinguere il silenzio per FORMA (carta fuori selezione) dal silenzio per
            // mancanza di attore. Il primo si riammette, il secondo resta silenzio vero.
            out.dlrEscluso = !!(ld && !ld.dir && String(ld.perche || '').indexOf('fuori selezione') >= 0);
          }
        } catch (e3) { out.dlrDir = null; }
        // --- SPIRITI (S41): il Serpente (螣蛇 Teng She) e le Sei Unioni (六合 Liu He) come
        // indicatori del trend. Serpente su R3 -> il mercato segue; su R4 -> non segue.
        // Sei Unioni su R2 o R3 -> non segue. Valgono solo quando ne parla UNO SOLO.
        out.spirito = null; out.spiritoChi = null;
        try {
          var L4s = chart.fourLessons;
          if (L4s && L4s.length >= 4) {
            var nm = function (x) { return (x && x.top && x.top.general && x.top.general.cn) || null; };
            var segue = out.trend, nonSegue = (out.trend === 'LONG') ? 'SHORT' : 'LONG';
            var s3 = nm(L4s[2]) === '螣蛇', s4 = nm(L4s[3]) === '螣蛇';
            var ser = null; if (s3 && !s4) ser = segue; else if (s4 && !s3) ser = nonSegue;
            var u2 = nm(L4s[1]) === '六合', u3 = nm(L4s[2]) === '六合';
            var uni = (u2 || u3) ? nonSegue : null;
            if (ser && !uni) { out.spirito = ser; out.spiritoChi = 'Serpente'; }
            else if (uni && !ser) { out.spirito = uni; out.spiritoChi = 'Sei Unioni'; }
          }
        } catch (e4) { out.spirito = null; out.spiritoChi = null; }
        // --- STELO DEL GIORNO DEBOLE (S41): lo stelo fuori stagione tradisce il trend.
        // Vale per Legno, Terra e Acqua. Metallo e Fuoco tacciono, e tace ogni stelo che sia
        // prospero o in crescita nel mese. Livello A: 196 carte al 76,53%, contro un 70,96%.
        out.steloVoce = null; out.steloEl = null;
        try {
          var WXBs = { '子':'Water','丑':'Earth','寅':'Wood','卯':'Wood','辰':'Earth','巳':'Fire',
                       '午':'Fire','未':'Earth','申':'Metal','酉':'Metal','戌':'Earth','亥':'Water' };
          var STEMELs = { '甲':'Wood','乙':'Wood','丙':'Fire','丁':'Fire','戊':'Earth','己':'Earth',
                          '庚':'Metal','辛':'Metal','壬':'Water','癸':'Water' };
          var GENs = { Wood:'Fire', Fire:'Earth', Earth:'Metal', Metal:'Water', Water:'Wood' };
          var ITs = { Wood:'Legno', Earth:'Terra', Water:'Acqua' };
          var sEl = STEMELs[chart.dayStem], mEl = WXBs[chart.monthBranch];
          if (sEl && mEl && (sEl === 'Wood' || sEl === 'Earth' || sEl === 'Water')) {
            var inStagione = (sEl === mEl) || (GENs[mEl] === sEl);
            if (!inStagione) {
              out.steloVoce = (out.trend === 'LONG') ? 'SHORT' : 'LONG';
              out.steloEl = ITs[sEl];
            }
          }
        } catch (e5) { out.steloVoce = null; out.steloEl = null; }
        out.letta = true;                            // la carta e' stata letta: Leggo io puo' concludere anche col PB muto
        if (pbNullo) {
          out.classe = 'pb muto'; finale = null; decisore = out.pbMuto;
        } else if (lyDir === null) {
          out.classe = 'tace';
          finale = pbDir; decisore = 'PB — il LY tace (riserva S2)';
        } else if (lyDir === pbDir) {
          out.classe = 'convalida';
          finale = pbDir; decisore = 'CONVALIDA: PB e LY concordano' + (t.sezione ? ' · LY via ' + t.sezione : '');
        } else {
          out.classe = 'contrasto';
          out.signal = 'NO TRADE';
          out.segue = null;
          out.motivo = 'contrasto PB↔LY (PB ' + pbDir + ' · LY ' + lyDir + (t.sezione ? ' via ' + t.sezione : '') + '): non si opera';
          out.seed = r.seed; out.sup = (ly && ly.sup) || null; out.inf = (ly && ly.inf) || null;
          out.linea = (ly && ly.linea) || null;
          out.bazi = (chart.source && chart.source.yearPillar ? chart.source.yearPillar : '') + ' ' +
                     (chart.monthBranch || '') + ' ' + (chart.dayStem || '') + (chart.dayBranch || '');
          return out;
        }
      }
    }
    out.signal = finale;
    out.segue = (finale === out.trend);
    out.decisore = decisore;
    if (pbNullo) { out.signal = 'NO TRADE'; out.segue = null; out.motivo = out.pbMuto; }   // decide Leggo io nel report
    // dati della carta, per poterla rileggere a fine giornata dal registro
    out.seed = r.seed;
    out.sup = (ly && ly.sup) || null;
    out.inf = (ly && ly.inf) || null;
    out.linea = (ly && ly.linea) || null;
    out.bazi = (chart.source && chart.source.yearPillar ? chart.source.yearPillar : '') + ' ' +
               (chart.monthBranch || '') + ' ' + (chart.dayStem || '') + (chart.dayBranch || '');
    return out;
  } catch (e) {
    out.signal = 'NO TRADE'; out.motivo = 'errore di lettura: ' + e.message; return out;
  }
}

function renderReportGiornaliero() {
  var box = $('report'); if (!box) return;
  if (!forexData || !forexData.rows) {
    box.style.display = 'block';
    box.innerHTML = '<div style="padding:12px">Il feed forex non e\' ancora caricato. Premi <b>Forex 00:00 GMT</b> e riprova.</div>';
    return;
  }
  var dArr = forexData.date.split('-').map(Number);
  var utcMs = istanteUtcDelGiorno(dArr);
  var esiti = (forexData.rows || []).map(function (r) {
    return analizzaCrossPerReport(r, utcMs, forexData.date);
  });

  // POLITICA C→S2 (Edu, 28/08/2026): le CONVALIDE hanno la priorita'. Se oggi non
  // ce n'e' nessuna, entra la RISERVA S2 (PB dove il LY tace). I contrasti mai.
  var conValide = esiti.filter(function (e) { return e.classe === 'convalida' && (e.signal === 'LONG' || e.signal === 'SHORT'); });
  var riserva   = esiti.filter(function (e) { return e.classe === 'tace' && (e.signal === 'LONG' || e.signal === 'SHORT'); });
  var riservaAttiva = conValide.length === 0 && riserva.length > 0;
  var tradabili = conValide.length ? conValide : (riservaAttiva ? riserva : []);
  var esclusi = esiti.filter(function (e) { return tradabili.indexOf(e) < 0; });
  esclusi.forEach(function (e) {
    if (e.classe === 'tace' && (e.signal === 'LONG' || e.signal === 'SHORT') && !riservaAttiva) {
      e.motivo = 'il LY tace — riserva S2 non attiva (oggi ci sono convalide)';
    }
  });

  var css = {
    card: 'margin:18px 0;border:1px solid rgba(255,255,255,.14);border-radius:10px;overflow:hidden',
    head: 'padding:10px 14px;background:rgba(255,255,255,.05);display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;justify-content:space-between',
    sect: 'padding:10px 14px',
    row:  'display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.07)',
    name: 'min-width:96px;font-weight:700;font-size:15px',
    note: 'flex:1;min-width:180px;font-size:12px;opacity:.75'
  };
  function badge(sig) {
    var col = sig === 'LONG' ? '#3fb950' : sig === 'SHORT' ? '#f85149' : '#8b949e';
    return '<span style="display:inline-block;min-width:74px;text-align:center;padding:3px 10px;border-radius:6px;' +
      'font-weight:800;font-size:13px;letter-spacing:.4px;color:#0e1022;background:' + col + '">' + sig + '</span>';
  }

  var righeOk = tradabili.map(function (e) {
    return '<div class="repline" data-cross="' + e.cross + '" style="' + css.row + ';cursor:pointer">' +
      '<span style="' + css.name + '">' + e.cross + '</span>' + badge(e.signal) +
      '<span style="font-size:12px;opacity:.9">' + (e.segue ? 'segue il trend' : 'non segue il trend') + '</span>' +
      '<span style="' + css.note + '">' + (e.decisore ? 'deciso da: ' + e.decisore : '') +
      (e.avviso ? ' · <b style="color:#e3b341">' + e.avviso + '</b>' : '') + '</span></div>';
  }).join('') || '<div style="padding:8px 0;opacity:.7">Nessun cross da tradare oggi.</div>';

  var righeNo = esclusi.map(function (e) {
    return '<div style="' + css.row + '">' +
      '<span style="' + css.name + ';opacity:.75">' + e.cross + '</span>' + badge('NO TRADE') +
      '<span style="' + css.note + '">' + e.motivo + '</span></div>';
  }).join('') || '<div style="padding:8px 0;opacity:.7">Nessun cross escluso: tutti e nove sono tradabili.</div>';

  var nL = tradabili.filter(function (e) { return e.signal === 'LONG'; }).length;
  var nS = tradabili.filter(function (e) { return e.signal === 'SHORT'; }).length;

  salvaNelRegistro(forexData.date, tradabili);   // il report finisce nel registro dei trade

  // il report gira sempre col termometro canonico: se a schermo qualche via e' spenta lo dice
  var spente = Object.keys(lyToggles).filter(function (k) { return lyToggles[k] === false; }).length;
  var notaCanonica = '<div style="padding:6px 14px;font-size:12px;background:rgba(63,185,80,.08);' +
    'border-bottom:1px solid rgba(255,255,255,.08)">Politica <b>C→S2</b> · termometro <b>canonico</b>: si operano le <b>convalide</b> (PB e LY concordano); i contrasti mai; il PB dove il LY tace entra solo nei giorni senza convalide (riserva S2).' +
    (spente ? ' <b style="color:#e3b341">Nota: a schermo hai ' + spente + ' via' + (spente > 1 ? ' spente' : ' spenta') +
      ' — il report le ignora e le usa comunque accese.</b>' : '') + '</div>';

  box.style.display = 'block';
  box.innerHTML =
    '<div style="' + css.card + '">' +
      '<div style="' + css.head + '">' +
        '<b style="font-size:16px">Report giornaliero · ' + forexData.date + ' 00:00 GMT</b>' +
        '<span style="font-size:12px;opacity:.8">' + tradabili.length + ' da tradare (' + nL + ' long, ' + nS +
        ' short) · ' + esclusi.length + ' da non tradare · politica C→S2' +
        (riservaAttiva ? ' · <b style="color:#e3b341">RISERVA S2 attiva (nessuna convalida oggi)</b>' : ' · convalide') + '</span>' +
      '</div>' + notaCanonica +
      '<div style="' + css.sect + '">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">DA TRADARE' +
        (riservaAttiva ? ' · RISERVA S2 (PB dove il LY tace)' : ' · CONVALIDE') + '</div>' + righeOk +
      '</div>' +
      '<div style="' + css.sect + ';background:rgba(248,81,73,.05);border-top:1px solid rgba(255,255,255,.10)">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">DA NON TRADARE</div>' + righeNo +
      '</div>' +
    '</div>' + '<div id="regbox">' + htmlRegistro() + '</div>';

  // una riga del report apre il cross corrispondente nel pannello sopra
  box.querySelectorAll('.repline').forEach(function (el) {
    el.addEventListener('click', function () {
      var pill = document.querySelector('#forexbar .pill[data-cross="' + el.dataset.cross + '"]');
      if (pill) { selectForexCross(pill.dataset.cross, pill.dataset.branch, pill); pill.scrollIntoView({ block: 'center' }); }
    });
  });
  wireRegistro(box);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------------- REGISTRO DEI TRADE PROPOSTI (Edu, 27/08/2026) ----------------
 * Ogni report viene salvato. A fine giornata, per ogni trade proposto si scrive quanti
 * pip ha fatto (segno + o -). I trade andati male restano evidenziati e il pulsante
 * "Copia i trade perdenti" prepara il blocco da incollare in chat per capire perche'.
 * La carta viene salvata per intero (seme, trigrammi, mutante, Bazi) cosi' e' rileggibile
 * anche a distanza di giorni senza rifare il feed.
 */
/* Esiti automatici: il feed porta i pip fatti dal giorno di trade precedente (campi
 * prevDate / prevMovePip del Worker). Qui si convertono nel guadagno del trade proposto:
 * se il sistema diceva LONG il trade guadagna quanto ha fatto il mercato, se diceva SHORT
 * guadagna il contrario. Un esito scritto a mano non viene mai sovrascritto. */
function aggiornaEsitiDalFeed() {
  if (!forexData || !forexData.rows) return { scritti: 0, disponibile: false };
  var reg = leggiRegistro(), n = 0, disponibile = false;
  forexData.rows.forEach(function (r) {
    if (!r || r.prevDate == null || r.prevMovePip == null) return;
    disponibile = true;
    var giorno = reg[r.prevDate]; if (!giorno) return;
    giorno.forEach(function (t) {
      if (t.cross !== r.cross) return;
      if (typeof t.esito === 'number') return;         // gia' scritto: non toccarlo
      t.esito = Math.round((t.signal === 'LONG') ? r.prevMovePip : -r.prevMovePip);
      t.auto = true; n++;
    });
  });
  if (n) scriviRegistro(reg);
  return { scritti: n, disponibile: disponibile };
}

var REG_KEY = 'report-registro-v1';
function leggiRegistro() {
  try { return JSON.parse(localStorage.getItem(REG_KEY)) || {}; } catch (e) { return {}; }
}
function scriviRegistro(reg) {
  try { localStorage.setItem(REG_KEY, JSON.stringify(reg)); } catch (e) {}
}
function salvaNelRegistro(data, tradabili) {
  var reg = leggiRegistro();
  var vecchi = {};
  (reg[data] || []).forEach(function (t) { vecchi[t.cross] = t.esito; });   // non perdere gli esiti gia' scritti
  reg[data] = tradabili.map(function (e) {
    return { cross: e.cross, signal: e.signal, trend: e.trend, segue: e.segue,
             decisore: e.decisore, seed: e.seed, sup: e.sup, inf: e.inf, linea: e.linea,
             bazi: e.bazi, livello: e.livello || null, cantina: !!e.cantina, fiducia: e.fiducia || null, misura: e.misura || null, forza: e.liForza || null, voci: e.voci || null, dlrVia: e.dlrVia || null,
             esito: (e.cross in vecchi) ? vecchi[e.cross] : null };
  });
  var giorni = Object.keys(reg).sort();
  while (giorni.length > 60) delete reg[giorni.shift()];                    // tieni due mesi
  scriviRegistro(reg);
}
function htmlRegistro() {
  var auto = aggiornaEsitiDalFeed();
  var reg = leggiRegistro();
  var giorni = Object.keys(reg).sort().reverse().slice(0, 10);
  if (!giorni.length) return '';
  var rowS = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:6px 0;' +
             'border-bottom:1px solid rgba(255,255,255,.07)';
  var corpo = giorni.map(function (d) {
    var trades = reg[d] || [];
    if (!trades.length) return '';
    var aperti = trades.filter(function (t) { return t.esito === null || t.esito === undefined; }).length;
    var persi = trades.filter(function (t) { return typeof t.esito === 'number' && t.esito < 0; });
    var vinti = trades.filter(function (t) { return typeof t.esito === 'number' && t.esito > 0; });
    var righe = trades.map(function (t) {
      var col = t.signal === 'LONG' ? '#3fb950' : '#f85149';
      var val = (t.esito === null || t.esito === undefined) ? '' : t.esito;
      var stato = (t.esito === null || t.esito === undefined) ? ''
        : (t.esito < 0 ? '<b style="color:#f85149">da capire</b>' : '<span style="color:#3fb950">ok</span>');
      return '<div style="' + rowS + '">' +
        '<span style="min-width:90px;font-weight:700">' + t.cross + '</span>' +
        '<span style="color:' + col + ';font-weight:800;min-width:56px">' + t.signal + '</span>' +
        '<span style="font-size:12px;opacity:.85;min-width:130px">' + (t.segue ? 'segue il trend' : 'non segue il trend') + '</span>' +
        '<input class="esito" data-d="' + d + '" data-c="' + t.cross + '" type="number" step="1" value="' + val + '" ' +
        'placeholder="pip" style="width:82px;padding:3px 6px;border-radius:5px;border:1px solid rgba(255,255,255,.2);' +
        'background:transparent;color:inherit">' +
        '<span style="font-size:12px">' + stato + '</span>' +
        (REGOLE && t.decisore ? listaRegole(t.decisore) : '') +
      '</div>';
    }).join('');
    return '<div style="padding:8px 14px;border-top:1px solid rgba(255,255,255,.10)">' +
      '<div style="font-size:12px;opacity:.75;margin-bottom:4px"><b>' + d + '</b> · ' + trades.length + ' trade · ' +
      vinti.length + ' ok · ' + persi.length + ' da capire' + (aperti ? ' · ' + aperti + ' senza esito' : '') + '</div>' +
      righe + '</div>';
  }).join('');
  return '<div style="margin:18px 0;border:1px solid rgba(255,255,255,.14);border-radius:10px;overflow:hidden">' +
    '<div style="padding:10px 14px;background:rgba(255,255,255,.05);display:flex;flex-wrap:wrap;gap:10px;' +
    'align-items:center;justify-content:space-between">' +
      '<b style="font-size:15px">Registro dei trade · esiti di fine giornata</b>' +
      '<span style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button id="copiapersi" class="ghost" style="font-size:12px">Copia i trade perdenti</button>' +
      '<button id="copiatutto" class="ghost" style="font-size:12px">Copia tutto il registro</button>' +
      '</span>' +
    '</div>' +
    '<div style="padding:6px 14px 2px;font-size:12px;opacity:.7">' +
    (auto.disponibile
      ? 'Gli esiti arrivano <b>da soli</b> dal feed del giorno dopo (entrata alle 00:00 GMT, uscita alle 21:00 GMT). ' +
        (auto.scritti ? '<b style="color:#3fb950">' + auto.scritti + ' appena compilati.</b> ' : '') +
        'Puoi comunque correggere a mano un numero scrivendolo sopra.'
      : '<b style="color:#e3b341">Il feed non porta ancora gli esiti</b> — aggiorna il Worker su Cloudflare. ' +
        'Intanto scrivi a mano i pip fatti da ogni trade, col segno.') +
    ' Quelli negativi restano segnati <b>da capire</b>: il pulsante qui sopra prepara il blocco da incollare in chat.</div>' +
    corpo + '</div>';
}
function wireRegistro(box) {
  box.querySelectorAll('input.esito').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var reg = leggiRegistro(), d = inp.dataset.d, c = inp.dataset.c;
      (reg[d] || []).forEach(function (t) {
        if (t.cross === c) t.esito = (inp.value === '') ? null : Number(inp.value);
      });
      scriviRegistro(reg);
      var rb = $('regbox');           // ridisegna SOLO il registro: niente rianalisi, niente salto di pagina
      if (rb) { rb.innerHTML = htmlRegistro(); wireRegistro(rb); }
    });
  });
  // S52 (29/09/2026, Edu): tutto il registro, vinti compresi, da incollare in chat per la statistica
  if (!REGOLE) ['#copiapersi', '#copiatutto'].forEach(function (q) { var bq = box.querySelector(q); if (bq && bq.parentNode) bq.parentNode.removeChild(bq); });
  var btnT = box.querySelector('#copiatutto');
  if (btnT) btnT.addEventListener('click', function () {
    var testo = 'Registro completo dei trade:\n' + JSON.stringify(leggiRegistro());
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(testo).then(function () { btnT.textContent = 'Copiato ✓'; },
        function () { window.prompt('Copia a mano:', testo); });
    } else window.prompt('Copia a mano:', testo);
  });
  var btn = box.querySelector('#copiapersi');
  if (btn) btn.addEventListener('click', function () {
    var reg = leggiRegistro(), out = [];
    Object.keys(reg).sort().forEach(function (d) {
      (reg[d] || []).forEach(function (t) {
        if (typeof t.esito === 'number' && t.esito < 0) {
          out.push(t.cross + ', ' + d +
            '\nTrend EMA: ' + t.trend +
            '\nIl sistema dice: ' + t.signal + ' (' + (t.segue ? 'segue' : 'non segue') + ' il trend)' +
            '\nEsito: ' + t.esito + ' pip' +
            '\nSeme ' + t.seed + ' · superiore ' + t.sup + ' · inferiore ' + t.inf + ' · mutante L' + t.linea +
            '\nBazi: ' + (t.bazi || '') +
            (t.misura ? '\nMisura: ' + (t.misura === 'piena' ? 'posizione piena' : 'mezza posizione') + (t.forza ? ' (conclusione ' + t.forza + ')' : '') : '') +
            (t.livello ? '\nLivello: ' + t.livello + (t.fiducia ? ' · fiducia ' + t.fiducia : '') + ' · ' + (t.voci || '') + (t.dlrVia ? ' · via DLR: ' + t.dlrVia : '') : '') +
            '\nDeciso da: ' + (t.decisore || ''));
        }
      });
    });
    var testo = out.length
      ? 'Trade perdenti del report:\n\n' + out.join('\n\n')
      : 'Nessun trade perdente da capire.';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(testo).then(function () { btn.textContent = 'Copiato ✓'; },
        function () { window.prompt('Copia a mano:', testo); });
    } else window.prompt('Copia a mano:', testo);
  });
}

/* Capolinea del flusso degli steli: si cammina la generazione partendo da ogni elemento
 * presente negli otto caratteri e si avanza finché l'elemento generato ha uno stelo della
 * polarità del giorno; l'ultimo raggiunto è il capolinea. Serve alla via §105. */
// STELI DI ANNO/MESE/ORA DERIVATI DAI RAMI DEL MOTORE (correzione 27/08/2026, sessione 24).
// MAI prendere steli di anno o mese dal pilastro di un'ora convenzionale: nei giorni a cavallo
// di un termine solare apparterrebbero al mese (o all'anno) sbagliato rispetto alle 00:00 GMT.
// Anno: dall'anno civile + ramo d'anno. Mese: 五虎遁 dallo stelo d'anno. Ora: 五鼠遁 dal giorno.
// Generale (天將) sopra il ramo dell'ora nel piatto (S37): serve alla via 27 del motore DLR.
function generaleSopraOra(chart) {
  var pal = (chart && chart.generals && chart.generals.palaces) || [], i;
  for (i = 0; i < pal.length; i++) if (pal[i].earth === chart.hourBranch) return (pal[i].general && pal[i].general.cn) || null;
  return null;
}

// =============================================================================
// MOTORE DI LETTURA (S47, 16/09/2026) — il motore di ricerca portato nell'app.
// Legge la stessa carta Liu Yao col processo di Edu (i quattro principi: le linee mobili,
// le bestie se portano vantaggio, Shi contro Ying, la linea piu' forte, poi l'esagramma
// futuro). Fa girare insieme alla mobile anche le linee incompatibili: e' la differenza
// che il 15/09/2026 su NZDUSD ha dato SHORT (giusto) dove la lettura vecchia dava LONG.
// Per ora e' una VOCE MOSTRATA, non contata nella scala dei livelli: si conta solo dopo
// averla misurata dentro la scala. Il file motore_lettura.js e' lo stesso del repo di
// ricerca (storico-trading), senza modifiche.
// =============================================================================
// S51 — il giorno che ha iniziato il trend: la corsa attuale della pendenza della EMA e' lunga emaRun
// giorni; il suo primo giorno sta emaRun giorni di mercato prima della data del feed.
// Le giornate di mercato sono quelle con la barra delle 00:00 E quella delle 21:00 GMT: nello
// storico recente (dal 2025) sono lunedi'-venerdi' (la domenica non ha la barra delle 00); nello
// storico vecchio mancava anche il venerdi', e il backtest usa il proprio calendario reale. Qui si
// cammina indietro su lunedi'-venerdi'. Verificato il 20/09/2026 su EURUSD 16/10/2025 (backtest
// 06/10, app 06/10). Se il Worker calcola emaRun su un altro calendario l'inizio slitta: la data
// calcolata e' mostrata nel racconto proprio per poterla controllare.
function trendStartDate(dateStr, emaRun) {
  if (emaRun == null || !(emaRun > 0)) return null;
  var p = dateStr.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  var n = emaRun;
  while (n > 0) { d.setUTCDate(d.getUTCDate() - 1); var w = d.getUTCDay(); if (w >= 1 && w <= 5) n--; }
  return d.toISOString().slice(0, 10);
}

function letturaTrend(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, r, dir) {
  var out = { dir: null, punti: 0, verdetto: null, racconto: '', inizio: null };
  try {
    if (!window.TrendLY || !ly || ly.error) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var inizio = trendStartDate(dateStr, r.emaRun), inizioBranch = null;
    if (inizio) {
      var pi = inizio.split('-').map(Number);
      var chI = window.XKDGDaLiuRen.buildChartFromForexSeed(Date.UTC(pi[0], pi[1] - 1, pi[2], 0, 0, 0), FOREX_LON, r.branch);
      if (chI && !chI.error) inizioBranch = chI.dayBranch;
    }
    var v = window.TrendLY.leggiTrend(ly, { dayBranch: dayBranch, monthBranch: monthBranch, yearBranch: yearBranch, oraBranch: oraBranch,
      dayStem: dayStem, yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem,
      emaDir: dir, inizioBranch: inizioBranch });
    out.dir = v.dir; out.punti = v.punti; out.verdetto = v.verdetto; out.racconto = (v.racconto || []).join(' · ');
    out.inizio = inizio ? (inizio + (inizioBranch ? ' ' + inizioBranch : '')) : null;
    if (out.inizio) out.racconto = 'trend iniziato il ' + out.inizio + ' · ' + out.racconto;
  } catch (e) { out.racconto = 'sistema-trend non disponibile: ' + e.message; }
  return out;
}

// PUNTI DA OSSERVARE PRIMA DI DECIDERE UN CROSS (Edu, 16/10/2026, S57: "Metti serpente e uccello fra i punti da osservare
// prima di decidere un cross"). Non decidono: si mostrano accanto al trade.
//  - il SERPENTE (螣蛇) morto nel mese (死: il mese ne controlla l'elemento) sulla Shi, sulla Ying o sulla mobile: il trend
//    non tiene (§81; 2020-26: 326 carte, non segue il 64%; nel metodo del trend cablato sulla Shi e sulla Ying);
//  - l'UCCELLO ROSSO (朱雀) sulla mobile, in crescita nel mese (相: il mese ne genera l'elemento): sostiene il trend
//    (candidato: 80 carte, segue il 61%, tutti e due i periodi; da confermare con piu' carte).
function osservaBestie(ly, monthBranch) {
  var out = [];
  try {
    if (!ly || ly.error || !ly.linee || !monthBranch) return out;
    var WXo = { '子':'Water','丑':'Earth','寅':'Wood','卯':'Wood','辰':'Earth','巳':'Fire','午':'Fire','未':'Earth','申':'Metal','酉':'Metal','戌':'Earth','亥':'Water' };
    var GENo = { Wood:'Fire', Fire:'Earth', Earth:'Metal', Metal:'Water', Water:'Wood' }, KEo = { Wood:'Earth', Earth:'Water', Water:'Fire', Fire:'Metal', Metal:'Wood' };
    var mE = WXo[monthBranch], mob = ly.mutante && ly.mutante.pos;
    ly.linee.forEach(function (L) {
      if (!L.bestia) return;
      var e = WXo[L.ramo], dove = L.pos === ly.shi ? 'sullo Shi' : L.pos === ly.ying ? 'sulla Ying' : L.pos === mob ? 'sulla mobile' : null;
      if (L.bestia.cn === '螣蛇' && dove && KEo[mE] === e) out.push('Serpente morto ' + dove + ' (L' + L.pos + '): il trend non tiene');
      if (L.bestia.cn === '朱雀' && L.pos === mob && GENo[mE] === e) out.push('Uccello Rosso in crescita sulla mobile (L' + L.pos + '): sostiene il trend');
    });
  } catch (err) {}
  return out;
}
function metodoTrend(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, dir) {
  var out = { dir: null, punti: 0, verdetto: null, racconto: '' };
  try {
    if (!window.LetturaTrend || !ly || ly.error) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var v = window.LetturaTrend.leggi(ly, { dayBranch: dayBranch, monthBranch: monthBranch, yearBranch: yearBranch, oraBranch: oraBranch,
      dayStem: dayStem, yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem, emaDir: dir });
    out.dir = v.dir || null; out.punti = v.punti || 0; out.verdetto = v.verdetto || null;
    out.racconto = Array.isArray(v.racconto) ? v.racconto.join(' · ') : (v.racconto || '');
  } catch (e) { out.racconto = 'metodo del trend non disponibile: ' + e.message; }
  return out;
}

function sistemaD(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, dir) {
  var out = { dir: null, regola: null, forma: null };
  try {
    if (!window.SistemaD || !window.InventarioCarta || !ly || ly.error || !dir) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var v = window.SistemaD.leggi(ly, { dayBranch: dayBranch, monthBranch: monthBranch, yearBranch: yearBranch, oraBranch: oraBranch,
      dayStem: dayStem, yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem, emaDir: dir }, window.InventarioCarta);
    out.dir = v.dir; out.regola = v.regola; out.forma = v.forma;
  } catch (e) { out.regola = 'sistema D non disponibile: ' + e.message; }
  return out;
}

function colpoMese(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, dir) {
  var out = { dir: null, perche: null };
  try {
    if (!window.ColpoMese || !window.InventarioCarta || !ly || ly.error) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var inv = window.InventarioCarta.inventario(ly, { dayBranch: dayBranch, monthBranch: monthBranch, yearBranch: yearBranch, oraBranch: oraBranch,
      dayStem: dayStem, yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem, emaDir: dir });
    var v = window.ColpoMese.leggi(inv, monthBranch); out.dir = v.dir || null; out.perche = v.perche || null;
  } catch (e) { out.perche = 'colpo del mese non disponibile: ' + e.message; }
  return out;
}

function sistemaLY(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, dir) {
  var out = { dir: null, regola: null, forma: null };
  try {
    if (!window.SistemaLY || !window.SistemaD || !window.InventarioCarta || !ly || ly.error) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var v = window.SistemaLY.leggi(ly, { dayBranch: dayBranch, monthBranch: monthBranch, yearBranch: yearBranch, oraBranch: oraBranch,
      dayStem: dayStem, yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem, emaDir: dir }, window.InventarioCarta, window.SistemaD);
    out.dir = v.dir; out.regola = v.regola; out.forma = v.forma;
  } catch (e) { out.regola = 'sistema LY per forma non disponibile: ' + e.message; }
  return out;
}

function letturaMotore(ly, dateStr, yearBranch, monthBranch, dayStem, dayBranch, oraBranch, emaDir) {
  var out = { dir: null, gradino: null, perche: null, racconto: '' };
  try {
    if (typeof creaMotore !== 'function' || !window.XKDGLiuYao || !ly || ly.error) return out;
    var stD = steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch);
    var ctx = { yearStem: stD.yearStem, monthStem: stD.monthStem, hourStem: stD.hourStem,
                emaDir: emaDir || null,   // S54: il trend EMA, per la sede vicina (MLSEDEVICINA)
                pilastri: [ { nome: 'anno',   stelo: stD.yearStem,  ramo: yearBranch  },
                            { nome: 'mese',   stelo: stD.monthStem, ramo: monthBranch },
                            { nome: 'giorno', stelo: dayStem,       ramo: dayBranch   },
                            { nome: 'ora',    stelo: stD.hourStem,  ramo: oraBranch   } ] };
    var v = creaMotore(window.XKDGLiuYao).leggi(ly, ctx);
    out.dir = (v && v.dir) || null;
    out.gradino = (v && v.gradino) || null;
    out.perche = (v && v.perche) || null;
    out.racconto = (v && v.racconto) || '';
  } catch (e) { out.perche = 'motore di lettura non disponibile: ' + e.message; }
  return out;
}

function steliDiData(dateStr, yearBranch, monthBranch, dayStem, oraBranch) {
  var STm = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  var BR12 = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  var BRm12 = ['寅','卯','辰','巳','午','未','申','酉','戌','亥','子','丑'];
  var PRIMO = {'甲':'丙','己':'丙','乙':'戊','庚':'戊','丙':'庚','辛':'庚','丁':'壬','壬':'壬','戊':'甲','癸':'甲'};
  var WUSHU = {'甲':'甲','己':'甲','乙':'丙','庚':'丙','丙':'戊','辛':'戊','丁':'庚','壬':'庚','戊':'壬','癸':'壬'};
  var out = { yearStem: null, monthStem: null, hourStem: null };
  try {
    var y = parseInt(String(dateStr).slice(0, 4), 10);
    if (y && yearBranch) {
      var cands = [y, y - 1];
      for (var i = 0; i < 2; i++) {
        var Y = cands[i], idx = ((Y - 4) % 12 + 12) % 12;
        if (BR12[idx] === yearBranch) { out.yearStem = STm[((Y - 4) % 10 + 10) % 10]; break; }
      }
    }
    if (out.yearStem && monthBranch) {
      var j = BRm12.indexOf(monthBranch), s0 = PRIMO[out.yearStem];
      if (j >= 0 && s0) out.monthStem = STm[(STm.indexOf(s0) + j) % 10];
    }
    if (dayStem && oraBranch) {
      var h0 = WUSHU[dayStem], hi = BR12.indexOf(oraBranch);
      if (h0 && hi >= 0) out.hourStem = STm[(STm.indexOf(h0) + hi) % 10];
    }
  } catch (e) {}
  return out;
}

function capolineaDelFlusso(chart) {
  try {
    var SE = {'甲':'Wood','乙':'Wood','丙':'Fire','丁':'Fire','戊':'Earth','己':'Earth',
              '庚':'Metal','辛':'Metal','壬':'Water','癸':'Water'};
    var EB = {'子':'Water','丑':'Earth','寅':'Wood','卯':'Wood','辰':'Earth','巳':'Fire',
              '午':'Fire','未':'Earth','申':'Metal','酉':'Metal','戌':'Earth','亥':'Water'};
    var GENF = {Wood:'Fire',Fire:'Earth',Earth:'Metal',Metal:'Water',Water:'Wood'};
    var ST = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
    var s = chart && chart.source; if (!s) return null;
    var pil = [s.yearPillar, s.monthPillar, s.dayPillar, s.hourPillar];
    var steli = [], rami = [];
    pil.forEach(function (p) { if (p && p.length >= 2) { steli.push(p.charAt(0)); rami.push(p.charAt(1)); } });
    var dayStem = s.dayPillar ? s.dayPillar.charAt(0) : null;
    if (!dayStem) return null;
    var pari = ST.indexOf(dayStem) % 2;                       // polarità del giorno
    var pres = {};
    steli.forEach(function (x) { if (SE[x]) (pres[SE[x]] = pres[SE[x]] || []).push(x); });
    rami.forEach(function (x) { if (EB[x]) (pres[EB[x]] = pres[EB[x]] || []).push(x); });
    var utile = function (e) { return steli.filter(function (x) {
      return SE[x] === e && ST.indexOf(x) % 2 === pari; }); };
    var cap = null;
    Object.keys(pres).forEach(function (part) {
      var e = part, guard = 0, ultimo = null;
      while (guard++ < 6) { var g = GENF[e]; if (!pres[g] || !utile(g).length) break; e = g; ultimo = g; }
      if (ultimo) cap = ultimo;
    });
    return cap;
  } catch (e) { return null; }
}

/* ---------------- LA SCALA A/B/C/D (Edu, 03/09/2026 S36 · 05/09 S38 · 16/09/2026 S48) ----------------
 * Il Plum Blossom e' verifica e conferma; i veri attori della decisione sono il Da Liu Ren e il
 * Liu Yao (Edu, 16/09/2026). La scala a voci di S41 (U6/U5/U4/M1/M2) e' stata tolta il 16/09/2026:
 * sui sei anni faceva 2.719 carte al 61,5% con il periodo recente al 59,3%.
 * Livello A: Plum Blossom, Liu Yao e Da Liu Ren concordano                   820 carte · 70,9%
 * Livello B: sistema attuale (PB+LY+rafforzativi) e Da Liu Ren concordano   759 · 64,8%
 * Livello C: Plum Blossom e Liu Yao concordano e il Da Liu Ren TACE          93 · 69,9%
 * Livello D (S48): su tutte le altre carte, Da Liu Ren e Leggo io concordi 653 · 57,6% (dal 2024: 62,5%)
 * Altrimenti fermo. Scala misurata il 16/09/2026 (S48) su 3.180 carte dei sei anni, soglia 20 pip:
 * A+B+C 1.672 carte · 68,1% · +38.481 pip; A+B+C+D 2.325 carte · 65,1% · +44.201 pip (pb_stress.js TRESIST=1).
 * Leggo io al POSTO del Liu Yao fa peggio (livello A da 70,9% a 68,0%): il motore nuovo
 * legge ancora peggio della catena; da solo, sulle ferme, sta al 53%. Col DLR d'accordo tiene.
 */
function livelloTreSistemi(e) {
  var pb = e.pbDir || null, ly = e.lyDir || null, at = e.attuale || null, dlr = e.dlrDir || null;
  var lett = e.lettDir || null;
  var voci = 'PB ' + (pb || '—') + ' · LY ' + (ly || 'tace') + ' · attuale ' + (at || '—') +
             ' · DLR ' + (dlr || 'tace') + ' · lettura della carta ' + (lett || 'tace') + (e.lettGradino ? ' (' + e.lettGradino + ')' : '') +
             ' · Spirito ' + (e.spirito || 'tace') + ' · stelo ' + (e.steloVoce || 'tace') +
             ' · Sistema-trend ' + (e.stVerdetto ? (e.stVerdetto + ' (' + (e.stPunti > 0 ? '+' : '') + e.stPunti + (e.stDir ? ', ' + e.stDir : '') + ')') : 'tace') +
             (e.osserva && e.osserva.length ? ' · DA OSSERVARE: ' + e.osserva.join('; ') : '') +
             ' · Metodo del trend ' + (e.mtVerdetto && e.mtVerdetto !== 'tace' ? (e.mtVerdetto + ' (' + (e.mtPunti > 0 ? '+' : '') + e.mtPunti + (e.mtDir ? ', ' + e.mtDir : '') + ')') : 'tace') +
             ' · Sistema D ' + (e.dDir ? e.dDir + ' (' + e.dForma + ': ' + e.dRegola + ')' : (e.dForma ? 'tace (' + e.dForma + ' senza regola)' : 'tace')) +
             ' · Sistema LY per forma ' + (e.lyfDir ? e.lyfDir + ' (' + e.lyfForma + ': ' + e.lyfRegola + ')' : (e.lyfForma ? 'tace (' + e.lyfForma + ' senza regola)' : 'tace')) +
             ' · Sistema PB per forma ' + (e.pbfDir ? e.pbfDir + ' (' + e.pbfForma + ': ' + e.pbfRegola + ')' : (e.pbfForma ? 'tace (' + e.pbfForma + ' senza regola)' : 'tace')) +
             ' · Colpo del mese ' + (e.cmDir ? e.cmDir + ' (' + e.cmPerche + ')' : 'tace') +
             ' · Semplificato ' + (e.sempDir ? e.sempDir + ' (' + e.sempRegola + ')' : 'tace') +
             ' · Sistema DLR per forma ' + (e.dlrfDir ? e.dlrfDir + ' (' + e.dlrfForma + ': ' + e.dlrfRegola + ')' : (e.dlrfForma ? 'tace (' + e.dlrfForma + ' senza regola)' : 'tace'));
  // Lo Spirito e lo stelo del giorno restano mostrati ma dal 16/09/2026 non contano piu' nella scala.
  if (!pb && !e.letta) return { liv: null, dir: null, perche: 'carta non leggibile', voci: voci };   // 24/10: col PB muto legge Leggo io
  // LEGGO IO (S59, Edu 22/10/2026: "Leggo io dovrebbe scannerizzare tutti i metodi, uno per uno e giungere ad una
  // conclusione sensata. Rendilo il metodo che usa tutti gli altri"): leggo_io.js pesa ogni voce con la sua affidabilita'
  // misurata su carte non viste e conclude. Si trada solo la conclusione FORTE (margine >= 0,6): 2022-23 66,5% su 499,
  // 2024-26 65,1% su 733 (+15.086 pip), dal vivo 29/09-22/10 58,8% su 51; media e debole si mostrano e si registrano, non
  // si tradano (2024-26 53,9% e 51,9%). LEGGOIO_TUTTE=1 trada anche media e debole. SCALA=PIRAMIDE rimette la piramide DLR.
  var LIo = (typeof window !== 'undefined' && window.LeggoIo) ? window.LeggoIo.leggi({ PB: (e.pbYongApice && !(typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('PB_APICE') === '1')) ? null : pb, LY: ly,   // PB muto con lo Yong in apice nel mese (Edu, 23/10/2026; PB_APICE=1 lo riaccende)
    DLR: dlr, LETT: lett,
    MT: e.mtDir || null, CM: e.cmDir || null, D: e.dDir || null, LYF: e.lyfDir || null, PBF: e.pbfDir || null, DLRF: e.dlrfDir || null,
    lySez: e.lySez || null, lettGrad: (e.lettGradino || '').split(' ')[0] || null, dlrVia: e.dlrVia || null, pbHu: e.pbHu || null }) : null;
  if (LIo) { e.liDir = LIo.dir; e.liForza = LIo.forza; e.liRacconto = LIo.racconto; voci = 'LEGGO IO: ' + LIo.racconto + ' ‖ ' + voci; }
  var scalaLI = (typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('SCALA')) || 'LEGGOIO';
  if (scalaLI === 'LEGGOIO' && LIo) {
    var tutte = typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('LEGGOIO_TUTTE') === '1';
    if (!LIo.dir) return { liv: null, dir: null, perche: 'Leggo io: le voci si equivalgono, fermo', voci: voci };
    // S59 bis (Edu 22/10: "metti in pausa i sistemi che combinano vari metodi"): Leggo io per metodi (LY, PB, DLR uno alla
    // volta, ognuno coi suoi pro e contro); si trada ogni conclusione che supera la soglia, la cantina e' in pausa.
    void tutte;
    return { liv: 'LI', dir: LIo.dir, perche: 'Leggo io, conclusione ' + LIo.forza, voci: voci };
  }
  // LIVELLO A IN CANTINA (Edu, 09/10/2026: "E' meglio mettere in cantina il livello A"). Dal vivo dal 15/09 il
  // livello A ha fatto 6 vinti su 22 (27%); col software di oggi e lo storico portato al 09/10/2026 fa 46% su
  // agosto-ottobre 2026 (11/24) contro il 77% di gennaio-luglio: il 70% vale solo dentro i sei anni su cui le
  // regole sono nate. Le carte A restano calcolate, mostrate e registrate con l'esito (per continuare a
  // misurarle), ma NON si tradano. CANTINA_A=0 nel localStorage lo rimette in scala.
  // PIRAMIDE S57 (Edu, 17/10/2026: "metti l'85% in cima alla piramide da usare solo ed esclusivamente su quel numero
  // limitato di carte. Al secondo livello il sistema che performa meglio per il restante gruppo, e cosi' via a scendere").
  // Misura del 17/10/2026 sulle 3.309 carte 2020-2026, sistema D col catalogo intero (come qui nel software):
  //   1  D = DLR = metodo del trend   656 carte · 85,5% · +26.014 pip (19,8% del backtest)
  //   (cantina PB = LY = DLR sulle rimaste: 628 · 61,9%, non si trada)
  //   2  attuale = DLR = D 262 · 83,6%     3  DLR = Lettura = D 154 · 82,5%    4  PB = DLR = D 102 · 78,4%
  //   5  Lettura = metodo = D 264 · 76,9%  6  PB = metodo = D 152 · 75,7%      7  PB = attuale = D 273 · 75,1%
  //   8  DLR = D 142 · 73,9%               9  LY = Lettura = D 137 · 68,6%     10 PB = D 158 · 67,1%
  //   totale 2.300 carte · 78,9% · +78.145 pip; ferme 381. Col sistema D contato senza la carta nella propria regola
  //   la punta fa 66,4% su 572 (misura del 17/10). SCALA=S57A rimette la scala a gradini del mattino, SCALA=S48 la vecchia.
  //   DAL VIVO 29/09-16/10/2026 (misura_vivo.js, 12 giorni, 87 cross-giorno): piramide 58 trade 64% +800 pip (punta 16 · 56% ·
  //   +133; 2-4 11 · 64%; 5-7 19 · 74%; 8-10 12 · 58%); trend semplice 87 · 56% · +458; D da solo 73 · 63% · +951; cantina 17 · 47%.
  //   Edu, 17/10/2026: "E quindi questo deve essere il sistema da adesso in poi!"
  var scalaScelta = (typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('SCALA')) || 'PIRAMIDE';
  // PIRAMIDE LY (S58, 17/10/2026, SCALA=PIRAMIDE_LY): costruita come la S57 (gradino dopo gradino il sistema migliore
  // sulle carte rimaste, almeno 100 carte) con la voce nuova LYF (sistema LY per forma, livello_ly.js: per ogni forma la
  // caratteristica della data che dice ALTO o BASSO, senza il trend). Dump fino al 18/09/2026, 3.354 carte >= 20 pip:
  //   1  DLR = D = LYF 1.002 · 92,7%   (cantina PB = LY = DLR 532 · 55,1%)   2  PB = D = LYF 421 · 89,8%
  //   3  Lettura = D = LYF 150 · 87,3%   4  DLR = Lettura = D 212 · 69,3%   5  LY = metodo = LYF 148 · 62,2%
  //   6  PB = DLR = LYF 120 · 61,7%   7  LY = LYF 254 · 60,2%   8  metodo = D 133 · 60,2%   9  DLR = LYF 110 · 60,0%
  //   10 attuale = DLR 101 · 57,4%   totale 2.651 · 79,5% · +90.276 pip (in uso sullo stesso dump: 2.334 · 78,4% · +78.105)
  // PIRAMIDE S58 IN USO DAL 17/10/2026 (Edu: "Si"): in testa i primi 3 gradini della piramide LY, sotto la piramide S57
  // com'era. Backtest (dump al 18/09, 3.354 carte): 1 DLR=D=LYF 1.002 · 92,7% · cantina 532 · 55,1% · 2 PB=D=LYF 421 · 89,8% ·
  // 3 Lettura=D=LYF 150 · 87,3% · 4 D=DLR=metodo 171 · 64,9% · 5 attuale=DLR=D 104 · 66,3% · 6 DLR=Lettura=D 63 · 63,5% ·
  // 7-13 i gradini S57 rimasti, 50-55% (12 e 13 sotto il 50%). Totale 2.440 · 79,2% · +84.455 pip.
  // SCALA=S57 rimette la piramide S57, SCALA=PIRAMIDE_LY la piramide LY intera.
  if (scalaScelta === 'S57') scalaScelta = 'PIRAMIDE_S57';
  // PIRAMIDE DLR IN USO DAL 17/10/2026 ore 12:55 (Edu: "Si"): il default 'PIRAMIDE' e' la piramide DLR (LY, PB e DLR per forma
  // in cima). SCALA=PB rimette la piramide PB (in uso 12:47-12:55), SCALA=S58 la S58, SCALA=S57 quella del mattino.
  if (scalaScelta === 'PB') scalaScelta = 'PIRAMIDE_PB';
  else if (scalaScelta === 'PIRAMIDE') scalaScelta = 'PIRAMIDE_DLR';
  if (scalaScelta === 'S58') scalaScelta = 'PIRAMIDE';
  // PIRAMIDE PB (S58, 17/10/2026, SCALA=PIRAMIDE_PB): costruita come la LY con anche la voce PBF (sistema PB per forma,
  // livello_pb.js). Backtest: 1 D=LYF=PBF 1.471 · 94,1% · cantina 466 · 68,0% · 2 DLR=LYF=PBF 138 · 86,2% · 3 DLR=D=LYF 117 · 79,5% ·
  // 4 DLR=D=PBF 315 · 73,0% · 5 PB=LY=LYF 119 · 72,3% · 6 LY=D=PBF 226 · 65,9% · 7 MT=LYF 122 · 60,7% · 8 PB=PBF 145 · 57,9% ·
  // 9 DLR=Lettura 101 · 56,4% · 10 LY=attuale 126 · 50,8%. Totale 2.880 · 81,3% · +105.088 pip.
  // PIRAMIDE DLR (S58, 17/10/2026, SCALA=PIRAMIDE_DLR): come la PB con anche la voce DLRF (sistema DLR per forma, livello_dlr.js).
  // Backtest: 1 LYF=PBF=DLRF 1.073 · 97,2% · cantina 571 · 68,7% · 2 D=LYF=DLRF 132 · 90,9% · 3 D=LYF=PBF 439 · 88,8% ·
  // 4 D=PBF=DLRF 320 · 88,4% · 5 DLR=LYF=DLRF 115 · 70,4% · 6 LYF=DLRF 100 · 70,0% · 7 DLR=PBF 215 · 70,7% · 8 LY=DLRF 103 · 66,0% ·
  // 9 Lettura=metodo 113 · 60,2% · 10 LY=attuale=Lettura 107 · 47,7%. Totale 2.717 · 85,6% · +110.567 pip.
  if (scalaScelta === 'PIRAMIDE' || scalaScelta === 'PIRAMIDE_LY' || scalaScelta === 'PIRAMIDE_S57' || scalaScelta === 'PIRAMIDE_PB' || scalaScelta === 'PIRAMIDE_DLR' || scalaScelta === 'DLR_CANTINA' || scalaScelta === 'DLR_SENZA_CM') {
    var VV = { PB: pb, LY: ly, AT: at, DLR: dlr, LETT: lett, MT: e.mtDir || null, D: e.dDir || null, LYF: e.lyfDir || null, PBF: e.pbfDir || null, DLRF: e.dlrfDir || null, CM: e.cmDir || null, SEMP: e.sempDir || null };
    var NOMI = { PB: 'Plum Blossom', LY: 'Liu Yao', AT: 'sistema attuale', DLR: 'Da Liu Ren', LETT: 'lettura della carta', MT: 'metodo del trend', D: 'sistema D', LYF: 'sistema LY per forma', PBF: 'sistema PB per forma', DLRF: 'sistema DLR per forma', CM: 'colpo del mese', SEMP: 'metodo semplificato' };
    var conc = function (c) { var d = VV[c[0]]; return d && c.every(function (k) { return VV[k] === d; }) ? d : null; };
    var detto = function (c) { return c.map(function (k) { return NOMI[k]; }).join(', ') + ' concordano'; };
    var PIR = [['D', 'DLR', 'MT'], 'cantina', ['AT', 'DLR', 'D'], ['DLR', 'LETT', 'D'], ['PB', 'DLR', 'D'], ['LETT', 'MT', 'D'],
               ['PB', 'MT', 'D'], ['PB', 'AT', 'D'], ['DLR', 'D'], ['LY', 'LETT', 'D'], ['PB', 'D']];
    if (scalaScelta === 'PIRAMIDE') PIR = [['DLR', 'D', 'LYF'], 'cantina', ['PB', 'D', 'LYF'], ['LETT', 'D', 'LYF']].concat(PIR.filter(function (c) { return c !== 'cantina'; }));
    // CANTINA ABOLITA NELLA PIRAMIDE DLR (Edu, 17/10/2026: "Se migliora il sistema generale, si"): le carte PB = LY = DLR
    // scendono nei gradini 2-10 invece di restare ferme. Backtest 3.268 · 84,9% · +131.515 pip (con la cantina 2.717 · 85,6% ·
    // +110.567); dal vivo 29/09-16/10 80 trade · 66% · +1.145 (con la cantina 68 · 66% · +938). SCALA=DLR_CANTINA la rimette.
    if (scalaScelta === 'PIRAMIDE_DLR' || scalaScelta === 'DLR_CANTINA' || scalaScelta === 'DLR_SENZA_CM') PIR = [['LYF', 'PBF', 'DLRF'], 'cantina', ['D', 'LYF', 'DLRF'], ['D', 'LYF', 'PBF'], ['D', 'PBF', 'DLRF'], ['DLR', 'LYF', 'DLRF'],
               ['LYF', 'DLRF'], ['DLR', 'PBF'], ['LY', 'DLRF'], ['LETT', 'MT'], ['LY', 'AT', 'LETT']];
    if (scalaScelta === 'PIRAMIDE_DLR' || scalaScelta === 'DLR_SENZA_CM') PIR = PIR.filter(function (c) { return c !== 'cantina'; });
    // COLPO DEL MESE nella piramide DLR (Edu, 19/10/2026): il LY corretto dal colpo del mese dove il mese colpisce una sede,
    // e il colpo del mese da solo sulle carte che nessun gradino prende. Prova pulita (cataloghi 2020-23, carte 2024-26):
    // piramide 1.370 · 55,4% · +11.164 -> 1.389 · 55,7% · +11.909. SCALA=DLR_SENZA_CM la toglie.
    if (scalaScelta === 'PIRAMIDE_DLR' && VV.CM) { VV.LY = VV.CM; PIR = PIR.concat([['CM']]); }
    // METODO SEMPLIFICATO come ultimo gradino (Edu, 20/10/2026): parla solo dove la piramide tace. SCALA=DLR_SENZA_SEMP lo toglie.
    if (scalaScelta === 'PIRAMIDE_DLR' && !(typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('SENZA_SEMP') === '1')) PIR = PIR.concat([['SEMP']]);
    if (scalaScelta === 'PIRAMIDE_PB') PIR = [['D', 'LYF', 'PBF'], 'cantina', ['DLR', 'LYF', 'PBF'], ['DLR', 'D', 'LYF'], ['DLR', 'D', 'PBF'], ['PB', 'LY', 'LYF'],
               ['LY', 'D', 'PBF'], ['MT', 'LYF'], ['PB', 'PBF'], ['DLR', 'LETT'], ['LY', 'AT']];
    if (scalaScelta === 'PIRAMIDE_LY') PIR = [['DLR', 'D', 'LYF'], 'cantina', ['PB', 'D', 'LYF'], ['LETT', 'D', 'LYF'], ['DLR', 'LETT', 'D'], ['LY', 'MT', 'LYF'],
               ['PB', 'DLR', 'LYF'], ['LY', 'LYF'], ['MT', 'D'], ['DLR', 'LYF'], ['AT', 'DLR']];
    var liv = 0;
    for (var pi = 0; pi < PIR.length; pi++) {
      if (PIR[pi] === 'cantina') { if (ly && dlr && pb === ly && ly === dlr) return { liv: 'cantina', dir: pb, cantina: true, perche: 'Plum Blossom, Liu Yao e Da Liu Ren concordano — in cantina, non si trada', voci: voci }; continue; }
      liv++; var dP = conc(PIR[pi]);
      if (dP) return { liv: String(liv), dir: dP, perche: detto(PIR[pi]), voci: voci };
    }
    return { liv: null, dir: null, perche: 'nessun gradino della piramide: fermo', voci: voci };
  }
  var cantinaA = !(typeof localStorage !== 'undefined' && localStorage && localStorage.getItem('CANTINA_A') === '0');
  if (ly && dlr && pb === ly && ly === dlr)
    // SCALA RINOMINATA (Edu, 09/10/2026, "Confermo"): il vecchio A e' abolito come livello e resta in cantina
    // (livello "cantina"); il vecchio B diventa A, il vecchio C diventa B, il vecchio D diventa C. Dal vivo dal
    // 15/09 al 08/10 i record del registro usano ancora le lettere vecchie (A=concordi, B=attuale+DLR...).
    return { liv: cantinaA ? 'cantina' : 'A', dir: pb, cantina: cantinaA, perche: 'Plum Blossom, Liu Yao e Da Liu Ren concordano' + (cantinaA ? ' — in cantina, non si trada' : ''), voci: voci };
  // SCALA S57 (Edu, 17/10/2026: "un sistema gerarchico che integri tutti i livelli per scala di efficienza").
  // Gradini scelti fra tutte le coppie e terne di voci concordi (PB, LY, attuale, DLR, Leggo io, metodo del
  // trend, sistema D), ognuno la combinazione migliore fra le carte rimaste, almeno 80 carte e 58% dal 2025.
  // Misura del 17/10/2026 sulle 3.309 carte 2020-2026 (D contato senza la carta nella propria regola), dopo la cantina:
  //   A attuale = DLR = metodo del trend   268 carte · 68,3% · +5.427 pip
  //   B PB = DLR = Leggo io             252 · 64,7% · +4.851
  //   C attuale = DLR = sistema D          194 · 67,5% · +4.990
  //   D LY = attuale = DLR                 256 · 61,7% · +4.817 (26 gen-lug 40% su 25)
  //   totale 970 carte · 65,5% · +20.085 pip · 26 ago-ott 69,7% su 33. La scala S48 (A/B/C) si rimette con SCALA=S48.
  var scalaVecchia = scalaScelta === 'S48';
  if (!scalaVecchia) {
    var dd = e.dDir || null, mtd = e.mtDir || null;
    if (at && dlr && mtd && at === dlr && dlr === mtd) return { liv: 'A', dir: dlr, perche: 'sistema attuale, Da Liu Ren e metodo del trend concordano', voci: voci };
    if (pb && dlr && lett && pb === dlr && dlr === lett) return { liv: 'B', dir: dlr, perche: 'Plum Blossom, Da Liu Ren e lettura della carta concordano', voci: voci };
    if (at && dlr && dd && at === dlr && dlr === dd) return { liv: 'C', dir: dlr, perche: 'sistema attuale, Da Liu Ren e sistema D concordano', voci: voci };
    if (ly && at && dlr && ly === at && at === dlr) return { liv: 'D', dir: dlr, perche: 'Liu Yao, sistema attuale e Da Liu Ren concordano', voci: voci };
    return { liv: null, dir: null, perche: 'nessun gradino della scala: fermo', voci: voci };
  }
  if (dlr && at && at === dlr)
    return { liv: 'A', dir: dlr, perche: 'sistema attuale e Da Liu Ren concordano', voci: voci };
  if (ly && pb === ly && !dlr)
    return { liv: 'B', dir: pb, perche: 'Plum Blossom e Liu Yao concordano, il Da Liu Ren tace', voci: voci };
  if (dlr && lett && dlr === lett)
    return { liv: 'C', dir: dlr, perche: 'Da Liu Ren e lettura della carta concordano', voci: voci };
  var perche = !dlr ? 'il Da Liu Ren tace e Plum Blossom e Liu Yao non concordano'
             : (ly && pb === ly) ? 'il Da Liu Ren contrasta Plum Blossom e Liu Yao concordi'
             : lett ? 'la lettura della carta contrasta il Da Liu Ren' : 'nessun accordo fra le voci';
  return { liv: null, dir: null, perche: perche + ': fermo', voci: voci };
}

// S78 (26/11/2026, Edu: "Il software non e' stato aggiornato altrimenti mostrerebbe solo due trade da lanciare"): i trade di Lio che
// NON vanno all'EA (filtri del 25/11 in storico-trading/qmdj_registro.js) non stanno piu' fra i "da tradare": hanno una sezione loro.
// Fonte: segnali.json, lo stesso file che legge l'EA (scritto dalla raccolta notturna alle 00:12 GMT circa). Finche' non c'e' quello
// del giorno valgono le due regole che l'app sa calcolare da sola (casella del cross; Lio debole col sistema D contro).
var SEGNALI_EA = null, SEGNALI_EA_CHIESTI = '';
function caricaSegnaliEA(data) {
  if (SEGNALI_EA_CHIESTI === data || typeof fetch === 'undefined') return; SEGNALI_EA_CHIESTI = data;
  fetch('https://raw.githubusercontent.com/edufengshui/storico-trading/main/segnali.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.data === data) { SEGNALI_EA = j; try { renderReportTreSistemi(); } catch (e) {} } })
    .catch(function () {});
}
// S79 (27/11/2026): la SECONDA ENTRATA dell'EA (forti e medi; livello calcolato dalla raccolta notturna, campo "seconda" di segnali.json).
function eaSeconda(e, data) {
  if (e.livello !== 'LI' || !SEGNALI_EA || SEGNALI_EA.data !== data) return '';
  var t = (SEGNALI_EA.trades || []).filter(function (x) { return x.cross === e.cross && x.dir === e.signal; })[0];
  if (!t || !t.seconda || !(t.seconda.livello > 0)) return '';
  return '2ª entrata 0,01 se ' + (e.signal === 'LONG' ? 'scende a ' : 'sale a ') + String(t.seconda.livello).replace('.', ',') + ' (ore piene 02-07 GMT)';
}
var EA_NON_TRADARE = [{ cross: 'AUDUSD', forza: 'debole', trend: 'contro' }, { cross: 'EURGBP', forza: 'debole' }];
function eaMotivoNo(e, data) {
  if (e.livello !== 'LI') return null;
  if (SEGNALI_EA && SEGNALI_EA.data === data) {
    var sl = (SEGNALI_EA.saltati || []).filter(function (x) { return x.cross === e.cross && x.dir === e.signal; })[0];
    if (sl) return sl.motivo || 'saltato';
    // S84 (01/12/2026, Edu: "Oltre forza 12 interviene e decide il qimen"): dove il qimen ha deciso al posto di Lio, il trade di Lio non parte.
    if ((SEGNALI_EA.trades || []).some(function (x) { return x.cross === e.cross && x.origine === 'qimen-forza' && x.dir !== e.signal; })) return 'trend molto forte: decide il qimen';
    if ((SEGNALI_EA.trades || []).some(function (x) { return x.cross === e.cross; })) return null;
  }
  var fl = e.liForza || 'forte', ct = (e.trend === 'LONG' || e.trend === 'SHORT') ? (e.trend === e.signal ? 'con' : 'contro') : null;
  if (EA_NON_TRADARE.some(function (n) { return n.cross === e.cross && (!n.forza || n.forza === fl) && (!n.trend || n.trend === ct); })) return 'casella del cross dove Lio sta intorno al 50%';
  var m = /(?:^|[ ·‖]) ?Sistema D (LONG|SHORT)/.exec(e.voci || e.decisore || '');
  if (fl === 'debole' && m && m[1] !== e.signal) return 'Lio debole col sistema D contro';
  return null;
}
function renderReportTreSistemi() {
  var box = $('report'); if (!box) return;
  if (!forexData || !forexData.rows) {
    box.style.display = 'block';
    box.innerHTML = '<div style="padding:12px">Il feed forex non e\' ancora caricato. Premi <b>Forex 00:00 GMT</b> e riprova.</div>';
    return;
  }
  var dArr = forexData.date.split('-').map(Number);
  var utcMs = istanteUtcDelGiorno(dArr);
  var esiti = (forexData.rows || []).map(function (r) {
    var e = analizzaCrossPerReport(r, utcMs, forexData.date);
    if (e.pbDir || e.letta) {                        // la carta e' leggibile (anche col PB muto, 24/10/2026): si applica la scala
      var L = livelloTreSistemi(e);
      e.livello = L.liv; e.voci = L.voci;
      e.cantina = !!L.cantina;
      if (L.liv) { e.signal = L.dir; e.segue = (L.dir === e.trend); e.decisore = 'Livello ' + L.liv + ' · ' + L.perche + ' · ' + L.voci; e.motivo = L.cantina ? L.perche : '';
        // S51 (21/09/2026): la FIDUCIA del trade dal sistema-trend. Misura del 19-20/09 sulla scala
        // A+B+C+D (2.299 carte 65,6%): il sistema-trend concorde 71,1% (547 carte), tace 64,8%,
        // contraddice 61,4% (440). Non ferma il trade (le contraddette restano sopra il 60%): lo
        // gradua. "alta" = la voce del trend concorda, "bassa" = contraddice, "media" = tace.
        e.fiducia = e.stDir ? (e.stDir === L.dir ? 'alta' : 'bassa') : 'media';
        // MISURA DELLA POSIZIONE (Edu, 24/10/2026: "Si"): piena sulle conclusioni forti di Leggo io, meta' su medie e deboli.
        // 2020-26 spread incluso, Lio senza voci per forma: forte +12,8/+19,7 pip a trade, media +4,1/+8,1, debole +2,8/+3,8.
        e.misura = L.liv === 'LI' ? (e.liForza === 'forte' ? 'piena' : 'metà') : null; }
      else { e.signal = 'NO TRADE'; e.segue = null; e.motivo = L.perche + ' · ' + L.voci; }
    } else if (e.signal !== 'NO TRADE') { e.signal = 'NO TRADE'; e.motivo = e.motivo || 'carta non leggibile'; }
    return e;
  });
  var tradabili = esiti.filter(function (e) { return e.livello && !e.cantina && (e.signal === 'LONG' || e.signal === 'SHORT'); });
  var inCantina = esiti.filter(function (e) { return e.livello && e.cantina && (e.signal === 'LONG' || e.signal === 'SHORT'); });
  var ordine = { LI: 0, A: 0, B: 1, C: 2, D: 3, cantina: 99 };
  var ord = function (l) { return l in ordine ? ordine[l] : +l; };
  tradabili.sort(function (a, b) { return ord(a.livello) - ord(b.livello); });
  caricaSegnaliEA(forexData.date);
  var saltatiEA = tradabili.filter(function (e) { e.eaNo = eaMotivoNo(e, forexData.date); return !!e.eaNo; });
  tradabili = tradabili.filter(function (e) { return !e.eaNo; });
  var esclusi = esiti.filter(function (e) { return tradabili.indexOf(e) < 0 && saltatiEA.indexOf(e) < 0 && inCantina.indexOf(e) < 0; });

  var css = {
    card: 'margin:18px 0;border:1px solid rgba(255,255,255,.14);border-radius:10px;overflow:hidden',
    head: 'padding:10px 14px;background:rgba(255,255,255,.05);display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;justify-content:space-between',
    sect: 'padding:10px 14px',
    row:  'display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.07)',
    name: 'min-width:96px;font-weight:700;font-size:15px',
    note: 'flex:1;min-width:180px;font-size:12px;opacity:.75'
  };
  function badge(sig) {
    var col = sig === 'LONG' ? '#3fb950' : sig === 'SHORT' ? '#f85149' : '#8b949e';
    return '<span style="display:inline-block;min-width:74px;text-align:center;padding:3px 10px;border-radius:6px;' +
      'font-weight:800;font-size:13px;letter-spacing:.4px;color:#0e1022;background:' + col + '">' + sig + '</span>';
  }
  function livBadge(l) {
    if (l === 'LI') return '<span style="display:inline-block;min-width:26px;text-align:center;padding:3px 8px;border-radius:6px;' +
      'font-weight:900;font-size:13px;color:#0e1022;background:#3fb950" title="Leggo io, conclusione forte">LI</span>';
    if (/^[0-9]+$/.test(l)) { var nn = +l; var colN = nn === 1 ? '#3fb950' : nn <= 4 ? '#7ee787' : nn <= 7 ? '#e3b341' : '#58a6ff';
      return '<span style="display:inline-block;min-width:26px;text-align:center;padding:3px 8px;border-radius:6px;' +
        'font-weight:900;font-size:13px;color:#0e1022;background:' + colN + '" title="gradino ' + l + ' della piramide">' + l + '</span>'; }
    var col = l === 'A' ? '#3fb950' : l === 'B' ? '#e3b341' : l === 'C' ? '#58a6ff' : l === 'D' ? '#d2a8ff' : '#8b949e';
    if (l === 'cantina') l = 'cant.';
    return '<span style="display:inline-block;min-width:26px;text-align:center;padding:3px 8px;border-radius:6px;' +
      'font-weight:900;font-size:13px;color:#0e1022;background:' + col + '" title="livello ' + l + '">' + l + '</span>';
  }
  var righeOk = tradabili.map(function (e) {
    return '<div class="repline" data-cross="' + e.cross + '" style="' + css.row + ';cursor:pointer">' +
      livBadge(e.livello) + '<span style="' + css.name + '">' + e.cross + '</span>' + badge(e.signal) +
      '<span style="font-size:12px;opacity:.9">' + (e.segue ? 'segue il trend' : 'non segue il trend') + '</span>' +
      // etichetta della fiducia TOLTA dallo schermo (Edu 20/11/2026, "Togli allora"): sui 4.801 trade di Lio dello storico
      // alta 65,6% · media 65,3% · bassa 65,9%, non separa niente. e.fiducia resta calcolata e nel registro.
      (e.misura ? '<span style="font-size:11px;font-weight:800;padding:1px 6px;border-radius:6px;margin-left:6px;color:#0e1022;background:' + (e.misura === 'piena' ? '#58a6ff' : '#d2a8ff') + '" title="misura della posizione: piena sulle conclusioni forti, meta\' su medie e deboli">' + (e.misura === 'piena' ? 'posizione piena' : 'mezza posizione') + ' · ' + (e.liForza || '') + '</span>' : '') +
      '<span style="' + css.note + '">' + (e.avviso ? '<b style="color:#e3b341">' + e.avviso + '</b>' : '') + (eaSeconda(e, forexData.date) ? (e.avviso ? ' · ' : '') + eaSeconda(e, forexData.date) : '') + '</span>' +
      (REGOLE ? listaRegole(e.voci + (e.dlrVia ? ' · via DLR: ' + e.dlrVia : '')) : '') + '</div>';
  }).join('') || '<div style="padding:8px 0;opacity:.7">Nessun cross da tradare oggi: nessun gradino della scala.</div>';
  var righeCant = inCantina.map(function (e) {
    return '<div class="repline" data-cross="' + e.cross + '" style="' + css.row + ';cursor:pointer;opacity:.75">' +
      livBadge('cantina') + '<span style="' + css.name + '">' + e.cross + '</span>' + badge(e.signal) +
      '<span style="font-size:12px;opacity:.9">' + (e.segue ? 'segue il trend' : 'non segue il trend') + ' · <b>' + ((e.motivo || '').indexOf('Leggo io') >= 0 ? 'Leggo io ' + (e.liForza || '') + ', si osserva' : 'in cantina') + ', non si trada</b></span>' +
      '<span style="' + css.note + '">' + '</span>' + (REGOLE ? listaRegole(e.voci + (e.dlrVia ? ' · via DLR: ' + e.dlrVia : '')) : '') + '</div>';
  }).join('');
  var righeSalt = saltatiEA.map(function (e) {
    return '<div class="repline" data-cross="' + e.cross + '" style="' + css.row + ';cursor:pointer;opacity:.75">' +
      livBadge(e.livello) + '<span style="' + css.name + '">' + e.cross + '</span>' + badge(e.signal) +
      '<span style="font-size:12px;opacity:.9"><b>non si trada</b>' + (REGOLE ? ' · ' + e.eaNo : '') + '</span>' +
      '<span style="' + css.note + '"></span></div>';
  }).join('');
  // S80 (28/11/2026, Edu: "Vale la pena usare il qimen quando Lio tace, fallo"): dove Lio e' fermo si mostra il verdetto del qimen
  // (bilancia), scritto dalla raccolta notturna in segnali.json (campo qimen_lio_fermo). Non va su MetaTrader: si lancia a mano.
  var qimenFermi = (SEGNALI_EA && SEGNALI_EA.data === forexData.date && SEGNALI_EA.qimen_lio_fermo) || [];
  // S84 (01/12/2026): i trade dove il qimen ha deciso AL POSTO di Lio (trend molto forte sul cross, o piu' trade contro una valuta forte).
  var qimenDecide = (SEGNALI_EA && SEGNALI_EA.data === forexData.date && SEGNALI_EA.qimen_decide) || [];
  var righeQD = qimenDecide.map(function (q) {
    return '<div class="repline" data-cross="' + q.cross + '" style="' + css.row + ';cursor:pointer">' +
      '<span style="' + css.name + '">' + q.cross + '</span>' + badge(q.dir) +
      '<span style="font-size:12px;opacity:.9">' + (q.segue == null ? '' : (q.segue ? 'segue il trend' : 'non segue il trend') + ' · ') + 'Lio diceva ' + q.lio + '</span>' +
      '<span style="' + css.note + '"></span></div>';
  }).join('');
  var righeQF = qimenFermi.map(function (q) {
    return '<div class="repline" data-cross="' + q.cross + '" style="' + css.row + ';cursor:pointer">' +
      '<span style="' + css.name + '">' + q.cross + '</span>' + badge(q.dir) +
      '<span style="font-size:12px;opacity:.9">' + (q.segue ? 'segue il trend' : 'non segue il trend') + ' · qimen ' + (q.scarto >= 2 ? 'con scarto ' + q.scarto : 'di misura') + '</span>' +
      '<span style="' + css.note + '"></span></div>';
  }).join('');
  var righeNo = esclusi.map(function (e) {
    return '<div style="' + css.row + '">' +
      '<span style="' + css.name + ';opacity:.75">' + e.cross + '</span>' + badge('NO TRADE') +
      '<span style="' + css.note + '"></span>' + (!REGOLE ? '' : listaRegole(e.motivo + (e.liRacconto ? ' · <b>Leggo io: ' + e.liRacconto + '</b>' : '') + (e.lettDir ? ' · lettura della carta ' + e.lettDir : '') + (e.stVerdetto ? ' · Sistema-trend ' + e.stVerdetto + ' (' + (e.stPunti > 0 ? '+' : '') + e.stPunti + ')' : '') + (e.osserva && e.osserva.length ? ' · <b style="color:#e3b341">Da osservare: ' + e.osserva.join('; ') + '</b>' : '') + (e.mtVerdetto && e.mtVerdetto !== 'tace' ? ' · Metodo del trend ' + e.mtVerdetto + (e.mtDir ? ' (' + e.mtDir + ')' : '') : '') )) + '</div>';
  }).join('') || '<div style="padding:8px 0;opacity:.7">Nessun cross fermo.</div>';
  var cont = function (L) { return tradabili.filter(function (e) { return e.livello === L; }).length; };
  var nA = cont('A'), nB = cont('B'), nC = cont('C'), nD = cont('D');
  var nL = tradabili.filter(function (e) { return e.signal === 'LONG'; }).length;
  var nS = tradabili.filter(function (e) { return e.signal === 'SHORT'; }).length;

  salvaNelRegistro(forexData.date, tradabili.concat(saltatiEA).concat(inCantina));   // le carte A in cantina si registrano con l'esito, ma non si tradano

  var spente = Object.keys(lyToggles).filter(function (k) { return lyToggles[k] === false; }).length;
  var nota = '<div style="padding:6px 14px;font-size:12px;background:rgba(227,179,65,.08);border-bottom:1px solid rgba(255,255,255,.08)">' +
    '<b>LEGGO IO</b> (dal 22/10/2026): legge un metodo alla volta (Liu Yao, Plum Blossom, Da Liu Ren), dentro ognuno pesa i pro e i contro e conclude, poi mette insieme le tre conclusioni. I sistemi che combinano metodi (piramide, cantina, sistema attuale) sono in pausa. 2024-26 su carte mai viste circa 60%; dal vivo 29/09-22/10 50%. ' +
    '<b>Piramide</b> (dal 17/10/2026, S58 · piramide DLR senza cantina): <b>1</b> sistema LY per forma, sistema PB per forma e sistema DLR per forma concordi (97,2% su 1.073 carte del backtest) · <b>2-4</b> col sistema D · <b>5-10</b> il sistema migliore sulle carte rimaste. La cantina (PB = LY = DLR) e\' abolita: quelle carte scendono nei gradini. Backtest 3.268 carte · 84,9% · +131.515 pip. <b>Dal vivo 29/09-16/10</b> (misura_vivo.js): 80 trade, 66%, +1.145 pip; trend semplice 55%, +426. Con la cantina SCALA=DLR_CANTINA, piramide PB con SCALA=PB, S58 con SCALA=S58, quella del mattino con SCALA=S57. ' +
    'Scala <b>A → B → C → D</b> (S57A): <b>A</b> attuale, DLR e metodo del trend concordi (68%) · <b>B</b> PB, DLR e lettura della carta concordi (65%) · <b>C</b> attuale, DLR e sistema D concordi (68%) · <b>D</b> LY, attuale e DLR concordi (62%). <b>In cantina</b> le carte con PB, LY e DLR tutti concordi (il vecchio A: dal vivo 27%, fuori campione 46%): si mostrano e si registrano, non si tradano. Tutto il resto è fermo.' +
    (spente ? ' <b style="color:#e3b341">Nota: a schermo hai ' + spente + ' via' + (spente > 1 ? ' spente' : ' spenta') +
      ' — il report le ignora e le usa comunque accese.</b>' : '') + '</div>';

  var notaBreve = '<div style="padding:6px 14px;font-size:12px;background:rgba(227,179,65,.08);border-bottom:1px solid rgba(255,255,255,.08)">' +
    '<b>LEGGO IO</b>: legge un metodo alla volta (Liu Yao, Plum Blossom, Da Liu Ren), pesa i pro e i contro e conclude: LONG, SHORT o fermo, con una forza (forte, media, debole). Posizione piena sulle conclusioni forti, mezza su medie e deboli.</div>';
  box.style.display = 'block';
  box.innerHTML =
    '<div style="' + css.card + '">' +
      '<div style="' + css.head + '">' +
        '<b style="font-size:16px">Da tradare oggi · ' + forexData.date + ' 00:00 GMT</b>' +
        '<span style="font-size:12px;opacity:.8">' + tradabili.length + ' da tradare (' + nL + ' long, ' + nS + ' short) · ' +
        (nA + nB + nC + nD ? 'A ' + nA + ' · B ' + nB + ' · C ' + nC + ' · D ' + nD : 'punta ' + cont('1') + ' · gradini 2-10 ' + (tradabili.length - cont('1'))) + ' · in cantina ' + inCantina.length + (saltatiEA.length ? ' · ' + saltatiEA.length + ' non si tradano' : '') + ' · ' + esclusi.length + ' fermi</span>' +
      (REGOLE ? '<button id="vediregole" class="ghost" style="font-size:12px">' + (REGOLE_VISTA ? 'Regole: nascondi' : 'Regole: mostra') + '</button>' : '') +
      '</div>' + (REGOLE ? '<div class="regole"' + (REGOLE_VISTA ? '' : ' style="display:none"') + '>' + nota + '</div><div class="regoleno"' + (REGOLE_VISTA ? ' style="display:none"' : '') + '>' + notaBreve + '</div>' : notaBreve) +
      '<div style="' + css.sect + '">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">DA TRADARE · in ordine di gradino</div>' + righeOk +
      '</div>' +
      (saltatiEA.length ? '<div style="' + css.sect + ';background:rgba(227,179,65,.05);border-top:1px solid rgba(255,255,255,.10)">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">NON SI TRADANO · saltati anche su MetaTrader</div>' + righeSalt + '</div>' : '') +
      (qimenDecide.length ? '<div style="' + css.sect + ';background:rgba(88,166,255,.06);border-top:1px solid rgba(255,255,255,.10)">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">TREND MOLTO FORTE · decide il qimen (entra su MetaTrader a 0,01)</div>' + righeQD + '</div>' : '') +
      (qimenFermi.length ? '<div style="' + css.sect + ';background:rgba(88,166,255,.06);border-top:1px solid rgba(255,255,255,.10)">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">' + (SEGNALI_EA.qimen_all_ea ? 'LIO FERMO · decide il qimen (entra su MetaTrader a 0,01)' : 'LIO FERMO · il qimen dice (a mano, non va su MetaTrader)') + '</div>' + righeQF + '</div>' : '') +
      (inCantina.length ? '<div style="' + css.sect + ';background:rgba(63,185,80,.05);border-top:1px solid rgba(255,255,255,.10)">' +
        '<div style="font-size:12px;letter-spacing:1px;opacity:.65;margin-bottom:4px">DA OSSERVARE · non si tradano (Leggo io con conclusione media o debole)</div>' + righeCant + '</div>' : '') +
      '<details style="' + css.sect + ';background:rgba(248,81,73,.05);border-top:1px solid rgba(255,255,255,.10)">' +
        '<summary style="font-size:12px;letter-spacing:1px;opacity:.65;cursor:pointer">FERMI · ' + esclusi.length + ' cross (tocca per vedere perché)</summary>' + righeNo +
      '</details>' +
    '</div>' + '<div id="regbox">' + htmlRegistro() + '</div>';

  // il dettaglio della carta si apre solo con gli strumenti avanzati a schermo
  box.querySelectorAll('.repline').forEach(function (el) {
    el.addEventListener('click', function () {
      var adv = $('avanzato'); if (!adv || adv.style.display === 'none') return;
      var pill = document.querySelector('#forexbar .pill[data-cross="' + el.dataset.cross + '"]');
      if (pill) { selectForexCross(pill.dataset.cross, pill.dataset.branch, pill); pill.scrollIntoView({ block: 'center' }); }
    });
  });
  wireRegistro(box);
  var vr = $('vediregole');
  if (vr) vr.addEventListener('click', function () {
    REGOLE_VISTA = !REGOLE_VISTA;
    try { localStorage.setItem('REGOLE_VISTA', REGOLE_VISTA ? '1' : '0'); } catch (e) {}
    box.querySelectorAll('.regole').forEach(function (el) { el.style.display = REGOLE_VISTA ? '' : 'none'; });
    box.querySelectorAll('.regoleno').forEach(function (el) { el.style.display = REGOLE_VISTA ? 'none' : ''; });
    vr.textContent = REGOLE_VISTA ? 'Regole: nascondi' : 'Regole: mostra';
  });
}

async function reportTreSistemi() {
  var box = $('report');
  if (box) { box.style.display = 'block'; box.innerHTML = '<div style="padding:12px">Tre sistemi sui nove cross in corso…</div>'; }
  if (!forexData || !forexData.rows) await loadForex();
  renderReportTreSistemi();
}

async function reportGiornaliero() {
  var box = $('report');
  if (box) { box.style.display = 'block'; box.innerHTML = '<div style="padding:12px">Analisi dei nove cross in corso…</div>'; }
  if (!forexData || !forexData.rows) await loadForex();   // il report ha bisogno del feed
  renderReportGiornaliero();
}

// season ruling element (English) from the last 立 term before the date
function seasonElementFor(y, mo, dd) {
  if (!window.Lunar) return null;
  var LI = { '立春': 'Wood', '立夏': 'Fire', '立秋': 'Metal', '立冬': 'Water' };
  var target = Date.UTC(y, mo - 1, dd);
  var last = null, lastElem = null;
  [y - 1, y].forEach(function (yr) {
    var tbl = window.Lunar.fromYmd(yr, 1, 1).getJieQiTable();
    Object.keys(tbl).forEach(function (name) {
      if (!LI[name]) return;
      var s = tbl[name];
      var ms = Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay());
      if (ms <= target && (last === null || ms > last)) { last = ms; lastElem = LI[name]; }
    });
  });
  return lastElem;
}

function renderTrendPB(cross, chart, dArr, row, p) {
  var lyp = $('lypanel');
  if (!window.XKDGPlumBlossom || !row || row.seed == null || !chart.dayBranch) {
    p.style.display = 'none'; if (lyp) lyp.style.display = 'none'; return; }
  var pb = pbManual
    ? window.XKDGPlumBlossom.readManual(pbManual.sup, pbManual.inf, pbManual.linea)
    : window.XKDGPlumBlossom.read(row.seed, chart.dayBranch, chart.monthBranch,
        (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(1) : null,
        chart.dayStem || null,
        (row && row.emaRun != null) ? row.emaRun : null);
  if (pb.error) { p.style.display = 'none'; if (lyp) lyp.style.display = 'none'; return; }

  // same downstream logic as the DLR panel: EMA direction + guards decide the final signal
  var dir = row && row.direction ? row.direction : null;         // 'up' | 'down' | 'flat' | null
  var choppy = row && row.emaConsolidated === false;
  var fragile = !!(row && row.seedFragile === true);
  var confirmed = pb.segue;                                      // verdetto PB: il trend segue?
  var noTradePB = (pb.segue === null);                           // pareggio non sciolto → NO TRADE
  var signal = null;
  if (fragile) signal = 'NO TRADE';
  else if (choppy) signal = 'NO TRADE';
  else if (noTradePB) signal = 'NO TRADE';
  else if (dir === 'up') signal = confirmed ? 'LONG' : 'SHORT';
  else if (dir === 'down') signal = confirmed ? 'SHORT' : 'LONG';

  var verdictBadge = fragile
    ? '<span class="tv no">SEED ON THE EDGE · no trade</span>'
    : (choppy
      ? '<span class="tv no">EMA not consolidated · no trade</span>'
      : (noTradePB
        ? (pb.noTradeClash
          ? '<span class="tv no">DAY↔MONTH CLASH · no trade</span>'
          : '<span class="tv no">TIE · no trade</span>')
        : (confirmed
          ? '<span class="tv ok">FOLLOWS the trend</span>'
          : '<span class="tv no">does NOT follow the trend</span>')));
  var signalBadge = signal
    ? '<span class="sig ' + (signal === 'NO TRADE' ? 'notrade' : signal.toLowerCase()) + '">' + signal + '</span>'
    : '<span class="sig na">signal n/a — EMA trend missing</span>';
  var head = '<div class="trendhead"><span>' + cross + ' — 梅花 Plum Blossom</span>' + signalBadge + '</div>';

  var seedLine = '';
  if (row && row.price != null) {
    seedLine = '<div class="trendmsgs seedline">00:00 GMT open <b class="px">' + row.price + '</b>' +
      ' → seed <b class="px">' + row.seed + '</b> · day <b>' + chart.dayStem + chart.dayBranch + '</b>' +
      (pbManual ? ' · <b class="down">manual entry</b>' : '') +
      (fragile ? '<br><b class="down">seed within 3 pip of the bucket edge → NO TRADE</b>' : '') + '</div>';
  }

  var arrow = dir === 'up' ? '↑ up (blue)' : dir === 'down' ? '↓ down (red)' : (dir ? dir : 'n/a');
  var emaLine = '<div class="trendmsgs">EMA(12) daily trend: <b class="' + (dir || '') + '">' + arrow + '</b>' +
    (row && row.ema != null ? ' · ema ' + row.ema + ' (prev ' + row.emaPrev + ')' : '') + '</div>';

  // the three hexagrams drawn (Original / Mutual / Transform), like the reference app
  function drawHex(hx, title, subNums, movingLine) {
    var lines = window.XKDGPlumBlossom.hexLinesLowFirst(hx);  // index 0 = bottom line (1)
    var rows = '';
    for (var i = 5; i >= 0; i--) {                            // draw top (6) down to bottom (1)
      var yang = lines[i] === '1';
      var moving = movingLine && (i + 1) === movingLine;
      var cls = 'pbline' + (yang ? ' yang' : ' yin') + (moving ? ' moving' : '');
      rows += yang
        ? '<div class="' + cls + '"><span class="seg full"></span></div>'
        : '<div class="' + cls + '"><span class="seg half"></span><span class="seg gap"></span><span class="seg half"></span></div>';
    }
    return '<div class="pbcol"><div class="pbtitle">' + title + '</div>' +
      '<div class="pbnum">' + hx.sup + '</div>' + rows + '<div class="pbnum">' + hx.inf + '</div></div>';
  }
  var hexBlock = '<div class="pbhex">' +
    drawHex(pb.original,  'Original',  null, pb.movingLine) +
    drawHex(pb.mutual,    'Mutual',    null, 0) +
    drawHex(pb.transform, 'Transform', null, 0) + '</div>';

  var roles = '<div class="trendmsgs">Trend (Ti) <b>' + pb.trendLabel + '</b>' +
    ' · Yong <b>' + pb.yongOrigLabel + '</b>' +
    ' → moves into <b>' + pb.yongTrasfLabel + '</b>' +
    ' — ' + verdictBadge + '</div>';

  // manual override controls: superiore (1-8), inferiore (1-8), linea mutante (1-6)
  function opts(n, sel){ var s=''; for(var i=1;i<=n;i++) s+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+i+'</option>'; return s; }
  var manualRow = '<div class="pbmanual">' +
    '<span>Manual entry:</span>' +
    ' upper <select id="pb-sup">' + opts(8, pb.superiore) + '</select>' +
    ' lower <select id="pb-inf">' + opts(8, pb.inferiore) + '</select>' +
    ' mobile line <select id="pb-line">' + opts(6, pb.linea) + '</select>' +
    ' <button class="ghost" id="pb-reset" style="padding:4px 12px">Reset to seed</button>' +
    '</div>';

  p.innerHTML = head + seedLine + emaLine + hexBlock + roles + manualRow;
  p.style.display = 'block';

  // Liu Yao: lettura completa sotto il Plum Blossom (correttivo, stessa carta) + termometro S9
  var pbCtx = {
    corpoEl: pb.trend ? pb.trend.el : null,
    emaDir: dir,
    finalDir: (signal === 'LONG' || signal === 'SHORT') ? signal : null,
    date: (dArr && dArr.length === 3) ? (dArr[0] + '-' + pad(dArr[1]) + '-' + pad(dArr[2])) : null
  };
  renderLiuYao(cross, chart, row, lyp, pbCtx);

  // wire the manual controls (re-render on change)
  function onManualChange(){
    pbManual = {
      sup:  parseInt($('pb-sup').value, 10),
      inf:  parseInt($('pb-inf').value, 10),
      linea:parseInt($('pb-line').value, 10)
    };
    if (lastTrendArgs) renderTrend(lastTrendArgs.cross, lastTrendArgs.chart, lastTrendArgs.dArr, lastTrendArgs.row);
  }
  $('pb-sup').addEventListener('change', onManualChange);
  $('pb-inf').addEventListener('change', onManualChange);
  $('pb-line').addEventListener('change', onManualChange);
  $('pb-reset').addEventListener('click', function(){
    pbManual = null;
    if (lastTrendArgs) renderTrend(lastTrendArgs.cross, lastTrendArgs.chart, lastTrendArgs.dArr, lastTrendArgs.row);
  });
}

// ---- Liu Yao: full reading below the Plum Blossom, same card, plus the LY thermometer ----
function renderLiuYao(cross, chart, row, lyp, pbCtx) {
  if (!lyp) lyp = $('lypanel');
  if (!lyp) return;
  if (!window.XKDGLiuYao || !row || row.seed == null || !chart.dayBranch) { lyp.style.display = 'none'; return; }
  var LYM = window.XKDGLiuYao;

  var yearBranch = (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(1) : null;
  var oraBranchSeme = (row.seed != null) ? LYM.oraDalSeme(row.seed) : null;
  var ly = pbManual
    ? LYM.readManual(pbManual.sup, pbManual.inf, pbManual.linea,
        chart.dayBranch, chart.monthBranch, yearBranch, chart.dayStem || null, null)
    : LYM.read(row.seed, chart.dayBranch, chart.monthBranch, yearBranch, chart.dayStem || null);
  if (ly.error) { lyp.style.display = 'none'; return; }

  var BEAST_COLOR = { '青龍':'#3fb950', '朱雀':'#f85149', '勾陳':'#d4a72c',
                      '螣蛇':'#a371f7', '白虎':'#8b949e', '玄武':'#58a6ff' };
  var EN = LYM.EL_EN, ST = LYM.STATO_EN;
  function lineGlyph(yang) {
    return yang
      ? '<span style="display:inline-block;width:52px;border-top:9px solid currentColor;vertical-align:middle"></span>'
      : '<span style="display:inline-block;width:22px;border-top:9px solid currentColor;vertical-align:middle"></span>' +
        '<span style="display:inline-block;width:8px"></span>' +
        '<span style="display:inline-block;width:22px;border-top:9px solid currentColor;vertical-align:middle"></span>';
  }
  function code(par) { return '<b title="' + LYM.PAR[par].en + '">' + par + '</b>'; }

  var head = '<div class="trendhead"><span>' + cross + ' — Liu Yao</span>' +
    '<span class="tv" style="margin-left:14px">corrective of the Plum Blossom</span></div>';

  var emaLine = '';
  if (pbCtx) {
    var d0 = pbCtx.emaDir;
    var arrow0 = d0 === 'up' ? '↑ up (blue)' : d0 === 'down' ? '↓ down (red)' : (d0 || 'n/a');
    var emaSig = d0 === 'up' ? 'LONG' : d0 === 'down' ? 'SHORT' : null;
    var pbFollow = (pbCtx.finalDir && emaSig) ? (pbCtx.finalDir === emaSig ? 'FOLLOWS the trend' : 'does NOT follow the trend') : '';
    emaLine = '<div class="trendmsgs">EMA(12) daily trend: <b class="' + (d0 || '') + '">' + arrow0 + '</b>' +
      (pbCtx.finalDir ? ' · PB verdict: <b>' + pbCtx.finalDir + '</b>' + (pbFollow ? ' (' + pbFollow + ')' : '') : '') + '</div>';
  }
  // Day context: the four pillars (hour from the seed) + spirits/virtues of the day, all as branches
  var cg = LYM.contestoGiorno(ly, { oraBranch: oraBranchSeme, date: pbCtx ? pbCtx.date : null });
  var src = chart.source || {};
  var pil = function (lab, gz, hi) {
    return '<span style="display:inline-block;margin-right:14px' + (hi ? ';font-weight:700' : '') + '">' + lab + ' <b style="font-size:16px">' + (gz || '—') + '</b></span>';
  };
  var hourPillar = src.hourPillar || (oraBranchSeme ? '·' + oraBranchSeme : null);
  var baziLine = '<div class="trendmsgs">Bazi: ' +
    pil('Year', src.yearPillar) + pil('Month', src.monthPillar) + pil('Day', src.dayPillar, true) +
    pil('Hour (from seed ' + row.seed + ')', hourPillar) +
    '<span style="opacity:.6;font-size:12px">· Tai Sui = year branch ' + (cg.year || '—') + (cg.taiSuiPos ? ' (on L' + cg.taiSuiPos + ')' : ' (not in the hexagram)') + '</span></div>';
  var lst = function (a) { return (a && a.length) ? a.join(' ') : '—'; };
  var spiritLine = '<div class="trendmsgs" style="font-size:12px;opacity:.85">Day actors: ' +
    'void <b>' + lst(cg.vuoti) + '</b> · Month General <b>' + (cg.monthGeneral || '—') + '</b>' +
    ' · Ding <b>' + (cg.ding || '—') + '</b> · Post Horse <b>' + (cg.postHorse || '—') + '</b>' +
    ' · Heaven Virtue <b>' + (cg.heavenVirtue || '—') + '</b> · Branch Virtue <b>' + (cg.branchVirtue || '—') + '</b>' +
    ' · Ghost Sha <b>' + lst(cg.ghost) + '</b> · Tomb Sha <b>' + lst(cg.tomb) + '</b></div>';

  // the two hexagrams: original (with the mobile line marked) and transformed
  var TRN = { 1:'Qian', 2:'Dui', 3:'Li', 4:'Zhen', 5:'Xun', 6:'Kan', 7:'Gen', 8:'Kun' };
  function yangOf(n, p) { return ((((n - 1) >> (3 - p)) & 1) === 0); }
  function drawHexLY(supN, infN, title, moving) {
    var rowsH = '';
    for (var pos = 6; pos >= 1; pos--) {
      var yang = pos <= 3 ? yangOf(infN, pos) : yangOf(supN, pos - 3);
      var cls = 'pbline' + (yang ? ' yang' : ' yin') + (moving === pos ? ' moving' : '');
      rowsH += yang
        ? '<div class="' + cls + '"><span class="seg full"></span></div>'
        : '<div class="' + cls + '"><span class="seg half"></span><span class="seg gap"></span><span class="seg half"></span></div>';
    }
    return '<div class="pbcol"><div class="pbtitle">' + title + '</div>' +
      '<div class="pbnum">' + supN + ' ' + TRN[supN] + '</div>' + rowsH + '<div class="pbnum">' + infN + ' ' + TRN[infN] + '</div></div>';
  }
  var trSup = ly.sup, trInf = ly.inf;
  if (ly.linea <= 3) trInf = ly.mutante.trigTrasf; else trSup = ly.mutante.trigTrasf;
  var hexBlock = '<div class="pbhex">' + drawHexLY(ly.sup, ly.inf, 'Original', ly.linea) +
    drawHexLY(trSup, trInf, 'Transformed', 0) + '</div>';

  var palLine = '<div class="trendmsgs">Palace: <b>' + ly.palPinyin + '</b> (' + EN[ly.palEl] + ')' +
    ' · Shi (subject) L' + ly.shi + ' · Ying (object) L' + ly.ying +
    ' · void branches: <b>' + (ly.vuoti.length ? ly.vuoti.join(' ') : '—') + '</b>' +
    ' · Tai Sui (year): ' + (ly.taiSuiPos ? 'L' + ly.taiSuiPos : 'no line') +
    ' · hour from seed: <b>' + (oraBranchSeme || '—') + '</b></div>';

  var m = ly.mutante;
  var mutLine = '<div class="trendmsgs">Mobile line L' + m.pos + ': <b>' + m.ramoDep + '</b> (' + EN[m.depEl] +
    ') → <b>' + m.ramoArr + '</b> (' + EN[m.arrEl] + ') — ' + m.casoLabel +
    (m.progressione ? ' · ' + (m.progressione === 'avanzante' ? 'advancing' : 'retreating') : '') +
    (m.movimentoNullo ? ' · <b class="down">NULL movement</b>' : '') +
    (m.atterraggio ? ' · lands on L' + m.atterraggio.pos + ' (' + m.atterraggio.ramo + ') → ' + m.atterraggio.dir : '') +
    '</div>';

  // force model (Edu 17/08): score of every line, arrival, gatherings
  var FZ = null;
  try { FZ = LYM.forzaModello(ly, { oraBranch: oraBranchSeme }, null); } catch (e) { FZ = null; }
  function fzCell(o) {
    if (!o) return '';
    var v = o.score, col = v >= 2 ? 'var(--up,#3fb950)' : v <= -1 ? 'var(--down,#f85149)' : 'inherit';
    var tip = o.det.join(' · ');
    return '<span class="fzscore" title="' + tip.replace(/"/g, '&quot;') + '" style="cursor:help;color:' + col + ';font-weight:600">' + (v > 0 ? '+' : '') + v.toFixed(1) + '</span>' +
      '<div class="fzdoc" style="display:none;font-size:11px;opacity:.75;max-width:260px">' + tip + '</div>';
  }
  // six lines, L6 (top) → L1 (bottom)
  var rows = '';
  for (var i = 6; i >= 1; i--) {
    var l = ly.linee[i-1];
    var beast = l.bestia
      ? '<span style="color:' + (BEAST_COLOR[l.bestia.cn] || 'currentColor') + '">' + l.bestia.en + '</span>'
      : '—';
    var fu = l.fushen
      ? '<small style="opacity:.85">hidden ' + code(l.fushen.par) + ' ' + l.fushen.b + '</small>'
      : '';
    var orig = code(l.par) + ' ' + l.ramo + ' <small style="opacity:.75">' + EN[l.el] + '</small>';
    var marks = '';
    if (l.isShi)  marks += '<b style="color:var(--gold,#e3b341)"> Shi</b>';
    if (l.isYing) marks += '<b style="color:var(--azure,#58a6ff)"> Ying</b>';
    if (l.isMobile) marks += '<b class="down"> ✸</b>';
    if (l.vuoto)  marks += ' <small style="color:var(--void,#8b949e)">void</small>';
    if (l.isTaiSui) marks += ' <small style="opacity:.8">TS</small>';
    marks += ' <small style="opacity:.6">[' + (ST[l.stato] || l.stato) + ']</small>';
    var trasf = (l.isMobile && l.mut)
      ? '→ ' + code(l.mut.parArr) + ' ' + l.mut.ramoArr + ' <small style="opacity:.75">' + EN[l.mut.elArr] + '</small>'
      : '';
    var rowStyle = l.isMobile ? ' style="background:rgba(227,179,65,.08)"' : '';
    rows += '<tr' + rowStyle + '>' +
      '<td style="padding:5px 8px;text-align:center;white-space:nowrap;font-size:12px">' + beast + '</td>' +
      '<td style="padding:5px 8px;white-space:nowrap">' + fu + '</td>' +
      '<td style="padding:5px 8px;white-space:nowrap">' + orig + '</td>' +
      '<td style="padding:5px 10px;text-align:center">' + lineGlyph(l.yang) + '</td>' +
      '<td style="padding:5px 8px;white-space:nowrap">' + marks + '</td>' +
      '<td style="padding:5px 8px;white-space:nowrap">' + trasf + '</td>' +
      '<td style="padding:5px 8px;text-align:right">' + (FZ ? fzCell(FZ.linee[i-1]) : '') + '</td>' +
      '<td style="padding:5px 8px;text-align:right;font-size:12px">' + (FZ && FZ.linee[i-1].hidden ? fzCell(FZ.linee[i-1].hidden) : '') + '</td>' +
      '</tr>';
  }
  var table = '<table class="lytable" style="border-collapse:collapse;margin-top:8px;font-size:14px">' +
    '<thead><tr style="opacity:.6;font-size:12px;text-align:left">' +
    '<th style="padding:2px 8px">Beast</th>' +
    '<th style="padding:2px 8px">Hidden</th>' +
    '<th style="padding:2px 8px">Original</th>' +
    '<th style="padding:2px 10px;text-align:center">Line</th>' +
    '<th style="padding:2px 8px">Shi/Ying · state</th>' +
    '<th style="padding:2px 8px">Transformed</th>' +
    '<th style="padding:2px 8px;text-align:right" title="Force model: month always; day/year on the focus; hour 20%; gathering +2; void −2; mobile gets the arrival">Force</th>' +
    '<th style="padding:2px 8px;text-align:right">Hidden force</th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table>' +
    (FZ ? '<div class="trendmsgs" style="font-size:12px;opacity:.85">Force model — arrival ' + (FZ.arrivo ? '<b>' + FZ.arrivo.ramo + '</b> ' + fzCell(FZ.arrivo) : '(null movement)') +
      ' · gatherings: ' + (FZ.raduni.length ? FZ.raduni.map(function (g) { return '<b>' + g.r.join('') + '</b> ' + g.el + ' +2'; }).join(', ') : 'none') +
      ' · <span style="opacity:.7">click a score to see the breakdown</span></div>' : '') +
    '<div class="trendmsgs" style="font-size:12px;opacity:.6">Codes: G Officer · W Wealth · P Parents · B Siblings · C Children</div>';

  var termHtml = '';
  if (pbCtx && pbCtx.finalDir) {
    var stD2 = steliDiData(pbCtx.date, ly.yearBranch, ly.monthBranch, ly.dayStem || null, oraBranchSeme);
    var ctxT = { oraBranch: oraBranchSeme, emaDir: pbCtx.emaDir, corpoEl: pbCtx.corpoEl, date: pbCtx.date, capolineaEl: capolineaDelFlusso(chart),
                 yearStem: stD2.yearStem, monthStem: stD2.monthStem, hourStem: stD2.hourStem };
    termHtml = renderTermometro(ly, ctxT, pbCtx.finalDir);
  }

  // MOTORE DI LETTURA (S47): il verdetto col racconto, sotto la tabella delle linee.
  var lettHtml = '';
  try {
    var lettP = letturaMotore(ly, pbCtx ? pbCtx.date : (forexData && forexData.date), ly.yearBranch, ly.monthBranch,
                              ly.dayStem || null, ly.dayBranch, oraBranchSeme);
    var lettCls = lettP.dir === 'LONG' ? 'long' : lettP.dir === 'SHORT' ? 'short' : '';
    var emaSigL = (pbCtx && pbCtx.emaDir === 'up') ? 'LONG' : (pbCtx && pbCtx.emaDir === 'down') ? 'SHORT' : null;
    lettHtml = '<div class="trendmsgs" style="margin-top:10px;padding:8px 10px;border-left:3px solid #58a6ff;background:rgba(88,166,255,.06)">' +
      '<b>Lettura della carta:</b> ' + (lettP.dir ? '<span class="sig ' + lettCls + '" style="display:inline-block">' + lettP.dir + '</span>' : '<b>tace</b>') +
      (lettP.dir && emaSigL ? ' <b>' + (lettP.dir === emaSigL ? 'segue il trend' : 'non segue il trend') + '</b>' : '') +
      (lettP.gradino ? ' <span style="opacity:.75">· ' + lettP.gradino + '</span>' : '') +
      (lettP.racconto ? '<div style="margin-top:6px;font-size:13px;white-space:pre-line">' + lettP.racconto + '</div>' : '') +
      '</div>';
  } catch (e3) { lettHtml = ''; }

  lyp.innerHTML = head + emaLine + baziLine + spiritLine + hexBlock + palLine + mutLine + table + lettHtml + termHtml;
  lyp.style.display = 'block';
  wireTermometroToggles(cross, chart, row, lyp, pbCtx);
}

// ---- LY thermometer: list of rules + reinforcers, S9 verdict ----
var LY_TOGGLE_KEY = 'ly-via-toggles-v1';
function loadLyToggles() {
  try { return JSON.parse(localStorage.getItem(LY_TOGGLE_KEY)) || {}; } catch (e) { return {}; }
}
function saveLyToggles(t) {
  try { localStorage.setItem(LY_TOGGLE_KEY, JSON.stringify(t)); } catch (e) {}
}
var lyToggles = loadLyToggles();   // { ruleId: false } only for the ones switched OFF; absent = on

function renderTermometro(R, ctxT, pbFinalDir) {
  var LYM = window.XKDGLiuYao;
  var enabled = {}, enabledRaff = {};
  LYM.LY_VIE.forEach(function (v) { if (lyToggles[v.id] === false) enabled[v.id] = false; });
  LYM.LY_RAFFORZATIVI.forEach(function (v) { if (lyToggles[v.id] === false) enabledRaff[v.id] = false; });

  var comb = LYM.combinaS9(R, ctxT, pbFinalDir, enabled, enabledRaff, {});
  var s9Cls = comb.finale === 'LONG' ? 'long' : 'short';
  var emaSig9 = ctxT.emaDir === 'up' ? 'LONG' : ctxT.emaDir === 'down' ? 'SHORT' : null;
  var s9Follow = emaSig9 ? (comb.finale === emaSig9 ? 'FOLLOWS the trend' : 'does NOT follow the trend') : '';
  var lyFollow = (comb.ly && emaSig9) ? (comb.ly === emaSig9 ? 'follows' : 'does not follow') : null;
  var s9Badge = '<div class="trendmsgs" style="margin-top:10px">' +
    '<b>S9 verdict (PB + LY):</b> <span class="sig ' + s9Cls + '" style="display:inline-block">' + comb.finale + '</span>' +
    (s9Follow ? ' <b>' + s9Follow + '</b>' : '') +
    (comb.ly ? ' · LY says <b>' + comb.ly + '</b>' + (lyFollow ? ' (' + lyFollow + ')' : '') : ' · LY silent') +
    '<br><span style="opacity:.75">decided by: ' + comb.chi + '</span>' +
    (comb.why ? '<div style="margin-top:6px;padding:8px 10px;border-left:3px solid var(--gold,#e3b341);background:rgba(227,179,65,.06);font-size:13px">' +
      '<b>Reading (rule ' + comb.via.sezione + ' — ' + comb.via.nome + '):</b> ' + comb.why + '</div>' : '') +
    '</div>';

  var state = { opts: {} };
  var rows = LYM.LY_VIE.map(function (v, idx) {
    state.why = null;
    var dir = v.test(R, ctxT, state);
    var whyRow = dir && state.why ? '<div style="margin-top:4px"><b>On this card:</b> ' + state.why + '</div>' : '';
    var on = lyToggles[v.id] !== false;
    var isFiring = comb.via && comb.via.viaId === v.id;
    var chip = dir ? ('<span class="sig ' + (dir === 'LONG' ? 'long' : 'short') + '" style="padding:1px 8px;font-size:11px">' + dir + '</span>')
      : '<span style="opacity:.5;font-size:11px">silent</span>';
    return '<div class="viarow' + (isFiring ? ' viafiring' : '') + '" style="display:flex;align-items:center;gap:8px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06);cursor:pointer">' +
      '<input type="checkbox" class="via-toggle" data-via="' + v.id + '" ' + (on ? 'checked' : '') + '>' +
      '<span style="min-width:28px;opacity:.6;font-size:12px">' + (idx + 1) + '</span>' +
      '<span style="min-width:70px;opacity:.7;font-size:12px">' + v.sezione + '</span>' +
      '<span style="flex:1;font-size:13px">' + v.nome + (isFiring ? ' <b style="color:var(--gold,#e3b341)">← decided</b>' : '') + '</span>' +
      chip +
      '</div>' +
      '<div class="viadoc" style="display:none;font-size:12px;opacity:.8;padding:4px 0 8px 26px">' + v.dottrina + whyRow + '</div>';
  }).join('');

  var raffRows = LYM.LY_RAFFORZATIVI.map(function (v) {
    var dir = v.test(R, ctxT, state);
    var on = lyToggles[v.id] !== false;
    return '<div class="viarow" style="display:flex;align-items:center;gap:8px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06);cursor:pointer">' +
      '<input type="checkbox" class="via-toggle" data-via="' + v.id + '" ' + (on ? 'checked' : '') + '>' +
      '<span style="flex:1;font-size:13px">' + v.nome + '</span>' +
      (dir ? '<span class="sig long" style="padding:1px 8px;font-size:11px">active</span>' : '<span style="opacity:.5;font-size:11px">not applicable</span>') +
      '</div>' +
      '<div class="viadoc" style="display:none;font-size:12px;opacity:.8;padding:4px 0 8px 26px">' + v.dottrina + '</div>';
  }).join('');

  return s9Badge +
    '<details open style="margin-top:8px"><summary style="cursor:pointer;opacity:.85">LY thermometer — ' + LYM.LY_VIE.length + ' rules + ' + LYM.LY_RAFFORZATIVI.length + ' reinforcers (evaluated top-down, first answer wins · click a row for the doctrine)</summary>' +
    '<div style="margin-top:6px">' + rows + '<div style="margin-top:6px;font-weight:600;opacity:.7;font-size:12px">Reinforcers (act only in a PB ↔ LY conflict)</div>' + raffRows + '</div>' +
    '</details>';
}

function wireTermometroToggles(cross, chart, row, lyp, pbCtx) {
  lyp.querySelectorAll('.via-toggle').forEach(function (cb) {
    cb.addEventListener('change', function () {
      if (cb.checked) delete lyToggles[cb.dataset.via]; else lyToggles[cb.dataset.via] = false;
      saveLyToggles(lyToggles);
      renderLiuYao(cross, chart, row, lyp, pbCtx);
    });
  });
  lyp.querySelectorAll('.fzscore').forEach(function (sc) {
    sc.addEventListener('click', function (e) { e.stopPropagation(); var d = sc.nextElementSibling; if (d) d.style.display = d.style.display === 'none' ? 'block' : 'none'; });
  });
  lyp.querySelectorAll('.viarow').forEach(function (row2) {
    row2.addEventListener('click', function (e) {
      if (e.target.classList.contains('via-toggle')) return;
      var doc = row2.nextElementSibling;
      if (doc && doc.classList.contains('viadoc')) doc.style.display = (doc.style.display === 'none') ? 'block' : 'none';
    });
  });
}

// col toggle PB la carta DLR (pilastri, tre trasmissioni, lezioni, griglia) sparisce del tutto
function applyDlrVisibility() {
  var b = $('dlrblock'); if (!b) return;
  var forexOn = !!(forexData && $('forexbar') && $('forexbar').style.display !== 'none');
  b.style.display = (METHOD === 'pb' && forexOn) ? 'none' : '';
}

function renderTrend(cross, chart, dArr, row) {
  lastTrendArgs = { cross: cross, chart: chart, dArr: dArr, row: row };
  applyDlrVisibility();
  var p = $('trendpanel');

  // ---- Plum Blossom branch: same seed, same EMA, same filters; only the verdict differs ----
  if (METHOD === 'pb') { renderTrendPB(cross, chart, dArr, row, p); return; }

  // Da Liu Ren: il pannello Liu Yao (correttivo del PB) resta nascosto
  var lyp = $('lypanel'); if (lyp) lyp.style.display = 'none';

  // ---- MOTORE DLR, nuova edizione (S34-S35): lettura direzionale, host = prima valuta ----
  // Stessa carta e stessi attori del backtest (pb_stress.js, MOTOREDLR=1): stelo e ramo del
  // giorno, palazzo dello host (寄宮), R1..R4, vuoti (旬空) del pilastro del giorno, generale
  // del mese, ramo dell'ora, metodo, tre messaggi. Il verdetto NON dipende dall'EMA.
  if (!window.XKDGMotoreDLR || !chart.transmission || !chart.transmission.three || !chart.fourLessons) { p.style.display = 'none'; return; }
  var MD = window.XKDGMotoreDLR, L = chart.fourLessons, t3 = chart.transmission.three;
  var carta = {
    steloGiorno: chart.dayStem, ramoGiorno: chart.dayBranch,
    palazzoHost: (L[0].bottom && L[0].bottom.branch) || L[0].bottom,
    R1: L[0].top.branch, R2: L[1].top.branch, R3: L[2].top.branch, R4: L[3].top.branch,
    metodo: chart.transmission.method, vuoti: chart.hourVoid || [],
    generaleMese: chart.monthGeneral && chart.monthGeneral.branch, oraRamo: chart.hourBranch,
    treMessaggi: t3,
    spiritoR1: (L[0].top.general && L[0].top.general.cn) || null,
    ramoMese: chart.monthBranch || null, generaleOra: generaleSopraOra(chart),
    // S39: l'anno entra nella carta (influenza degli istituzionali). Nessuna via lo usa ancora.
    // S40: il seme entra nella carta (diviso per 60 da' un pilastro del ciclo).
    seme: (row && row.seed != null) ? row.seed : null,
    ramoAnno: (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(1) : null,
    steloAnno: (chart.source && chart.source.yearPillar) ? chart.source.yearPillar.charAt(0) : null
  };
  var lettura = MD.leggi(carta);

  var fragile = !!(row && row.seedFragile === true);
  var guardKnown = !!(row && ('seedEdgePips' in row));
  var signal = fragile ? 'NO TRADE' : (lettura.dir || 'TACE');
  var signalBadge = signal === 'NO TRADE' ? '<span class="sig notrade">NO TRADE</span>'
    : signal === 'TACE' ? '<span class="sig na">TACE · il motore non legge</span>'
    : '<span class="sig ' + signal.toLowerCase() + '">' + signal + '</span>';
  var head = '<div class="trendhead"><span>' + cross + ' — Motore DLR</span>' + signalBadge + '</div>';

  var seedLine = '';
  if (row && row.price != null) {
    var rem = ((row.seed % 12) + 12) % 12; rem = (rem === 0 ? 12 : rem);
    seedLine = '<div class="trendmsgs seedline">00:00 GMT open <b class="px">' + row.price + '</b>' +
      ' → ' + row.digits + ' mod 12 = ' + rem + ' → 地支 <b>' + row.branch + '</b>';
    if (guardKnown && row.seedEdgePips != null) {
      seedLine += ' · bordo del seme a <b class="px">' + row.seedEdgePips + ' pip</b>' +
        (fragile ? ' — <b class="down">sotto la guardia di 3 pip: un altro feed darebbe un altro ramo → NO TRADE</b>' : '');
    }
    seedLine += '</div>';
  }
  var dir = row && row.direction ? row.direction : null;
  var emaLine = '<div class="trendmsgs">EMA(12): <b class="' + (dir || '') + '">' + (dir === 'up' ? '↑ up' : dir === 'down' ? '↓ down' : 'n/a') +
    '</b> <span class="hint">solo per informazione: il motore DLR non la usa</span></div>';

  var V = carta.vuoti || [];
  function ramo(b) { return b ? ('<b>' + b + '</b> ' + MD.parentela(carta.steloGiorno, b) + (V.indexOf(b) >= 0 ? ' <span class="hint">vuoto</span>' : '')) : '—'; }
  var attori = '<div class="trendmsgs">giorno <b>' + carta.steloGiorno + carta.ramoGiorno + '</b> · palazzo dello host <b>' + carta.palazzoHost + '</b>' +
    ' · generale del mese <b>' + (carta.generaleMese || '—') + '</b> · ora <b>' + carta.oraRamo + '</b>' +
    ' · vuoti <b>' + (V.join(' ') || '—') + '</b> · metodo ' + (carta.metodo || '—') + '</div>' +
    '<div class="trendmsgs">R1 ' + ramo(carta.R1) + ' · R2 ' + ramo(carta.R2) + ' · R3 ' + ramo(carta.R3) + ' · R4 ' + ramo(carta.R4) + '</div>' +
    '<div class="trendmsgs">M1 ' + ramo(t3.chu) + ' → M2 ' + ramo(t3.zhong) + ' → M3 ' + ramo(t3.mo) + '</div>';
  var verdetto = lettura.dir
    ? '<div class="trendmsgs">via: <b>' + lettura.via + '</b>' + (lettura.nutrimento != null ? ' <span class="hint">nutrimento ' + lettura.nutrimento + '/2</span>' : '') +
      '<br>' + lettura.perche + '</div>'
    : '<div class="trendmsgs"><b>tace</b> — ' + lettura.perche + '</div>';
  p.innerHTML = head + seedLine + emaLine + attori + verdetto;
  p.style.display = 'block';
}

/* ---------- wiring ---------- */
window.addEventListener('DOMContentLoaded', function () {
  setNow();                                   // default to the current moment
  $('build').addEventListener('click', build);
  $('forex').addEventListener('click', loadForex);
  // 16/09/2026 (Edu): a schermo SOLO la scala A/B/C/D. Il Report giornaliero (regola del 28/08) e' fuori
  // dalla pagina; "Aggiorna" ricarica il feed e ricalcola la scala. Il resto vive in #avanzato (nascosto).
  if ($('reportall')) $('reportall').addEventListener('click', reportGiornaliero);
  if ($('report3')) $('report3').addEventListener('click', function () { forexData = null; reportTreSistemi(); });
  var adv = $('avanzato');
  if (adv && typeof localStorage !== 'undefined' && localStorage.getItem('AVANZATO') === '1') adv.style.display = '';
  $('now').addEventListener('click', function () { setNow(); build(); });
  $('gmt').addEventListener('click', function () { // chart for 00:00 GMT of the chosen date
    if (!$('date').value) setNow();
    $('time').value = '00:00'; $('utc-offset').value = '0'; $('dst').checked = false; build();
  });
  // method toggle: DLR ↔ Plum Blossom. Re-renders the trend panel from the last chart.
  function setMethod(m) {
    METHOD = m;
    $('method-dlr').classList.toggle('active', m === 'dlr');
    $('method-pb').classList.toggle('active', m === 'pb');
    applyDlrVisibility();
    if (lastTrendArgs) renderTrend(lastTrendArgs.cross, lastTrendArgs.chart, lastTrendArgs.dArr, lastTrendArgs.row);
  }
  $('method-dlr').addEventListener('click', function () { setMethod('dlr'); });
  $('method-pb').addEventListener('click', function () { setMethod('pb'); });
  applyDlrVisibility();
  // Plum Blossom is the default: open straight on the forex feed (00:00 GMT seeds), PB panel first.
  // "Build chart" / "Now" / "00:00 GMT" still switch to manual mode with the DLR chart.
  // All'apertura: feed delle 00:00 GMT e subito la scala A/B/C/D.
  sbloccaRegole().then(reportTreSistemi);
});

/* ---------- service worker (relative scope /trading/) ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function () {
      var s = $('status'); if (s) s.textContent = '✓ Installed & offline-ready.';
    }).catch(function (e) {
      var s = $('status'); if (s) s.textContent = 'Offline cache unavailable: ' + e.message;
    });
  });
}
