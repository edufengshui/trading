/* qmdj.js — Qi Men Dun Jia per il trading (Edu, 23/10/2026).
 * Le carte le costruisce il motore di XKDG (qmdj-water-scanner.js, copiato da eduXKDG senza modifiche,
 * getRotatingHourChart = carta rotante). Questo modulo decide solo QUALE carta, con le regole del trading:
 *   - giornata e termini solari sulla mezzanotte di Londra: un termine conta dal giorno D se il suo istante
 *     e' <= 00:00 GMT di D (stessa regola di jieqi-gmt.js). Ora di Pechino esclusa: il Jú si passa sempre
 *     col forceJuDun, il motore non lo calcola da se'.
 *   - CARTA ORARIA: ora = ramo del seme del cross (Edu: "usa il seme per stabilire l'ora"), stelo col 五鼠遁;
 *     Jú chai bu (拆补): termine in corso + Yuan dal 符头 del giorno (子午卯酉 上, 寅申巳亥 中, 辰戌丑未 下).
 *   - CARTA GIORNALIERA: metodo di XKDG sessione 32 (qmdj-daymonth.js dayChartJu), pilastro del giorno al
 *     posto dell'ora; i termini sono contati con la regola di Londra invece del giorno in tempo solare locale.
 * Uso: XKDGQimen.oraria(utcMs, seedBranch)  ·  XKDGQimen.giornaliera(utcMs)  ·  XKDGQimen.testo(chart)
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : global;
  var STEMS = '甲乙丙丁戊己庚辛壬癸', BR = '子丑寅卯辰巳午未申酉戌亥';
  var JU = {   // chai bu [上, 中, 下]
    '冬至':[1,7,4],'小寒':[2,8,5],'大寒':[3,9,6],'立春':[8,5,2],'雨水':[9,6,3],'惊蛰':[1,7,4],
    '春分':[3,9,6],'清明':[4,1,7],'谷雨':[5,2,8],'立夏':[4,1,7],'小满':[5,2,8],'芒种':[6,3,9],
    '夏至':[9,3,6],'小暑':[8,2,5],'大暑':[7,1,4],'立秋':[2,5,8],'处暑':[1,4,7],'白露':[9,3,6],
    '秋分':[7,1,4],'寒露':[6,9,3],'霜降':[5,8,2],'立冬':[6,9,3],'小雪':[5,8,2],'大雪':[4,7,1]
  };
  var YANG_T = { '冬至':1,'小寒':1,'大寒':1,'立春':1,'雨水':1,'惊蛰':1,'春分':1,'清明':1,'谷雨':1,'立夏':1,'小满':1,'芒种':1 };
  var PINYIN_TERM = { DONG_ZHI:'冬至', XIAO_HAN:'小寒', DA_HAN:'大寒', LI_CHUN:'立春', YU_SHUI:'雨水', JING_ZHE:'惊蛰', DA_XUE:'大雪' };
  var HOUR_STEM_START = { '甲':0,'己':0,'乙':2,'庚':2,'丙':4,'辛':4,'丁':6,'壬':6,'戊':8,'癸':8 };   // 五鼠遁
  // carta giornaliera (XKDG sessione 32)
  var MAIN = { '冬至':[1,7,4], '立春':[8,5,2], '春分':[3,9,6], '立夏':[4,1,7], '夏至':[9,3,6], '立秋':[2,5,8], '秋分':[7,1,4], '立冬':[6,9,3] };
  var YANG_M = { '冬至':1, '立春':1, '春分':1, '立夏':1 };
  var ENTRY = { '惊蛰':'卯', '清明':'辰', '芒种':'午', '小暑':'未', '白露':'酉', '寒露':'戌', '大雪':'子', '小寒':'丑' };
  var BR_CYCLE = { '子':0, '卯':0, '午':0, '酉':0, '丑':2, '辰':2, '未':2, '戌':2 };

  function solar() { return W.Solar || (typeof require !== 'undefined' ? require('lunar-javascript').Solar : null); }
  function ST() { return W.XKDGSolarTime || require('./solar-time.js'); }
  function JQ() { return W.XKDGJieQiGMT || require('./jieqi-gmt.js'); }
  function engine() { if (!W.QMDJWaterScanner && typeof require !== 'undefined') { W.window = W.window || W; require('./qmdj-water-scanner.js'); } return W.QMDJWaterScanner; }
  function idx60(gz) { for (var i = 0; i < 60; i++) if (STEMS[i % 10] + BR[i % 12] === gz) return i; return -1; }
  function wrap(n) { return ((n - 1) % 9 + 9) % 9 + 1; }
  function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function dayGzN(n) { var d = new Date(n * 864e5); return solar().fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).getLunar().getDayInGanZhi(); }
  function hourGZ(dayStem, hb) { return STEMS[(HOUR_STEM_START[dayStem] + BR.indexOf(hb)) % 10] + hb; }

  // termini attorno all'anno: giorno da cui contano = primo giorno la cui mezzanotte GMT e' >= istante del termine
  function termini(year) {
    var out = [], seen = {}, S = solar();
    [year - 1, year, year + 1].forEach(function (y) {
      var t = S.fromYmd(y, 6, 1).getLunar().getJieQiTable();
      Object.keys(t).forEach(function (k) {
        var s = t[k], name = PINYIN_TERM[k] || k, key = name + s.toYmd(); if (seen[key]) return; seen[key] = 1;
        var ms = Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * 3600e3;
        out.push({ name: name, day: Math.ceil(ms / 864e5), bj: s });
      });
    });
    return out.sort(function (a, b) { return a.day - b.day; });
  }

  function giornoLondra(utcMs) { var p = ST().pillarsFromUtc(utcMs, 0); return { p: p, t: p.meta.tst }; }

  function juOraria(dayGz, t) {
    var cur = JQ().currentJieQi(t.y, t.mo, t.d), i = idx60(dayGz), fu = STEMS[(i - i % 5) % 10] + BR[(i - i % 5) % 12];
    var y = '子午卯酉'.indexOf(fu[1]) >= 0 ? 0 : '寅申巳亥'.indexOf(fu[1]) >= 0 ? 1 : 2;
    return { dun: YANG_T[cur.name] ? 'yang' : 'yin', ju: JU[cur.name][y], termine: cur.name, fuTou: fu, yuan: ['上元', '中元', '下元'][y] };
  }

  function juGiornaliera(t) {                     // dayChartJu di XKDG con i termini contati sulla mezzanotte di Londra
    var T = dayNum(t.y, t.mo, t.d), list = termini(t.y), start = null, S = solar();
    list.forEach(function (x) { if (MAIN[x.name] && x.day <= T) start = x; });
    if (!start) return null;
    var b = start.bj, after = S.fromYmdHms(b.getYear(), b.getMonth(), b.getDay(), b.getHour(), b.getMinute(), b.getSecond());
    var mon = S.fromJulianDay(after.getJulianDay() + 1 / 24).getLunar().getMonthInGanZhiExact();
    var yang = !!YANG_M[start.name], cur = [0, 2, 1, 0, 2, 1][Math.floor(idx60(mon) / 10)], ju = MAIN[start.name][cur];
    var passi = [start.name + ' ' + ['上', '中', '下'][cur] + ' ' + ju], entries = {};
    list.forEach(function (x) { if (ENTRY[x.name]) entries[x.day] = x.name; });
    for (var n = start.day + 1; n <= T; n++) {
      if (idx60(dayGzN(n)) % 10 === 0) { ju = wrap(ju + (yang ? 1 : -1)); passi.push('旬 ' + dayGzN(n) + ' ' + ju); }
      if (entries[n]) { var nc = BR_CYCLE[ENTRY[entries[n]]], k = ((nc - cur) % 3 + 3) % 3; ju = wrap(ju + k * (yang ? 6 : -6)); cur = nc; passi.push(entries[n] + ' ' + ju); }
    }
    return { dun: yang ? 'yang' : 'yin', ju: ju, passi: passi };
  }

  function carta(t, gz, info) {
    var c = engine().getRotatingHourChart(t.y, t.mo, t.d, gz[0], gz[1], null, { ju: info.ju, dun: info.dun });
    if (c) { c.pilastro = gz; c.jiu = info; }
    return c;
  }
  // Ora 癸 = ultima ora della decade (Edu 25/10/2026, EURUSD 05/10): si guarda il PROSSIMO Commander (il 旬 seguente).
  // Il motore ricava 旬 e passo del 值使 dal pilastro: gli si passa il 癸 della decade dopo (stesso stelo, +10 nel ciclo).
  function oraria(utcMs, seedBranch) {
    var g = giornoLondra(utcMs), info = juOraria(g.p.day, g.t), gz = hourGZ(g.p.day[0], seedBranch);
    var gzM = (W.QMDJ_PROSSIMO === true && gz[0] === '癸') ? gz[0] + BR[(idx60(gz) + 10) % 12] : gz;   // SPENTO di default: QMDJ_PROSSIMO=true per accenderlo (peggiora il 2024-26)
    var c = carta(g.t, gzM, info); if (c) { c.pilastro = gz; if (gzM !== gz) c.prossimoComandante = gzM; }
    // Edu 02/12/2026 (GBPUSD 01/10/2026, ora della carta Gui Hai, Bing Chen 53 pip con il trend): "Nell'ultima ora del ciclo 60 (Gui Hai) non puoi
    // ignorare il prossimo Commander Jia Zi Wu. Quindi, in deroga alle regole normali, nell'ora Gui Hai si deve considerare effettivo lo ZF
    // successivo che sta con Wu". Solo per il pilastro Gui Hai (non per gli altri Gui: QMDJ_PROSSIMO resta spento): il Commander passa nel
    // palazzo dove sta Wu nel cielo (scambio dei due spiriti, la carta resta quella). QMDJ_GUIHAI=false spegne.
    if (c && gz === '癸亥' && gzM === gz && W.QMDJ_GUIHAI !== false) { var pcV = null, pcW = null;
      for (var kq = 1; kq <= 9; kq++) if (kq !== 5) { var dq = c.palaces[kq]; if (dq.deity === 'Commander') pcV = kq; if (dq.tiH === '戊' || dq.ti2H === '戊') pcW = kq; }
      if (pcV && pcW && pcV !== pcW) { var tmpD = c.palaces[pcW].deity; c.palaces[pcW].deity = 'Commander'; c.palaces[pcV].deity = tmpD; c.zfGuiHai = { da: pcV, a: pcW }; } } if (c) { c.tipo = 'oraria'; c.giorno = g.p.day; c.mese = g.p.month; c.anno = g.p.year; } return c;
  }
  function giornaliera(utcMs) {
    var g = giornoLondra(utcMs), info = juGiornaliera(g.t); if (!info) return null;
    var c = carta(g.t, g.p.day, info); if (c) { c.tipo = 'giornaliera'; c.giorno = g.p.day; c.mese = g.p.month; c.anno = g.p.year; } return c;
  }
  function testo(c) {
    var cell = function (p) { var d = c.palaces[p]; return p + ' ' + (d.deity || '') + ' ' + (d.star || '') + ' ' + (d.doorName || d.door || '') + ' ' + (d.tiH || '') + '/' + (d.diH || ''); };
    return [[4, 9, 2], [3, 5, 7], [8, 1, 6]].map(function (r) { return r.map(cell).join(' | '); }).join('\n');
  }


  // REGOLA GIORNO CONTRO ORA (Edu, 24/10/2026) — solo carta ORARIA.
  // Palazzo dello stelo del giorno = trend; palazzo dello stelo dell'ora = la giornata. Si confrontano i palazzi:
  // forza = timeliness 旺4 相3 休2 囚1 死0 sul ramo del mese + sulla stagione (寅卯辰 legno, 巳午未 fuoco, 申酉戌 metallo, 亥子丑 acqua);
  // vuoti del 旬 dell'ORA: palazzo vuoto = forza 0; palazzo a due rami vuoto a meta' = vuoto solo se lo stelo del di pan ha la
  // polarita' del ramo vuoto. Controllo: vince chi controlla, 反侮 se il controllato e' piu' forte. Generazione: vince il generato.
  // Ponte del Commander, dello Zhi Shi o di Wu nel cielo (solo se il palazzo NON e' vuoto): se il suo palazzo e' generato da chi controlla e genera il controllato, il controllo diventa un passamano e vince il controllato.
  // Stesso palazzo, stesso elemento, forze pari: fermo. Vince il giorno -> SEGUE il trend; vince l'ora -> NON SEGUE.
  // Stelo 甲 -> stelo del 旬 (遁甲); stelo solo al centro -> palazzo della stella Rice (天芮): Fowl segue sempre Rice (Edu).
  var PEL = { 1:'W', 2:'E', 3:'L', 4:'L', 6:'M', 7:'M', 8:'E', 9:'F' };
  var GEN = { L:'F', F:'E', E:'M', M:'W', W:'L' }, CTL = { L:'E', E:'W', W:'F', F:'M', M:'L' };
  var BEL = { '子':'W','亥':'W','寅':'L','卯':'L','巳':'F','午':'F','申':'M','酉':'M','辰':'E','戌':'E','丑':'E','未':'E' };
  var SEAS = { '寅':'L','卯':'L','辰':'L','巳':'F','午':'F','未':'F','申':'M','酉':'M','戌':'M','亥':'W','子':'W','丑':'W' };
  var PBR = { 1:'子', 8:'丑寅', 3:'卯', 4:'辰巳', 9:'午', 2:'未申', 7:'酉', 6:'戌亥' };
  function stemOf(gz) { var i = idx60(gz); return gz[0] === '甲' ? '戊己庚辛壬癸'[Math.floor(i / 10)] : gz[0]; }
  function palOf(c, s) { var p; for (p = 1; p <= 9; p++) if (p !== 5 && c.palaces[p].tiH === s) return p;
    for (p = 1; p <= 9; p++) if (p !== 5 && c.palaces[p].star === 'Rice') return p; return null; }
  function tempo(pe, me) { return pe === me ? 4 : GEN[me] === pe ? 3 : GEN[pe] === me ? 2 : CTL[pe] === me ? 1 : 0; }
  // Quali vuoti usare (Edu 28/10/2026: "cosa succede se usiamo i vuoti del giorno?"). QMDJ_VUOTI: 'giorno' (default) | 'ora' | 'entrambi'
  // S97 (Edu 03/12/2026, USDJPY 13/02/2024): "Secondo me si devono togliere i vuoti dell'ora e lasciare solo quelli del giorno".
  // Da allora tutto il motore usa i vuoti del giorno; QMDJ_VUOTI='ora' rimette i vuoti dell'ora.
  function vuotiCarta(c) { var m = W.QMDJ_VUOTI || 'giorno'; if (m === 'giorno') return vuotiDi(c.giorno);
    if (m === 'entrambi') return vuotiDi(c.pilastro).concat(vuotiDi(c.giorno)); return vuotiDi(c.pilastro); }
  function vuotiDi(gz) { var s = Math.floor(idx60(gz) / 10) * 10; return [BR[(s + 10) % 12], BR[(s + 11) % 12]]; }
  // Tomba nel mese (Edu 25/10/2026, EURUSD 12/10): il palazzo il cui elemento ha la tomba nel ramo del mese vale come vuoto.
  // Tombe: Legno 未, Fuoco 戌, Metallo 丑, Acqua 辰; la Terra non ha tomba.
  var TOMBA = { L:'未', F:'戌', M:'丑', W:'辰' };   // la Terra non ha tomba (Edu 25/10)
  var CLV = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YIV = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
      CHV = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
  // Edu 24/11/2026 (AUDUSD 23/11/2026): "A volte a decidere chi vince non e' un solo fattore, ma una combinazione di piu' fattori in cui
  // ognuno contribuisce per una piccola parte ma sommate fanno la differenza". Il TY controllato dallo ZF (z = palazzo che controlla,
  // t = controllato) e' indebolito da: 1) clash interno nel suo palazzo; 2) il DS timely nel mese clasha (dal palazzo opposto) il
  // palazzo debole che farebbe da ponte (elemento generato da z, che genera t); 3) lo stelo del mese nel palazzo opposto a t
  // ("perche' Ji sta nel palazzo di fronte a Kun"). Con QMDJ_TY_SOMMA_MIN fattori (default 3) lo ZF vince anche con l'Output
  // del TY non timely. QMDJ_TY_SOMMA: 'zfty' (default) | 'off'; QMDJ_TY_SOMMA_PONTE: 'view' (default: il ponte e' la porta View) | 'tutti'.
  function tyDebole(c, z, t) {
    var OPx = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, mb = c.mese[1], f = [];
    if (clashInterno(c, t)) f.push('clash interno');
    var ds = palOf(c, stemOf(c.giorno)), q = ds && OPx[ds];
    if (q && q !== z && q !== t && PEL[q] === GEN[PEL[z]] && GEN[PEL[q]] === PEL[t] && tempo(PEL[ds], BEL[mb]) >= 3 && tempo(PEL[q], BEL[mb]) < 3 &&
        ((W.QMDJ_TY_SOMMA_PONTE || 'view') === 'tutti' || (c.palaces[q].doorName || c.palaces[q].door) === 'View')) f.push('il DS timely clasha il ponte debole');
    var mp = palOf(c, stemOf(c.mese));
    if (mp && OPx[mp] === t) f.push('stelo del mese opposto');
    // Edu 24/11/2026 (stessa carta): "C'e' anche da considerare il prossimo Commander. Lo si fa quando siamo nell'ora Gui. Nell'ora
    // successiva lo ZF successivo in Kan genera questo attuale e clasha View". QMDJ_TY_SOMMA_PROSSIMO: true (default) | false.
    var nz = W.QMDJ_TY_SOMMA_PROSSIMO !== false ? prossimoCmd(c) : null;
    if (nz && nz !== z && GEN[PEL[nz]] === PEL[z]) f.push('il prossimo Commander genera lo ZF');
    return f; }
  // Prossimo Commander (ora 癸, ultima della decade): il palazzo dove sta nel cielo lo stelo della decade seguente (癸巳: 甲午辛 -> il palazzo del 辛).
  function prossimoCmd(c) { if (!c || !c.pilastro || c.pilastro[0] !== '癸') return null;
    return palOf(c, '戊己庚辛壬癸'[(Math.floor(idx60(c.pilastro) / 10) + 1) % 6]); }
  // View clashata: il palazzo opposto a View ospita il DS timely nel mese o, nell'ora 癸, il prossimo Commander (Edu 24/11/2026).
  function viewClashata(c) { var OPx = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, vw = null, k;
    for (k = 1; k <= 9; k++) if (k !== 5 && (c.palaces[k].doorName || c.palaces[k].door) === 'View') vw = k;
    if (!vw) return null; var op = OPx[vw], ds = palOf(c, stemOf(c.giorno)), nz = prossimoCmd(c), x = [];
    if (ds === op && tempo(PEL[ds], BEL[c.mese[1]]) >= 3) x.push('dal DS timely');
    if (nz === op) x.push('dal prossimo Commander');
    // Edu 25/11/2026 (AUDUSD 25/11): "View ha un clash interno! Dui e' pure debole e il clash e' contro lo stelo del mese nel di pan"
    // -> View con un clash interno nel suo palazzo non spinge il cross in su. QMDJ_VIEW_SU_CLASH_INT (default true).
    if (W.QMDJ_VIEW_SU_CLASH_INT !== false && clashInterno(c, vw)) x.push('da un clash interno');
    return x.length ? x : null; }
  // S95 (Edu 03/12/2026, EURJPY 20/11/2023): "il palazzo ha un clash interno fra Ren e Bing, e un altro fra Ji e Ren nel Tien Pan e questo fa
  // disperdere il Qi attivo molto piu' di quanto accade al TY su Kun". Conta quanto un palazzo disperde il Qi attivo: 1 per il clash fra
  // cielo e terra, 1 per il clash fra i due steli del cielo (tian pan), quando ci sono (uno controlla l'altro o si clashano).
  function disperdeQi(c, p) { var P = c.palaces[p], n = clashInterno(c, p) ? 1 : 0, SE = { '甲':'L','乙':'L','丙':'F','丁':'F','戊':'E','己':'E','庚':'M','辛':'M','壬':'W','癸':'W' };
    if (P.tiH && P.ti2H && (CLV[P.tiH] === P.ti2H || CLV[P.ti2H] === P.tiH || CTL[SE[P.tiH]] === SE[P.ti2H] || CTL[SE[P.ti2H]] === SE[P.tiH])) n++;
    return n; }
  function clashInterno(c, p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH; if (W.QMDJ_GENG_BING_CLASH && ((t === '庚' && e === '丙') || (t === '丙' && e === '庚'))) return true; return CLV[t] === e || !!(YIV[t] && YIV[e] && CHV[YIV[t]] === YIV[e]); }
  // Trigono in tomba (Edu 27/10/2026, AUDUSD 14/10: "Ji, Gui e Wu dentro View sono un trigono di fuoco in tomba nel mese Xu"): i rami portati
  // dagli steli del palazzo (六仪: 戊子 己戌 庚申 辛午 壬辰 癸寅; porte e stelle i rami del loro palazzo d'origine) formano un 三合 completo il cui
  // elemento ha la tomba nel ramo del mese -> il palazzo vale come vuoto. QMDJ_TRIGONO: 'tutti' | 'zfty' | 'dshs' | 'off' (default);
  // rami: 六仪 degli steli + porta e stella (palazzo d'origine); QMDJ_TRIGONO_PILASTRI=true: anche i rami dei pilastri.
  var YIR = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' };
  var SANHE = [['申子辰','辰'], ['亥卯未','未'], ['寅午戌','戌'], ['巳酉丑','丑']];
  var SANHUI = [['亥子丑','辰'], ['寅卯辰','未'], ['巳午未','戌'], ['申酉戌','丑']];   // trigoni direzionali: Acqua, Legno, Fuoco, Metallo
  var DOORHOME = { Rest:1, Birth:8, Injury:3, Delusion:4, View:9, Death:2, Shocking:7, Open:6 };
  var STARHOME = { Grass:1, Rice:2, Aggressor:3, Assistant:4, Heart:6, Pillar:7, Official:8, Hero:9 };
  // Trigono vivo (Edu 28/10/2026, USDCAD 14/08: "Qian porta un trigono d'Acqua completo 申子辰, il mese 申 e' la nascita dell'Acqua:
  // trigono vivo, non in tomba... e i rami dei tre attori non sono vuoti"). Rami come nel trigono in tomba (六仪 + porta + stella).
  // modo 'vivo' = elemento non in tomba nel mese; 'nascita' = il mese e' la nascita (长生) o il ramo forte del trigono.
  function rami3(c, p) { var d = c.palaces[p], br = {}, st = [d.tiH, d.diH]; if (d.ti2H) st.push(d.ti2H);
    st.forEach(function (x) { if (YIR[x]) br[YIR[x]] = 1; });
    var dn = d.doorName || d.door, hp = DOORHOME[dn], sp = STARHOME[d.star];
    if (hp) PBR[hp].split('').forEach(function (b) { br[b] = 1; }); if (sp) PBR[sp].split('').forEach(function (b) { br[b] = 1; });
    return br; }
  function trigonoVivo(c, p, modo) { var br = rami3(c, p), vu = vuotiCarta(c), L = SANHE.concat(SANHUI);
    for (var i = 0; i < L.length; i++) { var t = L[i][0];
      if (!(br[t[0]] && br[t[1]] && br[t[2]])) continue;
      if (vu.indexOf(t[0]) >= 0 || vu.indexOf(t[1]) >= 0 || vu.indexOf(t[2]) >= 0) continue;   // gli attori non devono essere vuoti
      if (L[i][1] === c.mese[1]) continue;   // in tomba
      if (modo === 'nascita' && t.indexOf(c.mese[1]) < 0) continue;   // il mese e' uno dei tre rami (nascita / apice / tomba esclusa sopra)
      return true; }
    return false; }
  function trigonoInTomba(c, p) {
    var d = c.palaces[p], st = [d.tiH, d.diH]; if (d.ti2H) st.push(d.ti2H);
    var br = {}, pil = [c.pilastro, c.giorno, c.mese, c.anno];
    st.forEach(function (x) { if (YIR[x]) br[YIR[x]] = 1;
      if (W.QMDJ_TRIGONO_PILASTRI === true) pil.forEach(function (g) { if (g && g[0] === x) br[g[1]] = 1; }); });
    // Edu 27/10/2026: "nel qimen anche le porte e le stelle contengono i rami" (quelli del loro palazzo d'origine): View/Hero 午 ecc.
    if (W.QMDJ_TRIGONO_PS !== false) {
      var dn = d.doorName || d.door, hp = DOORHOME[dn], sp = STARHOME[d.star];
      if (hp) PBR[hp].split('').forEach(function (b) { br[b] = 1; });
      if (sp) PBR[sp].split('').forEach(function (b) { br[b] = 1; });
    }
    if (W.QMDJ_TRIGONO_PAL) PBR[p].split('').forEach(function (b) { br[b] = 1; });   // prova: anche i rami del palazzo
    var mn = W.QMDJ_TRIGONO_MIN || 3;   // prova: 2 = basta un mezzo trigono
    var LISTA = W.QMDJ_TRIGONO_DIR === false ? SANHE : SANHE.concat(SANHUI);   // Edu 27/10: anche i trigoni direzionali (三会)
    for (var i = 0; i < LISTA.length; i++) { var t = LISTA[i][0], n = (br[t[0]] ? 1 : 0) + (br[t[1]] ? 1 : 0) + (br[t[2]] ? 1 : 0);
      if (n >= mn && LISTA[i][1] === c.mese[1]) return true; }
    return false;
  }
  // FLUSSO DEL QI (Edu 25/11/2026, USDCHF 12/10/2023): "si deve comprendere la dinamica interna alla carta e quindi il flusso del Qi.
  // I palazzi comunicano fra di loro. Qui Qian, dove sta il ramo Xu del mese, genera Kan dove sta il ZS, che genera Zhen dove sta il
  // ZF, che genera Li dove sta un'ottima combinazione (Bing sopra Wu) con lo stelo del mese. Quindi e' vero che Li sta in tomba ma
  // riceve nutrimento quindi e' operativo. In piu', combinazioni di steli particolarmente favorevoli tipo Bing + Wu con porta
  // favorevole sono naturalmente significative."
  // nutrito(c, p): il qi parte dal palazzo del ramo del mese e arriva a p per generazione, passando solo da palazzi che portano lo
  // Zhi Shi o lo ZF (al massimo tre passaggi). QMDJ_TOMBA_FLUSSO=false la spegne.
  // comboFavorevole(c, p): Bing nel cielo sopra Wu nella terra, con porta Open, Rest o Birth. QMDJ_TOMBA_COMBO=false la spegne.
  // Un palazzo in tomba nel mese che e' nutrito, o che ha la combinazione favorevole, NON vale come vuoto: e' operativo.
  function palMese(c) { for (var k = 1; k <= 9; k++) if (k !== 5 && PBR[k].indexOf(c.mese[1]) >= 0) return k; return null; }
  function nutrito(c, p) {
    var pm = palMese(c); if (!pm || pm === p) return false;
    var att = {}, k; for (k = 1; k <= 9; k++) if (k !== 5 && (c.palaces[k].zhiFu || c.palaces[k].zhiShi)) att[k] = 1;
    var da = [pm], visti = {}, giro, i, q, nuovi; visti[pm] = 1;
    for (giro = 0; giro < 3; giro++) { nuovi = [];
      for (i = 0; i < da.length; i++) { if (GEN[PEL[da[i]]] === PEL[p]) return true;
        for (q = 1; q <= 9; q++) if (q !== 5 && !visti[q] && att[q] && q !== p && GEN[PEL[da[i]]] === PEL[q]) { visti[q] = 1; nuovi.push(q); } }
      if (!nuovi.length) return false; da = nuovi; }
    for (i = 0; i < da.length; i++) if (GEN[PEL[da[i]]] === PEL[p]) return true;
    return false;
  }
  // FLUSSO DEL QI COME LETTURA GENERALE (Edu 25/11/2026: "Implementalo"). Costruzione di Claude sulla dottrina dettata, DA VALIDARE.
  // Il qi del mese parte dal palazzo del ramo del mese e scorre per generazione da un palazzo all'altro, ma solo attraverso palazzi
  // che portano un attore (ZF, Zhi Shi, TY; con QMDJ_FLUSSO_ATTORI='dshs' anche DS e HS). flussoQi(c) dice chi viene raggiunto:
  // { pm, zf, ty, arrivaZF, arrivaTY, viaZF: [palazzi], viaTY: [palazzi] }. Il palazzo del mese stesso conta come raggiunto.
  function flussoQi(c) {
    var HOMEf = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, pm = palMese(c), zf = null, ty = null, k, att = {};
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zf = k;
    if (zf) for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].star === HOMEf[zf]) ty = k;
    if (!pm || !zf || !ty) return null;
    for (k = 1; k <= 9; k++) if (k !== 5 && (k === zf || k === ty || c.palaces[k].zhiShi)) att[k] = 1;
    if (W.QMDJ_FLUSSO_ATTORI === 'dshs') { var dsF = c.giorno && palOf(c, stemOf(c.giorno)), hsF = palOf(c, stemOf(c.pilastro)); if (dsF) att[dsF] = 1; if (hsF) att[hsF] = 1; }
    var via = {}, da = [pm], giro, i, q, nuovi; via[pm] = [pm];
    for (giro = 0; giro < 4 && da.length; giro++) { nuovi = [];
      for (i = 0; i < da.length; i++) for (q = 1; q <= 9; q++) if (q !== 5 && !via[q] && att[q] && GEN[PEL[da[i]]] === PEL[q]) { via[q] = via[da[i]].concat([q]); nuovi.push(q); }
      da = nuovi; }
    return { pm: pm, zf: zf, ty: ty, arrivaZF: !!via[zf], arrivaTY: !!via[ty], viaZF: via[zf] || null, viaTY: via[ty] || null };
  }
  // YONG SHEN (Edu 25/11/2026): "Non e' che chi e' nutrito vince. Chi e' nutrito e' in grado di fare qualcosa allo ZF o al TY solo se
  // e' uno Yong Shen (YS), ovvero se ha qualcosa a che fare con l'argomento che stiamo trattando. Per esempio, lo stelo del mese,
  // del giorno, dell'anno, la porta View, la porta Birth, oppure Wu sopra Bing e il suo contrario sono YS."
  // yongShen(c, q) -> elenco di cosa rende YS il palazzo q (vuoto = non e' YS).
  function yongShen(c, q) { var d = c.palaces[q], dn = d.doorName || d.door, cielo = [d.tiH, d.ti2H], terra = [d.diH, d.di2H], r = [];
    var ha = function (l, x) { return x && l.indexOf(x) >= 0; };
    if (c.mese && ha(cielo, c.mese[0])) r.push('stelo del mese'); if (c.giorno && ha(cielo, c.giorno[0])) r.push('stelo del giorno'); if (c.anno && ha(cielo, c.anno[0])) r.push('stelo dell\'anno');
    if (dn === 'View') r.push('View'); if (dn === 'Birth') r.push('Birth');
    if (ha(cielo, '戊') && ha(terra, '丙')) r.push('Wu sopra Bing'); if (ha(cielo, '丙') && ha(terra, '戊')) r.push('Bing sopra Wu');
    return r; }
  // nutritoYS(c, p): come nutrito(), ma il qi passa anche dai palazzi YS e dal TY (QMDJ_YS_VIA: 'zfzs' = solo ZF e Zhi Shi | 'tutti' default).
  function nutritoYS(c, p) { var pm = palMese(c); if (!pm) return false; if (pm === p) return true;
    var att = {}, k, modo = W.QMDJ_YS_VIA || 'tutti', HOMEy = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, zfY = null;
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zfY = k;
    for (k = 1; k <= 9; k++) if (k !== 5) { var d = c.palaces[k]; if (d.zhiFu || d.zhiShi || (modo === 'tutti' && ((zfY && d.star === HOMEy[zfY]) || yongShen(c, k).length))) att[k] = 1; }
    var da = [pm], visti = {}, giro, i, q, nuovi; visti[pm] = 1;
    for (giro = 0; giro < 4 && da.length; giro++) { nuovi = [];
      for (i = 0; i < da.length; i++) { if (GEN[PEL[da[i]]] === PEL[p]) return true;
        for (q = 1; q <= 9; q++) if (q !== 5 && !visti[q] && att[q] && q !== p && GEN[PEL[da[i]]] === PEL[q]) { visti[q] = 1; nuovi.push(q); } }
      da = nuovi; }
    return false; }
  // azioniYS(c) -> per ogni palazzo YS fuori da ZF e TY: { q, chi, nutrito, suZF, suTY } con 'genera' | 'controlla' | null.
  function azioniYS(c) { var HOMEy = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, zf = null, ty = null, k, out = [];
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zf = k;
    if (zf) for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].star === HOMEy[zf]) ty = k;
    if (!zf || !ty) return out;
    var az = function (q, t) { return GEN[PEL[q]] === PEL[t] ? 'genera' : CTL[PEL[q]] === PEL[t] ? 'controlla' : null; };
    for (k = 1; k <= 9; k++) if (k !== 5 && k !== zf && k !== ty) { var ys = yongShen(c, k); if (ys.length) out.push({ q: k, chi: ys, nutrito: nutritoYS(c, k), suZF: az(k, zf), suTY: zf !== ty ? az(k, ty) : null }); }
    return out; }
  function comboFavorevole(c, p) { var d = c.palaces[p], dn = d.doorName || d.door;
    return (d.tiH === '丙' || d.ti2H === '丙') && (d.diH === '戊' || d.di2H === '戊') && (dn === 'Open' || dn === 'Rest' || dn === 'Birth'); }
  function vuoto(c, p, vu) { if (TOMBA[PEL[p]] === c.mese[1] && !((W.QMDJ_TOMBA_FLUSSO !== false && nutrito(c, p)) || (W.QMDJ_TOMBA_COMBO !== false && comboFavorevole(c, p)))) return true;
    var tgm = W.QMDJ_TRIGONO || 'off'; if ((tgm === 'tutti' || tgm === c._sis) && trigonoInTomba(c, p)) return true;
    // Prova di Claude (S79), SPENTA: anche un palazzo nel vuoto, se nutrito dal flusso del qi, e' operativo. QMDJ_VUOTO_FLUSSO=true l'accende.
    if (W.QMDJ_VUOTO_FLUSSO === true && nutrito(c, p)) return false;
    if (PBR[p].indexOf(c.mese[1]) >= 0 || (W.QMDJ_GIORNO_RIEMPIE !== false && PBR[p].indexOf(c.giorno[1]) >= 0)) return false;   // QMDJ_GIORNO_RIEMPIE=false: solo il mese riempie (prova 28/10)   // Edu 24/10: il ramo del mese o del giorno riempie il vuoto
    // Edu 25/10 e 27/10/2026: "un palazzo con un clash interno non e' mai vuoto". QMDJ_CLASH_PIENO: 'tutti' | 'zfty' | 'dshs' | 'off' (default)
    // 旺相不空 (prova 28/10, USDCAD 14/08): un palazzo molto in stagione (mese+stagione >= QMDJ_TIMELY_PIENO) non e' vuoto.
    if (W.QMDJ_TIMELY_PIENO && tempo(PEL[p], BEL[c.mese[1]]) + tempo(PEL[p], SEAS[c.mese[1]]) >= W.QMDJ_TIMELY_PIENO) return false;
    var cpm = W.QMDJ_CLASH_PIENO || 'off';
    if ((cpm === 'tutti' || cpm === c._sis) && clashInterno(c, p)) return false;
    var d = PBR[p].split('').filter(function (b) { return vu.indexOf(b) >= 0; });
    if (!d.length) return false; if (d.length === PBR[p].length) return true;
    return ('甲丙戊庚壬'.indexOf(c.palaces[p].diH) >= 0) === ('子寅辰午申戌'.indexOf(d[0]) >= 0); }
  function giornoOraBase(c) {
    if (!c || c.tipo !== 'oraria') return null;
    // Ora 癸 = ultima della decade (Edu 25/10/2026, EURUSD 05/10): stessa carta, ma il Commander si sposta sul palazzo dove sta nel cielo
    // lo stelo della decade seguente (癸卯: 甲辰壬 -> il palazzo del 壬). ACCESO (Edu 25/10): QMDJ_CMD_SPOSTA=false per spegnerlo.
    var trovaC = function () {
      if (W.QMDJ_CMD_SPOSTA !== false && c.pilastro[0] === '癸' && !(c._sis === 'zfty' && W.QMDJ_ZFTY_SPOSTA !== true)) {   // nello ZFTY il Commander non si sposta
        var ns = '戊己庚辛壬癸'[(Math.floor(idx60(c.pilastro) / 10) + 1) % 6];
        var np = palOf(c, ns); if (!np) return null;
        // Edu 25/10/2026 (USDJPY 31/07/2024): se il nuovo Commander trova un clash nel palazzo (steli 甲庚 乙辛 丙壬 丁癸 o rami dei 六仪)
        // ne esce limitato e non agisce.
        var CLS = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YI = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
            CHB = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
        var urta = function (t) { return t && t !== ns && (CLS[ns] === t || (YI[ns] && YI[t] && CHB[YI[ns]] === YI[t])); };
        if (W.QMDJ_CMD_CLASH !== false && (urta(c.palaces[np].tiH) || urta(c.palaces[np].diH))) return null;
        return np; }
      for (var k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].deity === 'Commander') {
        // Edu 25/10/2026: il Commander sopra o sotto 庚 e' pessimo -> non agisce (QMDJ_CMD_GENG = 'ovunque' | 'inibita' | 'off')
        if ((W.QMDJ_CMD_GENG || 'inibita') === 'ovunque' && (c.palaces[k].tiH === '庚' || c.palaces[k].diH === '庚')) return null;
        return k; } return null; };
    // vuoti del 旬 dell'ora (default); QMDJ_VUOTI_ZFTY='giorno' usa quelli del giorno nello ZFTY, QMDJ_VUOTI='giorno' ovunque (prova 25/10)
    var vgi = (W.QMDJ_VUOTI || 'giorno') === 'giorno' || (c._sis === 'zfty' && W.QMDJ_VUOTI_ZFTY === 'giorno');
    var mb = c.mese[1], vu = vgi ? vuotiDi(c.giorno) : vuotiCarta(c), a = palOf(c, stemOf(c.giorno)), b = palOf(c, stemOf(c.pilastro));
    // Sistema ZFTY (Edu 25/10/2026): trend = palazzo dello Zhi Fu; controparte = Tian Yi, la stella originaria del palazzo dove sta lo Zhi Fu
    // (es. ZF su Qian -> Heart; il TY e' il palazzo dove ora sta Heart). Stesse regole del sistema DsHs.
    if (c._sis === 'zfty') {
      var HOME = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' };
      a = null; b = null; for (var z = 1; z <= 9; z++) if (z !== 5 && c.palaces[z].zhiFu) a = z;
      if (W.QMDJ_ZFTY_ATTORE === 'wu') a = palOf(c, '戊');   // PROVA (Edu 20/11/2026): al posto del Commander lo stelo Wu, contro il suo Tian Yi. Spento.
      if (a) for (z = 1; z <= 9; z++) if (z !== 5 && c.palaces[z].star === HOME[a]) b = z;
      // Edu 02/12/2026 (GBPUSD 01/10/2026): nell'ora Gui Hai lo ZF effettivo e' quello successivo, che sta con Wu (anche nello ZFTY, in deroga
      // a "nello ZFTY il Commander non si sposta"). Il TY resta quello della carta.
      if (c.zfGuiHai && W.QMDJ_GUIHAI !== false) a = c.zfGuiHai.a;
      if (W.QMDJ_ZFTY_CONTRO === 'wu') b = palOf(c, '戊');   // PROVA (Edu 22/11/2026): ZF contro Wu (lo stelo Wu nel cielo al posto del Tian Yi). Spento.
    }
    if (c._sis === 'zfview') {   // prova: ZF contro il palazzo della porta View
      a = null; b = null; for (var z2 = 1; z2 <= 9; z2++) if (z2 !== 5) { if (c.palaces[z2].zhiFu) a = z2; if ((c.palaces[z2].doorName || c.palaces[z2].door) === 'View') b = z2; }
    }
    // Il Commander rafforza il suo palazzo (Edu 25/10/2026): QMDJ_CMD_FORZA = punti in piu' (0 = spento)
    var cmF = c.pilastro[0] === '癸' ? +(W.QMDJ_CMD_FORZA || 0) : 0, cmP = cmF ? trovaC() : null;   // solo nell'ora 癸 (Edu 25/10)
    // Edu 26/10/2026: "se il palazzo e' forte bilancia lo stelo, si devono considerare tutti e due" -> forza = palazzo + peso dello stadio di vita
    // dello stelo del cielo nel mese. QMDJ_STADI_PESO = { stadio: punti } (es. {8:-1,9:-2,10:-3}); vuoto = nessun peso.
    var SHp = { '甲':'亥','丙':'寅','戊':'寅','庚':'巳','壬':'申','乙':'午','丁':'酉','己':'酉','辛':'子','癸':'卯' };
    var stadioP = function (st) { if (!SHp[st]) return 0; var a0 = BR.indexOf(SHp[st]), b0 = BR.indexOf(mb), yg = '甲丙戊庚壬'.indexOf(st) >= 0;
      return ((yg ? b0 - a0 : a0 - b0) % 12 + 12) % 12 + 1; };
    var PESO = W.QMDJ_STADI_PESO || null;
    var PRp = { 1:['子'], 8:['丑','寅'], 3:['卯'], 4:['辰','巳'], 9:['午'], 2:['未','申'], 7:['酉'], 6:['戌','亥'] };
    var stadioPB = function (st, b) { if (!SHp[st]) return 0; var a0 = BR.indexOf(SHp[st]), b0 = BR.indexOf(b), yg = '甲丙戊庚壬'.indexOf(st) >= 0;
      return ((yg ? b0 - a0 : a0 - b0) % 12 + 12) % 12 + 1; };
    var pesoP = function (p) { var st = c.palaces[p].tiH; if ((W.QMDJ_STADI_POS || 'luoshu') === 'mese') return PESO[stadioP(st)] || 0;
      return Math.min.apply(null, PRp[p].map(function (b) { return PESO[stadioPB(st, b)] || 0; })); };
    var f = function (p) { if (vuoto(c, p, vu)) return 0; var v = tempo(PEL[p], BEL[mb]) + tempo(PEL[p], SEAS[mb]) + (p === cmP ? cmF : 0);
      if (PESO) { var pp = pesoP(p); v = Math.max(0, v + pp); } return v; };
    var r = { palGiorno: a, palOra: b, forzaGiorno: a && f(a), forzaOra: b && f(b), segue: null, motivo: '' };
    r.palCmd = trovaC();
    if (!a || !b) { r.motivo = 'palazzo non trovato'; return r; }
    if (a === b) {
      // Edu 02/12/2026 (EURJPY 06/10/2026, fu yin, DS Gui Chou e HS Geng Shen tutti e due in Kun, 87 pip contro il trend): "Il DS e' autopunito
      // dal suo stesso ramo, mentre l'ora Geng Shen al contrario e' compatta su Kun. Basta questo a capire chi vince". DS e HS nello stesso
      // palazzo: se il pilastro dell'ora e' compatto li' (il suo ramo e' un ramo del palazzo) e il ramo del giorno clasha o punisce (刑) un ramo
      // del palazzo, vince l'ora: non segue. Solo nel DsHs. QMDJ_STESSO_INTERO=false spegne. Lo specchio (giorno compatto, ora colpita: segue)
      // e' una PROVA DI CLAUDE, spenta: QMDJ_STESSO_SPECCHIO=true.
      if (c._sis !== 'zfty' && W.QMDJ_STESSO_INTERO !== false && c.giorno[0] !== c.pilastro[0]) {   // solo con DS e HS steli diversi, come nella carta di Edu (USDJPY 11/03/2026: stesso Gui, sbagliava)
        var XG = { '子':'卯','卯':'子','寅':'巳','巳':'申','申':'寅','丑':'戌','戌':'未','未':'丑','辰':'辰','午':'午','酉':'酉','亥':'亥' };
        var colpisce = function (x) { return PBR[a].split('').some(function (y) { return Math.abs(BR.indexOf(x) - BR.indexOf(y)) === 6 || XG[x] === y || XG[y] === x; }); };
        var intero = function (gz) { return PBR[a].indexOf(gz[1]) >= 0; };
        if (intero(c.pilastro) && colpisce(c.giorno[1]) && !intero(c.giorno)) { r.segue = false; r.motivo = 'DS e HS nello stesso palazzo: il giorno ' + c.giorno + ' e\' colpito dal suo ramo, l\'ora ' + c.pilastro + ' e\' compatta: vince l\'ora'; return r; }
        if (W.QMDJ_STESSO_SPECCHIO === true && intero(c.giorno) && colpisce(c.pilastro[1]) && !intero(c.pilastro)) { r.segue = true; r.motivo = 'DS e HS nello stesso palazzo: l\'ora ' + c.pilastro + ' e\' colpita dal suo ramo, il giorno ' + c.giorno + ' e\' compatto: vince il giorno'; return r; }
      }
      r.motivo = 'stesso palazzo: fermo'; return r; }
    var x = PEL[a], y = PEL[b], sa = r.forzaGiorno, sb = r.forzaOra, w;
    if (x === y) { r.motivo = 'stesso elemento: fermo'; return r; }
    // Regola del Dun (Edu 25/10/2026): Kan Gen Zhen Xun (1 8 3 4) e Li Kun Dui Qian (9 2 7 6) sono le due sezioni; DS e HS nella stessa
    // sezione -> chi controlla vince sempre (niente controllo rovesciato). Opzione QMDJ_DUN=true.
    var SEZ = { 1:0, 8:0, 3:0, 4:0, 9:1, 2:1, 7:1, 6:1 }, dun = W.QMDJ_DUN === true && SEZ[a] === SEZ[b];
    var cmA = W.QMDJ_CMD_AIUTO === true ? trovaC() : null;   // opzione: il Commander nel palazzo che controlla impedisce il controllo rovesciato
    // Edu 26/10/2026 (USDCHF 13/10): il TY con Birth controlla lo ZF -> il controllo tiene (niente controllo rovesciato).
    // QMDJ_BIRTH_CTL: 'zfty' (default, Edu 26/10 19:14) | 'tutti' | 'off'; QMDJ_BIRTH_CTL_WU (default on): anche lo stelo 戊 nel cielo.
    var bcm = W.QMDJ_BIRTH_CTL || 'zfty', bOk = bcm === 'tutti' || (bcm === 'zfty' && c._sis === 'zfty');
    var econ = function (p) { if (!bOk) return false; var d = c.palaces[p]; return (d.doorName || d.door) === 'Birth' || (W.QMDJ_BIRTH_CTL_WU !== false && d.tiH === '戊'); };
    if (CTL[x] === y) { w = sa >= sb || (cmA === a && !(W.QMDJ_CMD_AIUTO_PIENO && sa === 0)) || dun || econ(a); r.motivo = 'il giorno controlla l\'ora' + (w ? (sa >= sb ? '' : (dun ? ' (stesso Dun)' : (econ(a) ? ' (con Birth)' : ' (col Commander)'))) : ' (反侮)'); }
    else if (CTL[y] === x) { w = !(sb >= sa || (cmA === b && !(W.QMDJ_CMD_AIUTO_PIENO && sb === 0)) || dun || econ(b)); r.motivo = 'l\'ora controlla il giorno' + (w ? ' (反侮)' : (sb >= sa ? '' : (dun ? ' (stesso Dun)' : (econ(b) ? ' (con Birth)' : ' (col Commander)')))); }
    else if (GEN[x] === y) { w = false; r.motivo = 'il giorno genera l\'ora';     // Edu 24/10: un palazzo vuoto non puo' essere generato
      if (vuoto(c, b, vu)) { w = true; r.motivo += ' (ora vuota: non generata)'; } return finale(w); }
    else { w = true; r.motivo = 'l\'ora genera il giorno';
      if (vuoto(c, a, vu)) { w = false; r.motivo += ' (giorno vuoto: non generato)'; } return finale(w); }
    var ctl = CTL[x] === y ? a : b, sub = ctl === a ? b : a, ponti = [];
    // Edu 25/10/2026 (AUDUSD 07/10): un palazzo ponte con clash interno non passa il qi. QMDJ_PONTE_CLASH=false per spegnerlo.
    var CLp = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YIp = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
        CHp = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
    var clashP = function (k) { var t = c.palaces[k].tiH, e = c.palaces[k].diH; return CLp[t] === e || (YIp[t] && YIp[e] && CHp[YIp[t]] === YIp[e]); };
    var pontePieno = function (k) { return k && k !== a && k !== b && GEN[PEL[ctl]] === PEL[k] && GEN[PEL[k]] === PEL[sub]; };   // anche vuoto
    // Edu 27/10/2026 (EURJPY 12/08/2020): "Birth controlla View" -> un ponte controllato dal palazzo di Birth non passa il qi.
    // QMDJ_PONTE_BIRTH: 'zfty' | 'tutti' | 'off' (default); QMDJ_PONTE_BIRTH_PIENO: Birth deve stare in un palazzo non vuoto.
    var pbm = W.QMDJ_PONTE_BIRTH || 'off', pbOk = pbm === 'tutti' || (pbm === 'zfty' && c._sis === 'zfty'), pBirth = null;
    if (pbOk) for (var qb = 1; qb <= 9; qb++) if (qb !== 5 && (c.palaces[qb].doorName || c.palaces[qb].door) === 'Birth') pBirth = qb;
    if (pBirth && W.QMDJ_PONTE_BIRTH_PIENO && vuoto(c, pBirth, vu)) pBirth = null;
    var frenato = function (k) { return pBirth && pBirth !== k && CTL[PEL[pBirth]] === PEL[k]; };
    // Edu 20/11/2026 (USDCHF 18/11/2026): "Dui ha una combinazione fra Geng e Yi che tiene legato il ponte" -> il palazzo dello Zhi Shi
    // con stelo del cielo e della terra in combinazione (bloccato) non fa da ponte. QMDJ_PONTE_COMB: 'zs' (default) | 'tutti' (ogni ponte) | 'off'
    var pcm = W.QMDJ_PONTE_COMB || 'zs';
    var ponte = function (k) { if (frenato(k)) return false; if (pcm === 'tutti' && k && bloccato(c, k)) return false; return k && k !== a && k !== b && !vuoto(c, k, vu) && !(W.QMDJ_PONTE_CLASH === true && clashP(k)) && GEN[PEL[ctl]] === PEL[k] && GEN[PEL[k]] === PEL[sub]; };
    var trova = function (f) { for (var k = 1; k <= 9; k++) if (k !== 5 && f(c.palaces[k])) return k; return null; };
    if (ponte(trovaC())) ponti.push('Commander');
    var zsK = trova(function (d) { return d.zhiShi; });
    if (ponte(zsK) && !(pcm === 'zs' && bloccato(c, zsK))) ponti.push('Zhi Shi');   // Edu 24/10/2026, EURJPY 22/10
    for (var q = 1; q <= 9; q++) if (q !== 5 && c.palaces[q].tiH === '戊' && ponte(q)) { ponti.push('Wu'); break; }
    // Nello ZFTY anche la porta View fa da ponte (Edu 25/10/2026, EURJPY 07/10). QMDJ_VIEW_PONTE: 'zfty' (default) | 'tutti' | 'off'
    var vp = W.QMDJ_VIEW_PONTE || 'zfty';
    if (vp === 'tutti' || (vp === 'zfty' && c._sis === 'zfty'))
      for (var q2 = 1; q2 <= 9; q2++) if (q2 !== 5 && (c.palaces[q2].doorName || c.palaces[q2].door) === 'View' && (ponte(q2) || (W.QMDJ_VIEW_PONTE_VUOTO && pontePieno(q2)))) { ponti.push('View'); break; }   // Edu 25/10: Wu (indicatore economico) fa da ponte
    // Edu 27/10/2026 (USDJPY 28/03/2022): anche lo stelo del mese nel cielo fa da ponte. QMDJ_MESE_PONTE: 'zfty' (default dal 25/11/2026) | 'tutti' | 'off'
    // S79, Edu 25/11/2026 (USDCHF 12/10/2023: "Ren del mese non fa da ponte?" - Ren secondo stelo del cielo in Li, fra ZF in Zhen e TY in Gen):
    // ACCESA nello ZFTY (era spenta dal 24/10 per i pip) e vale anche il secondo stelo del cielo. Misura (qmdj_lavoro/ponte_mese.js):
    // con questo ponte vince il controllato 63,3% (109) · 58,3% (115); senza ponti 50%.
    var mp = W.QMDJ_MESE_PONTE || 'zfty';
    if (mp === 'tutti' || (mp === 'zfty' && c._sis === 'zfty'))
      for (var q6 = 1; q6 <= 9; q6++) if (q6 !== 5 && (c.palaces[q6].tiH === c.mese[0] || c.palaces[q6].ti2H === c.mese[0]) && ponte(q6)) { ponti.push('stelo del mese'); break; }
    // YONG SHEN COME PONTE (Edu 25/11/2026): sono YS lo stelo del mese, del giorno, dell'anno, View, Birth, Wu sopra Bing e Bing sopra
    // Wu; uno YS operativo "e' in grado di fare qualcosa allo ZF o al TY". Qui: fa da ponte. Aggiunti agli YS gia' presenti lo stelo
    // dell'anno e le due combinazioni Wu-Bing (Birth: vedi QMDJ_BIRTH_PONTE). QMDJ_YS_PONTE: 'zfty' (default) | 'tutti' | 'off'.
    var ysp = W.QMDJ_YS_PONTE || 'zfty';
    if (ysp === 'tutti' || (ysp === 'zfty' && c._sis === 'zfty')) { var ysN = null;
      for (var q8 = 1; q8 <= 9 && !ysN; q8++) if (q8 !== 5 && ponte(q8)) { var d8 = c.palaces[q8], ci8 = [d8.tiH, d8.ti2H], te8 = [d8.diH, d8.di2H];
        if (c.anno && ci8.indexOf(c.anno[0]) >= 0) ysN = 'stelo dell\'anno';
        else if (ci8.indexOf('戊') >= 0 && te8.indexOf('丙') >= 0) ysN = 'Wu sopra Bing';
        else if (ci8.indexOf('丙') >= 0 && te8.indexOf('戊') >= 0) ysN = 'Bing sopra Wu'; }
      if (ysN) ponti.push(ysN); }
    // Edu 30/10/2026 (EURJPY 29/09): anche lo stelo del giorno nel cielo fa da ponte (丙 su Kun fra il TY in Li e lo ZF in Dui).
    // "Il ponte del DS vale sempre". QMDJ_DS_PONTE: 'tutti' | 'zfty' | 'off' (default; nel DsHs il DS e' un attore, quindi agisce nello ZFTY)
    var dsp = W.QMDJ_DS_PONTE || 'off';
    if (dsp === 'tutti' || (dsp === 'zfty' && c._sis === 'zfty'))
      for (var q7 = 1; q7 <= 9; q7++) if (q7 !== 5 && c.palaces[q7].tiH === c.giorno[0] && ponte(q7)) { ponti.push('stelo del giorno'); break; }
    // Edu 26/10/2026 (USDJPY 11/07/2024): anche la porta Birth fa da ponte. QMDJ_BIRTH_PONTE: 'zfty' | 'tutti' | 'off' (default)
    var bp = W.QMDJ_BIRTH_PONTE || 'zfty';   // acceso nello ZFTY (Edu 26/10 18:42)
    if (bp === 'tutti' || (bp === 'zfty' && c._sis === 'zfty'))
      for (var q3 = 1; q3 <= 9; q3++) if (q3 !== 5 && (c.palaces[q3].doorName || c.palaces[q3].door) === 'Birth' && ponte(q3)) { ponti.push('Birth'); break; }
    // Edu 25/10/2026: il ponte e' un passamano, riceve il qi da chi controlla e lo passa al controllato (5 elementi): vince il controllato
    if (ponti.length) { w = (sub === a); r.motivo += ' · ponte ' + ponti.join(' + ') + ': passamano, vince ' + (w ? 'il giorno' : 'l\'ora'); }
    return finale(w);
    // Commander nel palazzo opposto a chi vince: e' contro di lui, l'esito si ribalta (Edu 24/10, USDJPY 01/05/2024)
    function finale(v) {
      var OPP = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, cm = trovaC(), vinc = v ? a : b;
      // S85 (Edu 01/12/2026, "Si", su EURUSD 01/12/2026): la regola resta SOLO nel DsHs, dove il Commander e' un terzo fra DS e HS. Nello ZFTY
      // il Commander e' lo ZF stesso, uno dei due contendenti: con ZF e TY opposti ribalterebbe sempre a favore dello ZF. L'estensione allo
      // ZFTY era di Claude. QMDJ_CMD_OPP_ZFTY=true la riaccende.
      if (cm && OPP[cm] === vinc && !(c._sis === 'zfty' && W.QMDJ_CMD_OPP_ZFTY !== true)) { v = !v; r.motivo += ' · Commander opposto al vincitore: ribaltato'; }
      r.segue = v; return r;
    }
  }

  // Combinazione dentro il palazzo (Edu 25/10/2026, EURJPY 19/12/2024): stelo del cielo e della terra in 五合 (甲己 乙庚 丙辛 丁壬 戊癸)
  // -> il palazzo e' bloccato e non puo' vincere. DS bloccato -> non segue; HS bloccato -> segue; tutti e due -> fermo.
  var HE = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
  // Edu 06/11/2026 (USDCAD 05/11/2026): lo stelo del palazzo centrale che sta nel cielo del palazzo (ti2H, li' 戊 accanto a 辛 in Dui)
  // clasha lo stelo del cielo e impedisce la combinazione con la terra (丙辛) -> il palazzo non e' bloccato. Dottrina (Edu 06/11): sempre accesa, DsHs e ZFTY. QMDJ_COMB_CENTRO=false spegne solo per le prove.
  // Edu 25/11/2026 (AUDUSD 28/10/2026, Geng sopra Yi nel palazzo dello ZF): "No, non lo blocca perche' quel Geng non e' veramente
  // Geng, e' Jia" -> lo stelo del Commander nel cielo del palazzo dello ZF e' Jia: non entra in combinazione con lo stelo della
  // terra, il palazzo non e' bloccato. QMDJ_COMB_JIA=false spegne solo per le prove.
  function bloccato(c, p) { if (!p) return false; var x = c.palaces[p]; if (HE[x.tiH] !== x.diH) return false;
    if (W.QMDJ_COMB_JIA !== false && x.zhiFu && c.pilastro && x.tiH === '戊己庚辛壬癸'[Math.floor(idx60(c.pilastro) / 10)]) return false;
    return !(W.QMDJ_COMB_CENTRO !== false && x.ti2H); }
  function giornoOra(c) {
    var r = giornoOraBase(c); if (!r) return r;
    r.base = r.segue; r.baseMotivo = r.motivo;   // per la lettura ragionata: la relazione di base e' il primo argomento
    var ca = W.QMDJ_COMB !== false && bloccato(c, r.palGiorno), cb = W.QMDJ_COMB !== false && bloccato(c, r.palOra);
    if (ca && cb) { r.segue = null; r.motivo += ' · giorno e ora bloccati da una combinazione: fermo'; }
    else if (ca) { r.segue = false; r.motivo += ' · giorno bloccato da una combinazione: non segue'; }
    else if (cb) { r.segue = true; r.motivo += ' · ora bloccata da una combinazione: segue'; }
    // DS/HS sopra 庚 (verifica 25/10/2026: il Commander su 庚 e' pessimo per dottrina, si estende a DS e HS?) -> non vince. QMDJ_GENG_DSHS=true.
    if ((W.QMDJ_GENG_DSHS === true || (c._sis === 'zfty' && W.QMDJ_GENG_ZFTY !== false)) && r.segue !== null) {   // ZFTY: acceso (Edu 26/10 18:42)
      // Edu 02/12/2026 (EURJPY 09/12/2025): "Geng e' combinato da Yi nello stesso palazzo" -> non e' un problema (QMDJ_BIL_GENG_YI=false spegne).
      var yiP = function (p) { var d = c.palaces[p]; return W.QMDJ_BIL_GENG_YI !== false && [d.tiH, d.ti2H, d.diH, d.di2H].indexOf('乙') >= 0; };
      var gA = r.palGiorno && c.palaces[r.palGiorno].diH === '庚' && c.palaces[r.palGiorno].tiH !== '庚' && !yiP(r.palGiorno),
          gB = r.palOra && c.palaces[r.palOra].diH === '庚' && c.palaces[r.palOra].tiH !== '庚' && !yiP(r.palOra);
      // Edu 28/10/2026 (EURUSD 19/08): "a generare il Commander ci sono i due 丙 di mese e anno, lo ZF sta nel palazzo del Tai Sui e il TY e'
      // molto debole: nonostante lo ZF su 庚 il Commander vince". Sostegni: ts = ramo dell'anno nel palazzo; gen = stelo del mese o dell'anno
      // (nel cielo) in un palazzo che lo genera; deb = l'altro ha forza <= QMDJ_GENG_ECC_DEBOLE (1). QMDJ_GENG_ECC: 'off' | 'uno' | 'due' | 'tre' | 'ts' | 'gen' | 'deb'
      var gem = W.QMDJ_GENG_ECC || 'off';
      var sost = function (p, fo) { var n = { ts: (W.QMDJ_TAISUI_DOVE || 'stelo') === 'ramo' ? PBR[p].indexOf(c.anno[1]) >= 0 : p === palOf(c, stemOf(c.anno)), gen: false, deb: fo <= (W.QMDJ_GENG_ECC_DEBOLE === undefined ? 1 : W.QMDJ_GENG_ECC_DEBOLE) };
        for (var q = 1; q <= 9; q++) if (q !== 5 && q !== p && (c.palaces[q].tiH === c.mese[0] || c.palaces[q].tiH === c.anno[0]) && GEN[PEL[q]] === PEL[p]) n.gen = true;
        var k = (n.ts ? 1 : 0) + (n.gen ? 1 : 0) + (n.deb ? 1 : 0);
        return gem === 'uno' ? k >= 1 : gem === 'due' ? k >= 2 : gem === 'tre' ? k >= 3 : !!n[gem]; };
      if (gem !== 'off') { if (gA && sost(r.palGiorno, r.forzaOra)) gA = false; if (gB && sost(r.palOra, r.forzaGiorno)) gB = false; }
      if (gA && !gB) { r.segue = false; r.motivo += ' · giorno sopra 庚: non segue'; }
      else if (gB && !gA) { r.segue = true; r.motivo += ' · ora sopra 庚: segue'; }
    }
    // Palazzo colpito (Edu 25/10/2026, EURGBP 20/10: "l'ora e' in clash e lo ZS dal palazzo opposto clasha"): palazzo con clash interno
    // (steli o rami dei 六仪) e lo Zhi Shi nel palazzo opposto -> non puo' vincere. QMDJ_COLPITO = 'zs' (default) | 'zscmd' | 'solozs' | 'soloclash' | 'off'.
    var mod = W.QMDJ_COLPITO || 'zs';
    if (mod !== 'off' && r.segue !== null) {
      var CLS = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YI = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
          CHB = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
      var OPq = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 };
      var clashI = function (p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH; return CLS[t] === e || (YI[t] && YI[e] && CHB[YI[t]] === YI[e]); };
      // S110 (Edu 18/12/2026, EURUSD 18/12/2026, Zhi Shi in Qian tutto vuoto: "Se e' vuoto anche il ZS, e' vuoto e basta"): lo Zhi Shi in un palazzo
      // TUTTO vuoto coi vuoti del giorno (il ramo del mese riempie) non colpisce. QMDJ_COLPITO_ZS_VUOTO=false rimette com'era.
      var vuZS = vuotiDi(c.giorno), zsVuoto = function (q) { return W.QMDJ_COLPITO_ZS_VUOTO !== false && PBR[q] && PBR[q].split('').every(function (b) { return vuZS.indexOf(b) >= 0; }) && PBR[q].indexOf(c.mese[1]) < 0; };
      var colpito = function (p) { if (!p || !OPq[p]) return false; var o = c.palaces[OPq[p]]; if (o.zhiShi && zsVuoto(OPq[p]) && mod !== 'soloclash') return false;
        var att = o.zhiShi || (mod === 'zscmd' && o.deity === 'Commander'); if (mod === 'soloclash') return clashI(p); return att && (mod === 'solozs' || clashI(p)); };
      var ka = colpito(r.palGiorno), kb = colpito(r.palOra);
      if (ka && !kb) { r.segue = false; r.motivo += ' · giorno colpito (clash + Zhi Shi opposto): non segue'; }
      else if (kb && !ka) { r.segue = true; r.motivo += ' · ora colpita (clash + Zhi Shi opposto): segue'; }
    }
    // Tai Sui (Edu 25/10/2026, NZDUSD 07/10): lo stelo dell'anno e' il Tai Sui; se e' timely si oppone e clasha dal palazzo opposto
    // al DS o all'HS, che allora non vince. QMDJ_TAISUI = 'mese' (timely = 旺/相 nel mese) | 'forza' (mese+stagione >= 5) | 'ctl' (mese + controlla) | 'off'.
    var ts = W.QMDJ_TAISUI || 'forza';   // ACCESO (Edu 25/10): mese + stagione
    // Edu 26/10/2026 (EURGBP 20/10): il palazzo colpito (clash interno + Zhi Shi opposto) viene prima del Tai Sui. QMDJ_COLPITO_PRIMA=false per spegnerlo.
    var colpitoFatto = typeof ka !== 'undefined' && (ka || kb) && !(ka && kb);
    if (ts !== 'off' && r.segue !== null && !(W.QMDJ_COLPITO_PRIMA !== false && colpitoFatto)) {
      var OPt = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, tp = palOf(c, stemOf(c.anno)), mbt = c.mese[1];
      var timely = function (p) { var m = tempo(PEL[p], BEL[mbt]); return ts === 'forza' ? m + tempo(PEL[p], SEAS[mbt]) >= 5 : m >= 3; };
      var colpisce = function (p) { return p && tp && OPt[p] === tp && timely(tp) && (ts !== 'ctl' || CTL[PEL[tp]] === PEL[p]); };
      var tA = colpisce(r.palGiorno), tB = colpisce(r.palOra);
      // Edu 25/10/2026 (GBPUSD 01/10): se il Tai Sui clasha il palazzo del Commander lo eccita ancora di piu' -> quel palazzo vince.
      // QMDJ_TS_CMD: true | 'neutro' (ogni Commander) | 'spostato' (solo il Commander spostato dell'ora 癸, Edu 25/10)
      var tsc = W.QMDJ_TS_CMD === undefined ? (c._sis === 'zfty' && W.QMDJ_TS_CMD_ZFTY ? W.QMDJ_TS_CMD_ZFTY : 'spostato') : W.QMDJ_TS_CMD;   // ACCESO (Edu 25/10): 'spostato'; ZFTY: QMDJ_TS_CMD_ZFTY
      if (tsc && r.palCmd && (tsc !== 'spostato' || c.pilastro[0] === '癸')) {
        var vince = tsc !== 'neutro';   // 'neutro': il Tai Sui non danneggia ma non fa vincere
        if (tA && r.palCmd === r.palGiorno) { tA = false; if (vince) r.segue = true; r.motivo += ' · Tai Sui eccita il Commander col giorno'; }
        if (tB && r.palCmd === r.palOra) { tB = false; if (vince) r.segue = false; r.motivo += ' · Tai Sui eccita il Commander con l\'ora'; }
      }
      if (tA && !tB) { r.segue = false; r.motivo += ' · Tai Sui timely opposto al giorno: non segue'; }
      else if (tB && !tA) { r.segue = true; r.motivo += ' · Tai Sui timely opposto all\'ora: segue'; }
    }
    // Mese (Edu 25/10/2026, AUDUSD 07/10): lo stelo del mese dal palazzo opposto clasha il DS o l'HS, che allora non vince; il clash e' piu' forte
    // quando stelo e ramo del mese stanno in palazzi opposti. QMDJ_MESE = 'off' | 'opposto' | 'forte' (solo con stelo e ramo opposti) | 'timely'.
    var mm = W.QMDJ_MESE || 'forte';   // ACCESO (Edu 25/10): solo con stelo e ramo del mese opposti
    if (mm !== 'off' && r.segue !== null) {
      var OPm = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, PBm = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 };
      var mp = palOf(c, stemOf(c.mese)), mbx = c.mese[1];
      var ok = mp && (mm === 'opposto' || (mm === 'forte' && OPm[mp] === PBm[mbx]) || (mm === 'timely' && tempo(PEL[mp], BEL[mbx]) + tempo(PEL[mp], SEAS[mbx]) >= 5));
      var mA = ok && OPm[r.palGiorno] === mp, mB = ok && OPm[r.palOra] === mp;
      if (mA && !mB) { r.segue = false; r.motivo += ' · mese opposto al giorno: non segue'; }
      else if (mB && !mA) { r.segue = true; r.motivo += ' · mese opposto all\'ora: segue'; }
    }
    // Controparte con clash interno (Edu 26/10/2026, EURGBP 20/10 ZFTY: "il TY ha un clash interno") -> non vince: segue.
    // QMDJ_CTP_CLASH: 'zfty' (default) | 'tutti' | 'off'
    var ccl = W.QMDJ_CTP_CLASH || 'off';   // SPENTA (peggiora tutto)
    if ((ccl === 'tutti' || (ccl === 'zfty' && c._sis === 'zfty')) && r.segue === false && r.palOra && r.palOra !== r.palGiorno) {
      var CLc = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YIc = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
          CHc = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
      var tc = c.palaces[r.palOra].tiH, ec = c.palaces[r.palOra].diH;
      var soloSteli = W.QMDJ_CTP_CLASH_STELI === true;
      if (CLc[tc] === ec || (!soloSteli && YIc[tc] && YIc[ec] && CHc[YIc[tc]] === YIc[ec])) { r.segue = true; r.motivo += ' · controparte con clash interno: segue'; }
    }
    // ZFTY: la porta View dal palazzo opposto clasha il TY (o lo ZF), che non vince (Edu 25/10/2026, EURUSD 07/10). QMDJ_VIEW_CLASH: 'zfty' | 'tutti' | 'off'
    var vc = W.QMDJ_VIEW_CLASH || 'tutti';   // ACCESO in DsHs e ZFTY (Edu 25/10)
    // Edu 26/10/2026 (EURJPY 29/09): la combinazione che blocca un palazzo viene prima: se c'e', View non ribalta (QMDJ_VIEW_DOPO_COMB=false per spegnerlo)
    if ((vc === 'tutti' || (vc === 'zfty' && c._sis === 'zfty')) && r.segue !== null && !(W.QMDJ_VIEW_DOPO_COMB !== false && (ca || cb))) {
      var OPv = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, vpz = null;
      for (var kv = 1; kv <= 9; kv++) if (kv !== 5 && (c.palaces[kv].doorName || c.palaces[kv].door) === 'View') vpz = kv;
      // prova: View sopra o sotto 庚 non agisce (come il Commander). QMDJ_VIEW_GENG=true
      // S97 (Edu 03/12/2026, USDJPY 13/02/2024, View in Xun tutto vuoto coi vuoti del giorno): "la porta View [e' vuota] quindi non [puo']
      // clashare lo ZF". View in un palazzo vuoto non clasha. QMDJ_VIEW_VUOTA=false spegne.
      if (vpz && W.QMDJ_VIEW_VUOTA !== false && vuoto(c, vpz, vuotiCarta(c))) vpz = null;
      if (vpz && W.QMDJ_VIEW_GENG === true && (c.palaces[vpz].tiH === '庚' || c.palaces[vpz].diH === '庚')) vpz = null;
      // Edu 26/10/2026 (EURJPY 12/10): View clasha ma non ribalta se il palazzo colpito e' forte. QMDJ_VIEW_FORTE: soglia di forza (default 5),
      // 'rel' = non ribalta se il colpito e' forte almeno quanto il palazzo di View, 0 = nessun limite.
      var vfs = W.QMDJ_VIEW_FORTE === undefined ? 5 : W.QMDJ_VIEW_FORTE, mbv = c.mese[1];
      var fzv = function (p) { return vuoto(c, p, vuotiCarta(c)) ? 0 : tempo(PEL[p], BEL[mbv]) + tempo(PEL[p], SEAS[mbv]); };
      // Edu 18/11/2026 (USDCAD 11/11): "Lo ZF controlla il TY, ovvio che segue" -> View che clasha lo ZF non ribalta il controllo. QMDJ_VIEW_ZFCTL: 'zfty' | 'dshs' | 'tutti' | 'off'
      var vzc = W.QMDJ_VIEW_ZFCTL || 'off';
      // Edu 18/11/2026 (USDCAD 11/11): "Anche se View clasha lo ZF non aiuta di certo il TY, che viene anzi controllato da View" -> View che clasha un lato
      // ribalta solo se non controlla l'altro lato. QMDJ_VIEW_CTL: 'tutti' (default, dottrina) | 'zfty' | 'dshs' | 'off'; QMDJ_VIEW_CTL_SPECCHIO=true anche nel verso opposto.
      var vct = W.QMDJ_VIEW_CTL || 'tutti', vct2 = vct !== 'off' && (vct === 'tutti' || c._sis === vct) && W.QMDJ_VIEW_CTL_SPECCHIO === true;
      var regge = function (p) { return vfs === 'rel' ? fzv(p) >= fzv(vpz) : (vfs > 0 && fzv(p) >= vfs); };
      if (vpz && OPv[vpz] === r.palOra && OPv[vpz] !== r.palGiorno && !(W.QMDJ_VIEW_FORTE_SOLO_TREND === false && regge(r.palOra)) && !(vct2 && CTL[PEL[vpz]] === PEL[r.palGiorno])) { r.segue = true; r.motivo += ' · View clasha la controparte: segue'; }
      else if (vpz && OPv[vpz] === r.palGiorno && OPv[vpz] !== r.palOra && !regge(r.palGiorno) && !(vct !== 'off' && (vct === 'tutti' || c._sis === vct) && CTL[PEL[vpz]] === PEL[r.palOra]) && !(vzc !== 'off' && (vzc === 'tutti' || c._sis === vzc) && CTL[PEL[r.palGiorno]] === PEL[r.palOra])) { r.segue = false; r.motivo += ' · View clasha il trend: non segue'; }
    }
    // Flusso via Zhi Shi (Edu 26/10/2026, EURUSD 19/10): "il TY genera lo ZS molto vibrante che controlla lo ZF" -> vince il TY: non segue.
    // Specchio: lo ZF genera lo ZS che controlla il TY -> segue. QMDJ_ZS_FLUSSO = soglia di forza dello ZS (es. 5) | 'off' (default);
    // QMDJ_ZS_FLUSSO_SPECCHIO (default on).
    var zsf = W.QMDJ_ZS_FLUSSO;
    if (zsf !== undefined && zsf !== 'off' && c._sis === 'zfty' && r.segue !== null && r.palGiorno !== r.palOra) {
      var zq = null; for (var q5 = 1; q5 <= 9; q5++) if (q5 !== 5 && c.palaces[q5].zhiShi) zq = q5;
      if (zq && zq !== r.palGiorno && zq !== r.palOra) {
        var mbz = c.mese[1], fz = vuoto(c, zq, vuotiCarta(c)) ? 0 : tempo(PEL[zq], BEL[mbz]) + tempo(PEL[zq], SEAS[mbz]);
        // Edu 26/10/2026 (USDJPY 15/08/2024): un ponte (Commander, Wu, View, Birth) fra lo ZS e il palazzo che controlla gli passa il qi -> lo ZS non agisce
        var vuZ = vuotiCarta(c);
        var pontato = function (tg) { for (var k = 1; k <= 9; k++) { if (k === 5 || k === zq || k === tg || vuoto(c, k, vuZ)) continue; var d = c.palaces[k], dn = d.doorName || d.door;
          var PS = W.QMDJ_ZS_PONTI || 'Birth'; if (((PS.indexOf('Commander') >= 0 && d.deity === 'Commander') || (PS.indexOf('Wu') >= 0 && d.tiH === '戊') || (PS.indexOf('View') >= 0 && dn === 'View') || (PS.indexOf('Birth') >= 0 && dn === 'Birth') || (PS.indexOf('Mese') >= 0 && d.tiH === c.mese[0])) && GEN[PEL[zq]] === PEL[k] && GEN[PEL[k]] === PEL[tg]) return true; } return false; };
        var bersF = W.QMDJ_ZS_FLUSSO_DEBOLE;   // opzionale: il palazzo controllato dallo ZS deve avere forza <= soglia
        if (fz >= +zsf) {
          if (GEN[PEL[r.palOra]] === PEL[zq] && CTL[PEL[zq]] === PEL[r.palGiorno] && !(W.QMDJ_ZS_FLUSSO_PONTE !== false && pontato(r.palGiorno)) && !(bersF !== undefined && r.forzaGiorno > bersF)) { r.segue = false; r.motivo += ' · TY genera lo ZS (forza ' + fz + ') che controlla lo ZF: non segue'; }
          else if (W.QMDJ_ZS_FLUSSO_SPECCHIO !== false && GEN[PEL[r.palGiorno]] === PEL[zq] && CTL[PEL[zq]] === PEL[r.palOra] && !(W.QMDJ_ZS_FLUSSO_PONTE !== false && pontato(r.palOra)) && !(bersF !== undefined && r.forzaOra > bersF)) { r.segue = true; r.motivo += ' · ZF genera lo ZS (forza ' + fz + ') che controlla il TY: segue'; }
        }
      }
    }
    // View drena il Commander (Edu 26/10/2026, USDJPY 13/10): porta View nel palazzo generato dal palazzo del ZF -> il trend si svuota: non segue.
    // QMDJ_VIEW_DRENA: 'zf' (default nello ZFTY) | 'tutti' (anche la controparte drenata -> segue) | 'off'. QMDJ_VIEW_DRENA_VUOTO: anche View vuoto.
    var vdr = W.QMDJ_VIEW_DRENA || 'flusso';   // acceso nello ZFTY: catena del flusso nei due versi (Edu 26/10 19:01)
    if (vdr !== 'off' && c._sis === 'zfty' && r.segue !== null && r.palGiorno !== r.palOra) {
      var vq = null; for (var q4 = 1; q4 <= 9; q4++) if (q4 !== 5 && (c.palaces[q4].doorName || c.palaces[q4].door) === 'View') vq = q4;
      var vponte = /ponte[^·]*View/.test(r.motivo || '');   // se View fa gia' da ponte passa il qi, non drena
      if (vq && !(vponte && W.QMDJ_VIEW_DRENA_PONTE !== true) && (W.QMDJ_VIEW_DRENA_VUOTO !== false || !vuoto(c, vq, vuotiCarta(c)))) {
        var drA = vq !== r.palGiorno && GEN[PEL[r.palGiorno]] === PEL[vq], drB = vq !== r.palOra && GEN[PEL[r.palOra]] === PEL[vq];
        // Flusso del qi (Edu 26/10/2026 18:54): "il TY genera lo ZF che genera View: lo ZF perde energia, il qi arriva su Kan che Gen controlla:
        // vince il TY". Catena g -> h -> View: il qi finisce su View, che g controlla sempre (due passi nel ciclo) -> vince chi genera.
        // QMDJ_VIEW_DRENA='flusso' = solo questa catena; 'flussozf' = catena + drenaggio semplice del ZF negli altri casi.
        var gAB = GEN[PEL[r.palGiorno]] === PEL[r.palOra], gBA = GEN[PEL[r.palOra]] === PEL[r.palGiorno];
        if (vdr === 'flusso' || vdr === 'flussozf') {
          if (gBA && drA) { r.segue = false; r.motivo += ' · flusso: TY genera ZF genera View, il qi finisce su View che il TY controlla: non segue'; }
          else if (gAB && drB && W.QMDJ_FLUSSO_SOLO_ZF !== true) { r.segue = true; r.motivo += ' · flusso: ZF genera TY genera View, il qi finisce su View che lo ZF controlla: segue'; }
          else if (W.QMDJ_FLUSSO_CTL && drA && CTL[PEL[r.palOra]] === PEL[r.palGiorno]) { r.segue = W.QMDJ_FLUSSO_CTL === 'segue'; r.motivo += ' · TY controlla ZF, ZF genera View che controlla il TY: ' + (r.segue ? 'segue' : 'non segue'); }
          else if (vdr === 'flussozf' && drA && !drB && !gAB) { r.segue = false; r.motivo += ' · View drena il Commander: non segue'; }
        }
        else if (drA && !drB) { r.segue = false; r.motivo += ' · View drena il Commander: non segue'; }
        else if (vdr === 'tutti' && drB && !drA && vdr !== 'flusso') { r.segue = true; r.motivo += ' · View drena la controparte: segue'; }
      }
    }
    // Stadi di vita (十二长生) dello stelo del cielo del palazzo nel ramo del mese (Edu 26/10/2026, GBPUSD 07/10: 乙 in 酉 = 10, Vanishing 绝).
    // 1 长生 2 沐浴 3 冠带 4 临官 5 帝旺 6 衰 7 病 8 死 9 墓 10 绝 11 胎 12 养. Il palazzo in uno stadio di QMDJ_STADI (default [10]) non vince.
    var stadi = W.QMDJ_STADI || [];   // SPENTO di default: es. QMDJ_STADI=[10]
    if (stadi.length && r.segue !== null && r.palGiorno !== r.palOra) {
      var SH = { '甲':'亥','丙':'寅','戊':'寅','庚':'巳','壬':'申','乙':'午','丁':'酉','己':'酉','辛':'子','癸':'卯' };
      var stadio = function (st, br) { var a = BR.indexOf(SH[st]), b = BR.indexOf(br), yang = '甲丙戊庚壬'.indexOf(st) >= 0;
        return ((yang ? b - a : a - b) % 12 + 12) % 12 + 1; };
      // QMDJ_STADI_MODO (Edu 26/10/2026: "8-9-10, con 10 il peggiore; il clash con HS/TY a questi stadi e senza aiuti dovrebbe perdere sempre"):
      //  'tutti' (default) = entrambi i palazzi; 'ctp' = solo la controparte (HS/TY); 'ctpclash' = controparte: stadio 10 sempre, 8-9 solo con
      //  clash interno; 'ctpclashaiuto' = come ctpclash ma solo senza aiuti (Commander o Zhi Shi nel palazzo o in quello che lo genera).
      var smod = W.QMDJ_STADI_MODO || 'tutti';
      var CLs = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' }, YIs = { '戊':'子','己':'戌','庚':'申','辛':'午','壬':'辰','癸':'寅' },
          CHs = { '子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳' };
      var clI = function (p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH; return CLs[t] === e || (YIs[t] && YIs[e] && CHs[YIs[t]] === YIs[e]); };
      var aiutato = function (p) { for (var q = 1; q <= 9; q++) { if (q === 5) continue; var d = c.palaces[q];
        if ((d.deity === 'Commander' || d.zhiShi) && (q === p || GEN[PEL[q]] === PEL[p])) return true; } return false; };
      // Edu 26/10/2026: lo stadio si legge sulla posizione nel Luoshu (rami del palazzo), non sul mese. QMDJ_STADI_POS='luoshu' (default) | 'mese'.
      // Palazzi d'angolo con due rami: QMDJ_STADI_ANGOLO = 'uno' (basta un ramo) | 'tutti' | 'primo' | 'secondo'.
      var PRAMI = { 1:['子'], 8:['丑','寅'], 3:['卯'], 4:['辰','巳'], 9:['午'], 2:['未','申'], 7:['酉'], 6:['戌','亥'] };
      var spos = W.QMDJ_STADI_POS || 'luoshu', sang = W.QMDJ_STADI_ANGOLO || 'uno';
      var stadiDi = function (p) { var st = c.palaces[p].tiH; if (spos === 'mese') return [stadio(st, c.mese[1])];
        var rr = PRAMI[p]; if (rr.length > 1 && sang === 'primo') rr = [rr[0]]; if (rr.length > 1 && sang === 'secondo') rr = [rr[1]];
        return rr.map(function (b) { return stadio(st, b); }); };
      var inSt = function (p) { var a = stadiDi(p).map(function (x) { return stadi.indexOf(x) >= 0; });
        return sang === 'tutti' ? a.every(Boolean) : a.some(Boolean); };
      var perde = function (p) { if (!p) return false; var sv = stadiDi(p).join('/');
        if (!inSt(p)) return false;
        if (W.QMDJ_STADI_FORTE && (p === r.palGiorno ? r.forzaGiorno : r.forzaOra) >= W.QMDJ_STADI_FORTE) return false;   // palazzo forte: lo stadio non basta
        if (W.QMDJ_STADI_COMB && (p === r.palGiorno ? r.forzaGiorno : r.forzaOra) > W.QMDJ_STADI_COMB - 1) return false;   // con forza combinata sopra soglia non perde
        if (smod === 'clash' || smod === 'ctpsoloclash') return clI(p);   // Edu 26/10/2026 (ZFTY): stadio negativo + clash nel palazzo
        if (smod === 'tutti' || smod === 'ctp') return true;
        var okc = stadiDi(p).indexOf(10) >= 0 || clI(p); if (smod === 'ctpclash') return okc; return okc && !aiutato(p); };
      var combo = W.QMDJ_STADI_NO_COMB && /bloccat/.test(r.motivo || '');
      var stA = !combo && (smod === 'tutti' || smod === 'clash') && perde(r.palGiorno), stB = !combo && perde(r.palOra);
      if (stB && !stA) { r.segue = true; r.motivo += ' · controparte nello stadio ' + stadiDi(r.palOra).join('/') + ': segue'; }
      else if (stA && !stB) { r.segue = false; r.motivo += ' · trend nello stadio ' + stadiDi(r.palGiorno).join('/') + ': non segue'; }
    }
    // Il palazzo vivo vince (Edu 28/10/2026, USDCAD 14/08): con un trigono vivo (QMDJ_TRIGONO_VIVO 'vivo' | 'nascita') -- e, se vuoto, in
    // stagione (旺相不空, QMDJ_TIMELY_PIENO) -- il palazzo vince anche contro 庚, flusso e altre regole. QMDJ_VIVO_FORTE: forza minima (0).
    var tvm = W.QMDJ_TRIGONO_VIVO || 'off';
    if (tvm !== 'off' && r.segue !== null && r.palGiorno && r.palOra && r.palGiorno !== r.palOra) {
      var fmin = W.QMDJ_VIVO_FORTE || 0, mbv2 = c.mese[1];
      var fz2 = function (p) { return tempo(PEL[p], BEL[mbv2]) + tempo(PEL[p], SEAS[mbv2]); };
      var viv = function (p) { return trigonoVivo(c, p, tvm) && fz2(p) >= fmin && !vuoto(c, p, vuotiCarta(c)); };
      var vA = viv(r.palGiorno), vB = viv(r.palOra);
      if (vA && !vB && !r.segue) { r.segue = true; r.motivo += ' · trigono vivo nel palazzo del trend: segue'; }
      else if (vB && !vA && r.segue) { r.segue = false; r.motivo += ' · trigono vivo nel palazzo della controparte: non segue'; }
    }
    // Steli nello stesso palazzo (Edu 28/10/2026, EURJPY 18/09: "lo ZF ha 丙 che controlla 庚, e 丙 e' il Tai Sui: non lo vedo bene").
    // Lo stelo della terra che controlla quello del cielo indebolisce il palazzo, che non vince. QMDJ_STELI_INT:
    // 'terra' (terra controlla cielo) | 'tutti' (anche cielo controlla terra) | 'taisui' (solo se chi controlla e' il Tai Sui) | 'off' (default)
    // Edu 28/10/2026: "la combinazione stessa di 庚 su 丙 o viceversa e' conflittuale" -> il palazzo con 庚/丙 non vince. QMDJ_GENG_BING: 'perde' | 'off'
    // Edu 28/10 (USDJPY 30/07/2026): il Commander/ZF sopra 庚 viene prima -> se la regola del 庚 ha gia' deciso, 庚/丙 non ribalta.
    if ((W.QMDJ_GENG_BING || 'off') === 'perde' && r.segue !== null && r.palGiorno && r.palOra && r.palGiorno !== r.palOra && !(W.QMDJ_GENG_BING_DOPO !== false && /sopra 庚/.test(r.motivo || ''))) {
      var gb = function (p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH; return (t === '庚' && e === '丙') || (t === '丙' && e === '庚'); };
      var gA = gb(r.palGiorno), gB = gb(r.palOra);
      if (gA && !gB && r.segue) { r.segue = false; r.motivo += ' · 庚/丙 nel palazzo del trend: non segue'; }
      else if (gB && !gA && !r.segue) { r.segue = true; r.motivo += ' · 庚/丙 nel palazzo della controparte: segue'; }
    }
    var sim = W.QMDJ_STELI_INT || 'off';
    if (sim !== 'off' && r.segue !== null && r.palGiorno && r.palOra && r.palGiorno !== r.palOra) {
      var SEL = { '甲':'L','乙':'L','丙':'F','丁':'F','戊':'E','己':'E','庚':'M','辛':'M','壬':'W','癸':'W' }, ts0 = c.anno && c.anno[0];
      var danno = function (p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH;
        var tc = CTL[SEL[e]] === SEL[t], cc = CTL[SEL[t]] === SEL[e];
        if (sim === 'terra') return tc; if (sim === 'tutti') return tc || cc;
        if (sim === 'taisui') return (tc && e === ts0) || (cc && t === ts0); return false; };
      var dA2 = danno(r.palGiorno), dB2 = danno(r.palOra);
      if (dA2 && !dB2 && r.segue) { r.segue = false; r.motivo += ' · steli in controllo nel palazzo del trend: non segue'; }
      else if (dB2 && !dA2 && !r.segue) { r.segue = true; r.motivo += ' · steli in controllo nel palazzo della controparte: segue'; }
    }
    // Fan yin (Edu 25/10/2026, USDJPY 19/10): cielo rovesciato sulla terra (stelo del cielo = stelo della terra del palazzo opposto) -> non segue quasi mai
    var OPP = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, fy = true, k;
    for (k in OPP) if (c.palaces[k].tiH !== c.palaces[OPP[k]].diH) { fy = false; break; }
    // Edu 28/10/2026 (USDJPY 18/09): "segue perche' Wu su Kan fa da ponte" -> il ponte vince il fan yin.
    // QMDJ_FANYIN_PONTE: 'wu' (solo il ponte Wu) | 'tutti' (qualsiasi ponte) | 'off' (default)
    var fyp = W.QMDJ_FANYIN_PONTE || 'off', mpt = /ponte ([^:]*):/.exec(r.motivo || '');
    if (fy && mpt && (fyp === 'tutti' || (fyp === 'wu' && /Wu/.test(mpt[1])))) { fy = false; r.motivo += ' · fan yin superato dal ponte ' + mpt[1]; }
    // Edu 28/10/2026 (AUDUSD 01/10): "e' fan yin ma lo ZF sta con Birth, che di norma e' piu' forte di Death".
    // QMDJ_BIRTH_DEATH: 'fanyin' (solo nel fan yin) | 'fermo' (anche quando ZF e TY sono fermi: stesso elemento) | 'sempre' | 'off' (default)
    var bdm = W.QMDJ_BIRTH_DEATH || 'off';
    if (bdm !== 'off' && r.palGiorno && r.palOra) {
      var dA = c.palaces[r.palGiorno].doorName || c.palaces[r.palGiorno].door, dB = c.palaces[r.palOra].doorName || c.palaces[r.palOra].door;
      var bd = dA === 'Birth' && dB === 'Death' ? true : (dB === 'Birth' && dA === 'Death' ? false : null);
      var fermo = /fermo/.test(r.motivo || '');
      // Edu 28/10/2026 (GBPUSD 05/02): "il mese con il suo ramo sta direttamente dalla parte del TY" -> Birth non prevale se il ramo del
      // mese sta nel palazzo della parte con Death. QMDJ_BIRTH_DEATH_MESE (default on).
      var mbr = c.mese[1], mesoA = PBR[r.palGiorno].indexOf(mbr) >= 0, mesoB = PBR[r.palOra].indexOf(mbr) >= 0;
      if (W.QMDJ_BIRTH_DEATH_MESE !== false && bd !== null && ((bd && mesoB) || (!bd && mesoA))) bd = null;
      if (bd !== null && (bdm === 'sempre' || (bdm === 'fanyin' && fy) || (bdm === 'fermo' && (fy || fermo)))) {
        fy = false; r.segue = bd; r.motivo += ' · Birth piu\' forte di Death: ' + (bd ? 'segue' : 'non segue'); }
    }
    // prova (28/10): nel fan yin o con ZF/TY fermi vince il palazzo che contiene il ramo del mese. QMDJ_MESE_LATO: 'fanyin' | 'fermo' | 'off'
    var mlt = W.QMDJ_MESE_LATO || 'off';
    if (mlt !== 'off' && r.palGiorno && r.palOra && (fy || (mlt === 'fermo' && /fermo/.test(r.motivo || '')))) {
      var mb2 = c.mese[1], inA = PBR[r.palGiorno].indexOf(mb2) >= 0, inB = PBR[r.palOra].indexOf(mb2) >= 0;
      if (inA !== inB) { fy = false; r.segue = inA; r.motivo += ' · il ramo del mese sta con ' + (inA ? 'lo ZF: segue' : 'il TY: non segue'); }
    }
    if (fy && W.QMDJ_FANYIN !== false) { r.segue = false; r.fanYin = true; r.motivo += ' · fan yin: non segue'; }
    // Ora inibita (Edu 25/10/2026, USDCAD 12/10): il Commander nel palazzo opposto all'HS lo clasha E l'HS sta nel palazzo opposto al
    // ramo dell'ora -> l'ora non funziona: segue (anche sopra il fan yin). Simmetrico per il giorno -> non segue. QMDJ_INIBITA = 'on' | 'off' | 'una'.
    var inib = W.QMDJ_INIBITA || 'off';   // SPENTA di default (peggiora il 2024-26)
    if (inib !== 'off') {
      var PB = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 }, OPi = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 };
      var cmO = null; for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].deity === 'Commander') cmO = k;
      if (cmO && (W.QMDJ_CMD_GENG || 'inibita') !== 'off' && (c.palaces[cmO].tiH === '庚' || c.palaces[cmO].diH === '庚')) cmO = null;   // Commander con 庚: non inibisce
      var inibito = function (p, ramo) { if (!p || !OPi[p]) return false; var a1 = cmO === OPi[p], a2 = OPi[PB[ramo]] === p;
        return inib === 'una' ? (a1 || a2) : (a1 && a2); };
      var ia = inibito(r.palGiorno, c.giorno[1]), ib = inibito(r.palOra, c.pilastro[1]);
      if (ib && !ia) { r.segue = true; r.motivo += ' · ora inibita (Commander opposto + ora opposta al suo ramo): segue'; }
      else if (ia && !ib) { r.segue = false; r.motivo += ' · giorno inibito (Commander opposto + giorno opposto al suo ramo): non segue'; }
    }
    // Edu 29/10/2026 (AUDUSD 10/09/2026): "non segue perche' il TY genera Birth con lo ZS che controlla un Li untimely"
    // (prova: l'ora 丙午 clasha Li da Kan e il suo stesso ramo). Il palazzo di Birth/ZS generato da una parte e che controlla l'altra,
    // untimely nel mese (囚/死), decide. Simmetrico per lo ZF. QMDJ_TY_BIRTH: 'zfty' | 'tutti' | 'off'; QMDJ_TY_BIRTH_PORTA:
    // 'birthzs' (Birth che e' lo ZS, default) | 'birth' | 'zs' | 'uno' (Birth o ZS).
    var tbm = W.QMDJ_TY_BIRTH || 'off';
    if ((tbm === 'tutti' || (tbm === 'zfty' && c._sis === 'zfty')) && r.palGiorno && r.palOra && r.palGiorno !== r.palOra) {
      var tbp = W.QMDJ_TY_BIRTH_PORTA || 'birthzs', mbb = c.mese[1];
      var agente = function (p) { var d = c.palaces[p], bi = (d.doorName || d.door) === 'Birth', zz = !!d.zhiShi;
        var an = d.tiH === c.anno[0] || d.diH === c.anno[0], vw = (d.doorName || d.door) === 'View';
        // Edu 29/10/2026 (USDJPY 22/10/2026): "non segue perche' View con ZS e Anno controlla lo ZF"
        if (tbp === 'zsanno') return zz && (bi || an); if (tbp === 'zsanno2') return zz && (bi || (vw && an)); if (tbp === 'zsbv') return zz && (bi || vw);
        return tbp === 'birth' ? bi : tbp === 'zs' ? zz : tbp === 'uno' ? (bi || zz) : (bi && zz); };
      var untm = function (p) { return tempo(PEL[p], BEL[mbb]) <= 1; };
      var gen = function (a, x) { return a === x || GEN[PEL[a]] === PEL[x]; };
      var tbf = W.QMDJ_TY_BIRTH_FORTE || 0;   // forza minima (mese) del palazzo di Birth/ZS
      for (var q6 = 1; q6 <= 9; q6++) { if (q6 === 5 || !agente(q6) || tempo(PEL[q6], BEL[mbb]) < tbf) continue;
        var vsZ = gen(r.palOra, q6) && CTL[PEL[q6]] === PEL[r.palGiorno] && untm(r.palGiorno);
        var vsT = gen(r.palGiorno, q6) && CTL[PEL[q6]] === PEL[r.palOra] && untm(r.palOra);
        if (vsZ && !vsT) { r.segue = false; r.motivo += ' · la controparte genera lo ZS (con Birth, o View e lo stelo dell\'anno) che controlla lo ZF untimely: non segue'; break; }
        if (vsT && !vsZ) { r.segue = true; r.motivo += ' · lo ZF genera lo ZS (con Birth, o View e lo stelo dell\'anno) che controlla la controparte untimely: segue'; break; } }
    }
    // Edu 29/10/2026 (USDJPY 24/09/2026): l'OUTPUT del controllato (l'elemento che il controllato genera, che controlla sempre chi lo
    // controllava), quando e' timely nel mese (旺/相) e non vuoto, fa ricircolare il qi verso chi controlla: il controllo tiene
    // ("al contrario e' il ponte"). Misura (ZF controlla TY): 62,5% e 61,5% contro 51,9% e 53,6% con l'Output untimely.
    // QMDJ_OUTPUT: 'zfty' | 'tutti' | 'off'; QMDJ_OUTPUT_MODO: 'zf' (solo lo ZF che controlla -> segue) | 'simm' (anche TY -> non segue).
    var opm = W.QMDJ_OUTPUT || 'off', fty;
    if ((opm === 'tutti' || (opm === 'zfty' && c._sis === 'zfty')) && r.palGiorno && r.palOra && r.palGiorno !== r.palOra && PEL[r.palGiorno] && PEL[r.palOra]) {
      var eG = PEL[r.palGiorno], eO = PEL[r.palOra], chi = CTL[eG] === eO ? 'zf' : CTL[eO] === eG ? 'ty' : null, omo = W.QMDJ_OUTPUT_MODO || 'fermo';
      var vale = chi === 'zf' ? (r.segue === true) : chi === 'ty' && W.QMDJ_OUTPUT_SIMM ? (r.segue === false) : false;
      if (vale) {
        var eOut = GEN[chi === 'zf' ? eO : eG], vuO = vuotiCarta(c), okO = false;
        if (tempo(eOut, BEL[c.mese[1]]) >= 3) for (var q7 = 1; q7 <= 9; q7++) if (q7 !== 5 && PEL[q7] === eOut && !vuoto(c, q7, vuO)) okO = true;
        if (okO) r.motivo += ' · l\'Output del controllato e\' timely e ritorna a chi controlla: il controllo tiene';
        else if (omo === 'fermo' && chi === 'zf' && (fty = tyDebole(c, r.palGiorno, r.palOra)).length >= (W.QMDJ_TY_SOMMA_MIN || 3) && (W.QMDJ_TY_SOMMA || 'zfty') !== 'off' && c._sis === 'zfty') {
          r.tySomma = fty; r.motivo += ' · l\'Output del controllato non e\' timely, ma il TY e\' indebolito (' + fty.join(' + ') + '): vince lo ZF, segue'; }
        else if (omo === 'fermo') { r.segue = null; r.motivo += ' · l\'Output del controllato non e\' timely: il controllo non si chiude, fermo'; }
        else { r.segue = !r.segue; r.motivo += ' · l\'Output del controllato non e\' timely: il controllo non tiene, ' + (r.segue ? 'segue' : 'non segue'); }
      }
    }
    // Edu 13/11/2026 (EURUSD 05/06/2026): "Lo ZF e lo ZS hanno sempre un rapporto preferenziale. Se poi lo ZS che e' il secondo in grado
    // genera lo ZF che ha il grado piu' alto, abbiamo la situazione ideale" -> lo ZS che genera lo ZF: segue, e il clash di View non ribalta.
    // Dottrina. QMDJ_ZS_GENERA_ZF: 'zfty' (default) | 'tutti' | 'off'
    var zgz = W.QMDJ_ZS_GENERA_ZF || 'zfty';
    if (zgz === 'tutti' || zgz === c._sis) {
      var zgq = null, zgc = null;
      for (var q9 = 1; q9 <= 9; q9++) if (q9 !== 5) { if (c.palaces[q9].zhiShi) zgq = q9; if (c.palaces[q9].deity === 'Commander') zgc = q9; }
      // Edu 13/11/2026: "lo ZS per aiutare bene lo ZF deve stare in buona salute, non avere clash interni, essere in un palazzo timely
      // o che ospiti il ramo del mese o del giorno". Buona salute = non vuoto. Ramo ospitato: i rami del palazzo e quelli dei 六仪 dei suoi steli.
      var zsSano = function (q) { var d = c.palaces[q], CLz = { 甲:'庚', 庚:'甲', 乙:'辛', 辛:'乙', 丙:'壬', 壬:'丙', 丁:'癸', 癸:'丁' },
          YIz = { 戊:'子', 己:'戌', 庚:'申', 辛:'午', 壬:'辰', 癸:'寅' }, BRz = '子丑寅卯辰巳午未申酉戌亥',
          PBz = { 1:'子', 8:'丑寅', 3:'卯', 4:'辰巳', 9:'午', 2:'未申', 7:'酉', 6:'戌亥' };
        if (vuoto(c, q, vuotiCarta(c))) return false;
        var cielo = [d.tiH, d.ti2H].filter(Boolean), terra = [d.diH, d.di2H].filter(Boolean), tutti = cielo.concat(terra);
        var cl = function (a, b) { return CLz[a] === b || (YIz[a] && YIz[b] && Math.abs(BRz.indexOf(YIz[a]) - BRz.indexOf(YIz[b])) === 6); };
        for (var i = 0; i < cielo.length; i++) { for (var j = 0; j < terra.length; j++) if (cl(cielo[i], terra[j])) return false;
          for (var k = i + 1; k < cielo.length; k++) if (cl(cielo[i], cielo[k])) return false; }
        // Edu 13/11/2026 (EURJPY 23/06/2022): "丁 su Gen stava in tomba" -> uno stelo del cielo dello ZS in tomba (墓) nel palazzo: non in salute
        var TOMBz = { 甲:'未', 乙:'戌', 丙:'戌', 丁:'丑', 戊:'戌', 己:'丑', 庚:'丑', 辛:'辰', 壬:'辰', 癸:'未' };
        if (W.QMDJ_ZS_TOMBA !== false) for (var t9 = 0; t9 < cielo.length; t9++) if (TOMBz[cielo[t9]] && PBz[q].indexOf(TOMBz[cielo[t9]]) >= 0) return false;
        if (tempo(PEL[q], BEL[c.mese[1]]) >= 3) return true;
        var rami = PBz[q]; tutti.forEach(function (st) { if (YIz[st]) rami += YIz[st]; });
        // Prova 13/11 (EURJPY 25/09/2026): QMDJ_ZS_RAMO 'tutti' (default) | 'novuoto' (il ramo ospitato non vale se vuoto) | 'nocontrolla' (non vale se controlla il palazzo)
        var zr = W.QMDJ_ZS_RAMO || 'tutti', vzr = vuotiCarta(c), okR = function (b) { if (rami.indexOf(b) < 0) return false;
          if ((zr === 'novuoto' || zr === 'entrambi') && vzr.indexOf(b) >= 0) return false;
          if ((zr === 'nocontrolla' || zr === 'entrambi') && CTL[BEL[b]] === PEL[q]) return false; return true; };
        return okR(c.mese[1]) || okR(c.giorno[1]); };
      if (zgq && zgc && zgq !== zgc && GEN[PEL[zgq]] === PEL[zgc] && r.segue !== true && (W.QMDJ_ZS_SANO === false || zsSano(zgq))
          // Edu 13/11/2026 (EURJPY 04/03/2025): "Non importa che lo ZS alimenta lo ZF se questo continua a generare il TY"
          && !(W.QMDJ_ZS_ZFGENTY !== false && r.palOra && GEN[PEL[zgc]] === PEL[r.palOra])
          // Prova 13/11 (USDJPY 03/01/2024): lo ZF vuoto non riceve l'aiuto dello ZS. QMDJ_ZS_ZFVUOTO=true accende
          && !(W.QMDJ_ZS_ZFVUOTO === true && vuoto(c, zgc, vuotiCarta(c)))
          // Prova 13/11 (Edu, EURJPY 25/09/2026): "il TY ha un clash interno ... anche se TY genera ZF non puo' seguire". QMDJ_TY_CLASH 'gen' (default: ovunque nello ZFTY) | 'zs' (solo la regola dello ZS) | 'off'
          && !(((W.QMDJ_TY_CLASH || 'gen') === 'zs' || (W.QMDJ_TY_CLASH || 'gen') === 'gen') && r.palOra && clashInterno(c, r.palOra))) { r.segue = true; r.motivo += ' · lo ZS in salute genera lo ZF (situazione ideale): segue'; }
    }
    if ((W.QMDJ_TY_CLASH || 'gen') === 'gen' && c._sis === 'zfty' && r.segue === true && r.palOra && r.palGiorno && GEN[PEL[r.palOra]] === PEL[r.palGiorno] && clashInterno(c, r.palOra)) { r.segue = false; r.motivo += ' · il TY genera lo ZF ma ha un clash interno: non segue'; }
    // Prova 13/11 (Edu, EURJPY 25/09/2026): "lo ZF sta sopra Xin (il drago verde si rompe le gambe)": 辛 nella terra del palazzo dello ZF.
    // QMDJ_ZF_XIN: 'off' (default) | 'segue' (un segue diventa non segue) | 'fermo' (un segue diventa fermo)
    var zfx = W.QMDJ_ZF_XIN || 'off';
    if (zfx !== 'off' && c._sis === 'zfty' && r.segue === true) { var zxq = null; for (var qx = 1; qx <= 9; qx++) if (qx !== 5 && c.palaces[qx].deity === 'Commander') zxq = qx;
      if (zxq && (c.palaces[zxq].diH === '辛' || c.palaces[zxq].di2H === '辛')) { r.segue = zfx === 'fermo' ? null : false; r.motivo += ' · lo ZF sopra 辛 (il drago si rompe le gambe): ' + (zfx === 'fermo' ? 'fermo' : 'non segue'); } }
    // Edu 29/10/2026 (NZDUSD 28/10/2026): 青龍逃走, 乙 nel cielo sopra 辛 sul di pan: il drago fugge, il trend scappa.
    // QMDJ_QINGLONG: 'off' | 'dshs' | 'zfty' | 'tutti'. ATTORE: 'ds' (palazzo dello stelo del giorno 乙) | 'giorno' (palazzo del trend del metodo).
    // MODO: 'contro' (segue/fermo -> non segue) | 'segue' (solo un segue diventa non segue) | 'fermo' (un segue diventa fermo). SIMM: anche per l'ora.
    var qlm = W.QMDJ_QINGLONG || 'off';
    if (qlm === 'tutti' || qlm === c._sis) {
      var qa = W.QMDJ_QINGLONG_ATTORE || 'ds', qmo = W.QMDJ_QINGLONG_MODO || 'segue', qpg = null, qpo = null;
      if (qa === 'ds') { for (var q8 = 1; q8 <= 9; q8++) if (q8 !== 5 && c.palaces[q8].tiH === c.giorno[0]) qpg = q8; }
      else qpg = r.palGiorno;
      qpo = r.palOra;
      var qlG = qpg && c.palaces[qpg].tiH === '乙' && c.palaces[qpg].diH === '辛';
      var qlO = W.QMDJ_QINGLONG_SIMM && qpo && c.palaces[qpo].tiH === '乙' && c.palaces[qpo].diH === '辛';
      if (qlG && !qlO) {
        if (qmo === 'contro' && r.segue !== false) { r.segue = false; r.motivo += ' · 青龍逃走 (乙 sopra 辛) sul trend: il drago fugge, non segue'; }
        else if (qmo === 'segue' && r.segue === true) { r.segue = false; r.motivo += ' · 青龍逃走 (乙 sopra 辛) sul trend: il drago fugge, non segue'; }
        else if (qmo === 'fermo' && r.segue === true) { r.segue = null; r.motivo += ' · 青龍逃走 (乙 sopra 辛) sul trend: fermo'; }
      } else if (qlO && !qlG && r.segue !== true && qmo !== 'fermo') { r.segue = true; r.motivo += ' · 青龍逃走 (乙 sopra 辛) sulla controparte: segue'; }
    }
    return r;
  }

  // Wu contro Birth (Edu 25/10/2026), a CONFERMA di una lettura, indipendente dal trend:
  // la porta Birth controlla il palazzo di Wu (戊 nel cielo) -> SHORT; Wu controlla Birth -> LONG.
  function wuBirth(c) {
    var w = null, b = null, p;
    for (p = 1; p <= 9; p++) if (p !== 5) { if (c.palaces[p].tiH === '戊') w = p; if ((c.palaces[p].doorName || c.palaces[p].door) === 'Birth') b = p; }
    if (!w || !b || w === b || PEL[w] === PEL[b]) return null;
    if (CTL[PEL[b]] === PEL[w]) return 'SHORT';
    if (CTL[PEL[w]] === PEL[b]) return 'LONG';
    return null;
  }
  // Lettura completa: trend 'LONG'|'SHORT' -> { dir, segue, motivo, wuBirth, conferma (true/false/null) }
  // Regole per metodo (Edu 27/10/2026: "se una regola peggiora tanto su un metodo e non su un altro, spegnila solo su quello").
  // QMDJ_PER = { dshs: { QMDJ_X: valore, ... }, zfty: { ... } }: valori applicati solo durante la lettura di quel metodo.
  // Un valore impostato a mano (globale) vince su quello del metodo. QMDJ_PER = {} per spegnere tutte le regole per metodo.
  var PER_DEFAULT = {
    dshs: { QMDJ_STADI_PESO: { 8: -1, 9: -2, 10: -3 },
            QMDJ_TIMELY_PIENO: 8, QMDJ_TRIGONO_VIVO: 'nascita',
            QMDJ_QINGLONG: 'tutti', QMDJ_QINGLONG_MODO: 'contro' },   // 29/10: 青龍逃走 sullo stelo del giorno -> non segue (NZDUSD 28/10)   // 28/10 10:54: 旺相不空 + trigono vivo anche in DsHs            // 27/10: palazzo forte bilancia lo stelo (+93 | +190)
    zfty: { QMDJ_PONTE_CLASH: true, QMDJ_CMD_AIUTO: true,            // 27/10: ponte con clash non passa il qi, Commander tiene il controllo (+568 | +675)
            QMDJ_CLASH_PIENO: 'tutti', QMDJ_PONTE_BIRTH: 'tutti', QMDJ_PONTE_BIRTH_PIENO: true,
            QMDJ_TRIGONO: 'tutti', QMDJ_FANYIN_PONTE: 'wu',   // 28/10: il ponte Wu vince il fan yin
            QMDJ_BIRTH_DEATH: 'fanyin', QMDJ_MESE_LATO: 'fermo',
            QMDJ_GENG_BING: 'perde', QMDJ_GENG_ECC: 'tre',
            QMDJ_TIMELY_PIENO: 8, QMDJ_TRIGONO_VIVO: 'nascita',
            QMDJ_TY_BIRTH: 'zfty', QMDJ_TY_BIRTH_PORTA: 'zsanno2', QMDJ_OUTPUT: 'zfty',
            QMDJ_QINGLONG: 'tutti', QMDJ_QINGLONG_MODO: 'contro', QMDJ_DS_PONTE: 'tutti' }   // 30/10: il ponte dello stelo del giorno (EURJPY 29/09)   // 29/10: 青龍逃走 sullo stelo del giorno -> non segue (NZDUSD 28/10)   // 29/10: senza l'Output timely del TY controllato il controllo dello ZF non si chiude: fermo (USDJPY 24/09)   // 29/10: il TY genera Birth/ZS che controlla lo ZF untimely (AUDUSD 10/09)   // 28/10: 旺相不空 + trigono vivo (mese nel trigono, attori non vuoti) vince   // 28/10: lo ZF su 庚 vince se generato da steli mese/anno, nel palazzo del Tai Sui e col TY debole   // 28/10: 庚/丙 conflittuale, dopo la regola del 庚 sotto lo ZF/Commander   // 28/10: Birth batte Death salvo mese contrario; il ramo del mese decide fan yin e fermi   // 27/10 12:50: trigono (六仪 + porte + stelle) in tomba nel mese = vuoto   // 27/10 11:54: clash interno = mai vuoto; Birth frena il ponte
  };
  function conPer(sis, fn) {
    var per = (W.QMDJ_PER || PER_DEFAULT)[sis] || {}, messi = [], k;
    for (k in per) if (W[k] === undefined) { W[k] = per[k]; messi.push(k); }
    try { return fn(); } finally { for (var i = 0; i < messi.length; i++) delete W[messi[i]]; }
  }
  // LETTURA RAGIONATA (Edu 28/10/2026: "Lio non scorre un elenco di regole, ragiona e giunge a conclusioni: fai lo stesso nel qimen").
  // Gli argomenti sono le regole che scattano sulla carta, ciascuna col suo verso (segue / non segue): la relazione di base e poi
  // ogni passaggio del motivo. argomenti(g) -> [{ k: chiave, v: true|false }].
  function chiave(t) { return t.replace(/\(forza \d+\)/g, '').replace(/\s+/g, ' ').replace(/: (non )?segue$/, '').replace(/: fermo$/, '').trim(); }
  function argomenti(g) {
    var out = [], parti = (g.motivo || '').split(' · '), nb = (g.baseMotivo || '').split(' · ').length;
    for (var i = 0; i < parti.length; i++) {
      var t = parti[i], v;
      if (i < nb) { if (i === nb - 1 && g.base !== null && g.base !== undefined) out.push({ k: 'base: ' + chiave(parti.slice(0, nb).join(' · ')), v: g.base }); continue; }
      if (/non segue$/.test(t)) v = false; else if (/segue$/.test(t)) v = true;
      else if (/vince il giorno$/.test(t)) v = true; else if (/vince l'ora$/.test(t)) v = false; else continue;
      out.push({ k: chiave(t), v: v });
    }
    return out;
  }
  // PALAZZO CHE DECIDE (Edu 30/10/2026): il MDO entra nell'ora che accende il palazzo che decide la carta. Il palazzo e' quello del
  // passaggio della cascata che ha dato il verdetto finale (l'ultimo argomento col verso del verdetto; se nessuno, la relazione di base).
  // decide(c, g) -> { pal, passo }. Base: controllo -> chi vince; generazione -> chi genera.
  function decide(c, g) {
    if (!g || g.segue === null || g.segue === undefined || !g.palGiorno || !g.palOra) return { pal: null, passo: null };
    var A = g.palGiorno, B = g.palOra, parti = (g.motivo || '').split(' · '), nb = (g.baseMotivo || '').split(' · ').length, passo = null;
    var verso = function (t) { return /non segue$|vince l'ora$|ribaltato$/.test(t) ? false : /segue$|vince il giorno$|tiene$/.test(t) ? true : null; };
    for (var i = parti.length - 1; i >= nb; i--) { var v = verso(parti[i]); if (/ribaltato$/.test(parti[i]) || v === g.segue) { passo = parti[i]; break; } }
    var trova = function (f) { for (var k = 1; k <= 9; k++) if (k !== 5 && f(c.palaces[k])) return k; return null; };
    var porta = function (n) { return trova(function (d) { return (d.doorName || d.door) === n; }); };
    var zs = trova(function (d) { return d.zhiShi; }), cmd = trova(function (d) { return d.deity === 'Commander'; });
    var ramo = function (b) { for (var k in PBR) if (PBR[k].indexOf(b) >= 0) return +k; return null; };
    if (!passo) {   // relazione di base
      var x = PEL[A], y = PEL[B], bm = g.baseMotivo || '';
      if (/genera/.test(bm)) return { pal: GEN[x] === y ? A : B, passo: bm };
      return { pal: g.base === null ? null : (g.base ? A : B), passo: bm };
    }
    var p = null;
    if (/^ponte /.test(passo)) { var n = passo.slice(6).split(':')[0].split(' + ')[0];
      p = n === 'Commander' ? cmd : n === 'Zhi Shi' ? zs : n === 'Wu' ? trova(function (d) { return d.tiH === '戊'; }) : n === 'stelo del mese' ? trova(function (d) { return d.tiH === c.mese[0]; }) : n === 'stelo del giorno' ? trova(function (d) { return d.tiH === c.giorno[0]; }) : porta(n); }
    else if (/青龍逃走/.test(passo)) p = trova(function (d) { return d.tiH === '乙' && d.diH === '辛'; });
    else if (/Commander opposto|Tai Sui eccita/.test(passo)) p = cmd;
    else if (/genera lo ZS/.test(passo)) p = zs;
    else if (/Tai Sui timely/.test(passo)) p = (W.QMDJ_TAISUI_DOVE || 'stelo') === 'ramo' ? ramo(c.anno[1]) : palOf(c, stemOf(c.anno));
    else if (/^View |flusso|genera View/.test(passo)) p = porta('View');
    else if (/Birth piu' forte/.test(passo)) p = porta('Birth');
    else if (/ramo del mese/.test(passo)) p = ramo(c.mese[1]);
    else if (/fan yin superato dal ponte/.test(passo)) p = /Wu/.test(passo) ? trova(function (d) { return d.tiH === '戊'; }) : null;
    else if (/Output del controllato/.test(passo)) { var eo = GEN[g.segue ? PEL[B] : PEL[A]]; p = null;
      for (var q = 1; q <= 9; q++) if (q !== 5 && PEL[q] === eo) { p = q; break; } }
    else if (/controparte|(^|[ '])ora( |:)/.test(passo)) p = B;
    else if (/giorno|trend/.test(passo)) p = A;
    else p = g.segue ? A : B;   // fan yin e altri: chi vince
    return { pal: p, passo: passo };
  }
  function letturaBase(c, trend, sis) {
    if (c) c._sis = sis || 'dshs';
    var g = conPer(c ? c._sis : 'dshs', function () { return giornoOra(c); }); if (!g) return null;
    // Edu 18/11/2026 (NZDUSD 28/10): "Quando ZF e TY sono paralleli e' difficile leggere la carta, in questo caso usiamo DS e HS."
    // Nello ZFTY, se ZF e TY hanno lo stesso elemento si legge col DsHs. QMDJ_ZFTY_PARALLELI: 'elemento' (default) | 'palazzo' | 'off'
    var zpm = W.QMDJ_ZFTY_PARALLELI || 'elemento';
    if (c._sis === 'zfty' && zpm !== 'off' && g.palGiorno && g.palOra && (zpm === 'elemento' ? PEL[g.palGiorno] === PEL[g.palOra] : g.palGiorno === g.palOra)) {
      // Edu 24/11/2026 (USDCAD 23/11/2026): "Quando ZF e TY sono paralleli vince il palazzo piu' timely. In inverno Gen e' piu' timely di Kun".
      // "La regola della stagione vale solo su Gen e Kun perche' sono due terre in posizione opposta e quindi solo in estate/inverno".
      // ZF e TY uno in Gen e l'altro in Kun: d'inverno (mese 亥子丑) vince Gen, d'estate (mese 巳午未) vince Kun. Vince lo ZF -> segue;
      // vince il TY -> non segue. In primavera e autunno, e per le altre coppie, si legge col DsHs come prima (Edu 18/11).
      // QMDJ_PAR_TIMELY: 'zfty' (default) | 'off'.
      if ((W.QMDJ_PAR_TIMELY || 'zfty') === 'zfty' && ((g.palGiorno === 8 && g.palOra === 2) || (g.palGiorno === 2 && g.palOra === 8))) {
        var stg = SEAS[c.mese[1]], vinceP = stg === 'W' ? 8 : stg === 'F' ? 2 : null;
        // S95 (Edu 03/12/2026, EURJPY 20/11/2023, 120 contro): "In tale situazione di assoluta parita' vince il Dun. Il doppio Gui di mese e anno
        // su Li sta nello Yin Dun in cui si trova il TY, mentre giorno e ora sono equalmente distribuiti". Parita' assoluta (traduzione mia): ZF e
        // TY paralleli in Gen/Kun e TUTTI E DUE vuoti (coi vuoti del giorno o dell'ora della carta). Allora si contano gli steli di anno, mese,
        // giorno e ora (cielo) nelle due meta': Yang Dun (Kan Gen Zhen Xun) e Yin Dun (Li Kun Dui Qian). Vince chi ha piu' data nel suo Dun.
        // QMDJ_PAR_DUN=false spegne.
        if (W.QMDJ_PAR_DUN !== false && vinceP) { var vz2 = function (q) { try { return vuoto(c, q, vuotiDi(c.giorno)) || vuoto(c, q, vuotiCarta(c)); } catch (e) { return false; } };
          // Condizione della parita' (correzione di Edu, 03/12/2026): il palazzo favorito dalla stagione disperde il Qi attivo piu' dell'altro
          // (clash cielo-terra + clash nel tian pan): il vantaggio della stagione si annulla. QMDJ_PAR_DUN_COND='vuoti' rimette la mia prima
          // traduzione (tutti e due vuoti).
          var altroP = vinceP === 8 ? 2 : 8, parita = W.QMDJ_PAR_DUN_COND === 'vuoti' ? (vz2(8) && vz2(2)) : disperdeQi(c, vinceP) > disperdeQi(c, altroP);
          if (parita) { g.parFav = vinceP; var SEZd = { 1:0, 8:0, 3:0, 4:0, 9:1, 2:1, 7:1, 6:1 }, nD = [0, 0];
            [c.anno, c.mese, c.giorno, c.pilastro].forEach(function (gz) { var q = gz && palOf(c, stemOf(gz)); if (q) nD[SEZd[q]]++; });
            if (nD[0] !== nD[1]) vinceP = nD[0] > nD[1] ? 8 : 2, g.parDun = true; else vinceP = null; } }
        if (vinceP) { var sgT = g.palGiorno === vinceP, dirT = sgT ? trend : (trend === 'LONG' ? 'SHORT' : 'LONG'), wbT = wuBirth(c);
          g.segue = sgT; g.motivo = 'ZF e TY paralleli in Gen e Kun: ' + (g.parDun ? (g.parFav === 8 ? 'Gen' : 'Kun') + ' avrebbe la stagione ma disperde il Qi attivo (clash nel palazzo e nel tian pan): parita\', vince il Dun che porta piu\' data, ' + (vinceP === 8 ? 'Yang Dun (Gen)' : 'Yin Dun (Kun)') : vinceP === 8 ? 'd\'inverno vince Gen' : 'd\'estate vince Kun') + (sgT ? ' (ZF: segue)' : ' (TY: non segue)');
          return { dir: dirT, segue: sgT, motivo: g.motivo, wuBirth: wbT, conferma: wbT ? wbT === dirT : null, giornoOra: g, argomenti: [],
                   palDecide: vinceP, passoDecide: 'paralleli Gen/Kun: stagione', paralleli: true, parTimely: true }; }
      }
      var zp = letturaBase(c, trend, 'dshs'); c._sis = 'zfty';
      if (zp) { zp.motivo = 'ZF e TY paralleli: si legge con DS e HS · ' + zp.motivo; zp.giornoOra.motivo = zp.motivo; zp.paralleli = true; }
      return zp;
    }
    var dir = g.segue === null ? null : (g.segue ? trend : (trend === 'LONG' ? 'SHORT' : 'LONG')), wb = wuBirth(c), dc = decide(c, g);
    return { dir: dir, segue: g.segue, motivo: g.motivo, wuBirth: wb, conferma: (dir && wb) ? wb === dir : null, giornoOra: g, argomenti: argomenti(g),
             palDecide: dc.pal, passoDecide: dc.passo };
  }

  // VIEW SPINGE IN SU (Edu 20/11/2026: "Voglio integrare i risultati positivi anche se pochi nel nostro sistema" -> dentro DsHs e ZFTY).
  // Dalle prove sulle regole "Stock Market and Trading" (carta del seme, 2020-02-20 / 2026-10-16): in tre condizioni della porta View
  // il cross tende a SALIRE e un verdetto SHORT dei due sistemi sbaglia piu' di quanto azzecca (45-46% in tutti e due i periodi):
  //   1. View in Dui;  2. View nel palazzo del Tai Sui (ramo dell'anno);  3. View in un palazzo vuoto e fuori stagione
  //      (vuoti dell'ora; il ramo del mese o del giorno riempie; fuori stagione = l'elemento del palazzo non e' ne' quello del mese
  //      ne' generato dal mese).
  // In quei giorni il verdetto SHORT diventa LONG. E' un risultato di misura, non dottrina (la 3 va contro le diapositive).
  // QMDJ_VIEW_SU: 'tutti' (default) | 'dshs' | 'zfty' | 'off'.
  // Edu 22/11/2026: "Per Tai Sui nel qimen si intende lo stelo dell'anno" (gia' detto il 25/10). Palazzo del Tai Sui = dove sta nel cielo
  // lo stelo dell'anno. QMDJ_TAISUI_DOVE: 'stelo' (default dal 25/11) | 'ramo' (com'era prima: il palazzo del ramo dell'anno).
  // Edu 25/11/2026 (AUDUSD 28/10/2026): "Si', il Tai Sui e' lo stelo dell'anno nel qimen" -> default 'stelo' ovunque (View, ZF aiutato,
  // eccezione di Geng, bilancia). QMDJ_TAISUI_DOVE='ramo' solo per le prove.
  function taiSuiPal(c) { var k;
    if ((W.QMDJ_TAISUI_DOVE || 'stelo') === 'ramo') { for (k = 1; k <= 9; k++) if (k !== 5 && PBR[k].indexOf(c.anno[1]) >= 0) return k; return null; }
    return palOf(c, stemOf(c.anno)); }
  function viewSu(c) {
    var vw = null, k; for (k = 1; k <= 9; k++) if (k !== 5 && (c.palaces[k].doorName || c.palaces[k].door) === 'View') vw = k;
    if (!vw) return null;
    if (vw === 7) return 'View in Dui';
    if (vw === taiSuiPal(c)) return 'View nel palazzo del Tai Sui';
    var vu = vuotiCarta(c), br = PBR[vw], nv = 0; for (k = 0; k < br.length; k++) if (vu.indexOf(br[k]) >= 0) nv++;
    if (nv && br.indexOf(c.mese[1]) < 0 && br.indexOf(c.giorno[1]) < 0 && tempo(PEL[vw], BEL[c.mese[1]]) <= 2) return 'View vuota e fuori stagione';
    return null;
  }
  // ZF VUOTO COI VUOTI DEL GIORNO (Edu 20/11/2026, EURGBP 19/11/2026: "ZF vuoto, come fa a seguire?"; "Accendi per il giorno solo ZF").
  // Lo ZF che controlla il TY (stella di casa del palazzo dello ZF) ma sta in un palazzo tutto vuoto coi vuoti del GIORNO, non riempito
  // dal ramo del mese, non controlla: non segue. Solo per lo ZF: tutto il resto resta sui vuoti dell'ora.
  // Misura (tutti i lun-ven 2020-02-20 / 2026-10-16): in quei giorni il mercato segue il trend 45,6% (158 carte) e 45,3% (128 carte).
  // QMDJ_ZF_VUOTO_GIORNO: 'tutti' (default) | 'zfty' | 'dshs' | 'off'.
  function zfVuotoGiorno(c) {
    var HOME = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, a = null, b = null, k;
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) a = k;
    if (!a) return null;
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].star === HOME[a]) b = k;
    if (!b || CTL[PEL[a]] !== PEL[b]) return null;
    var vu = vuotiDi(c.giorno), br = PBR[a];
    for (k = 0; k < br.length; k++) if (vu.indexOf(br[k]) < 0) return null;
    if (br.indexOf(c.mese[1]) >= 0) return null;
    return 'ZF vuoto (vuoti del giorno): non controlla il TY, non segue';
  }
  function lettura0(c, trend, sis) {
    var r = letturaBase(c, trend, sis); if (!r || !c) return r;
    // ZF AIUTATO DAL TAI SUI E DAL DS (Edu 20/11/2026, USDCHF 18/11/2026: "Il commander e' generato dal Tai Sui e dal DS. Segue perche'
    // le forze che lo aiutano sono superiori"). Nello ZFTY: il palazzo dello ZF generato dal palazzo del Tai Sui (ramo dell'anno) e dal
    // palazzo del DS -> segue. Misura (lun-ven 2020-02-20 / 2026-10-16): in quei giorni il mercato segue 55,6% (266 carte) e 45,0% (169):
    // non tiene nei due periodi; acceso perche' dottrina. QMDJ_ZF_AIUTI: 'zfty' (default) | 'off'.
    if ((W.QMDJ_ZF_AIUTI || 'zfty') === 'zfty' && sis === 'zfty') {
      var zfA = null, tsA = null, dsA = palOf(c, stemOf(c.giorno)), kA;
      for (kA = 1; kA <= 9; kA++) if (kA !== 5) { if (c.palaces[kA].zhiFu) zfA = kA; }
      tsA = taiSuiPal(c);
      // Edu 20/11/2026 (GBPUSD 16/07/2026): "ZF genera il TY quindi e' giusto" che non segua -> se lo ZF genera il TY gli aiuti non contano
      // (dottrina del 13/11: "Lo ZF genera il TY, non segue per questo"). QMDJ_ZF_AIUTI_GENERA=true lo riaccende per le prove.
      var HOMEa = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, tyA = null;
      if (zfA) for (kA = 1; kA <= 9; kA++) if (kA !== 5 && c.palaces[kA].star === HOMEa[zfA]) tyA = kA;
      var genTY = W.QMDJ_ZF_AIUTI_GENERA !== true && tyA && GEN[PEL[zfA]] === PEL[tyA];
      if (!genTY && zfA && tsA && dsA && dsA !== zfA && GEN[PEL[tsA]] === PEL[zfA] && GEN[PEL[dsA]] === PEL[zfA]) {
        r.zfAiuti = true;
        if (r.segue !== true) { r.segue = true; r.dir = trend; r.zfAiutiRibalta = true;
          r.motivo = (r.motivo || '') + ' · ZF generato dal Tai Sui e dal DS: segue'; if (r.giornoOra) r.giornoOra.motivo = r.motivo;
          r.conferma = r.wuBirth ? r.wuBirth === r.dir : null; } }
    }
    var zm = W.QMDJ_ZF_VUOTO_GIORNO || 'tutti';
    if (zm !== 'off' && (zm === 'tutti' || zm === (sis || 'dshs'))) {
      var zv = zfVuotoGiorno(c);
      if (zv) { r.zfVuotoGiorno = zv;
        if (r.segue !== false) { r.segue = false; r.dir = trend === 'LONG' ? 'SHORT' : 'LONG'; r.zfVuotoRibalta = true;
          r.motivo = (r.motivo || '') + ' · ' + zv; if (r.giornoOra) r.giornoOra.motivo = r.motivo;
          r.conferma = r.wuBirth ? r.wuBirth === r.dir : null; } }
    }
    var m = W.QMDJ_VIEW_SU || 'tutti'; if (m === 'off' || (m !== 'tutti' && m !== (sis || 'dshs'))) return r;
    var v = viewSu(c); if (!v) return r;
    // Edu 24/11/2026 (AUDUSD 23/11/2026): View clashata e' debole, non spinge il cross. QMDJ_VIEW_SU_CLASH: true (default) | false.
    var vcl = W.QMDJ_VIEW_SU_CLASH !== false ? viewClashata(c) : null;
    if (vcl) { r.viewSu = v + ' (ma View e\' clashata ' + vcl.join(' e ') + ': non agisce)'; return r; }
    r.viewSu = v;
    if (r.dir === 'SHORT') {
      r.dir = 'LONG'; r.segue = (trend === 'LONG'); r.viewSuRibalta = true;
      r.motivo = (r.motivo || '') + ' · ' + v + ': il cross tende a salire, lo SHORT diventa LONG';
      if (r.giornoOra) r.giornoOra.motivo = r.motivo;
      r.conferma = r.wuBirth ? r.wuBirth === r.dir : null;
    }
    return r;
  }

  // SEGUE FORTE (misura del 22/11/2026, chiesto da Edu: "dove cade Wu, nei palazzi interni o esterni"). Solo ZFTY.
  // Wu nel cielo in un palazzo interno (Kan Gen Zhen Xun nel dun yang; Li Kun Dui Qian nel dun yin) e ZF in un palazzo esterno:
  // quando lo ZFTY dice gia' "segue", il mercato segue 55,1% (690 carte, 2020-23) e 54,9% (621 carte, 2024-26) contro il 52% dello ZFTY.
  // NON cambia il verdetto: aggiunge solo i campi wuInterno e segueForte. E' misura, non dottrina. QMDJ_WU_INTERNO: 'zfty' (default) | 'off'.
  function wuInternoZfEsterno(c) {
    if (!c || !c.palaces) return false;
    var INT = c.dun === 'yang' ? [1, 8, 3, 4] : [9, 2, 7, 6], w = null, z = null, p;
    for (p = 1; p <= 9; p++) if (p !== 5) { var d = c.palaces[p]; if (d.tiH === '戊' || d.ti2H === '戊') w = p; if (d.zhiFu) z = p; }
    return !!(w && z && INT.indexOf(w) >= 0 && INT.indexOf(z) < 0);
  }
  function lettura(c, trend, sis) {
    var r = lettura0.apply(null, arguments);
    if (r && sis === 'zfty' && (W.QMDJ_WU_INTERNO || 'zfty') === 'zfty' && wuInternoZfEsterno(c)) {
      r.wuInterno = true;
      if (r.segue === true) { r.segueForte = true; r.motivo = (r.motivo || '') + ' · Wu interno e ZF esterno: segue forte'; if (r.giornoOra) r.giornoOra.motivo = r.motivo; }
    }
    return r;
  }

  // SISTEMA UNITO (Edu 24/11/2026: "Io farei intervenire DsHs solo quando il ZFTY da' un responso incerto").
  // Parla lo ZFTY; se tace, parla il DsHs. Campo "da": 'zfty' | 'dshs' | null. Non tocca i due sistemi.
  function unitoCascata(c, trend) {
    var z = lettura(c, trend, 'zfty'); if (z && z.dir) { z.da = 'zfty'; return z; }
    var d = lettura(c, trend, 'dshs'); if (d) { d.da = d.dir ? 'dshs' : null; if (d.dir) d.motivo = 'ZFTY tace: si legge con DS e HS · ' + (d.motivo || ''); }
    return d || z;
  }
  // S79 (Edu 25/11/2026: "Perche' la bilancia non e' ancora stata calata?"; "sai che devi raccogliere i pro e i contro prima di
  // scegliere"). Il verdetto del qimen lo da' la BILANCIA: tutte le indicazioni dei due sistemi e dello stato dei palazzi, ognuna col
  // suo peso; vince il lato che pesa di piu'; alla pari il qimen resta fermo (dir null). La vecchia cascata resta nel campo "cascata".
  // Misura (qmdj_lavoro/bilancia_decide.js, 2020-23 · 2024-26): carte giuste cascata 53,9% · 52,3%, bilancia 52,7% · 51,9%:
  // costa circa un punto; accesa perche' e' il metodo dettato da Edu. QMDJ_BILANCIA_DECIDE=false: torna a decidere la cascata.
  function unito(c, trend) {
    var u = unitoCascata(c, trend);
    if (W.QMDJ_BILANCIA_DECIDE === false || !c) return u;
    var b = bilancia(c, trend); if (!b) return u;
    var r = {}, k; for (k in (u || {})) r[k] = u[k];
    var pro = b.voci.filter(function (v) { return v.dir === trend && v.peso; }), con = b.voci.filter(function (v) { return v.dir && v.dir !== trend && v.peso; });
    var el = function (l) { return l.length ? l.map(function (v) { return v.t.replace(/ -> (non )?segue$/, '') + (v.peso !== 1 ? ' (peso ' + v.peso + ')' : ''); }).join('; ') : 'niente'; };
    r.cascata = u ? (u.dir || null) : null; r.cascataDa = u ? (u.da || null) : null; r.cascataMotivo = u ? u.motivo : null;
    r.dir = b.dir; r.segue = b.segue; r.da = 'bilancia'; r.bilancia = b; r.pro = pro; r.contro = con;
    var ps = trend === 'LONG' ? b.long : b.short, pc = trend === 'LONG' ? b.short : b.long;
    r.motivo = 'Bilancia: per "segue" ' + ps + ', per "non segue" ' + pc + ' -> ' + (b.dir ? (b.segue ? 'segue' : 'non segue') : 'alla pari, fermo') + ' · PER SEGUE: ' + el(pro) + ' · PER NON SEGUE: ' + el(con);
    r.segueForte = !!(u && u.segueForte && b.segue === true);
    r.conferma = (r.dir && r.wuBirth) ? r.wuBirth === r.dir : null;
    return r;
  }

  // BILANCIA (Edu 24-25/11/2026: "spesso non c'e' un'indicazione definitiva ma tante piccole che vanno messe insieme e ognuna fa
  // pesare la bilancia da un lato"; 25/11: "anche ieri abbiamo discusso di un clash interno come fattore negativo che pesa sulla
  // decisione finale che si fa prendendo in considerazione molti aspetti, non solo uno").
  // NON cambia nessun verdetto: elenca le indicazioni della carta, ognuna col suo verso, e le somma. Tutti i pesi valgono 1
  // (QMDJ_BIL_PESI = { chiave: peso } per le prove). Le indicazioni:
  //   - gli argomenti dello ZFTY (se lo ZFTY tace, quelli del DsHs), cosi' come li scrive la lettura;
  //   - lo stato dei palazzi, valutato SEMPRE: ZF (Jia) sopra Geng (contro lo ZF); clash interno nel palazzo del TY (contro il TY);
  //     se lo ZF controlla il TY, gli altri fattori dettati il 24/11 (DS timely che clasha il ponte debole, stelo del mese di
  //     fronte al TY, prossimo Commander che genera lo ZF);
  //   - ZF tutto vuoto coi vuoti del giorno; ZF toccato dai vuoti del giorno; fan yin totale (stelle e porte) (carta 11, 25/11);
  //   - ZF generato dal Tai Sui e dal DS (20/11);
  //   - View che spinge in su (misura del 20/11) e cio' che la indebolisce: clash interno, clash contro lo stelo del mese nel
  //     di pan, palazzo debole nel mese, clash dal DS timely, dal prossimo Commander. View indebolita non spinge (peso 0).
  // bilancia(c, trend) -> { voci: [{ k, t, dir, peso }], long, short, dir, segue }
  var NOMEP = { 1:'Kan', 2:'Kun', 3:'Zhen', 4:'Xun', 6:'Qian', 7:'Dui', 8:'Gen', 9:'Li' };
  function fanYinTotale(c) {
    var OPx = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, DH = { Rest:1, Birth:8, Injury:3, Delusion:4, View:9, Death:2, Shocking:7, Open:6 },
        SH = { Grass:1, Rice:2, Aggressor:3, Assistant:4, Heart:6, Pillar:7, Official:8, Hero:9 }, st = 0, dr = 0, k;
    for (k = 1; k <= 9; k++) if (k !== 5) { var d = c.palaces[k]; if (SH[d.star] === OPx[k]) st++; if (DH[d.doorName || d.door] === OPx[k]) dr++; }
    return st >= 7 && dr >= 7; }
  // S92 (02/12/2026): le forme delle ore della carta, col loro verso (1 segue, -1 non segue), usate dalla bilancia e da oreCarta.
  var FOR_ORE = { attivaPonteZF: [1, 'ponte TY -> ZF'], autoTYcomb: [1, 'autoclash contro il TY con lo stelo combinato di fronte'], portaCombinaZFctl: [1, 'ramo portato nello ZF con stelo che si combina col Commander'], attivaCmdTYvuoto: [1, 'Commander compatto, TY vuoto'], attivaCmdTYdebole: [1, 'Commander compatto, TY debole'], sollecitaZF: [1, 'ZF timely sollecitato'],
        richiamaCmd: [1, 'stelo passivo richiama'], stimolaZF: [1, 'ZF stimolato da fronte'], colpiscePonteTY: [1, 'ponte View colpito'], autoTYgenera: [1, 'autoclash del TY che genera lo ZF'],
        attivaZFstella: [1, 'stelo dell\'ora nel cielo dello ZF e ramo dentro la sua stella: lo ZF e\' attivato'], attivaZFfronte: [1, 'ora nel palazzo di fronte allo ZF, stelo nella terra e ramo dentro la stella: attiva lo ZF'], drenaZFdata: [-1, 'ora nel palazzo della data che drena lo ZF'], autoZFspazza: [-1, 'autoclash portato sullo ZF untimely con combinazione e clash insieme: ZF spazzato via'], autopenaZF: [-1, 'autopenalita\' dello stelo dello ZF che scatta nella sua ora'], autoZFblocca: [-1, 'autoclash sullo ZF con lo stelo che blocca lo ZF e clasha lo stelo sopra di se\''], eliminaCmd: [-1, 'Commander eliminato'], clashaZFView: [-1, 'ora compatta con View clasha lo ZF'], oraNelTY: [-1, 'ora che vive nel palazzo del TY'], colpisceZFoppostoCtl: [-1, 'ramo portato di fronte allo ZF con stelo che si combina col Commander'], cmdLegatoAttivaTY: [-1, 'Commander legato, TY attivato'], attivaCmdGeneraTY: [-1, 'Commander attivo genera il TY'], attivaPonteTY: [-1, 'ponte ZF -> TY'],
        generaIntero: [-1, 'ora che genera chi e\' intero'], rafforzaZF: [1, 'ZF rafforzato col TY vuoto e penalizzato'], attaccaZF: [-1, 'ora di fronte nutrita dal TY attacca lo ZF'], bloccaZF: [-1, 'ZF bloccato da combinazione'], drenaZFauto: [-1, 'autoclash nel palazzo che lo ZF genera'], drenaZFgiornoMese: [-1, 'palazzo del mese che drena lo ZF'], portatoZF: [-1, 'ZF cede al TY'], riempieZFvuotoVota: [1, 'ora del Commander fa uscire lo ZF dal vuoto'], drenaTY: [1, 'ora che attiva il palazzo che il TY debole genera'], autoCmdControDS: [-1, 'autoclash del Commander che sta di fronte al giorno (ZF e TY paralleli)'], fuYinClashaZF: [-1, 'fu yin: lo stelo dell\'ora nel palazzo timely di fronte allo ZF debole'] };
  var TYVINCE_ORE = { attivaPonteTY: 1, colpisceZFoppostoCtl: 1, portatoZF: 1, oraNelTY: 1, cmdLegatoAttivaTY: 1, attivaCmdGeneraTY: 1, clashaZFView: 1 };
  // S92 (02/12/2026, detto a Edu: "forme troppo larghe"): tre forme cablate da Claude piu' larghe della lettura di Edu, che sui sei anni non
  // danno verso (autoclash del TY 1.211 ore, ZF sollecitato 1.063, ZF che cede 708: con il trend 47-51% nell'ora, nessuna delle condizioni
  // delle sue carte - stelo nel cielo o nella terra, tempo del TY e dello ZF nel mese, verdetto della carta - le separa). Restano indicazioni
  // in qmdj_ore.js; NON votano nella bilancia e NON vanno ai segnali delle ore finche' non le restringo con le carte. QMDJ_ORE_LARGHE=true le rimette.
  var LARGHE_ORE = { autoTYgenera: 1, sollecitaZF: 1, portatoZF: 1 };
  // S92 (Edu 02/12/2026: "Vorrei aprire le posizioni nelle ore indicate nelle carte OAP per tenerle fino alla fine"). Le ore della carta
  // una per una, con gli stessi filtri della voce "ore della carta" della bilancia: per ogni ora cinese (01-19 GMT) la somma dei versi delle
  // forme; se e' diversa da zero l'ora e' segnata, col verso del trade (trend se segue, opposto se non segue). Va ai segnali dell'EA.
  // S94 (Edu 03/12/2026, "Si"): drenaZFauto (autoclash nel palazzo che lo ZF genera, traduzione mia di EURJPY 09/12/2025) e' neutra sui sei
  // anni e il 03/12/2026 ha dato 6 ingressi su 10, contro Lio su EURJPY e contro il qimen su NZDUSD: fuori dagli ingressi delle ore finche'
  // una carta non la restringe. In bilancia resta com'era. QMDJ_ORE_INGRESSO_DRENAAUTO=true la rimette negli ingressi.
  // S98 (04/12/2026): autoTYcomb (Edu, AUDUSD 13/12/2022) in bilancia SI' (sei anni: prima 2024 -113 pip, dopo +1.155), negli ingressi delle ore
  // NO per ora: all'ora del dato USA giusta 60% (20 ore sopra 20 pip, +219), su tutte le ore 43% (127 ore, -438). QMDJ_ORE_INGRESSO_AUTOTYCOMB=true la rimette.
  var FUORI_INGRESSO = { drenaZFauto: 1, autoTYcomb: 1 };
  function oreCarta(c, trend) {
    if (!c || c.tipo !== 'oraria' || (trend !== 'LONG' && trend !== 'SHORT')) return [];
    var QOr = W.XKDGQimenOre || (typeof require !== 'undefined' ? (function () { try { return require('./qmdj_ore.js'); } catch (e) { return null; } })() : null);
    var OQ = null; try { OQ = QOr && QOr.ore ? QOr.ore(c, null) : null; } catch (e) { OQ = null; } if (!OQ) return [];
    var opp = trend === 'LONG' ? 'SHORT' : 'LONG', fyTot = W.QMDJ_BIL_ORE_FANYIN !== false && fanYinTotale(c), out = [];
    for (var h = 1; h <= 9; h++) { var o = OQ[h]; if (!o || (o.bloccataStagione && W.QMDJ_BIL_ORE_BLOCCO === true)) continue;
      var v = 0, nomi = [];
      for (var fk in FOR_ORE) if (o[fk] && !(LARGHE_ORE[fk] && W.QMDJ_ORE_LARGHE !== true) && !(FUORI_INGRESSO[fk] && !(fk === 'drenaZFauto' && W.QMDJ_ORE_INGRESSO_DRENAAUTO === true) && !(fk === 'autoTYcomb' && W.QMDJ_ORE_INGRESSO_AUTOTYCOMB === true)) && !(FOR_ORE[fk][0] < 0 && o.tyVuotoPena && TYVINCE_ORE[fk]) && !(FOR_ORE[fk][0] > 0 && o.zfVuotoGiorno && fk !== 'riempieZFvuotoVota' && fk !== 'drenaTY' && W.QMDJ_BIL_ORE_ZFVUOTO !== false) && !(FOR_ORE[fk][0] > 0 && fyTot)) { v += FOR_ORE[fk][0]; nomi.push(FOR_ORE[fk][1]); }
      if (v) out.push({ ora_gmt: 2 * h - 1, pilastro: o.pilastro, dir: v > 0 ? trend : opp, segue: v > 0, forme: nomi }); }
    return out; }

  // S95 (Edu 03/12/2026, "Ok", regola dell'EA): con un'ora segnata di verso OPPOSTO al trade del giorno si entra lo stesso alle 01 GMT
  // se lo ZF e' SOSTENUTO (seme compatto nel palazzo dello ZF E palazzo dello ZF timely: EURJPY 14/10/2026), non si apre se e' SCOPERTO
  // (seme non compatto nello ZF E palazzo untimely: EURJPY 18/09/2026). Uno solo dei due: 'misto' (non detto da Edu).
  // Timely = palazzo dello stesso elemento del mese o generato dal mese (Edu 03/12/2026).
  function sostegnoZF(c) {
    if (!c || c.tipo !== 'oraria' || !c.palaces) return null;
    var zf = null, k; for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zf = k; if (!zf) return null;
    var QO = W.XKDGQimenOre || (typeof require !== 'undefined' ? (function () { try { return require('./qmdj_ore.js'); } catch (e) { return null; } })() : null);
    var OQ = null; try { OQ = QO && QO.ore ? QO.ore(c, null) : null; } catch (e) { OQ = null; }
    var o = OQ ? OQ['子丑寅卯辰巳午未申酉戌亥'.indexOf(c.pilastro[1])] : null;
    var seme = !!(o && o.completoZF), timely = tempo(PEL[zf], BEL[c.mese[1]]) >= 3;
    return { seme: seme, timely: timely, stato: seme && timely ? 'sostenuto' : (!seme && !timely ? 'scoperto' : 'misto') }; }

  function bilancia(c, trend) {
    if (!c || !c.palaces || (trend !== 'LONG' && trend !== 'SHORT')) return null;
    var opp = trend === 'LONG' ? 'SHORT' : 'LONG', voci = [], P = W.QMDJ_BIL_PESI || {}, k;
    var metti = function (ch, testo, dir, pesoBase) { var w = P[ch] === undefined ? (pesoBase === undefined ? 1 : pesoBase) : P[ch]; voci.push({ k: ch, t: testo, dir: dir, peso: w }); };
    var seg = function (v) { return v ? trend : opp; };
    var zb = letturaBase(c, trend, 'zfty'), zf = null, ty = null, HOME = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' };
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zf = k;
    if (zf) for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].star === HOME[zf]) ty = k;
    // 1. gli argomenti della lettura. S79 (Edu 25/11/2026: "Perche' la bilancia non e' ancora stata calata?"): si pesano SEMPRE
    // gli argomenti di tutti e due i sistemi (ZFTY e DsHs), non solo quelli del sistema che parla. Lo stesso argomento conta una volta.
    // Il fan yin non entra da qui: ha la sua voce piu' sotto (totale / solo stelle e steli). QMDJ_BIL_DUE=false: come prima (un solo sistema).
    var args = [], visti = {}, due = W.QMDJ_BIL_DUE !== false;
    var prendi = function (fonte, lista) { for (var i = 0; i < lista.length; i++) { var a = lista[i];
      if (due && /fan yin(?! superato)/.test(a.k)) continue;
      // S95 (Edu 03/12/2026): nello ZFTY i due contendenti sono ZF e TY: il testo non deve dire "giorno" e "ora" (parole del DsHs).
      var kk = (fonte === 'ZFTY' && W.QMDJ_BIL_NOMI_ZFTY !== false) ? String(a.k).replace(/l'ora controlla il giorno/g, 'il TY controlla lo ZF').replace(/il giorno controlla l'ora/g, 'lo ZF controlla il TY').replace(/l'ora genera il giorno/g, 'il TY genera lo ZF').replace(/il giorno genera l'ora/g, 'lo ZF genera il TY').replace(/vince il giorno/g, 'vince lo ZF').replace(/vince l'ora/g, 'vince il TY') : a.k;
      var id = a.k + '|' + a.v; if (visti[id]) continue; visti[id] = 1; args.push({ k: kk, v: a.v, f: fonte }); } };
    var conTiene = function (r) { var l = (r && r.argomenti || []).slice(), gm = r && r.giornoOra, mot = (gm && gm.motivo) || (r && r.motivo) || '';
      mot.split(' · ').forEach(function (t) { if (/il controllo tiene$/.test(t)) l.push({ k: t, v: true }); }); return l; };
    if (zb && zb.parTimely) prendi('ZFTY', [{ k: zb.motivo, v: zb.segue }]);
    else if (zb && !zb.paralleli && (due || zb.dir)) prendi('ZFTY', conTiene(zb));
    // S79 (USDCHF 12/10/2023): se DS sta nel palazzo dello ZF e HS in quello del TY, il DsHs guarda gli stessi due palazzi dello ZFTY:
    // e' la stessa relazione, si conta una volta sola (quella dello ZFTY, che conosce i suoi ponti).
    var HOMEb = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, zfB = null, tyB = null, kb;
    for (kb = 1; kb <= 9; kb++) if (kb !== 5 && c.palaces[kb].zhiFu) zfB = kb;
    if (zfB) for (kb = 1; kb <= 9; kb++) if (kb !== 5 && c.palaces[kb].star === HOMEb[zfB]) tyB = kb;
    var stessi = due && zfB && tyB && zfB !== tyB && zb && zb.dir && !zb.paralleli && palOf(c, stemOf(c.giorno)) === zfB && palOf(c, stemOf(c.pilastro)) === tyB;
    // S91 (Edu 02/12/2026, ripetuto: "si usa SOLO quando ZFTY sono sullo stesso palazzo o su palazzi dello stesso elemento e non si riesce a
    // decidere"; gia' 18/11 e 24/11). Il DsHs entra nella bilancia SOLO con ZF e TY paralleli o con lo ZFTY muto. L'uso "sempre tutti e due" di S79
    // era una lettura sbagliata di Claude: QMDJ_BIL_DSHS_SEMPRE=true lo rimette, solo per le prove.
    var dshsSempre = W.QMDJ_BIL_DSHS_SEMPRE === true;
    // S91 (Edu 02/12/2026): "Non volevo che togliessi DsHs quando ZFTY sono paralleli" -> il DsHs resta SOLO coi paralleli / ZFTY muto.
    // QMDJ_BIL_DSHS='off' lo toglie del tutto (solo prove); QMDJ_BIL_DSHS_SEMPRE=true l'uso su tutte le carte (solo prove).
    var dshsBil = W.QMDJ_BIL_DSHS !== 'off' || dshsSempre;
    if (dshsBil && !stessi && ((dshsSempre && due) || !zb || zb.paralleli || !zb.dir)) { var db = letturaBase(c, trend, 'dshs'); c._sis = 'zfty';
      if (db && !(zb && zb.parTimely && !due)) prendi(zb && zb.paralleli ? 'DsHs (ZF e TY paralleli)' : 'DsHs', conTiene(db)); }
    for (k = 0; k < args.length; k++) metti('arg: ' + args[k].k.replace(/^base: /, 'base '), args[k].f + ': ' + args[k].k.replace(/^base: /, '') + ' -> ' + (args[k].v ? 'segue' : 'non segue'), seg(args[k].v));
    // Edu 28/11/2026 (GBPUSD 27/11/2026, trend SHORT, sceso; la bilancia diceva LONG 2 a 1 e ha sbagliato): "quello che conta di piu'
    // e' View in quanto Zhi Shi che clasha la HS, clash che si e' attivato proprio all'ora Gui". Quando la porta View e' lo Zhi Shi e
    // il suo palazzo sta di fronte al palazzo dell'HS, la voce "View clasha la controparte" pesa QMDJ_BIL_VIEW_ZS_PESO (3: il peso e'
    // di Claude, Edu ha detto solo "conta di piu'"). QMDJ_BIL_VIEW_ZS=false: come prima.
    if (W.QMDJ_BIL_VIEW_ZS !== false) { var OPz = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, vz = null, kz;
      for (kz = 1; kz <= 9; kz++) if (kz !== 5 && (c.palaces[kz].doorName || c.palaces[kz].door) === 'View') vz = kz;
      if (vz && c.palaces[vz].zhiShi && OPz[vz] === palOf(c, stemOf(c.pilastro)))
        for (kz = 0; kz < voci.length; kz++) if (/View clasha la controparte/.test(voci[kz].t) && voci[kz].peso) {
          voci[kz].peso = W.QMDJ_BIL_VIEW_ZS_PESO || 3; voci[kz].t += ' — View e\' lo Zhi Shi e clasha l\'HS: conta di piu\''; } }
    // 2. lo stato dei palazzi di ZF e TY
    if (zf && ty && zf !== ty) {
      // Edu 25/11/2026: "Lo ZF sarebbe Jia quindi l'unico clash serio avviene se sta sopra Geng" -> per lo ZF conta solo Geng
      // nel di pan del suo palazzo; gli altri clash interni del palazzo non pesano sullo ZF.
      // Edu 26/11/2026 (carta 18, USDCAD 25/11/2026: ZF in Kun controlla il TY in Kan, View legata, eppure NON ha seguito): "Mi sono
      // dimenticato di vedere lo ZF sopra Xin che cambia tutto". Xin nel di pan del palazzo dello ZF (anche lo stelo venuto dal centro)
      // -> lo ZF e' indebolito: non segue. Corregge il "solo Geng" del 25/11: per lo ZF contano Geng e Xin.
      // QMDJ_BIL_XIN: 'annulla' (default: un punto per "non segue" e i voti "lo ZF controlla il TY" non pesano) | 'peso1' | 'peso3' | 'off'.
      var debDir = (W.QMDJ_BIL_ZFDEB === 'relazione' && ty && GEN[PEL[zf]] === PEL[ty]) ? trend : opp;   // prova di Claude, spenta
      var xinM = W.QMDJ_BIL_XIN || 'annulla';
      if (xinM !== 'off' && (c.palaces[zf].diH === '辛' || c.palaces[zf].di2H === '辛')) metti('ZF sopra Xin', 'lo ZF (Jia) in ' + NOMEP[zf] + ' sta sopra Xin: lo ZF e\' indebolito ', debDir, xinM === 'peso3' ? 3 : 1);
      // Edu 26/11/2026 (carta 18, USDCAD 25/11/2026): "Ma insomma, non riesci a collezionare? Injury in Kun sta pure in tomba e Gui
      // (Jia Yin Gui) clasha il palazzo. Lo ZF non ha l'energia per proseguire il trend." Tavole dettate: PORTE IN TOMBA: Rest in Xun;
      // Injury e Delusion in Kun; View in Qian; Open e Shocking in Gen. STELO DEL COMMANDER CHE CLASHA IL PALAZZO: Jia Yin Gui in Kun;
      // Jia Shen Geng in Gen; Jia Zi Wu in Li; Jia Xu Ji in Xun; Jia Chen Ren in Qian. "Non vuole dire che con questi qua lo ZF va sempre
      // male ma solo che vanno tenuti in considerazione nei punteggi": due voci, peso 1 ciascuna, contro lo ZF (non segue).
      // QMDJ_BIL_ZFPAL=false le spegne. Jia Zi Wu in Li e Jia Wu Xin in Kan confermati da Edu il 26/11 (QMDJ_BIL_ZFCLASH_XIN=false toglie il secondo).
      if (W.QMDJ_BIL_ZFPAL !== false) { var TOMBAP = { Rest: 4, Injury: 2, Delusion: 2, View: 6, Open: 8, Shocking: 8 }, CLP = { '癸': 2, '庚': 8, '戊': 9, '己': 4, '壬': 6, '辛': 1 },
          CMDH = { Wu: '戊', Ji: '己', Geng: '庚', Xin: '辛', Ren: '壬', Gui: '癸' }, xzp = c.palaces[zf], dnZ = xzp.doorName || xzp.door, cmh = CMDH[xzp.cmdStem] || xzp.tiH;
        if (W.QMDJ_BIL_ZFCLASH_XIN === false) delete CLP['辛'];   // Edu 26/11/2026: "Giusto Jia Zi Wu in Li, Zi contro Wu. Jia Wu Xin in Kan pure, aggiungi entrambi"
        // Edu 02/12/2026 (EURJPY 09/12/2025, Injury in Kun nel mese Zi): "Injury non puo' stare in tomba quando il Legno e' forte". La porta di
        // legno (Injury, Delusion) non e' in tomba se il legno e' forte nel mese (mese di legno o d'acqua, che lo genera). QMDJ_BIL_TOMBA_FORTE=false
        // spegne; QMDJ_BIL_TOMBA_FORTE_TUTTE=true = estensione di Claude a tutte le porte col loro elemento (SPENTA, non dettata).
        var ELP = { Rest: 'acqua', Birth: 'terra', Injury: 'legno', Delusion: 'legno', View: 'fuoco', Death: 'terra', Shocking: 'metallo', Open: 'metallo' };
        var MEL = { '子': 'acqua', '亥': 'acqua', '寅': 'legno', '卯': 'legno', '巳': 'fuoco', '午': 'fuoco', '申': 'metallo', '酉': 'metallo', '辰': 'terra', '戌': 'terra', '丑': 'terra', '未': 'terra' };
        var GENM = { legno: 'fuoco', fuoco: 'terra', terra: 'metallo', metallo: 'acqua', acqua: 'legno' }, elD = ELP[dnZ], meD = MEL[c.mese[1]];
        var portaForte = W.QMDJ_BIL_TOMBA_FORTE !== false && (elD === 'legno' || W.QMDJ_BIL_TOMBA_FORTE_TUTTE === true) && (elD === meD || GENM[meD] === elD);
        if (TOMBAP[dnZ] === zf && !portaForte) metti('porta ZF in tomba', 'la porta ' + dnZ + ' nel palazzo dello ZF (' + NOMEP[zf] + ') e\' in tomba: lo ZF ha meno energia ', debDir);
        if (CLP[cmh] === zf) metti('ZF clasha il palazzo', 'lo stelo del Commander (' + xzp.cmdStem + ') clasha il suo palazzo (' + NOMEP[zf] + '): lo ZF ha meno energia ', debDir); }
      // Edu 02/12/2026 (EURJPY 09/12/2025, Kun: Xin sopra Geng e Yi): "Il commander che sta sopra Geng non e' un problema perche' Geng e'
      // combinato da Yi nello stesso palazzo" (乙庚). Con Yi nel palazzo dello ZF la voce cade. QMDJ_BIL_GENG_YI=false spegne.
      var gengLegato = function (q) { var d = c.palaces[q]; return W.QMDJ_BIL_GENG_YI !== false && [d.tiH, d.ti2H, d.diH, d.di2H].indexOf('乙') >= 0; };
      if ((c.palaces[zf].diH === '庚' || c.palaces[zf].di2H === '庚') && !gengLegato(zf)) metti('ZF sopra Geng', 'lo ZF (Jia) in ' + NOMEP[zf] + ' sta sopra Geng: clash serio, lo ZF e\' indebolito ', debDir);
      // Edu 25/11/2026 (carta 10, USDCHF 23/11/2026: ZF in Dui e TY in Qian paralleli, tutto tace): "Il TY ha una penalita' nel suo
      // palazzo"; "la penalita' e' Ji sopra Geng o l'opposto. E' tipica del qimen". Ji sopra Geng o Geng sopra Ji (cielo/terra)
      // nel palazzo del TY -> il TY e' indebolito (segue). Solo sul TY, come dettato. QMDJ_BIL_PENA=false la spegne.
      // (La prima lettura di Claude, autopenalita' Hai-Hai, era sbagliata ed e' stata tolta.)
      if (W.QMDJ_BIL_PENA !== false) { var xt = c.palaces[ty], cieli = [xt.tiH, xt.ti2H], terre = [xt.diH, xt.di2H], pena = null;
        cieli.forEach(function (t) { terre.forEach(function (e) { if ((t === '己' && e === '庚') || (t === '庚' && e === '己')) pena = t === '己' ? 'Ji sopra Geng' : 'Geng sopra Ji'; }); });
        if (pena) metti('penalita TY', 'penalita\' nel palazzo del TY (' + NOMEP[ty] + '): ' + pena + ' -> il TY e\' indebolito, segue', trend); }
      // S96, Edu 03/12/2026 (EURJPY 12/02/2025, Li: Geng sopra Ji, porta Death; 201 contro): "Geng sopra Ji e' una penalita' nel qimen e lo ZF ne
      // e' affetto, anche nel caso che il cavallo postale riesca a trasferire il qi. Inoltre la porta Death tende a fermare e a seppellire".
      // Penalita' Ji/Geng nel palazzo dello ZF -> non segue (QMDJ_BIL_PENA_ZF=false spegne); porta Death nel palazzo dello ZF -> non segue
      // (QMDJ_BIL_DEATH_ZF=false spegne).
      if (W.QMDJ_BIL_PENA_ZF !== false && zf !== ty) { var xz = c.palaces[zf], penaZ = null;
        [xz.tiH, xz.ti2H].forEach(function (t) { [xz.diH, xz.di2H].forEach(function (e) { if ((t === '己' && e === '庚') || (t === '庚' && e === '己')) penaZ = t === '己' ? 'Ji sopra Geng' : 'Geng sopra Ji'; }); });
        if (penaZ) metti('penalita ZF', 'penalita\' nel palazzo dello ZF (' + NOMEP[zf] + '): ' + penaZ + ' -> lo ZF e\' affetto, non segue', opp); }
      if (W.QMDJ_BIL_DEATH_ZF !== false && zf !== ty && c.palaces[zf].doorCode === 'Si') metti('Death ZF', 'porta Death nel palazzo dello ZF (' + NOMEP[zf] + '): ferma e seppellisce -> non segue', opp);
      // Edu 26/11/2026 (carta 17, USDCHF 25/11/2026, TY in Li con Ren, Assistant e Delusion): "Ren con Assistant e/o Delusion fa
      // autopenalita' perche' entrambi contengono il ramo Chen" (Ren = Jia Chen; Assistant e Delusion sono di casa in Xun: Chen, Si).
      // Nel palazzo del TY -> il TY e' indebolito (segue), peso 1. QMDJ_BIL_AUTOPENA=false la spegne. Solo sul TY.
      // Estensione di Claude SPENTA (QMDJ_BIL_AUTOPENA_WU=true): lo stesso con Xin (Jia Wu) e Hero o View (di casa in Li: Wu-Wu).
      if (W.QMDJ_BIL_AUTOPENA !== false) { var xa = c.palaces[ty], sta = [xa.tiH, xa.ti2H, xa.diH, xa.di2H], dnA = xa.doorName || xa.door, apa = null;
        if (sta.indexOf('壬') >= 0 && (xa.star === 'Assistant' || xa.star2 === 'Assistant' || dnA === 'Delusion')) apa = 'Ren con ' + (dnA === 'Delusion' ? 'Delusion' : 'Assistant') + ' (Chen-Chen)';
        else if (W.QMDJ_BIL_AUTOPENA_WU === true && sta.indexOf('辛') >= 0 && (xa.star === 'Hero' || xa.star2 === 'Hero' || dnA === 'View')) apa = 'Xin con ' + (dnA === 'View' ? 'View' : 'Hero') + ' (Wu-Wu)';
        if (apa) metti('autopenalita TY', 'autopenalita\' nel palazzo del TY (' + NOMEP[ty] + '): ' + apa + ' -> il TY e\' indebolito, segue', trend); }
      // S95 (EURJPY 20/11/2023): se nel palazzo dello ZF c'e' la stessa coppia di steli a specchio (Ren su Bing in Gen, Bing su Ren in Kun) il
      // clash e' di tutti e due: non indebolisce il TY piu' dello ZF. QMDJ_BIL_CLASH_SPECCHIO=false spegne.
      var specchioCl = W.QMDJ_BIL_CLASH_SPECCHIO !== false && zf && zf !== ty && disperdeQi(c, zf) >= disperdeQi(c, ty) && disperdeQi(c, ty) > 0;   // Edu 03/12/2026: lo ZF disperde quanto o piu' del TY -> il clash del TY non lo indebolisce piu' dello ZF
      if (clashInterno(c, ty) && !specchioCl) metti('clash interno TY', 'clash interno nel palazzo del TY (' + NOMEP[ty] + '): il TY e\' indebolito -> segue', trend);
      // Edu 25/11/2026 (carta 15, EURGBP 17/11/2026: ZF in Gen genera il TY in Qian, eppure ha seguito): "Temo che la porta Death
      // non porti benefici". La porta Death nel palazzo del TY -> il TY non trae beneficio, e' indebolito (segue). E' un PESO nella
      // bilancia, non un interruttore. Solo sul TY, come dettato. QMDJ_BIL_DEATH=false la spegne.
      if (W.QMDJ_BIL_DEATH !== false && c.palaces[ty].doorCode === 'Si') metti('Death TY', 'porta Death nel palazzo del TY (' + NOMEP[ty] + '): non porta benefici, il TY e\' indebolito -> segue', trend);
      // S96, Edu 03/12/2026 (USDJPY 27/11/2024, 184 con il trend): "Il TY ha la porta Death con la combinazione Gui/Wu". La porta Death insieme a
      // una combinazione fra uno stelo del cielo e uno della terra (anche il secondo stelo) lega il TY: segue. QMDJ_BIL_DEATH_COMBO=false spegne.
      if (W.QMDJ_BIL_DEATH_COMBO !== false && c.palaces[ty].doorCode === 'Si') { var xDc = c.palaces[ty], cDc = null;
        [xDc.tiH, xDc.ti2H].forEach(function (t) { [xDc.diH, xDc.di2H].forEach(function (e) { if (t && e && HE[t] === e) cDc = t + '-' + e; }); });
        if (cDc) metti('Death e combinazione TY', 'il TY (' + NOMEP[ty] + ') ha la porta Death con la combinazione ' + cDc + ': e\' legato -> segue', trend); }
      // S96, Edu 03/12/2026 (stessa carta): "Lo ZF invece ha un trigono di fuoco (Yin, Wu, Xu) nel suo stesso palazzo" (Ji = Jia Xu, Gui = Jia Yin,
      // Wu della porta View, in Li). Trigono (anche direzionale) con i rami di steli, porta e stella, dell'elemento del palazzo o che lo genera, non
      // in tomba nel mese: rafforza il palazzo anche se un ramo e' vuoto (Wu era vuoto coi vuoti dell'ora). ZF -> segue; TY -> non segue.
      // QMDJ_BIL_TRIGONO=false spegne. Il lato TY e' una mia estensione per simmetria (Edu: lo ZF), SPENTA: da solo col mercato 43% su 138 giornate (QMDJ_BIL_TRIGONO_TY=true l'accende).
      if (W.QMDJ_BIL_TRIGONO !== false) { var triP = function (q) { var br = rami3(c, q), L3 = SANHE.concat(SANHUI);
          for (var i3 = 0; i3 < L3.length; i3++) { var t3 = L3[i3][0], e3 = BEL[t3[1]];
            if (br[t3[0]] && br[t3[1]] && br[t3[2]] && L3[i3][1] !== c.mese[1] && (e3 === PEL[q] || GEN[e3] === PEL[q])) return t3; } return null; };
        var tZ3 = triP(zf), tT3 = W.QMDJ_BIL_TRIGONO_TY === true ? triP(ty) : null;
        if (tZ3 && !tT3) metti('trigono nello ZF', 'lo ZF (' + NOMEP[zf] + ') ha il trigono ' + tZ3 + ' nel suo palazzo: e\' forte -> segue', trend);
        else if (tT3 && !tZ3) metti('trigono nel TY', 'il TY (' + NOMEP[ty] + ') ha il trigono ' + tT3 + ' nel suo palazzo: e\' forte -> non segue', opp); }
      // S96, Edu 03/12/2026 (EURJPY 12/02/2025, 201 contro; Zhi Shi in Qian, metallo, TY in Kan, acqua): "TY generato dal ZS". Il palazzo dello
      // Zhi Shi (non quello dello ZF ne' del TY) genera il TY -> non segue. QMDJ_BIL_ZS_GENERA=false spegne. Lato ZF (lo Zhi Shi genera lo ZF ->
      // segue): estensione mia per simmetria, SPENTA (QMDJ_BIL_ZS_GENERA_ZF=true).
      if (W.QMDJ_BIL_ZS_GENERA !== false) { var zsG = null; for (var kZs = 1; kZs <= 9; kZs++) if (kZs !== 5 && c.palaces[kZs].zhiShi) zsG = kZs;
        if (zsG && zsG !== zf && zsG !== ty) {
          // S111 (Edu 18/12/2026, USDCAD 07/10/2026, Zhi Shi in Kan tutto vuoto): "se e' vuoto non conta per niente se lo ZS e' untimely, conta un
          // po' se e' timely". Zhi Shi in un palazzo TUTTO vuoto coi vuoti del giorno (il ramo del mese riempie): untimely -> peso 0 (nota);
          // timely (stesso elemento del mese o generato dal mese) -> peso 0,5 (mia traduzione di "un po'": QMDJ_BIL_ZS_VUOTO_TIMELY_PESO).
          // QMDJ_BIL_ZS_VUOTO=false rimette il voto pieno.
          if (GEN[PEL[zsG]] === PEL[ty]) { var vuG = vuotiDi(c.giorno), zsGv = W.QMDJ_BIL_ZS_VUOTO !== false && PBR[zsG] && PBR[zsG].split('').every(function (b) { return vuG.indexOf(b) >= 0; }) && PBR[zsG].indexOf(c.mese[1]) < 0;
            var zsGt = tempo(PEL[zsG], BEL[c.mese[1]]) >= 3, pZs = !zsGv ? 1 : (zsGt ? (W.QMDJ_BIL_ZS_VUOTO_TIMELY_PESO === undefined ? 0.5 : W.QMDJ_BIL_ZS_VUOTO_TIMELY_PESO) : 0);
            metti('Zhi Shi genera TY', 'lo Zhi Shi (' + NOMEP[zsG] + ') genera il TY (' + NOMEP[ty] + ') -> non segue' + (!zsGv ? '' : zsGt ? ' — ma lo Zhi Shi e\' in un palazzo vuoto, timely: conta solo un po\'' : ' — ma lo Zhi Shi e\' in un palazzo vuoto e untimely: non conta'), opp, pZs); }
          else if (W.QMDJ_BIL_ZS_GENERA_ZF === true && GEN[PEL[zsG]] === PEL[zf]) metti('Zhi Shi genera ZF', 'lo Zhi Shi (' + NOMEP[zsG] + ') genera lo ZF (' + NOMEP[zf] + ') -> segue', trend); } }
      if (CTL[PEL[zf]] === PEL[ty]) { var f = tyDebole(c, zf, ty);
        for (k = 0; k < f.length; k++) if (f[k] !== 'clash interno') metti('TY: ' + f[k], 'lo ZF controlla il TY e ' + f[k] + ' -> segue', trend); }
    }
    // 3. ZF e i vuoti del giorno; fan yin totale
    if (zf) { var vg = vuotiDi(c.giorno), br = PBR[zf], toc = 0; for (k = 0; k < br.length; k++) if (vg.indexOf(br[k]) >= 0) toc++;
      var pieno = br.indexOf(c.mese[1]) >= 0;
      if (toc && toc === br.length && !pieno) metti('ZF vuoto del giorno', 'ZF in ' + NOMEP[zf] + ' tutto vuoto coi vuoti del giorno -> non segue', opp);
      // Edu 01/12/2026 (EURUSD 15/10/2026, ZF in Gen, vuoti del giorno Zi Chou, Ren nel di pan): "non esiste 'vuoto a meta'' nel qimen.
      // Quando un palazzo ha due rami di cui uno e' vuoto e l'altro no, per sapere se l'intero palazzo e' vuoto o no si vede lo stelo nel
      // dipan. Se corrisponde come Yin e yang al ramo vuoto allora l'intero palazzo e' vuoto". Era gia' cosi' in vuoto() (vuoti dell'ora);
      // qui la voce "toccato" lo ignorava. QMDJ_BIL_VUOTO_DIPAN=false rimette la voce vecchia.
      else if (toc && !pieno) { var rv = ''; for (k = 0; k < br.length; k++) if (vg.indexOf(br[k]) >= 0) rv = br[k];
        if (W.QMDJ_BIL_VUOTO_DIPAN === false) metti('ZF toccato dai vuoti del giorno', 'ZF in ' + NOMEP[zf] + ' toccato dai vuoti del giorno -> non segue', opp);
        else if (('甲丙戊庚壬'.indexOf(c.palaces[zf].diH) >= 0) === ('子寅辰午申戌'.indexOf(rv) >= 0)) metti('ZF vuoto del giorno', 'ZF in ' + NOMEP[zf] + ' vuoto coi vuoti del giorno (lo stelo del di pan ha la polarita\' del ramo vuoto) -> non segue', opp); } }
    var ds = palOf(c, stemOf(c.giorno));
    // Fan yin. Edu 25/11/2026 (EURJPY 06/11/2026): il fan yin di sole stelle e steli "non e' uguale al fan yin totale" -> pesa meno.
    // Pesi scelti da Claude, da provare: totale (anche le porte) 3 (carta 11, AUDUSD 29/10/2026: Edu "E' un fan yin totale", decide
    // sopra tre indicazioni contrarie), solo stelle e steli 1. Se un ponte l'ha superato (28/10) non pesa.
    var OPf = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, fyS = true; for (k in OPf) if (c.palaces[k].tiH !== c.palaces[OPf[k]].diH) { fyS = false; break; }
    var fySup = /fan yin superato/.test((zb && zb.giornoOra && zb.giornoOra.motivo) || '');
    // S94 (Edu 03/12/2026, GBPUSD 03/12/2026): "il fan yin significa piu' che altro che l'indice balla molto [...] credevo che tu l'avessi
    // tolto dal punteggio". Il fan yin NON vota: resta scritto fra le voci come avviso (peso 0). QMDJ_BIL_FANYIN_VOTA=true rimette i pesi.
    if (W.QMDJ_BIL_FANYIN_VOTA === true) {
      if (fanYinTotale(c)) metti('fan yin totale', 'fan yin totale (stelle, steli e porte nel palazzo di fronte) -> non segue', opp, due ? 3 : 1);
      else if (due && fyS && !fySup) metti('fan yin di stelle e steli', 'fan yin di sole stelle e steli (le porte no): pesa meno del totale -> non segue', opp, 1);
    } else if (fanYinTotale(c)) voci.push({ k: 'fan yin totale', t: 'fan yin totale (stelle, steli e porte nel palazzo di fronte): il cross balla molto, non dice il verso', dir: null, peso: 0 });
    else if (due && fyS && !fySup) voci.push({ k: 'fan yin di stelle e steli', t: 'fan yin di sole stelle e steli: il cross balla, non dice il verso', dir: null, peso: 0 });
    // STATO DEL PALAZZO degli attori (S79). Edu 25/11: il clash interno "pesa su chiunque stia in quel palazzo"; "Dui e' pure debole".
    // Estensione di Claude, SPENTA (QMDJ_BIL_STATO=true l'accende): misurata il 25/11, non migliora (carte giuste 52,7% -> 51,8% · 51,9% -> 52,3%): palazzo debole nel mese per ZF e TY; clash interno, palazzo
    // debole e vuoti del giorno per DS e HS quando non stanno nel palazzo di ZF o TY; TY toccato dai vuoti del giorno.
    if (due && W.QMDJ_BIL_STATO === true) {
      var mbS = c.mese[1], vgS = vuotiDi(c.giorno), hsP = palOf(c, stemOf(c.pilastro));
      var debS = function (q) { return tempo(PEL[q], BEL[mbS]) < 3; };
      var vuoS = function (q) { var b = PBR[q], n = 0, i; for (i = 0; i < b.length; i++) if (vgS.indexOf(b[i]) >= 0) n++; return n > 0 && b.indexOf(mbS) < 0; };
      if (zf && debS(zf)) metti('ZF debole nel mese', 'il palazzo dello ZF (' + NOMEP[zf] + ') e\' debole nel mese -> non segue', opp);
      if (ty && ty !== zf) { if (debS(ty)) metti('TY debole nel mese', 'il palazzo del TY (' + NOMEP[ty] + ') e\' debole nel mese -> segue', trend);
        if (vuoS(ty)) metti('TY toccato dai vuoti del giorno', 'TY in ' + NOMEP[ty] + ' toccato dai vuoti del giorno -> segue', trend); }
      if (ds && ds !== zf && ds !== ty) { if (clashInterno(c, ds)) metti('clash interno DS', 'clash interno nel palazzo del DS (' + NOMEP[ds] + ') -> non segue', opp);
        if (debS(ds)) metti('DS debole nel mese', 'il palazzo del DS (' + NOMEP[ds] + ') e\' debole nel mese -> non segue', opp);
        if (vuoS(ds)) metti('DS toccato dai vuoti del giorno', 'DS in ' + NOMEP[ds] + ' toccato dai vuoti del giorno -> non segue', opp); }
      if (hsP && hsP !== zf && hsP !== ty && hsP !== ds) { if (clashInterno(c, hsP)) metti('clash interno HS', 'clash interno nel palazzo dell\'HS (' + NOMEP[hsP] + ') -> segue', trend);
        if (debS(hsP)) metti('HS debole nel mese', 'il palazzo dell\'HS (' + NOMEP[hsP] + ') e\' debole nel mese -> segue', trend);
        if (vuoS(hsP)) metti('HS toccato dai vuoti del giorno', 'HS in ' + NOMEP[hsP] + ' toccato dai vuoti del giorno -> segue', trend); }
    }
    // 4. ZF generato dal Tai Sui e dal DS
    var ts = taiSuiPal(c);
    if (zf && ts && ds && ds !== zf && GEN[PEL[ts]] === PEL[zf] && GEN[PEL[ds]] === PEL[zf] && !(ty && GEN[PEL[zf]] === PEL[ty]))
      metti('ZF aiutato', 'ZF generato dal Tai Sui e dal DS -> segue', trend);
    // 5. View che spinge in su, e cio' che la indebolisce
    var v = viewSu(c);
    if (v) { var vw = null, deb = []; for (k = 1; k <= 9; k++) if (k !== 5 && (c.palaces[k].doorName || c.palaces[k].door) === 'View') vw = k;
      var x = c.palaces[vw], ci = clashInterno(c, vw), sm = stemOf(c.mese);
      if (ci) deb.push('clash interno nel suo palazzo');
      if (ci && (x.diH === sm || x.di2H === sm)) deb.push('il clash e\' contro lo stelo del mese nel di pan');
      if (v !== 'View vuota e fuori stagione' && tempo(PEL[vw], BEL[c.mese[1]]) < 3) deb.push(NOMEP[vw] + ' e\' debole nel mese');
      var OPx = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, nz = prossimoCmd(c);
      if (ds === OPx[vw] && tempo(PEL[ds], BEL[c.mese[1]]) >= 3) deb.push('clashata dal DS timely');
      if (nz === OPx[vw]) deb.push('clashata dal prossimo Commander');
      metti('View su', v + ': il cross tende a salire' + (deb.length ? ' — ma View e\' indebolita, non spinge' : ''), 'LONG', deb.length ? 0 : 1);
      for (k = 0; k < deb.length; k++) voci.push({ k: 'View debole: ' + deb[k].replace(/^(Kan|Kun|Zhen|Xun|Qian|Dui|Gen|Li) /, 'palazzo '), t: 'contro View: ' + deb[k], dir: null, peso: 0 }); }
    // S107 (Edu 17/12/2026, GBPUSD 16/12/2026: giorno Jia Zi, mese Zi, ZF in Kan con Wu sopra Xin, Assistant e View; TY in Kun; trend SHORT, 81 con;
    // la bilancia diceva LONG 4 a 1): "Segue il trend per 4 motivi: 1. Kan e' super timely, e' il mese Zi e il giorno Jia Zi il che significa che Zi
    // oggi esce dal vuoto e quando un ramo timely esce dal vuoto la sua azione e' potente 2. La porta e' View, uno Yong Shen per il trading 3. Il TY
    // non ce la fa a controllare Kan, e' troppo debole 4. L'ora Wu Chen attiva moltissimo il palazzo Kan perche' sia Wu che Chen (dentro Assistant)
    // stanno li'"; e: "View in Kan in genere in una carta divinatoria sul trading significa short". Cablato come fattori, solo come detti:
    //  - ramo del mese nel palazzo dello ZF che esce dal vuoto (giorno Jia: primo della decade; era nei vuoti della decade prima) -> segue;
    //  - porta View nel palazzo dello ZF (Yong Shen) -> segue;  - View in Kan -> SHORT (e la voce "View su" non spinge);
    //  - il TY controlla uno ZF che ha l'elemento del mese ma e' lui stesso spento nel mese: il voto "il TY controlla lo ZF" non pesa.
    // Il punto 4 e' in qmdj_ore.js (attivaZFstella). QMDJ_BIL_S107=false spegne tutto; QMDJ_BIL_S107_OFF = { vuoto:1, viewZF:1, viewKan:1, tyDebole:1 } uno per uno.
    if (zf && W.QMDJ_BIL_S107 !== false) { var OF7 = W.QMDJ_BIL_S107_OFF || {}, PB7 = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 }, BR7 = '子丑寅卯辰巳午未申酉戌亥', me7 = c.mese[1], b07 = BR7.indexOf(c.giorno[1]), vw7 = null, k7;
      for (k7 = 1; k7 <= 9; k7++) if (k7 !== 5 && (c.palaces[k7].doorName || c.palaces[k7].door) === 'View') vw7 = k7;
      if (!OF7.vuoto && c.giorno[0] === '甲' && PB7[me7] === zf && (me7 === BR7[b07] || me7 === BR7[(b07 + 1) % 12]))
        metti('ZF esce dal vuoto', 'il ramo del mese nel palazzo dello ZF (' + NOMEP[zf] + ') oggi esce dal vuoto: un ramo timely che esce dal vuoto agisce con potenza -> segue', trend);
      // Edu 17/12/2026 (stessa carta, alla domanda se "ZF sopra Xin" pesa ancora): "Xin sarebbe Wu il cavallo. Wu invece e' Zi, il topo. Ecco perche'
      // clashano. Ma questo giorno gia' ha un super clash nel bazi fra giorno e anno con la collaborazione del mese. Quindi il clash dentro Kan non fa
      // altro che eccitare ancora di piu' il Commander. Non cadere di nuovo nella visione miope di chi guarda una singola cosa". Commander Wu (Jia Zi)
      // sopra Xin (Jia Wu) in un palazzo che ha l'elemento del mese, con lo stesso clash Zi-Wu nel bazi (giorno contro anno, mese col giorno):
      // il clash eccita il Commander -> la voce "ZF sopra Xin" vota "segue". OF7.xinEccita la spegne.
      if (!OF7.xinEccita && c.palaces[zf].tiH === '戊' && (c.palaces[zf].diH === '辛' || c.palaces[zf].di2H === '辛') && tempo(PEL[zf], BEL[me7]) === 4 &&
          ((c.giorno[1] === '子' && c.anno[1] === '午') || (c.giorno[1] === '午' && c.anno[1] === '子')) && me7 === c.giorno[1])
        for (k7 = 0; k7 < voci.length; k7++) if (voci[k7].k === 'ZF sopra Xin') { voci[k7].dir = trend; voci[k7].t = 'lo ZF (Wu, Jia Zi) in ' + NOMEP[zf] + ' sta sopra Xin (Jia Wu): con lo stesso clash gia\' nel bazi (giorno e mese contro l\'anno) e il palazzo timely, il clash eccita il Commander -> segue'; }
      // CORREZIONE di Edu (17/12/2026, su USDCHF 17/12): "Mi hai preso troppo alla lettera... View con Commander 'ci sta bene' diversamente da Death. Ma cio'
      // non significa automaticamente che segue. Fai sempre lo stesso errore di guardare le singole cose". View nel palazzo dello ZF NON e' un voto:
      // resta scritta come nota (peso 0): non e' un difetto dello ZF, al contrario di Death. QMDJ_BIL_VIEW_ZF_VOTA=true rimette il voto (solo prove).
      if (!OF7.viewZF && vw7 === zf) metti('View nello ZF', 'la porta View sta nel palazzo dello ZF (' + NOMEP[zf] + '): col Commander ci sta bene (non e\' un difetto come Death), ma da sola non dice che segue', W.QMDJ_BIL_VIEW_ZF_VOTA === true ? trend : null, W.QMDJ_BIL_VIEW_ZF_VOTA === true ? 1 : 0);
      if (!OF7.viewKan && vw7 === 1) { metti('View in Kan', 'la porta View in Kan: nel trading significa short', 'SHORT');
        for (k7 = 0; k7 < voci.length; k7++) if (voci[k7].k === 'View su' && voci[k7].peso) { voci[k7].peso = 0; voci[k7].t += ' — ma View sta in Kan (short): non spinge in su'; } }
      if (!OF7.tyDebole && ty && ty !== zf && CTL[PEL[ty]] === PEL[zf] && tempo(PEL[zf], BEL[me7]) === 4 && tempo(PEL[ty], BEL[me7]) <= 1)
        for (k7 = 0; k7 < voci.length; k7++) if (/il TY controlla lo ZF/.test(voci[k7].t) && voci[k7].dir === opp && voci[k7].peso) { voci[k7].peso = 0; voci[k7].t += ' — ma il TY e\' troppo debole nel mese per controllare uno ZF fortissimo: non pesa'; } }
    // Estensione di Claude della frase di Edu del 25/11/2026 ("Temo che la porta Death non porti benefici"; Edu: "Hai gia' corretto
    // perche' chiedi ancora?"): se lo ZF genera il TY e il TY ha la porta Death, il qi dello ZF finisce in un palazzo che non ne trae
    // beneficio -> il voto "ZF genera il TY" non pesa. Misura: ZF genera TY con Death sul TY, il mercato segue 57,8% · 59,8%;
    // senza Death 47,7% · 47,8%. QMDJ_BIL_DEATH_GENERA=false la spegne.
    // Edu 26/11/2026 (carta 17, USDCHF 25/11/2026: ZF in Xun genera il TY in Li, ZF vuoto del giorno, eppure ha seguito di 49 pip):
    // "Gui sopra Ren con Injury e' una combinazione direzionale del Legno che e' molto timely nel mese Hai e nel giorno Mao. Il TY sta
    // su Li che e' invece drenato da View". I rami portati dal palazzo dello ZF (steli 六仪, porta e stella: rami3) formano una
    // combinazione direzionale completa (三会), il cui elemento e' timely nel mese (uguale all'elemento del mese o generato da lui)
    // -> lo ZF e' forte: segue, peso 1. QMDJ_BIL_DIREZ=false la spegne. Solo sullo ZF, come dettato.
    // Estensioni di Claude (spente, da provare): QMDJ_BIL_DIREZ_GIORNO=true -> un punto in piu' se e' timely anche nel giorno;
    // QMDJ_BIL_DIREZ_VUOTO=true -> con la combinazione timely i vuoti del giorno sullo ZF non pesano.
    // "Il TY drenato da View" e' gia' la voce "flusso: ZF genera TY genera View" della lettura: non si conta due volte.
    if (zf && W.QMDJ_BIL_DIREZ !== false) { var ELB = { '亥':'W','子':'W','寅':'L','卯':'L','巳':'F','午':'F','申':'M','酉':'M','辰':'E','戌':'E','丑':'E','未':'E' },
        HUI = [['亥子丑','W','Acqua'], ['寅卯辰','L','Legno'], ['巳午未','F','Fuoco'], ['申酉戌','M','Metallo']], brZ = rami3(c, zf), hi, tm = function (b, e) { return ELB[b] === e || GEN[ELB[b]] === e; };
      for (hi = 0; hi < HUI.length; hi++) { var tt = HUI[hi][0], ee = HUI[hi][1];
        if (!(brZ[tt[0]] && brZ[tt[1]] && brZ[tt[2]]) || !tm(c.mese[1], ee)) continue;
        var gg = tm(c.giorno[1], ee);
        metti('direzionale ZF', 'combinazione direzionale del ' + HUI[hi][2] + ' (' + tt + ') nel palazzo dello ZF (' + NOMEP[zf] + '), timely nel mese' + (gg ? ' e nel giorno' : '') + ': lo ZF e\' forte -> segue', trend, (gg && W.QMDJ_BIL_DIREZ_GIORNO === true) ? 2 : 1);
        if (W.QMDJ_BIL_DIREZ_VUOTO === true) for (k = 0; k < voci.length; k++) if (/^ZF in .*vuot/.test(voci[k].t) && voci[k].peso) { voci[k].peso = 0; voci[k].t += ' — ma il palazzo porta una combinazione direzionale timely: non pesa'; }
        break; } }
    // Edu 26/11/2026 (USDCAD 05/11/2026, Death sul TY eppure NON ha seguito): "Qui anche DsHs dicono la stessa cosa" (DS nel palazzo
    // dello ZF, HS in quello del TY: il DsHs ripete la relazione dello ZFTY). Allora la relazione e' confermata:
    // a) la porta Death sul TY NON toglie il peso a "ZF genera il TY" (QMDJ_BIL_DSHS_TIENE=false la spegne);
    // b) estensione di Claude, per ogni relazione di base: la conferma del DsHs e' una voce in piu', peso 1. SPENTA il 02/12/2026 (Edu: il DsHs solo coi paralleli): QMDJ_BIL_DSHS_CONF=true la riaccende. Misura 26/11: bilancia 53,4% -> 53,8% · 52,5% -> 52,9%.
    var confDsHs = !!stessi, baseZ = null; for (k = 0; k < voci.length; k++) if (/^arg: base /.test(voci[k].k) && /^ZFTY: /.test(voci[k].t)) { baseZ = voci[k]; break; }
    if (confDsHs && baseZ && W.QMDJ_BIL_DSHS_CONF === true) metti('DsHs conferma', 'DS col ZF e HS col TY: anche il DsHs dice la stessa cosa', baseZ.dir);
    if (!(confDsHs && W.QMDJ_BIL_DSHS_TIENE !== false))
    // S107 (Edu 17/12/2026, USDCHF 17/12/2026: ZF in Xun timely con Ji = Jia Xu che clasha il palazzo, genera il TY in Li con Wu sopra Ren e la porta
    // Death; 35 pip contro il trend): "che genera un palazzo spento non e' vero. Su Li c'e' un trigono di acqua (Wu = Zi, Ren = Chen, Death contiene
    // Shen). Visto che il palazzo Xun e' timely ed e' clashato, genera Li e si ha un mix di acqua, legno e fuoco". Se nel palazzo del TY c'e' un trigono
    // completo (rami di steli, porta e stella) con l'elemento timely nel mese, il palazzo NON e' spento: la porta Death non toglie il voto "lo ZF genera
    // il TY". QMDJ_BIL_TRIGONO_VIVO_TY=false spegne. (Death e autopenalita' sul TY continuano a votare "segue": chiesto a Edu.)
    // S107 (Edu 17/12/2026, stessa USDCHF 17/12/2026, alla domanda se Death e Ren-Assistant pesano ancora dentro il trigono): "Quando si forma un trigono
    // le altre configurazioni spariscono. Esempio se Death porta Shen che partecipa alla formazione di un trigono smette di essere Death, eccetera".
    // Trigono completo (rami di steli, porta e stella) in un palazzo: la porta Death che porta un ramo del trigono non vota piu' (sul TY e sullo ZF),
    // e nemmeno l'autopenalita' del TY se il suo ramo (Chen) e' nel trigono. Le altre configurazioni ("eccetera") si aggiungono carta per carta.
    // QMDJ_BIL_TRIGONO_SPARISCE=false spegne.
    if (W.QMDJ_BIL_TRIGONO_SPARISCE !== false && W.QMDJ_BIL_S107 !== false && zf) { var tri7 = function (q) { var b = rami3(c, q), T = ['申子辰', '亥卯未', '寅午戌', '巳酉丑'], i; for (i = 0; i < 4; i++) if (b[T[i][0]] && b[T[i][1]] && b[T[i][2]]) return T[i]; return null; },
        tT7 = (ty && ty !== zf) ? tri7(ty) : null, tZ7 = tri7(zf), dth = function (t) { return t && (t.indexOf('未') >= 0 || t.indexOf('申') >= 0); }, PY7 = { '申子辰': 'Shen-Zi-Chen', '亥卯未': 'Hai-Mao-Wei', '寅午戌': 'Yin-Wu-Xu', '巳酉丑': 'Si-You-Chou' };
      for (k = 0; k < voci.length; k++) { var vk = voci[k]; if (!vk.peso) continue;
        if ((vk.k === 'Death TY' || vk.k === 'Death e combinazione TY') && dth(tT7)) { vk.peso = 0; vk.t += ' — ma Death porta un ramo del trigono ' + PY7[tT7] + ' ' + tT7 + ' del palazzo: smette di essere Death, non pesa'; }
        else if (vk.k === 'autopenalita TY' && tT7 && tT7.indexOf('辰') >= 0 && /Chen-Chen/.test(vk.t)) { vk.peso = 0; vk.t += ' — ma Chen entra nel trigono ' + PY7[tT7] + ' ' + tT7 + ' del palazzo: l\'autopenalita\' sparisce, non pesa'; }
        else if (vk.k === 'Death ZF' && dth(tZ7)) { vk.peso = 0; vk.t += ' — ma Death porta un ramo del trigono ' + PY7[tZ7] + ' ' + tZ7 + ' del palazzo: smette di essere Death, non pesa'; } } }
    var triTY7 = null; if (W.QMDJ_BIL_TRIGONO_VIVO_TY !== false && W.QMDJ_BIL_S107 !== false && zf && ty && ty !== zf) { var br7 = rami3(c, ty), H7 = [['申子辰', 'W', 'acqua'], ['亥卯未', 'L', 'legno'], ['寅午戌', 'F', 'fuoco'], ['巳酉丑', 'M', 'metallo']], h7, mE7 = BEL[c.mese[1]];
      for (h7 = 0; h7 < H7.length; h7++) if (br7[H7[h7][0][0]] && br7[H7[h7][0][1]] && br7[H7[h7][0][2]] && (H7[h7][1] === mE7 || GEN[mE7] === H7[h7][1])) triTY7 = H7[h7][2]; }
    if (triTY7) { for (k = 0; k < voci.length; k++) if (/^ZFTY: lo ZF genera il TY/.test(voci[k].t) && voci[k].peso) voci[k].t += ' — il TY (' + NOMEP[ty] + ') ha un trigono di ' + triTY7 + ' timely: non e\' spento, il qi dello ZF arriva'; } else
    if (W.QMDJ_BIL_DEATH_GENERA !== false && voci.some(function (v) { return v.k === 'Death TY' && v.peso !== 0; }))
      for (k = 0; k < voci.length; k++) if (/^ZFTY: (il giorno genera l'ora|lo ZF genera il TY)/.test(voci[k].t) && voci[k].peso) { voci[k].peso = 0; voci[k].t += ' — ma il TY ha la porta Death: non pesa'; }
    // ZF sopra Xin (Edu 26/11/2026, "cambia tutto"): uno ZF indebolito non controlla -> i voti che poggiano sul controllo dello ZF sul TY
    // (la base "controlla", "il controllo tiene", la conferma del DsHs) non pesano. Parte 'annulla' = lettura di Claude del "cambia tutto".
    // 26/11 sera (Edu: "non riesci a collezionare?... Lo ZF non ha l'energia per proseguire il trend"): non e' Xin da solo che cambia
    // tutto, sono le indicazioni RACCOLTE. Costruzione di Claude: con almeno QMDJ_BIL_ZF_ENERGIA (2) indicazioni contro lo ZF nel suo
    // palazzo (sopra Geng, sopra Xin, porta in tomba, stelo del Commander che clasha il palazzo) lo ZF non ha energia e i voti che poggiano
    // sul suo controllo sul TY non pesano. QMDJ_BIL_XIN='peso1': solo punteggi, niente annullamento.
    var nDebZ = voci.filter(function (v) { return v.peso && (v.k === 'ZF sopra Geng' || v.k === 'ZF sopra Xin' || v.k === 'porta ZF in tomba' || v.k === 'ZF clasha il palazzo'); }).length;
    if ((W.QMDJ_BIL_XIN || 'annulla') === 'annulla' && nDebZ >= (W.QMDJ_BIL_ZF_ENERGIA || 2) && zf && ty && CTL[PEL[zf]] === PEL[ty])
      for (k = 0; k < voci.length; k++) if (voci[k].peso && voci[k].dir === trend && (/^ZFTY: (il giorno controlla l'ora|lo ZF controlla il TY)/.test(voci[k].t) || /il controllo tiene/.test(voci[k].t) || voci[k].k === 'DsHs conferma')) { voci[k].peso = 0; voci[k].t += ' — ma lo ZF non ha energia (' + nDebZ + ' indicazioni contro nel suo palazzo): non pesa'; }
    if (W.QMDJ_BIL_ZFDEB === 'relazione' && nDebZ >= (W.QMDJ_BIL_ZF_ENERGIA || 2) && zf && ty && GEN[PEL[zf]] === PEL[ty])   // prova di Claude, spenta
      for (k = 0; k < voci.length; k++) if (voci[k].peso && /^ZFTY: (il giorno genera l'ora|lo ZF genera il TY)/.test(voci[k].t)) { voci[k].peso = 0; voci[k].t += ' — ma lo ZF non ha energia: non pesa'; }
    // S83 (30/11/2026, Edu: "griglia di partenza: chi vince di piu' le prove libere..."; poi "occorrono delle modifiche concrete al
    // software"). GRIGLIA DI PARTENZA DEL TREND: se negli ultimi 5 giorni di borsa dello stesso cross il trend e' rimasto lo stesso e il
    // mercato lo ha seguito 5 volte su 5 (c.filaTrend >= 5, lo scrive chi chiama: qmdj_registro.js), il trend parte SFAVORITO: un voto
    // per "non segue". Misura su giorni davvero consecutivi, tutti i giorni di tutti i cross (qmdj_lavoro/griglia_giorni_veri.js,
    // prima del 2024 · dal 2024): dopo 5 su 5 il mercato segue 43,9% (198) · 37,9% (124), contro 49,5% · 49,4% di sempre. ATTENZIONE: nei
    // 27 casi dal 17/10 al 27/11/2026 (fuori dai conti) ha seguito 20 volte, +47 pip in tutto: da contare in avanti (campo fila del registro). Il verso (contro il trend) viene
    // dal conto, non da una carta letta da Edu; il peso 2 e' di Claude. QMDJ_BIL_FILA=false: spenta. QMDJ_BIL_FILA_PESO: il peso.
    // S83 (30/11/2026, Edu): CONTATORE DEI PIP. "Lo ZF che e' l'indicatore del trend si deve rafforzare con l'incremento dei pip 'macinati'
    // sul suo percorso... Facciamo contare i pip come una forza energetica che si aggiunge alla forza stagionale del palazzo dove sta lo ZF.
    // Esempio: oggi in EURUSD lo ZF sta in Dui che e' debole pero' il numero di pip macinati verso lo short e' grande."
    // c.pipZF = (pip col trend - pip contro) in escursioni giornaliere mediane (lo scrive qmdj_registro.js); da S84 (01/12/2026) contati
    // dalla NASCITA del trend e azzerati solo quando il trend gira (prima: dall'ultimo periodo calmo).
    // ACCESA da Edu il 30/11/2026 ore 20:00 ("Accendi ma il contatore deve contare i pip macinati non il singolo trade come 1"):
    // il peso della voce cresce coi pip: peso = forza / QMDJ_BIL_PIP_PASSO (2 escursioni = 1 punto, arrotondato in giu', minimo 1; la scala
    // e' di Claude, Edu ha fissato solo che contano i pip). QMDJ_BIL_PIP=false la spegne. Con il contatore carico la voce "fila col trend"
    // di Claude (che scommette contro) tace. Avviso dato a Edu prima dell'accensione: nei sei anni (qmdj_lavoro/contatore_pip.js) piu' pip col trend = il mercato segue MENO (6-12: 47,2% · 41,1%; la voce
    // costa alla bilancia circa 400 · 1.100 pip); dal 17/10 al 27/11/2026 invece segue 67% (60 giorni) e 64% (28) contro 45% a contatore fermo.
    // TETTO a 3 punti (Edu 01/12/2026, S85: "Ok tetto a tre punti"): la voce non pesa mai piu' di QMDJ_BIL_PIP_TETTO, cosi' oltre forza 12
    // la carta puo' ancora dire "non segue" (senza tetto a forza 12 valeva 6 punti e decideva sempre il contatore).
    var pipOn = W.QMDJ_BIL_PIP !== false && typeof c.pipZF === 'number' && c.pipZF >= (W.QMDJ_BIL_PIP_MIN || 2);
    // S85 (Edu 01/12/2026, EURUSD 01/12/2026): "Fan Yin per definizione e' come ribaltare il tavolo da gioco quindi i pip macinati sono
    // momentaneamente fuori dai conti". Nella carta fan yin (totale, o di stelle e steli non superato da un ponte) la voce si scrive ma non pesa.
    // QMDJ_BIL_PIP_FANYIN=true la fa pesare lo stesso.
    // ANNULLATE il 02/12/2026 (Edu: "Credo dobbiamo annullare la regola del fan yin, non ha resistito alla prova dei fatti"; EURUSD 01/12/2026 ha
    // seguito il trend, 25 pip, con il giro solo al mattino). Le tre regole del fan yin di S85 restano nel codice ma SPENTE: si riaccendono con
    // QMDJ_BIL_PIP_FANYIN=false (pip fuori dai conti), QMDJ_BIL_GIRO=true (possibile giro), QMDJ_BIL_FY_PARI=true (niente parita').
    var pipFuori = pipOn && W.QMDJ_BIL_PIP_FANYIN === false && (fanYinTotale(c) || (fyS && !fySup));
    if (pipFuori) voci.push({ k: 'pip macinati', t: 'lo ZF ha macinato pip sul suo percorso (' + (c.pipTesto || ('forza ' + c.pipZF)) + '), ma la carta e\' fan yin: il tavolo e\' ribaltato, i pip sono fuori dai conti', dir: null, peso: 0 });
    // S100 (Edu 07/12/2026, col canale disegnato sul giornaliero di USDJPY): "quando il prezzo si avvicina al tetto o e' appena rimbalzato
    // verso il basso, i 'macinati' di un trend long hanno meno forza di quando invece ... il prezzo va a sbattere contro il supporto del
    // trend in basso e ricomincia a salire. Qui i macinati ingranando la marcia ed esprimono piu' potenza". c.pipCanale = 'tetto' |
    // 'supporto' | 'mezzo' (lo scrive qmdj_registro.js, canaleTratto). Numeri di Claude: al tetto la voce perde 1 punto (a zero resta
    // scritta senza voto), al supporto ne guadagna 1 (anche oltre il tetto dei 3). QMDJ_BIL_PIP_CANALE=false spegne.
    else if (pipOn) { var bordoPos = false, pesoPip = Math.min(W.QMDJ_BIL_PIP_TETTO || 3, Math.max(1, Math.floor(c.pipZF / (W.QMDJ_BIL_PIP_PASSO || 2)))), canOn = W.QMDJ_BIL_PIP_CANALE !== false, tCan = '';
      // S102 (Edu 11/12/2026, GBPUSD 11/12/2026, prezzo all'80% del canale SHORT e stato 'supporto': i pip valevano 4 e hanno pareggiato da soli
      // la carta): "I pip macinati devono valere molto meno avvicinandosi al supporto come e' avvenuto anche qui". Conta la POSIZIONE nel canale
      // (c.pipCanalePos, 0 = linea del trend, 1 = bordo opposto), prima dello stato: dal 75% in su i pip valgono al massimo 1, dal 90% non
      // votano (soglie e numeri di Claude). QMDJ_BIL_PIP_POS=false: come prima (un punto in meno al tetto).
      var posC = (canOn && W.QMDJ_BIL_PIP_POS !== false && typeof c.pipCanalePos === 'number') ? c.pipCanalePos : null;
      if (posC !== null && posC >= 0.75) { pesoPip = posC >= 0.9 ? 0 : Math.min(pesoPip, 1); bordoPos = true; tCan = ' · canale: ' + (c.pipCanaleTesto || 'vicino al bordo') + ' — vicino al bordo i pip valgono molto meno'; }
      else if (canOn && c.pipCanale === 'tetto') { pesoPip -= 1; tCan = ' · canale: ' + (c.pipCanaleTesto || 'vicino al bordo, meno forza'); }
      else if (canOn && c.pipCanale === 'supporto') { pesoPip += 1; tCan = ' · canale: ' + (c.pipCanaleTesto || 'riparte dalla linea del trend, piu\' potenza'); }
      if (pesoPip > 0) metti('pip macinati', 'lo ZF ha macinato pip sul suo percorso (' + (c.pipTesto || ('forza ' + c.pipZF)) + ')' + tCan + ': si rafforza -> segue', trend, pesoPip);
      else voci.push({ k: 'pip macinati', t: 'lo ZF ha macinato pip sul suo percorso (' + (c.pipTesto || ('forza ' + c.pipZF)) + ')' + tCan + ': non vota', dir: null, peso: 0 }); }
    // S102 (Edu 11/12/2026, EURUSD 11/12/2026, trend SHORT, Lio e qimen SHORT, salito di 50+ pip all'ora Wu Chen): "Li e' troppo debole per
    // sopportare un clash da un palazzo estremamente timely come Kan. Inoltre il prezzo aveva toccato il supporto del canale discendente ed era
    // piu' che possibile che fosse rimbalzato verso l'alto. L'interpretazione della carta qimen da parte del software e' sbagliata".
    // 1) Palazzo dello ZF debole nel mese (morto o intrappolato: controllato dal mese o che controlla il mese) e palazzo di fronte timely
    //    (stesso elemento del mese): lo ZF non regge il clash -> non segue. Peso 2 (numero di Claude). QMDJ_BIL_OPP_TIMELY=false spegne.
    // 2) Prezzo al bordo del canale (stato 'tetto': toccato o oltre il 75%): possibile rimbalzo contro il trend -> non segue, peso 1
    //    (numero di Claude), oltre al punto in meno ai pip macinati. QMDJ_BIL_CAN_BORDO=false spegne.
    //    Conti da soli sui sei anni (detti a Edu): 1) 49% · 50%; canale al tetto 49% · 49% (canale_conto.js). Pesano insieme agli altri.
    if (W.QMDJ_BIL_OPP_TIMELY === true && zf) {   /* SPENTA l'11/12: Edu "non hai capito bene", il clash scatta nell'ORA (fuYinClashaZF in qmdj_ore.js) */ var OPt = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, meT = BEL[c.mese[1]], qO = OPt[zf];
      if (qO && tempo(PEL[zf], meT) <= 1 && tempo(PEL[qO], meT) === 4)
        metti('ZF clashato da un palazzo timely', 'il palazzo dello ZF (' + NOMEP[zf] + ') e\' debole nel mese e quello di fronte (' + NOMEP[qO] + ') e\' timely: lo ZF non regge il clash -> non segue', opp, W.QMDJ_BIL_OPP_TIMELY_PESO || 2); }
    if (W.QMDJ_BIL_CAN_BORDO !== false && W.QMDJ_BIL_PIP_CANALE !== false && (c.pipCanale === 'tetto' || (W.QMDJ_BIL_PIP_POS !== false && typeof c.pipCanalePos === 'number' && c.pipCanalePos >= 0.75)))
      metti('canale al bordo', 'il prezzo e\' al bordo del canale del trend (' + (c.pipCanaleTesto || 'vicino al bordo') + '): possibile rimbalzo contro il trend -> non segue', opp, W.QMDJ_BIL_CAN_BORDO_PESO || 1);
    if (W.QMDJ_BIL_FILA !== false && c.filaTrend >= 5 && !pipOn) metti('fila col trend', 'griglia di partenza: il mercato ha seguito il trend 5 giorni su 5, oggi il trend parte sfavorito -> non segue', opp, W.QMDJ_BIL_FILA_PESO || 2);
    // S84 (01/12/2026, Edu "Ok"): accanto al trend EMA si scrive il TRATTO, cioe' il trend misurato dalla sua nascita (c.trattoTesto, lo
    // scrive qmdj_registro.js dal contatore dei pip). Solo indicazione, senza voto: dove EMA e tratto sono in disaccordo si conta in avanti
    // chi ha ragione (nei sei anni, in disaccordo netto, il mercato ha seguito l'EMA 53% · 53%: qmdj_lavoro/contatore_nascita_conto.js).
    // S85 (Edu 01/12/2026, EURUSD 01/12/2026, chiuso da lui a mano perche' andava contro il trend): "Le carte fan yin sono le migliori candidate
    // per segnalare un trend reversal"; "Fan Yin e' solo una parte, qui il TY e' anche con un palazzo vibrante con View che clasha lo ZF";
    // "Certo, non segue, non parita'. Con fan yin non c'e' mai parita' sopratutto quando chi gioca contro il trend ha indicatori forti (View di
    // per se' rappresenta l'INDICE) su palazzo vibrante".
    // 1) POSSIBILE GIRO: carta fan yin + la porta View nel palazzo del TY, di fronte allo ZF + palazzo del TY vibrante -> non segue, 3 punti
    //    (peso proposto da Claude, Edu "Certo"; "vibrante" letto da Claude come: elemento del mese o generato dal mese). QMDJ_BIL_GIRO=false spegne.
    // 2) Nella carta fan yin la parita' non esiste: a conti pari non segue (QMDJ_BIL_FY_PARI=false spegne).
    //    Conto sui sei anni (qmdj_lavoro/fanyin_giro.js): fan yin + View col TY di fronte allo ZF: segue 47% (36) · 34% (29); le tre insieme 18 carte, 44% · 44%.
    var fyOn = fanYinTotale(c) || (fyS && !fySup);
    if (fyOn && W.QMDJ_BIL_GIRO === true && zfB && tyB && OPf[zfB] === tyB) { var vwG = null;
      for (k = 1; k <= 9; k++) if (k !== 5 && (c.palaces[k].doorName || c.palaces[k].door) === 'View') vwG = k;
      if (vwG === tyB && tempo(PEL[tyB], BEL[c.mese[1]]) >= 3) metti('possibile giro', 'possibile giro: carta fan yin, View (l\'indice) col TY di fronte allo ZF, in un palazzo vibrante -> non segue', opp, 3); }
    if (c.trattoTesto) voci.push({ k: 'tratto', t: c.trattoTesto, dir: null, peso: 0 });
    // S86 (01/12/2026): SUPPORTI E RESISTENZE SUL PREZZO. Edu: "Dobbiamo inserire anche strumento dei trader professionisti. Il piu' semplice
    // sono Supporto e Resistenza che puoi farli calcolare dal software... se in passato l'indice ha rimbalzato verso l'alto quando ha toccato
    // quel prezzo significa che il pavimento e' forte e occorrera' che l'indice accumuli forza maggiore per romperlo". Li calcola
    // supporti_resistenze.js (fasce a larghezza fissa di mezza escursione, forza = rimbalzi per grandezza e per eta') e qmdj_registro.js
    // scrive c.srTesto (supporto sotto e resistenza sopra entro una giornata) e c.srOstacolo (il livello che il trend ha DAVANTI).
    // PER ORA SOLO SCRITTA, SENZA VOTO: nei sei anni (qmdj_lavoro/sr_conto.js, sr_uscita.js, sr_giro.js, sr_giro_tratti.js) col livello forte
    // davanti il mercato segue il trend 53% · 52% (senza livello 49% · 50%), il tratto non gira di piu' (14% · 13% contro 18% · 19%) e uscire
    // al livello dimezza i pip di Lio. QMDJ_BIL_SR_PESO (0) da' il voto "non segue" quando l'ostacolo ha forza >= QMDJ_BIL_SR_FORZA (3).
    if (c.srTesto) { var srO = c.srOstacolo, srP = W.QMDJ_BIL_SR_PESO || 0, srForte = srO && srO.forza >= (W.QMDJ_BIL_SR_FORZA || 3);
      var srT = 'supporti e resistenze: ' + c.srTesto + (srO ? ' — il trend ' + trend + ' ha davanti ' + (trend === 'SHORT' ? 'il supporto' : 'la resistenza') + (srForte ? ' (forte)' : ' (debole)') : ' — il trend ' + trend + ' non ha livelli davanti entro una giornata');
      if (srForte && srP > 0) metti('supporto resistenza', srT + ' -> non segue', opp, srP); else voci.push({ k: 'supporto resistenza', t: srT, dir: null, peso: 0 }); }
    // S90 (Edu 02/12/2026: "Ho letto numerose carte in cui l'ora svolge un ruolo cruciale non solo per spiegare i movimenti importanti del giorno,
    // ma anche per capire la carta stessa e la sua predizione"; "Iniziamo con le modifiche del software"). Le forme delle ore dettate da Edu
    // (qmdj_ore.js), dalle 01 alle 19 GMT, ognuna una volta, col suo verso: una voce "ore della carta" di peso 1 col verso della somma.
    // Misura (qmdj_lavoro/ore_bilancia.js, sei anni, giornate sopra 10 pip, prima del 2024 · dal 2024): bilancia 53,1% · 52,3% -> 52,7% · 53,7%.
    // QMDJ_BIL_ORE=false la spegne; QMDJ_BIL_ORE_PESO cambia il peso.
    // S94 (Edu 03/12/2026, EURJPY 14/10/2026 seme Bing Shen, compatto in Kun con lo ZF: segue anche se lo ZF genera il TY; GBPUSD stessa
    // carta, seme Ji Hai, non segue): "se il seme e' compatto in un palazzo, questo puo' essere influente nell'interpretazione (dipende da cosa
    // fa questo palazzo nella carta), lo stesso in senso negativo se fa autoclash". Voce "ora del seme": l'ora della carta (anche fuori
    // dalle 01-19 GMT) letta con le forme delle ore + compatta nello ZF (segue) o nel TY (non segue), autoclash dello ZF (non segue) o del TY
    // (segue), ora che attiva il palazzo che lo ZF genera (non segue). Peso 1, verso della somma. QMDJ_BIL_SEME=false spegne.
    // S95 (Edu 03/12/2026, USDJPY 19/12/2024, 277 pip con il trend): "il Tai Sui sta su Qian, lo stelo del mese genera Qian, lo stelo del giorno
    // genera Qian. Quindi il Qi della data va su Qian". Voce "Qi della data": stelo dell'anno (Tai Sui), del mese e del giorno, ognuno nel
    // palazzo dello ZF o in un palazzo che lo genera: tutti e tre -> il Qi della data va sullo ZF, segue. Peso 1. QMDJ_BIL_QIDATA=false spegne.
    // Estensione mia SPENTA (QMDJ_BIL_QIDATA_TY=true): lo stesso sul TY -> non segue.
    // S95 (Edu 03/12/2026, EURJPY 20/11/2023): "Uno spirito importante che mi sono dimenticato di usare e' il cavallo postale. Si calcola a
    // partire dal ramo del giorno. In questa carta farebbe la differenza" (giorno Wu -> cavallo in Shen -> Kun, dove sta il TY; 120 contro).
    // Cavallo postale (Yi Ma): giorno Shen/Zi/Chen -> Yin; Yin/Wu/Xu -> Shen; Si/You/Chou -> Hai; Hai/Mao/Wei -> Si. Voce di bilancia, peso 1:
    // cavallo nel palazzo del TY -> non segue. QMDJ_BIL_CAVALLO=false spegne. Cavallo nel palazzo dello ZF -> segue (Edu 03/12/2026: "Certo, vale per tutti e due"), ACCESO
    // (QMDJ_BIL_CAVALLO_ZF=false spegne).
    if (W.QMDJ_BIL_CAVALLO !== false && zf && ty && zf !== ty && c.giorno) {
      var YM = { '申':'寅','子':'寅','辰':'寅','寅':'申','午':'申','戌':'申','巳':'亥','酉':'亥','丑':'亥','亥':'巳','卯':'巳','未':'巳' }, PBy = { '寅':8, '申':2, '亥':6, '巳':4 };
      var rm = YM[c.giorno[1]], qm = PBy[rm], NMR = { '寅':'Yin', '申':'Shen', '亥':'Hai', '巳':'Si' };
      // Edu 03/12/2026 (USDJPY 18/02/2026, cavallo nello ZF, 169 contro): "un TY vibrante controlla uno ZF untimely. Qui il cavallo postale corre
      // per perdere ancora di piu'". Il cavallo non e' un voto per il suo palazzo: fa correre quello che sta gia' succedendo fra ZF e TY. Quindi:
      // si pesano i due piatti nel mese (il palazzo che ospita il ramo del mese e' timely); il cavallo, nello ZF o nel TY, spinge verso chi pesa
      // di piu'. Solo a parita' di peso (EURJPY 20/11/2023) decide per il palazzo dove sta. QMDJ_BIL_CAVALLO_MODO='voto' rimette la mia prima
      // traduzione (un voto per il palazzo che lo ospita).
      if (qm === zf || qm === ty) { var PBc = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 };
        var pesoC = function (q) { var t = tempo(PEL[q], BEL[c.mese[1]]); return PBc[c.mese[1]] === q ? Math.max(t, 3) : t; }, wz = pesoC(zf), wt = pesoC(ty);
        var dove = qm === zf ? 'dello ZF (' + NOMEP[zf] + ')' : 'del TY (' + NOMEP[ty] + ')', segC, perche;
        if (W.QMDJ_BIL_CAVALLO_MODO === 'voto' || wz === wt) { segC = qm === zf; perche = W.QMDJ_BIL_CAVALLO_MODO === 'voto' ? '' : ', ZF e TY pesano uguale: decide il cavallo'; }
        else { segC = wz > wt; perche = segC ? ', lo ZF pesa piu\' del TY nel mese: il cavallo corre con lo ZF' : ', il TY pesa piu\' dello ZF nel mese: il cavallo corre con il TY'; }
        metti('cavallo postale', 'il cavallo postale (' + NMR[rm] + ') sta nel palazzo ' + dove + perche + (segC ? ' -> segue' : ' -> non segue'), segC ? trend : opp, 1); }
      // S95 (USDJPY 30/07/2026, 371 contro; cavallo Yin in Gen, ZF Kun, TY Qian). Edu 03/12/2026: "il cavallo postale puo' influenzare anche se
      // non coincide col palazzo del ZF o TY"; "Giusta interpretazione, ma ricordati che e' vero che il cavallo postale clasha il ZF ma anche
      // genera il TY". Cavallo in un terzo palazzo: di fronte allo ZF (lo clasha) o in un palazzo che genera il TY -> non segue; di fronte al
      // TY o in un palazzo che genera lo ZF -> segue (Edu sul cavallo: "vale per tutti e due"). Se le due cose si contraddicono, tace.
      // Lettura mia su USDJPY 30/10/2025 (stessi palazzi, 133 con): li' Gen e' vuoto coi vuoti dell'ora -> il cavallo vuoto non corre, tace.
      // QMDJ_BIL_CAVALLO_TERZO=false spegne; QMDJ_BIL_CAVALLO_VUOTO=false toglie la condizione del vuoto.
      else if (W.QMDJ_BIL_CAVALLO_TERZO !== false && qm) { var OPc = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, vuotoC = false;
        // S96, lettura mia su USDJPY 23/10/2024 (155 con), CONFERMATA da Edu 03/12/2026 ("Hai trovato la risposta da solo, bravo"): Gen e' vuoto per Chou (vuoti del giorno Geng Shen) ma il cavallo Yin non e'
        // vuoto, e il cavallo corre (genera lo ZF in Dui e drena il TY in Li: segue). In USDJPY 30/10/2025 era vuoto proprio Yin (vuoti dell'ora
        // Ding Wei) e il cavallo non ha corso. Quindi conta il vuoto del RAMO del cavallo, non del palazzo. QMDJ_BIL_CAVALLO_VUOTO='palazzo' rimette
        // il vuoto del palazzo (S95).
        if (W.QMDJ_BIL_CAVALLO_VUOTO === 'palazzo') { try { vuotoC = vuoto(c, qm, vuotiDi(c.giorno)) || vuoto(c, qm, vuotiCarta(c)); } catch (e) { vuotoC = false; } }
        else if (W.QMDJ_BIL_CAVALLO_VUOTO !== false) { try { vuotoC = vuotiDi(c.giorno).indexOf(rm) >= 0 || vuotiCarta(c).indexOf(rm) >= 0; } catch (e) { vuotoC = false; } }
        var contro = [], pro = [];
        if (OPc[qm] === zf) contro.push('clasha lo ZF'); if (GEN[PEL[qm]] === PEL[ty]) contro.push('genera il TY');
        // Lettura mia su USDJPY 02/07/2026 (143 contro: cavallo in Gen di fronte al TY Kun, ma Gen controlla lo ZF Kan): anche il controllo conta.
        if (W.QMDJ_BIL_CAVALLO_CTL !== false) { if (CTL[PEL[qm]] === PEL[zf]) contro.push('controlla lo ZF'); if (CTL[PEL[qm]] === PEL[ty]) pro.push('controlla il TY'); }
        if (OPc[qm] === ty) pro.push('clasha il TY'); if (GEN[PEL[qm]] === PEL[zf]) pro.push('genera lo ZF');
        // Edu 03/12/2026: "Per il cavallo conta anche chi drena e chi controlla". Controllo (sopra) confermato; drenaggio: lo ZF genera il palazzo
        // del cavallo (il cavallo drena lo ZF) -> non segue; il TY genera il palazzo del cavallo (drena il TY) -> segue. QMDJ_BIL_CAVALLO_DRENA=false spegne.
        if (W.QMDJ_BIL_CAVALLO_DRENA !== false) { if (GEN[PEL[zf]] === PEL[qm]) contro.push('drena lo ZF'); if (GEN[PEL[ty]] === PEL[qm]) pro.push('drena il TY'); }
        if (!vuotoC && contro.length && !pro.length) metti('cavallo postale', 'il cavallo postale (' + NMR[rm] + ') da ' + NOMEP[qm] + ' ' + contro.join(' e ') + ' -> non segue', opp, 1);
        else if (!vuotoC && pro.length && !contro.length) metti('cavallo postale', 'il cavallo postale (' + NMR[rm] + ') da ' + NOMEP[qm] + ' ' + pro.join(' e ') + ' -> segue', trend, 1); } }
    if (W.QMDJ_BIL_QIDATA !== false && zf && ty && zf !== ty && c.anno && c.mese && c.giorno) {
      var qd = function (dest) { var n = 0, tt = []; [['Tai Sui', c.anno], ['stelo del mese', c.mese], ['stelo del giorno', c.giorno]].forEach(function (x) {
        var q = palOf(c, stemOf(x[1])); if (!q) return; if (q === dest) { n++; tt.push(x[0] + ' in ' + NOMEP[dest]); } else if (GEN[PEL[q]] === PEL[dest] && PEL[zf] !== PEL[ty] && !(W.QMDJ_BIL_QIDATA_RIVALE !== false && q === (dest === zf ? ty : zf))) { n++;   /* S95 (EURJPY 20/11/2023: ZF e TY paralleli, chi genera l'uno genera anche l'altro: non conta) (USDJPY 07/08/2024, 198 contro): uno stelo della data seduto nel palazzo del rivale e' Qi del rivale, non va all'altro anche se quel palazzo lo genera */ tt.push(x[0] + ' da ' + NOMEP[q] + ' genera ' + NOMEP[dest]); } }); return { n: n, t: tt.join(', ') }; };
      var qZ = qd(zf), qT = qd(ty);
      // S95 (USDJPY 02/07/2026, 143 contro: ZF in Kan, ramo del mese Wu in Li di fronte): se il ramo del mese sta nel palazzo opposto, il mese
      // clasha quel contendente: il Qi della data non va a lui. QMDJ_BIL_QIDATA_CLASHMESE=false spegne.
      var PBq = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 }, OPq = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 };
      if (W.QMDJ_BIL_QIDATA_CLASHMESE !== false) { if (PBq[c.mese[1]] === OPq[zf]) qZ.n = 0; if (PBq[c.mese[1]] === OPq[ty]) qT.n = 0; }
      if (qZ.n === 3) metti('Qi della data', 'il Qi della data va sullo ZF (' + qZ.t + ') -> segue', trend, 1);
      else if (qT.n === 3 && W.QMDJ_BIL_QIDATA_TY === true) metti('Qi della data', 'il Qi della data va sul TY (' + qT.t + ') -> non segue', opp, 1); }
    if (W.QMDJ_BIL_SEME !== false && c.tipo === 'oraria') { var QOs = W.XKDGQimenOre || (typeof require !== 'undefined' ? (function () { try { return require('./qmdj_ore.js'); } catch (e) { return null; } })() : null);
      var OQs = null; try { OQs = QOs && QOs.ore ? QOs.ore(c, null) : null; } catch (e) { OQs = null; }
      var oS = OQs ? OQs['子丑寅卯辰巳午未申酉戌亥'.indexOf(c.pilastro[1])] : null;
      // ZF e TY nello stesso palazzo (es. USDJPY 30/01/2026, fu yin, seme Geng Shen compatto in Kun, 161 contro): il seme compatto li' sta con
      // tutti e due e non dice chi vince: la voce tace. QMDJ_BIL_SEME_STESSO=true la fa parlare lo stesso.
      var zfS = null, tyS = null, HOMES = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' };
      for (var zS = 1; zS <= 9; zS++) if (zS !== 5 && c.palaces[zS].zhiFu) zfS = zS;
      if (zfS) for (zS = 1; zS <= 9; zS++) if (zS !== 5 && c.palaces[zS].star === HOMES[zfS]) tyS = zS;
      if (zfS && zfS === tyS && W.QMDJ_BIL_SEME_STESSO !== true) oS = null;
      // S97 (Edu 03/12/2026, USDJPY 13/02/2024, seme Ren Chen con Chen vuoto del giorno): "Il seme e la porta View sono vuoti quindi non possono
      // clashare lo ZF". Ramo del seme nei vuoti del giorno -> la voce dell'ora del seme tace. QMDJ_BIL_SEME_VUOTO=false spegne.
      if (oS && W.QMDJ_BIL_SEME_VUOTO !== false && vuotiDi(c.giorno).indexOf(c.pilastro[1]) >= 0) oS = null;
      if (oS) { var vS = 0, nS = [], fyS = W.QMDJ_BIL_ORE_FANYIN !== false && fanYinTotale(c);
        // Edu 03/12/2026: "L'autoclash eccita un palazzo timely ma deprime uno untimely". Timely = il palazzo ha l'elemento del mese o ne e' generato;
        // untimely tutto il resto. ZF timely eccitato: segue; ZF untimely depresso: non segue; per il TY il contrario.
        // QMDJ_BIL_SEME_AUTO='negativo' rimette la prima versione (autoclash sempre negativo per il palazzo).
        // S95 (Edu 03/12/2026): "Il palazzo che ospita il ramo del mese e' comunque timely anche se l'elemento non coincide" (ramo suo, o portato
        // dalla stella o dalla porta che ha casa nel palazzo del ramo del mese). QMDJ_BIL_SEME_MESEOSPITE=false spegne.
        var PBm = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 }, STH = { Grass:2, Rice:1, Aggressor:3, Assistant:4, Heart:6, Pillar:7, Official:8, Hero:9 }, DHm = { Rest:1, Birth:8, Injury:3, Delusion:4, View:9, Death:2, Shocking:7, Open:6 };
        var ospitaMese = function (q) { var pm = PBm[c.mese[1]], d = c.palaces[q]; return q === pm || STH[d.star] === pm || DHm[d.doorName || d.door] === pm; };
        var untS = function (q) { if (W.QMDJ_BIL_SEME_MESEOSPITE !== false && ospitaMese(q)) return false; return tempo(PEL[q], BEL[c.mese[1]]) < (W.QMDJ_BIL_SEME_UNT === 'controllo' ? 2 : 3); }   /* Edu 03/12 ("Non sai piu' che significa untimely??"): timely = stesso elemento del mese o generato dal mese; tutto il resto e' untimely (anche il palazzo che genera il mese) */, autoNeg = W.QMDJ_BIL_SEME_AUTO === 'negativo';
        var zfT = !autoNeg && zfS && !untS(zfS), tyT = !autoNeg && tyS && !untS(tyS);
        // 'stretto': timely solo se il palazzo ha l'elemento del mese o ne e' generato; il palazzo che genera il mese (ne' timely ne' untimely) tace.
        var medS = function (q) { return W.QMDJ_BIL_SEME_TIMELY === 'stretto' && tempo(PEL[q], BEL[c.mese[1]]) === 2; };
        var BASE_S = { completoZF: [1, 'compatta nello ZF'], completoTY: [-1, 'compatta nel TY'], autoZF: zfT ? [1, 'autoclash che eccita lo ZF timely'] : [-1, autoNeg ? 'autoclash dello ZF' : 'autoclash che deprime lo ZF untimely'], autoTY: tyT ? [-1, 'autoclash che eccita il TY timely'] : [1, autoNeg ? 'autoclash del TY' : 'autoclash che deprime il TY untimely'], drenaZF: [-1, 'attiva il palazzo che lo ZF genera'] };
        // S95 (USDJPY 19/12/2024, seme Ji You, autoclash dello ZF Qian untimely nel mese Zi, 277 pip con il trend): il TY sta in Li, morto
        // d'inverno e clashato dal ramo del mese: lo ZF depresso resta comunque piu' forte. L'autoclash che deprime lo ZF untimely non conta
        // se il TY e' ancora piu' untimely nel mese. PROVA MIA, SPENTA (QMDJ_BIL_SEME_RELATIVO=true): dal 2024 -248 pip, su 39 carte cambiate 6 giuste.
        if (W.QMDJ_BIL_SEME_RELATIVO === true && !autoNeg && zfS && tyS && !zfT && tempo(PEL[tyS], BEL[c.mese[1]]) < tempo(PEL[zfS], BEL[c.mese[1]])) delete BASE_S.autoZF;
        // S95 (Edu 03/12/2026 su USDJPY 19/12/2024: "l'autoclash eccita il commander e il trend prosegue con forza"): ZF untimely ma TY ancora
        // piu' untimely nel mese -> l'autoclash eccita lo ZF (segue). QMDJ_BIL_SEME_ECCITA='relativo' accende (prova).
        // QMDJ_BIL_SEME_ECCITA='commander': il tempo dello ZF si legge sullo stelo del Commander nel cielo del suo palazzo (Ren acqua nel mese Zi = timely).
        // S95 (Edu 03/12/2026, USDJPY 19/12/2024): "qui hai solo due contendenti, lo ZF e il TY ... ragionare con il principio della bilancia: vince
        // l'altro piatto se pesa di piu'. Ma se il tuo piatto pesa poco e l'altro di meno vince il tuo"; "il palazzo che ospita il ramo del mese e'
        // comunque timely". ACCESA (default; QMDJ_BIL_SEME_ECCITA='palazzo' torna alla regola del palazzo): l'autoclash (sullo ZF o sul TY) eccita il piatto piu' pesante nel mese e deprime il
        // piu' leggero: ZF piu' timely del TY -> segue, meno -> non segue; pari -> regola del palazzo timely/untimely.
        if ((W.QMDJ_BIL_SEME_ECCITA || 'bilancia') === 'bilancia' && !autoNeg && zfS && tyS && zfS !== tyS) {
          var PBm = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 };
          var pesoM = function (q) { var t = tempo(PEL[q], BEL[c.mese[1]]); return PBm[c.mese[1]] === q ? Math.max(t, 3) : t; };
          var pz = pesoM(zfS), pt = pesoM(tyS);
          if (pz !== pt) { var segueB = pz > pt, ttB = segueB ? 'lo ZF pesa piu\' del TY nel mese' : 'il TY pesa piu\' dello ZF nel mese';
            // S96, lettura mia su USDJPY 17/07/2024 (seme Ji Chou, autoclash di ZF Dui e TY Kun nel mese Wei, 220 con il trend): la bilancia di
            // Edu viene da una carta di due contendenti (USDJPY 19/12/2024, TY Li che controlla lo ZF Qian). Qui il TY GENERA lo ZF: il TY piu'
            // pesante, eccitato, passa il qi allo ZF -> segue. Non se il TY ha un clash interno (USDJPY 07/08/2024, stessi palazzi, 198
            // contro: Xin sopra Yi in Kun, il qi si disperde; e' gia' la regola dello ZFTY "il TY genera lo ZF ma ha un clash interno"). DA VALIDARE. QMDJ_BIL_SEME_GENERA=false spegne.
            if (!segueB && W.QMDJ_BIL_SEME_GENERA !== false && GEN[PEL[tyS]] === PEL[zfS] && !clashInterno(c, tyS)) { segueB = true; ttB = 'il TY pesa piu\' dello ZF nel mese ma lo genera: l\'eccitazione passa allo ZF'; }
            BASE_S.autoZF = [segueB ? 1 : -1, 'autoclash dello ZF: ' + ttB]; BASE_S.autoTY = [segueB ? 1 : -1, 'autoclash del TY: ' + ttB]; } }
        if (W.QMDJ_BIL_SEME_ECCITA === 'commander' && !autoNeg && zfS) { var SELc = { '甲':'L','乙':'L','丙':'F','丁':'F','戊':'E','己':'E','庚':'M','辛':'M','壬':'W','癸':'W' }, stZ = c.palaces[zfS].tiH;
          if (stZ && SELc[stZ]) { var tZc = tempo(SELc[stZ], BEL[c.mese[1]]) >= 3; BASE_S.autoZF = tZc ? [1, 'autoclash che eccita il Commander timely'] : [-1, 'autoclash che deprime il Commander untimely']; } }
        if (W.QMDJ_BIL_SEME_ECCITA === 'relativo' && !autoNeg && zfS && tyS && !zfT && tempo(PEL[tyS], BEL[c.mese[1]]) < tempo(PEL[zfS], BEL[c.mese[1]])) BASE_S.autoZF = [1, 'autoclash che eccita lo ZF (il TY e\' piu\' untimely)'];
        // S95 (USDJPY 19/12/2024): prova mia, SPENTA. Edu (03/12/2026): "You potrebbe stare in Pillar o Shocking" -> il ramo portato da
        // stella o porta vale. QMDJ_BIL_SEME_PORTATO=false toglie l'autoclash portato dalla voce del seme (dal 2024 +959 pip, prima -481).
        if (W.QMDJ_BIL_SEME_PORTATO === false) { if (oS.autoZFlato === 'portato') delete BASE_S.autoZF; if (oS.autoTYlato === 'portato') delete BASE_S.autoTY; }
        // S96, lettura mia su USDJPY 27/11/2024 (seme Gui Wei compatto in Kun, TY con la porta Death, 184 con il trend; l'ora Gui Wei 6 pip):
        // la porta Death nel palazzo del TY "non porta benefici" (Edu): il seme compatto nel TY non lo rafforza. DA VALIDARE. QMDJ_SEME_DEATH=false spegne.
        // S96 (Edu 03/12/2026, EURJPY 12/02/2025, 201 contro): "TY generato dal ZS con il seme compatto su Kan che clasha ZF". Il seme compatto nel TY
        // vale anche col ramo portato da stella o porta; se il TY sta di fronte allo ZF lo clasha: non segue, e l'autoclash dello ZF (lo stesso ramo
        // che cade nel TY) non lo eccita. QMDJ_BIL_SEME_OPPOSTO=false spegne.
        var cTYp = oS.completoTY || (W.QMDJ_BIL_SEME_OPPOSTO !== false && oS.completoTYportato);
        if (W.QMDJ_BIL_SEME_OPPOSTO !== false && cTYp && zfS && tyS) { var OPs = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 };
          if (OPs[zfS] === tyS) { BASE_S.completoTY = [-1, 'compatta nel TY, di fronte allo ZF: lo clasha']; delete BASE_S.autoZF; oS = Object.assign({}, oS, { completoTY: true }); } }
        if (W.QMDJ_SEME_DEATH !== false && tyS && c.palaces[tyS].doorCode === 'Si') delete BASE_S.completoTY;
        if (!autoNeg && zfS && medS(zfS)) delete BASE_S.autoZF; if (!autoNeg && tyS && medS(tyS)) delete BASE_S.autoTY;
        var semeV = W.QMDJ_BIL_SEME_SOLO || 'base', visS = {}, FS = semeV === 'base' ? [{ completoZF: BASE_S.completoZF, completoTY: BASE_S.completoTY, autoZF: BASE_S.autoZF, autoTY: BASE_S.autoTY }] : semeV === 'ruoli' ? [BASE_S] : [BASE_S, FOR_ORE];   // default 'base' (compatta/autoclash di ZF e TY, le parole di Edu); 'ruoli' anche il drenaggio, 'tutte' anche le forme delle ore (prove mie). Sei anni sopra 10 pip, pip prima del 2024 · dal 2024: spenta 9.304 · 3.791; base 7.641 · 4.865; ruoli 6.597 · 4.824; tutte 6.831 · 4.784
        FS.forEach(function (F) { for (var fk in F) if (F[fk] && oS[fk] && !visS[fk] && !(LARGHE_ORE[fk] && W.QMDJ_ORE_LARGHE !== true) && !(F[fk][0] < 0 && oS.tyVuotoPena && TYVINCE_ORE[fk]) && !(F[fk][0] > 0 && oS.zfVuotoGiorno && fk !== 'riempieZFvuotoVota' && fk !== 'drenaTY' && W.QMDJ_BIL_ORE_ZFVUOTO !== false) && !(F[fk][0] > 0 && fyS)) { visS[fk] = 1; vS += F[fk][0]; nS.push(F[fk][1]); } });
        if (vS) metti('ora del seme', 'ora del seme ' + c.pilastro + ': ' + nS.join(', ') + (vS > 0 ? ' -> segue' : ' -> non segue'), vS > 0 ? trend : opp, W.QMDJ_BIL_SEME_PESO || 1);
        else if (nS.length) voci.push({ k: 'ora del seme', t: 'ora del seme ' + c.pilastro + ': ' + nS.join(', ') + ' (si annullano)', dir: null, peso: 0 }); } }
    if (W.QMDJ_BIL_ORE !== false && c.tipo === 'oraria') { var QOr = W.XKDGQimenOre || (typeof require !== 'undefined' ? (function () { try { return require('./qmdj_ore.js'); } catch (e) { return null; } })() : null);
      var FOR = FOR_ORE;
      // Edu 02/12/2026 (EURJPY 09/12/2025): col TY vuoto e penalizzato le forme che fanno vincere il TY non agiscono.
      var TYVINCE = TYVINCE_ORE;
      var OQ = null; try { OQ = QOr && QOr.ore ? QOr.ore(c, null) : null; } catch (e) { OQ = null; } var fyTotOre = W.QMDJ_BIL_ORE_FANYIN !== false && fanYinTotale(c);
      if (OQ) { var vO = 0, visO = {}, nomi = []; for (var hO = 1; hO <= 9; hO++) { var oO = OQ[hO]; if (!oO || (oO.bloccataStagione && W.QMDJ_BIL_ORE_BLOCCO === true)) continue;   // blocco per stagione su tutte le forme: estensione di Claude, SPENTA (Edu su GBPUSD 09/12/2025 l'ha letta in altro modo)
          // Edu (EURJPY 05/10/2026: "nell'ora dello schema il cross e' andato all'opposto del trend, e' quello che ci si aspetta in una carta fan yin")
          // e GBPUSD 25/11/2025 (fan yin totale, l'ora che spinge lo ZF va contro): nel fan yin totale le forme "segue" delle ore non agiscono.
          for (var fk in FOR) if (oO[fk] && !visO[fk] && !(LARGHE_ORE[fk] && W.QMDJ_ORE_LARGHE !== true) && !(FOR[fk][0] < 0 && oO.tyVuotoPena && TYVINCE[fk]) && !(FOR[fk][0] > 0 && oO.zfVuotoGiorno && fk !== 'riempieZFvuotoVota' && fk !== 'drenaTY' && W.QMDJ_BIL_ORE_ZFVUOTO !== false) && !(FOR[fk][0] > 0 && fyTotOre)) { visO[fk] = 1; vO += FOR[fk][0]; nomi.push(FOR[fk][1] + ' (' + oO.pilastro + ')'); } }
        // Edu 02/12/2026 (GBPUSD 25/11/2025: "e' questo Gen attivato tre volte ad impedire la vittoria dello ZF"; EURJPY 02/09/2026: "Kun e' attivato
        // ben tre volte"). Voce di giornata: il palazzo che controlla lo ZF ospita lo stelo del giorno (prima attivazione) e almeno due ore lo
        // attivano (attivaNemicoZF di qmdj_ore.js): tre attivazioni, lo ZF non vince -> non segue. QMDJ_BIL_NEMICO3=false la spegne.
        // S110 (Edu 18/12/2026, EURUSD 18/12/2026: Qian tutto vuoto, le ore Ren Chen e Jia Wu che lo "accendevano" sono andate col trend; "Cabla la
        // correzione"): il voto non conta quando il palazzo nemico e' TUTTO vuoto coi vuoti del giorno (cio' che e' vuoto non agisce). Il ramo del mese
        // riempie il vuoto (Edu 24/10). QMDJ_BIL_NEMICO3_VUOTO=false rimette il voto com'era.
        if (W.QMDJ_BIL_NEMICO3 !== false) { var nN = 0, oreN = [], palN = 0; for (var hN = 1; hN <= 9; hN++) if (OQ[hN] && OQ[hN].attivaNemicoZF) { nN++; oreN.push(OQ[hN].pilastro); palN = OQ[hN].attivaNemicoZFpal || palN; }
          var vuN = vuotiDi(c.giorno), nemVuoto = W.QMDJ_BIL_NEMICO3_VUOTO !== false && palN && PBR[palN] && PBR[palN].split('').every(function (b) { return vuN.indexOf(b) >= 0; }) && PBR[palN].indexOf(c.mese[1]) < 0;
          if (nN >= 2 && nemVuoto) voci.push({ k: 'palazzo nemico attivato tre volte', t: 'il palazzo che controlla lo ZF ospita il giorno ed e\' attivato dalle ore ' + oreN.join(', ') + ', ma e\' tutto vuoto: non agisce', dir: null, peso: 0 });
          else if (nN >= 2) metti('palazzo nemico attivato tre volte', 'il palazzo che controlla lo ZF ospita il giorno ed e\' attivato dalle ore ' + oreN.join(', ') + ' -> non segue', opp, 1); }
        // S98 (Edu 04/12/2026, EURUSD 04/12/2026, ZF in Kun untimely nel mese Hai, salita contro il trend all'ora Ding Wei 13-15 GMT): "Ding Wei
        // e' un autoclash piuttosto forte considerato che Ding sta in Gen e Wei in Kun". L'autoclash dello ZF nelle ore della carta (01-19 GMT,
        // fuori l'ora del seme che ha la sua voce) vota con la stessa regola dell'ora del seme: eccita il piatto piu' pesante nel mese (ZF contro
        // TY, il palazzo del ramo del mese pesa almeno timely), deprime il piu' leggero; pari: ZF timely eccitato, untimely depresso.
        // Misura sei anni sopra 10 pip (bilancia, prima 2024 · dopo): spenta +4.231 · +4.692; accesa nella forma letta da Edu (stelo nel palazzo
        // di fronte, ramo dello ZF) +3.045 · +3.859; con tutti i lati +1.920 · +3.453. Estendere la lettura di una carta a tutte le ore e' mio:
        // SPENTA finche' le carte dove sbaglia non danno la condizione mancante. QMDJ_BIL_ORE_AUTOZF=true accende; QMDJ_BIL_ORE_AUTOZF_LATO
        // (default 'ramo'; 'ramo,stelo,portato' tutti) sceglie la forma.
        if (W.QMDJ_BIL_ORE_AUTOZF === true) { var zA = null, tA = null, HA = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, qA2;
          for (qA2 = 1; qA2 <= 9; qA2++) if (qA2 !== 5 && c.palaces[qA2].zhiFu) zA = qA2;
          if (zA) for (qA2 = 1; qA2 <= 9; qA2++) if (qA2 !== 5 && c.palaces[qA2].star === HA[zA]) tA = qA2;
          var oreA = []; for (var hA = 1; hA <= 9; hA++) { var oA = OQ[hA]; if (oA && oA.autoZF && oA.pilastro !== c.pilastro && (W.QMDJ_BIL_ORE_AUTOZF_LATO || 'ramo').indexOf(oA.autoZFlato) >= 0) oreA.push(oA.pilastro); }
          if (zA && oreA.length) { var PBa = { '子':1,'丑':8,'寅':8,'卯':3,'辰':4,'巳':4,'午':9,'未':2,'申':2,'酉':7,'戌':6,'亥':6 };
            var pesoA = function (q) { var t = tempo(PEL[q], BEL[c.mese[1]]); return PBa[c.mese[1]] === q ? Math.max(t, 3) : t; };
            var pzA = pesoA(zA), ptA = tA && tA !== zA ? pesoA(tA) : null, sgA, ttA;
            if (ptA !== null && pzA !== ptA) { sgA = pzA > ptA; ttA = sgA ? 'lo ZF pesa piu\' del TY nel mese: lo eccita' : 'il TY pesa piu\' dello ZF nel mese: lo deprime'; }
            else { sgA = pzA >= 3; ttA = sgA ? 'ZF timely: lo eccita' : 'ZF untimely: lo deprime'; }
            metti('autoclash dello ZF nelle ore', 'autoclash dello ZF nelle ore ' + oreA.join(', ') + ': ' + ttA + (sgA ? ' -> segue' : ' -> non segue'), sgA ? trend : opp, W.QMDJ_BIL_ORE_AUTOZF_PESO || 1); } }
        if (vO) metti('ore della carta', 'ore della carta: ' + nomi.join(', ') + ' -> ' + (vO > 0 ? 'segue' : 'non segue'), vO > 0 ? trend : opp, W.QMDJ_BIL_ORE_PESO === undefined ? 1 : W.QMDJ_BIL_ORE_PESO);
        else if (nomi.length) voci.push({ k: 'ore della carta', t: 'ore della carta: ' + nomi.join(', ') + ' -> si annullano', dir: null, peso: 0 }); } }
    var L = 0, S = 0; for (k = 0; k < voci.length; k++) { if (voci[k].dir === 'LONG') L += voci[k].peso; else if (voci[k].dir === 'SHORT') S += voci[k].peso; }
    if (L === S && fyOn && W.QMDJ_BIL_FY_PARI === true) { metti('fan yin senza parita', 'carta fan yin a conti pari: il tavolo e\' ribaltato, la parita\' non esiste -> non segue', opp, 1); if (opp === 'LONG') L += 1; else S += 1; }
    var dir = L > S ? 'LONG' : S > L ? 'SHORT' : null;
    return { voci: voci, long: L, short: S, dir: dir, segue: dir ? dir === trend : null };
  }

  // PREVISIONE A PRIORI SULLE 1080 CARTE (Edu 25/11/2026: "Analizzare tutte le 1080 carte qimen e fare una predizione a priori su
  // ciascuna di esse e poi verificare sullo storico incluso gli ultimi giorni quante di queste previsioni si sono avverate").
  // La carta da sola (ju, dun, pilastro dell'ora) non conosce giorno, mese e anno: la bilancia qui usa SOLO cio' che sta nella carta.
  // Voci, peso 1 salvo il fan yin: ZF contro TY (controlla / genera); ZF (Jia) sopra Geng; clash interno e penalita' Ji-Geng nel
  // palazzo del TY; combinazione che blocca ZF o TY; ZF o TY tutto vuoto coi vuoti dell'ora; fan yin totale (3) o di sole stelle e
  // steli (1). Restano fuori: DS, vuoti del giorno, forza nel mese, Tai Sui, View che spinge in su (da' un verso, non segue/non segue).
  // bilanciaCarta(c) -> { voci: [{ k, t, segue, peso }], pro, contro, segue: true | false | null }
  function bilanciaCarta(c) {
    if (!c || !c.palaces) return null;
    var HOME = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, zf = null, ty = null, k, voci = [];
    var metti = function (ch, t, sg, w) { voci.push({ k: ch, t: t, segue: sg, peso: w === undefined ? 1 : w }); };
    for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].zhiFu) zf = k;
    if (zf) for (k = 1; k <= 9; k++) if (k !== 5 && c.palaces[k].star === HOME[zf]) ty = k;
    if (zf && ty && zf !== ty) { var a = PEL[zf], b = PEL[ty];
      if (CTL[a] === b) metti('ZF controlla TY', 'lo ZF (' + NOMEP[zf] + ') controlla il TY (' + NOMEP[ty] + ')', true);
      else if (CTL[b] === a) metti('TY controlla ZF', 'il TY (' + NOMEP[ty] + ') controlla lo ZF (' + NOMEP[zf] + ')', false);
      else if (GEN[a] === b) metti('ZF genera TY', 'lo ZF (' + NOMEP[zf] + ') genera il TY (' + NOMEP[ty] + ')', false);
      else if (GEN[b] === a) metti('TY genera ZF', 'il TY (' + NOMEP[ty] + ') genera lo ZF (' + NOMEP[zf] + ')', true);
      var xt = c.palaces[ty], pena = false; [xt.tiH, xt.ti2H].forEach(function (t) { [xt.diH, xt.di2H].forEach(function (e) { if ((t === '己' && e === '庚') || (t === '庚' && e === '己')) pena = true; }); });
      if (pena) metti('penalita TY', 'penalita\' Ji-Geng nel palazzo del TY (' + NOMEP[ty] + ')', true);
      if (clashInterno(c, ty)) metti('clash interno TY', 'clash interno nel palazzo del TY (' + NOMEP[ty] + ')', true);
      if (bloccato(c, ty)) metti('TY bloccato', 'il TY e\' bloccato da una combinazione fra cielo e terra', true);
      var vuT = vuotiCarta(c), tuttoV = function (q) { var br = PBR[q], i; for (i = 0; i < br.length; i++) if (vuT.indexOf(br[i]) < 0) return false; return true; };
      if (tuttoV(ty)) metti('TY vuoto', 'il TY (' + NOMEP[ty] + ') e\' nel vuoto ' + ((W.QMDJ_VUOTI || 'giorno') === 'ora' ? 'dell\'ora' : 'del giorno'), true);
    }
    if (zf) { var xz = c.palaces[zf];
      if ((xz.diH === '庚' || xz.di2H === '庚') && !(W.QMDJ_BIL_GENG_YI !== false && [xz.tiH, xz.ti2H, xz.diH, xz.di2H].indexOf('乙') >= 0)) metti('ZF sopra Geng', 'lo ZF (Jia) in ' + NOMEP[zf] + ' sta sopra Geng', false);
      if (bloccato(c, zf)) metti('ZF bloccato', 'lo ZF e\' bloccato da una combinazione fra cielo e terra', false);
      var vuZ = vuotiCarta(c), brz = PBR[zf], tv = true; for (k = 0; k < brz.length; k++) if (vuZ.indexOf(brz[k]) < 0) tv = false;
      if (tv) metti('ZF vuoto', 'lo ZF (' + NOMEP[zf] + ') e\' nel vuoto ' + ((W.QMDJ_VUOTI || 'giorno') === 'ora' ? 'dell\'ora' : 'del giorno'), false); }
    var OPf = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4 }, fyS = true; for (k in OPf) if (c.palaces[k].tiH !== c.palaces[OPf[k]].diH) { fyS = false; break; }
    if (fanYinTotale(c)) metti('fan yin totale', 'fan yin totale (stelle, steli e porte)', false, 3);
    else if (fyS) metti('fan yin di stelle e steli', 'fan yin di sole stelle e steli', false, 1);
    var pro = 0, con = 0; voci.forEach(function (v) { if (v.segue) pro += v.peso; else con += v.peso; });
    return { voci: voci, pro: pro, contro: con, zf: zf, ty: ty, segue: pro > con ? true : con > pro ? false : null };
  }
  // cartaDi(ju, dun, pilastro): la carta rotante di un ju e di un'ora, senza data (per la tavola delle 1080).
  function cartaDi(ju, dun, gz) { var c = engine().getRotatingHourChart(2026, 1, 1, gz[0], gz[1], null, { ju: ju, dun: dun }); if (c) { c.pilastro = gz; c.ju = c.ju || ju; c.dun = c.dun || dun; } return c; }

  var API = { lettura: lettura, flussoQi: flussoQi, yongShen: yongShen, azioniYS: azioniYS, bilanciaCarta: bilanciaCarta, cartaDi: cartaDi, unito: unito, unitoCascata: unitoCascata, bilancia: bilancia, oreCarta: oreCarta, sostegnoZF: sostegnoZF, fanYinTotale: fanYinTotale, wuInternoZfEsterno: wuInternoZfEsterno, letturaBase: letturaBase, viewSu: viewSu, zfVuotoGiorno: zfVuotoGiorno, wuBirth: wuBirth, giornoOra: giornoOra, oraria: oraria, giornaliera: giornaliera, testo: testo, hourGZ: hourGZ, juOraria: juOraria, juGiornaliera: juGiornaliera };
  W.XKDGQimen = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
