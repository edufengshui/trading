/* grafico.js — S100 (07/12/2026). Edu: "nel software non puoi aggiungere una sezione cliccando la quale il singolo trade viene
 * visualizzato con l'EMA, le trend lines e i vari commenti? Quasi aiuterebbe anche me a fare analisi".
 * Sezione "Grafici" sotto il report: un bottone per cross; al tocco disegna le candele giornaliere (ultimi 70 giorni), l'EMA del trend,
 * le due linee del canale del tratto e i commenti del giorno. I dati li scrive la raccolta notturna in storico-trading/grafici.json.
 * Le righe marcate "regola" (qimen, ore segnate) si vedono solo con le regole in vista (REGOLE_VISTA). */
(function () {
  'use strict';
  var URL_G = 'https://raw.githubusercontent.com/edufengshui/storico-trading/main/grafici.json', DATI = null, APERTO = null;
  var EN = false; try { EN = localStorage.getItem('LANG') === 'en'; } catch (e) {}
  var T = EN ? { titolo: 'Charts', sotto: 'Tap a cross: daily candles, trend EMA, channel lines and today\'s notes.', carica: 'Loading…', manca: 'No chart data yet (written by the nightly run).',
      del: 'data of', linea: { LONG: 'trend support', SHORT: 'trend resistance' }, bordo: { LONG: 'channel top', SHORT: 'channel bottom' }, ema: 'EMA', oggi: 'today', chiudi: 'Close', tocco: { LONG: 'trend support being touched', SHORT: 'trend resistance being touched' } }
    : { titolo: 'Grafici', sotto: 'Tocca un cross: candele giornaliere, EMA del trend, linee del canale e commenti del giorno.', carica: 'Carico…', manca: 'I dati dei grafici non ci sono ancora (li scrive la raccolta notturna).',
      del: 'dati del', linea: { LONG: 'supporto del trend', SHORT: 'resistenza del trend' }, bordo: { LONG: 'tetto del canale', SHORT: 'fondo del canale' }, ema: 'EMA', oggi: 'oggi', chiudi: 'Chiudi', tocco: { LONG: 'supporto del trend, il prezzo lo sta toccando', SHORT: 'resistenza del trend, il prezzo la sta toccando' } };
  var CROSS = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD', 'EURJPY', 'EURGBP'];
  // inglese dei commenti nuovi (trend, canale, Lio, EA); il resto lo traduce i18n.js come nel report
  var DIZ = [[/^Trend EMA$/, 'EMA trend'], [/^Pip macinati$/, 'Pips ground out'], [/^Canale$/, 'Channel'], [/^Ore segnate$/, 'Marked hours'], [/^Dato del giorno$/, 'Data release today'], [/^Posizioni dei trader$/, 'Traders\' positions'],
    [/tratto (LONG|SHORT) dal/g, 'leg $1 since'], [/\(d'accordo\)/g, '(in agreement)'], [/\(IN DISACCORDO\)/g, '(IN DISAGREEMENT)'],
    [/supporto del trend/g, 'trend support'], [/resistenza del trend/g, 'trend resistance'], [/tetto del canale/g, 'channel top'], [/fondo del canale/g, 'channel bottom'],
    [/prezzo al (\d+)% del canale/g, 'price at $1% of the channel'], [/a meta' strada/g, 'midway'],
    [/vicino al tetto o appena respinto verso il basso/g, 'near the top or just pushed back down'], [/vicino al fondo o appena respinto verso l'alto/g, 'near the bottom or just pushed back up'],
    [/i pip macinati hanno meno forza/g, 'the ground-out pips carry less strength'], [/i pip macinati ingranano la marcia/g, 'the ground-out pips shift up a gear'],
    [/ha toccato il supporto del trend e ricomincia a salire/g, 'touched the trend support and is rising again'], [/ha toccato la resistenza del trend e ricomincia a scendere/g, 'touched the trend resistance and is falling again'],
    [/il software non trova un canale leggibile su questo tratto/g, 'the software finds no readable channel on this leg'],
    [/\bforza\b/g, 'strength'], [/ dal (\d{4}-\d\d-\d\d)/g, ' since $1'], [/\(tratto (LONG|SHORT)\)/g, '(leg $1)'], [/, col trend/g, ', with the trend'], [/, contro il trend/g, ', against the trend'], [/\bforte\b/g, 'strong'], [/\bmedia\b/g, 'medium'], [/\bdebole\b/g, 'weak'], [/^fermo$/, 'no trade'], [/^tace/, 'silent'],
    [/ alle (\d\d:\d\d) GMT/g, ' at $1 GMT'], [/lotto pieno/g, 'full lot'], [/lotto minimo/g, 'minimum lot'], [/non si apre: /g, 'not opened: '], [/nessun trade/g, 'no trade'], [/non segue/g, 'does not follow'], [/\bsegue\b/g, 'follows']];
  function en(s) { if (!EN) return s; var o = String(s); for (var i = 0; i < DIZ.length; i++) o = o.replace(DIZ[i][0], DIZ[i][1]); return o; }
  // S101 (Edu 07/12/2026): i testi dei commenti (qimen, ore segnate, EA compresi) in inglese per intero con qimen_en.js, e il pinyin
  // accanto a steli e rami cinesi in tutte e due le lingue ("Edu non legge il cinese"). Senza qimen_en.js resta il dizionario qui sopra.
  function testo(s) { var Q = typeof QimenEN !== 'undefined' ? QimenEN : null; if (!Q) return en(s); return EN ? Q.enPinyin(s) : Q.pinyin(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function regoleInVista() { try { return localStorage.getItem('REGOLE_VISTA') !== '0'; } catch (e) { return true; } }
  function box() { return document.getElementById('grafici'); }
  function impianto() { var b = box(); if (!b || b.getAttribute('data-ok')) return; b.setAttribute('data-ok', '1');
    b.innerHTML = '<div style="margin:18px 0 6px;font-family:var(--disp);font-size:17px;color:var(--gold)">' + T.titolo + '</div>' +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">' + T.sotto + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px">' + CROSS.map(function (c) { return '<button class="ghost" data-gx="' + c + '" style="padding:10px 12px;min-height:44px">' + c + '</button>'; }).join('') + '</div>' +
      '<div id="grafico-pannello" style="margin-top:10px"></div>';
    b.addEventListener('click', function (ev) { var t = ev.target; while (t && t !== b && !(t.getAttribute && (t.getAttribute('data-gx') || t.getAttribute('data-gchiudi')))) t = t.parentNode;
      if (!t || t === b) return; if (t.getAttribute('data-gchiudi')) { APERTO = null; document.getElementById('grafico-pannello').innerHTML = ''; segna(); return; }
      apri(t.getAttribute('data-gx')); }); }
  function segna() { var bs = box().querySelectorAll('[data-gx]'); for (var i = 0; i < bs.length; i++) { var on = bs[i].getAttribute('data-gx') === APERTO; bs[i].style.borderColor = on ? 'var(--gold)' : ''; bs[i].style.color = on ? 'var(--gold)' : ''; } }
  function apri(c) { APERTO = c; segna(); var p = document.getElementById('grafico-pannello');
    if (DATI) { p.innerHTML = disegna(c); return; }
    p.innerHTML = '<div style="padding:12px;color:var(--muted)">' + T.carica + '</div>';
    fetch(URL_G + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { DATI = j && j.cross ? j : null; p.innerHTML = DATI ? disegna(APERTO) : '<div style="padding:12px;color:var(--muted)">' + T.manca + '</div>'; })
      .catch(function () { p.innerHTML = '<div style="padding:12px;color:var(--muted)">' + T.manca + '</div>'; }); }
  function disegna(c) { var g = DATI.cross[c]; if (!g || !g.candele || !g.candele.length) return '<div style="padding:12px;color:var(--muted)">' + T.manca + '</div>';
    var K = g.candele, N = K.length, FUT = 4, W = 720, H = 400, L = 6, R = 64, TOP = 10, BOT = 22, pw = W - L - R, ph = H - TOP - BOT, dx = pw / (N + FUT), cif = /JPY/.test(c) ? 2 : 4;
    var can = g.canale, m = can && can.giorni ? (can.linea - can.linea0) / can.giorni : 0, mb = can && can.giorni ? (can.bordo - can.bordo0) / can.giorni : 0;
    var i0 = can ? Math.max(0, N - can.giorni) : 0, lin = function (i) { return can.linea - m * (N - i); }, bor = function (i) { return can.bordo - mb * (N - i); };
    var lo = 1e9, hi = -1e9, i; for (i = 0; i < N; i++) { lo = Math.min(lo, K[i][3]); hi = Math.max(hi, K[i][2]); }
    var toc = !can && g.tocco && g.tocco.giorni ? g.tocco : null, mt = toc ? (toc.linea - toc.linea0) / toc.giorni : 0, it0 = toc ? Math.max(0, N - toc.giorni) : 0, lt = function (i) { return toc.linea - mt * (N - i); };
    if (toc) { [lt(it0), lt(N + FUT - 1)].forEach(function (v) { var cl = Math.max(lo - (hi - lo) * 0.25, Math.min(hi + (hi - lo) * 0.25, v)); lo = Math.min(lo, cl); hi = Math.max(hi, cl); }); }
    if (can) { [lin(i0), lin(N + FUT - 1), bor(i0), bor(N + FUT - 1)].forEach(function (v) { var cl = Math.max(lo - (hi - lo) * 0.25, Math.min(hi + (hi - lo) * 0.25, v)); lo = Math.min(lo, cl); hi = Math.max(hi, cl); }); }
    var pad = (hi - lo) * 0.04; lo -= pad; hi += pad;
    var X = function (i) { return L + (i + 0.5) * dx; }, Y = function (v) { return TOP + (hi - v) / (hi - lo) * ph; }, s = '';
    for (i = 0; i <= 4; i++) { var v = lo + (hi - lo) * i / 4, y = Y(v); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#2c3258" stroke-width="1"/>' +
      '<text x="' + (W - R + 5) + '" y="' + (y + 4).toFixed(1) + '" fill="#8e94b4" font-size="11">' + v.toFixed(cif) + '</text>'; }
    for (i = 0; i < N; i += Math.ceil(N / 5)) s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" fill="#8e94b4" font-size="11" text-anchor="middle">' + K[i][0].slice(8, 10) + '/' + K[i][0].slice(5, 7) + '</text>';
    s += '<line x1="' + (X(N) - dx / 2).toFixed(1) + '" x2="' + (X(N) - dx / 2).toFixed(1) + '" y1="' + TOP + '" y2="' + (H - BOT) + '" stroke="#5b618a" stroke-dasharray="3 4"/>' +
      '<text x="' + (X(N) - dx / 2 + 3).toFixed(1) + '" y="' + (TOP + 11) + '" fill="#8e94b4" font-size="11">' + T.oggi + '</text>';
    for (i = 0; i < N; i++) { var k = K[i], su = k[4] >= k[1], col = su ? '#56a98c' : '#d8453f', x = X(i), yo = Y(k[1]), yc = Y(k[4]), bw = Math.max(2, dx * 0.62);
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + Y(k[2]).toFixed(1) + '" y2="' + Y(k[3]).toFixed(1) + '" stroke="' + col + '" stroke-width="1"/>' +
        '<rect x="' + (x - bw / 2).toFixed(1) + '" y="' + Math.min(yo, yc).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, Math.abs(yc - yo)).toFixed(1) + '" fill="' + col + '"/>'; }
    var pe = ''; for (i = 0; i < N; i++) if (g.ema[i] != null) pe += (pe ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(g.ema[i]).toFixed(1);
    if (pe) s += '<path d="' + pe + '" fill="none" stroke="#d9b15e" stroke-width="1.6"/>';
    if (can) { var seg = function (f, tratt) { return '<line x1="' + X(i0).toFixed(1) + '" y1="' + Y(f(i0)).toFixed(1) + '" x2="' + X(N + FUT - 1).toFixed(1) + '" y2="' + Y(f(N + FUT - 1)).toFixed(1) + '" stroke="#7fa6e8" stroke-width="1.8"' + (tratt ? ' stroke-dasharray="6 4"' : '') + '/>'; };
      s = '<clipPath id="gclip"><rect x="' + L + '" y="' + TOP + '" width="' + pw + '" height="' + ph + '"/></clipPath>' + s + '<g clip-path="url(#gclip)">' + seg(lin, false) + seg(bor, true) + '</g>'; }
    if (toc) s = '<clipPath id="gclip"><rect x="' + L + '" y="' + TOP + '" width="' + pw + '" height="' + ph + '"/></clipPath>' + s + '<g clip-path="url(#gclip)"><line x1="' + X(it0).toFixed(1) + '" y1="' + Y(lt(it0)).toFixed(1) + '" x2="' + X(N + FUT - 1).toFixed(1) + '" y2="' + Y(lt(N + FUT - 1)).toFixed(1) + '" stroke="#7fa6e8" stroke-width="1.6" stroke-dasharray="2 5"/></g>';
    var leg = '<span style="color:#d9b15e">▬ ' + T.ema + ' ' + (DATI.ema || 12) + '</span>' + (can ? ' &nbsp; <span style="color:#7fa6e8">▬ ' + T.linea[can.verso] + ' ' + String(can.linea) + '</span> &nbsp; <span style="color:#7fa6e8">┅ ' + T.bordo[can.verso] + ' ' + String(can.bordo) + '</span>' : toc ? ' &nbsp; <span style="color:#7fa6e8">┈ ' + T.tocco[toc.verso] + ' ' + String(toc.linea) + '</span>' : '');
    var vis = regoleInVista(), com = g.commenti.filter(function (x) { return vis || !x.regola; }).map(function (x) {
      return '<div style="padding:6px 0;border-top:1px solid var(--line)"><b style="color:var(--gold)">' + esc(en(x.k)) + '</b><br>' + esc(testo(x.t)) + '</div>'; }).join('');
    return '<div style="background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b style="font-size:16px">' + c + '</b><span style="color:' + (g.trend === 'LONG' ? '#56a98c' : '#d8453f') + '">trend ' + g.trend + '</span>' +
      '<span style="color:var(--muted);font-size:12px">' + T.del + ' ' + DATI.data.slice(8, 10) + '/' + DATI.data.slice(5, 7) + '</span><button class="ghost" data-gchiudi="1" style="margin-left:auto;padding:6px 12px">' + T.chiudi + '</button></div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block" font-family="system-ui,sans-serif">' + s + '</svg>' +
      '<div style="font-size:12px;margin:6px 0;line-height:1.7">' + leg + '</div><div style="font-size:13px;line-height:1.45">' + com + '</div></div>'; }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', impianto); else impianto(); }
  if (typeof module !== 'undefined' && module.exports) module.exports = { disegna: function (d, c) { DATI = d; return disegna(c); } };
})();
