/* qmdj_ore.js — Le ore che eccitano il Commander (Edu, 28/10/2026).
 * Dottrina di Edu: "quando l'ora colpisce il Commander il trend accelera". Casi letti da Edu:
 *   - stelo dell'ora nel palazzo del Commander + ramo dell'ora OPPOSTO a un ramo del palazzo (EURUSD 05/10/2026, 辛丑 su Kun)
 *   - stelo dell'ora nel palazzo del Commander + ramo IDENTICO, nel suo stesso palazzo (EURUSD 07/10/2026, 戊辰 su Xun)
 *   - il ramo conta anche se e' contenuto nella STELLA o nella PORTA del palazzo (ramo del loro palazzo d'origine):
 *     GBPUSD e USDCHF 14/10/2026, 甲午 (甲 sotto 辛 col Commander, 午 nella stella Hero)
 *   - basta anche il solo stelo (EURJPY 07/10/2026, 戊辰 con 戊 in Kun col Commander), e li' il ramo arriva
 *     attraverso un PONTE: 壬 su Li genera il Commander e 壬 contiene 辰 (六仪 di 甲辰)
 * La carta e' quella del giorno (carta oraria col seme del cross, XKDGQimen.oraria). Le ore sono quelle della
 * giornata di trading (00:00-21:00 GMT), pilastro dell'ora con lo stelo del giorno della carta.
 * Uso: XKDGQimenOre.ore(carta) -> [{ ramo, pilastro, ecc, forma, motivo }] per i 12 rami.
 *      XKDGQimenOre.oreGMT(ramo) -> le barre orarie GMT (00..20) che cadono in quel ramo.
 */
(function () {
  var W = typeof window !== 'undefined' ? window : globalThis;
  var BR = '子丑寅卯辰巳午未申酉戌亥', ST = '甲乙丙丁戊己庚辛壬癸';
  var HOUR_STEM_START = { '甲': 0, '己': 0, '乙': 2, '庚': 2, '丙': 4, '辛': 4, '丁': 6, '壬': 6, '戊': 8, '癸': 8 };
  var PB = { 1: '子', 8: '丑寅', 3: '卯', 4: '辰巳', 9: '午', 2: '未申', 7: '酉', 6: '戌亥' };
  var PEL = { 1: 'acqua', 2: 'terra', 3: 'legno', 4: 'legno', 6: 'metallo', 7: 'metallo', 8: 'terra', 9: 'fuoco' };
  var GEN = { legno: 'fuoco', fuoco: 'terra', terra: 'metallo', metallo: 'acqua', acqua: 'legno' };
  var DOORHOME = { Rest: 1, Birth: 8, Injury: 3, Delusion: 4, View: 9, Death: 2, Shocking: 7, Open: 6 };
  // S94 (Edu 03/12/2026, NZDUSD 03/12/2026, ora Ji Chou, autoclash in Kun fra lo ZF in Li e il TY in Dui): "l'autoclash di Kun fa da ponte con
  // il TY ma il problema e' la porta Death che blocca". Un palazzo ponte (o che lo ZF genera) con la porta Death non passa il qi: le ore che lo
  // attivano (attivaPonteTY, drenaZF, drenaZFgiorno, drenaZFauto) non agiscono. QMDJ_ORE_DEATH_BLOCCA=false spegne.
  var deathBlocca = function (c, q) { var d = c.palaces[q]; return W.QMDJ_ORE_DEATH_BLOCCA !== false && d && (d.doorName || d.door) === 'Death'; };
  var STARHOME = { Grass: 1, Rice: 2, Aggressor: 3, Assistant: 4, Heart: 6, Pillar: 7, Official: 8, Hero: 9 };
  var YIR = { '戊': '子', '己': '戌', '庚': '申', '辛': '午', '壬': '辰', '癸': '寅' };   // il 六仪 contiene il ramo
  var LIUHE = { '子': '丑', '丑': '子', '寅': '亥', '亥': '寅', '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰', '巳': '申', '申': '巳', '午': '未', '未': '午' };   // 六合
  var XUN = { '子': '戊', '戌': '己', '申': '庚', '午': '辛', '辰': '壬', '寅': '癸' };   // 甲 si nasconde sotto il 六仪 del suo 旬

  function hourGZ(dayStem, hb) { return ST[(HOUR_STEM_START[dayStem] + BR.indexOf(hb)) % 10] + hb; }
  function stemVisibile(gz) {   // 甲 -> il 六仪 sotto cui si nasconde
    if (gz[0] !== '甲') return gz[0];
    var lead = BR[((BR.indexOf(gz[1]) - ST.indexOf(gz[0])) % 12 + 12) % 12];
    return XUN[lead];
  }
  function clash(a, b) { return Math.abs(BR.indexOf(a) - BR.indexOf(b)) === 6; }
  function palDi(c, s) { for (var p = 1; p <= 9; p++) if (p !== 5 && (c.palaces[p].tiH === s || c.palaces[p].ti2H === s)) return p; return null; }
  function palCommander(c) { for (var p = 1; p <= 9; p++) if (p !== 5 && c.palaces[p].deity === 'Commander') return p; return null; }
  // rami del palazzo: i suoi + quello della porta e della stella (palazzo d'origine), Edu 27-28/10/2026
  function ramiPalazzo(c, p) {
    var d = c.palaces[p], r = { proprio: PB[p], porta: PB[DOORHOME[d.doorName || d.door]] || '', stella: PB[STARHOME[d.star]] || '' };
    return r;
  }

  // rami contenuti in un palazzo: i suoi, quello della porta e della stella (palazzo d'origine), i 六仪 degli steli (cielo e terra)
  function contiene(c, p) {
    var d = c.palaces[p], L = [], r = ramiPalazzo(c, p), k;
    r.proprio.split('').forEach(function (b) { L.push([b, 'nel palazzo']); });
    r.stella.split('').forEach(function (b) { L.push([b, 'nella stella ' + d.star]); });
    r.porta.split('').forEach(function (b) { L.push([b, 'nella porta ' + (d.doorName || d.door)]); });
    [d.tiH, d.ti2H, d.diH].forEach(function (s) { if (s && YIR[s]) L.push([YIR[s], 'in ' + s]); });
    return L;
  }
  // Edu 28/10/2026: lo stelo che sta con lo ZF (Commander) corrisponde a un'ora, e il suo ramo
  // sta nello stesso palazzo, o nel palazzo contrario (clash), o nel palazzo che genera lo ZF
  function oraCommander(c, gz) {
    var pc = palCommander(c); if (!pc) return null;
    var st = stemVisibile(gz), hb = gz[1], ps = palDi(c, st);
    var out = { ramo: hb, pilastro: gz, stelo: st, palCmd: pc, ecc: false, forma: null, motivo: '' };
    if (ps !== pc) return out;
    out.ecc = true;
    var i, L = contiene(c, pc);
    for (i = 0; i < L.length; i++) if (clash(hb, L[i][0])) { out.forma = 'opposta'; out.motivo = st + ' col Commander, ' + hb + ' clasha ' + L[i][0] + ' ' + L[i][1]; return out; }
    for (i = 0; i < L.length; i++) if (L[i][0] === hb) { out.forma = 'identica'; out.motivo = st + ' col Commander, ' + hb + ' ' + L[i][1]; return out; }
    for (var p = 1; p <= 9; p++) {
      if (p === 5 || p === pc || GEN[PEL[p]] !== PEL[pc]) continue;
      var M = contiene(c, p);
      for (i = 0; i < M.length; i++) if (M[i][0] === hb) { out.forma = 'genera'; out.motivo = st + ' col Commander, ' + hb + ' ' + M[i][1] + ' del palazzo ' + p + ', che genera lo ZF'; return out; }
    }
    out.forma = 'solo stelo'; out.motivo = st + ' col Commander';
    return out;
  }

  // Tipo di carta (Edu 28/10/2026): nel fan yin (stelle nel palazzo opposto) e nel fu yin (stelle a casa, tutto fermo:
  // il clash dell'ora rompe la stabilita') l'ora del Commander va CONTRO il trend; nelle altre carte il trend accelera.
  var OPP = { 1: 9, 9: 1, 2: 8, 8: 2, 3: 7, 7: 3, 4: 6, 6: 4 };
  var BELM = { '子':'acqua','亥':'acqua','寅':'legno','卯':'legno','巳':'fuoco','午':'fuoco','申':'metallo','酉':'metallo','辰':'terra','戌':'terra','丑':'terra','未':'terra' };
  function tipoCarta(c) { var fan = true, fu = true;
    for (var p = 1; p <= 9; p++) { if (p === 5) continue; var h = STARHOME[c.palaces[p].star]; if (h !== OPP[p]) fan = false; if (h !== p) fu = false; }
    return fan ? 'fan yin' : fu ? 'fu yin' : 'normale'; }
  // vuoti del 旬 dell'ora della carta; tempo del palazzo nel mese (囚/死 = untimely)
  function vuotiDi(gz) { var i = 0; for (var k = 0; k < 60; k++) if (ST[k % 10] === gz[0] && BR[k % 12] === gz[1]) i = k; var s = Math.floor(i / 10) * 10; return [BR[(s + 10) % 12], BR[(s + 11) % 12]]; }
  var BEL = { '子': 'acqua', '亥': 'acqua', '寅': 'legno', '卯': 'legno', '巳': 'fuoco', '午': 'fuoco', '申': 'metallo', '酉': 'metallo', '辰': 'terra', '戌': 'terra', '丑': 'terra', '未': 'terra' };
  var CTL = { legno: 'terra', terra: 'acqua', acqua: 'fuoco', fuoco: 'metallo', metallo: 'legno' };
  // Edu 02/12/2026 (GBPUSD 09/12/2025): "Il TY e' vuoto ma il palazzo e' molto timely" -> un palazzo molto timely (stesso elemento del mese
  // o generato dal mese o dalla sua stagione) non conta come vuoto per il TY.
  function tyTimelyForte(c, p) { var me = BEL[c.mese[1]], pe = PEL[p], SG = { '寅':'legno','卯':'legno','辰':'legno','巳':'fuoco','午':'fuoco','未':'fuoco','申':'metallo','酉':'metallo','戌':'metallo','亥':'acqua','子':'acqua','丑':'acqua' }[c.mese[1]];
    // S91 (02/12/2026): nelle forme del Commander compatto (attivaCmdTYvuoto / TYdebole / GeneraTY) questa eccezione era un'estensione di Claude
    // e rovesciava la carta letta da Edu EURJPY 30/10/2025 ("Il TY e' vuoto e Ren Yin e' compatto con lo ZF": Qian tutto vuoto nel mese Xu,
    // quindi timely, e per Edu resta vuoto). SPENTA li': QMDJ_ORE_TYTIMELY=true la riaccende.
    if (W.QMDJ_ORE_TYTIMELY !== true) return false;
    return pe === me || GEN[me] === pe || pe === SG || GEN[SG] === pe; }
  function untimely(c, p) { var me = BEL[c.mese[1]], pe = PEL[p]; return CTL[me] === pe || CTL[pe] === me; }
  // Edu 01/12/2026: non esiste "vuoto a meta'". Palazzo a due rami con un solo ramo vuoto: e' vuoto (tutto) solo se lo stelo del di pan
  // ha la polarita' (yin/yang) del ramo vuoto. QMDJ_ORE_VUOTO_DIPAN=false rimette "basta un ramo".
  function palVuoto(c, p, v) { var d = PB[p].split('').filter(function (b) { return v.indexOf(b) >= 0; });
    if (!d.length) return false;
    // Edu 25/10 e 27/10/2026, ripetuto il 02/12/2026 (EURJPY 29/09, Zhen): "un palazzo con un clash interno non e' mai vuoto" (gia' acceso in
    // qmdj.js per ZFTY e DsHs con QMDJ_CLASH_PIENO). Qui anche per le ore: QMDJ_ORE_CLASH_PIENO=false spegne.
    if (W.QMDJ_ORE_CLASH_PIENO !== false && clashInt(c, p)) return false;
    if (d.length === PB[p].length || W.QMDJ_ORE_VUOTO_DIPAN === false) return true;
    return ('甲丙戊庚壬'.indexOf(c.palaces[p].diH) >= 0) === ('子寅辰午申戌'.indexOf(d[0]) >= 0); }
  var STCL = { '甲': '庚', '庚': '甲', '乙': '辛', '辛': '乙', '丙': '壬', '壬': '丙', '丁': '癸', '癸': '丁' };
  function clashInt(c, p) { var t = c.palaces[p].tiH, e = c.palaces[p].diH; return STCL[t] === e || !!(YIR[t] && YIR[e] && clash(YIR[t], YIR[e])); }
  function vuotoP(c, p) { return palVuoto(c, p, (W.QMDJ_VUOTI || 'giorno') === 'ora' ? vuotiDi(c.pilastro) : vuotiDi(c.giorno)); }   // S97: vuoti del giorno (Edu 03/12/2026)
  // ore(carta, segue): segue = verdetto della carta (true / false / null) dai metodi QMDJ.
  // Edu 29/10/2026 (USDJPY 10/09, AUDUSD 10/09): "l'ora del Commander crea il movimento; la direzione la da' la carta:
  // se la carta non segue, quando arriva la sua ora si attiva il NON SEGUIRE" (era GBPUSD 14/10, prima vista come eccezione).
  function ore(c, segue) { var ds = c.giorno[0], L = [], t = tipoCarta(c);
    // Edu 28/10/2026 (USDCAD 13/10): il mese che sta nel palazzo opposto al Commander lo rende molto untimely -> l'ora non accende niente
    var pc = palCommander(c), spento = !!(pc && PB[OPP[pc]] && PB[OPP[pc]].indexOf(c.mese[1]) >= 0);
    // Edu 29/10/2026 (USDJPY 10/09, 甲辰壬): "lo ZF e' vuoto e untimely: quando arriva la sua ora inizia la discesa contro il trend".
    // L'ora propria del Commander e' il 甲 che si nasconde sotto il suo stelo (il 旬首 dell'ora della carta). Misura 2020-26 con ZF vuoto
    // e mese opposto: 59 giorni, movimento 1,31x il normale, ora piu' forte del giorno 17% (contro 9%), da li' alle 21 61% contro il trend.
    var zfVuoto = !!(pc && vuotoP(c, pc)), zfUnt = !!(pc && untimely(c, pc)), zs = pc ? c.palaces[pc].tiH : null;
    // Edu 29/10/2026 (USDJPY 24/09, 戊子 da Kan su Li): l'Output del controllato (TY controllato dallo ZF) timely nel mese:
    // le ore col ramo in un palazzo dell'Output muovono di piu' (1,20x e 1,03x contro 1,09x e 0,89x del giorno; con anche lo stelo
    // nel cielo dell'Output, 2024-26: ora piu' forte 16% contro 9%, barra doppia 26% contro 8%). La direzione resta quella della carta.
    var pty = null; if (pc) for (var q = 1; q <= 9; q++) if (q !== 5 && STARHOME[c.palaces[q].star] === pc) pty = q;
    var outP = [];
    if (pc && pty && pty !== pc && CTL[PEL[pc]] === PEL[pty]) { var eo = GEN[PEL[pty]], me = BEL[c.mese[1]];
      if (eo === me || GEN[me] === eo) for (var q2 = 1; q2 <= 9; q2++) if (q2 !== 5 && PEL[q2] === eo && !vuotoP(c, q2)) outP.push(q2); }
    for (var i = 0; i < 12; i++) { var gz = hourGZ(ds, BR[i]), o = oraCommander(c, gz);
      if (o) { o.carta = t; o.propria = gz[0] === '甲' && stemVisibile(gz) === zs;
        o.zfVuoto = zfVuoto; o.zfUntimely = zfUnt;
        o.spento = spento && t === 'normale' && !zfVuoto;
        o.forte = !!(o.ecc && o.propria && zfVuoto && spento);
        var dirCarta = segue === true ? 'trend' : segue === false ? 'contro il trend' : 'trend';
        o.verso = !o.ecc ? null : o.forte ? 'contro il trend' : o.spento ? 'niente (mese opposto al Commander)'
          : (t !== 'normale' ? 'contro il trend' : (o.propria && zfVuoto && zfUnt) ? 'contro il trend' : dirCarta);
        if (o.forte) o.motivo += ' · ZF vuoto e mese opposto: movimento forte, non segue'; }
      if (o && outP.length) { var pr = 0; for (var q3 = 0; q3 < outP.length; q3++) if (PB[outP[q3]].indexOf(BR[i]) >= 0) pr = outP[q3];
        if (pr) { o.output = true; o.outputStelo = outP.some(function (p) { return c.palaces[p].tiH === stemVisibile(gz); });
          o.outputMotivo = BR[i] + ' nel palazzo ' + pr + ' (Output timely del TY controllato)' + (o.outputStelo ? ', anche lo stelo' : '');
          o.outputVerso = segue === false ? 'contro il trend' : 'trend'; } }
      // Edu 27/11/2026 (USDCAD 10/11/2026): "TY genera ZF e l'ora Ji Wei e Geng Shen autoclashano il TY".
      // Autoclash del TY: lo stelo dell'ora sta nel palazzo del TY (cielo o terra) e il ramo dell'ora clasha un ramo di quel palazzo.
      // Dettato per il caso in cui il TY genera lo ZF: l'ora muove nel verso del trend. Solo indicazione: non decide niente.
      if (o && pc && pty && pty !== pc) { var stA = stemVisibile(gz), dT = c.palaces[pty];
        if ([dT.tiH, dT.ti2H, dT.diH, dT.di2H].indexOf(stA) >= 0 && PB[pty].split('').some(function (b) { return clash(b, BR[i]); })) {
          o.autoTY = true; o.autoTYgenera = GEN[PEL[pty]] === PEL[pc];
          o.autoTYlato = 'stelo';
          o.autoTYMotivo = stA + ' nel palazzo del TY, ' + BR[i] + ' clasha il palazzo' + (o.autoTYgenera ? ': il TY genera lo ZF, con il trend' : ''); }
        // Edu 27/11/2026 (EURJPY 24/09/2026, Xin Mao): "anche questa ha un autoclash". Al rovescio: il ramo dell'ora e' un ramo del palazzo
        // del TY e lo stelo dell'ora sta nel palazzo di fronte (il ramo dell'ora clasha un ramo del palazzo dello stelo).
        else if (PB[pty].indexOf(BR[i]) >= 0 && OPP[pty]) { var dO = c.palaces[OPP[pty]];
          if ([dO.tiH, dO.ti2H, dO.diH, dO.di2H].indexOf(stA) >= 0 && PB[OPP[pty]].split('').some(function (b) { return clash(b, BR[i]); })) {
            o.autoTY = true; o.autoTYlato = 'ramo'; o.autoTYgenera = GEN[PEL[pty]] === PEL[pc];
            o.autoTYMotivo = BR[i] + ' nel palazzo del TY, ' + stA + ' nel palazzo di fronte' + (o.autoTYgenera ? ': il TY genera lo ZF, con il trend' : ''); } } }
      // Edu 27/11/2026 (EURUSD 01/10/2026): "Bing Chen e' di nuovo un autoclash mentre Geng Shen e' invece completo in TY che genera ZF".
      // autoZF: l'autoclash sul palazzo dello ZF (Bing nella terra di Qian sotto lo ZF, Chen clasha Xu), nei due modi come per il TY.
      // completoTY: stelo dell'ora (cielo o terra) e ramo dell'ora tutti e due nel palazzo del TY. Solo indicazioni: non decidono niente.
      if (o && pc) { var stB = stemVisibile(gz), inPal = function (q) { var d = c.palaces[q]; return [d.tiH, d.ti2H, d.diH, d.di2H].indexOf(stB) >= 0; };
        var clP = function (q) { return PB[q].split('').some(function (b) { return clash(b, BR[i]); }); };
        if (pty !== pc || !o.autoTY) { if (inPal(pc) && clP(pc)) { o.autoZF = true; o.autoZFlato = 'stelo'; }
          else if (PB[pc].indexOf(BR[i]) >= 0 && OPP[pc] && inPal(OPP[pc])) { o.autoZF = true; o.autoZFlato = 'ramo'; } }
        // S99 (Edu 04/12/2026, EURUSD 04/12/2026, ora Ding Wei al dato USA, il cross gira contro il trend e non torna): "Ding Wei e' un
        // autoclash piuttosto forte considerato che Ding sta in Gen e Wei in Kun"; "l'ora Ding Wei crea problemi allo ZF con Ding che sopra
        // combina/blocca Ren mentre sotto clasha Gui". autoZFblocca: autoclash sullo ZF forma 'ramo' (ramo dell'ora nel palazzo dello ZF, stelo
        // dell'ora nel palazzo di fronte) E lo stelo dell'ora si combina (五合) con lo stelo dello ZF nel cielo del suo palazzo E nel palazzo di
        // fronte lo stelo dell'ora sta nella terra e clasha lo stelo che ha sopra. Non segue. QMDJ_ORE_AUTOZFBLOCCA=false spegne.
        if (W.QMDJ_ORE_AUTOZFBLOCCA !== false && o.autoZF && o.autoZFlato === 'ramo') {
          var CMB5 = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' }, CLS = { '甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁' };
          var dZ = c.palaces[pc], dF = c.palaces[OPP[pc]], sopraZ = [dZ.tiH, dZ.ti2H].indexOf(CMB5[stB]) >= 0, sottoF = [dF.diH, dF.di2H].indexOf(stB) >= 0 && [dF.tiH, dF.ti2H].indexOf(CLS[stB]) >= 0;
          if (sopraZ && sottoF) { o.autoZFblocca = true;
            o.autoZFbloccaMotivo = stB + BR[i] + ': autoclash sullo ZF, ' + stB + ' si combina con ' + CMB5[stB] + ' nel cielo dello ZF (lo blocca) e nella terra di fronte clasha ' + CLS[stB] + ' che ha sopra: non segue'; } }
        // S99 (Edu 05/12/2026, GBPUSD 01/08/2025, ora Jia Wu al dato USA, 116 pip contro il trend; ZF in Li con Xin nel cielo): "Nell'ora Jia Wu
        // Xin scatta l'autopenalita' che colpisce il commander". autopenaZF: lo stelo dello ZF nel cielo del suo palazzo e' Xin (Jia Wu) e il
        // palazzo e' Li (Wu): Wu-Wu, autopenalita'; scatta nell'ora Jia Wu. Non segue. QMDJ_ORE_AUTOPENA=false spegne.
        // Edu 05/12/2026: "L'autopenalita' e' dottrina quindi scatta sempre se c'e'": ACCESA anche Ren (Jia Chen) in Xun, Chen-Chen, nell'ora
        // Jia Chen. QMDJ_ORE_AUTOPENA_REN=false la spegne.
        if (W.QMDJ_ORE_AUTOPENA !== false) { var dP = c.palaces[pc], hP = gz[0] + gz[1];
          if ((pc === 9 && hP === '甲午' && [dP.tiH, dP.ti2H].indexOf('辛') >= 0) || (W.QMDJ_ORE_AUTOPENA_REN !== false && pc === 4 && hP === '甲辰' && [dP.tiH, dP.ti2H].indexOf('壬') >= 0)) {
            o.autopenaZF = true; o.autopenaZFMotivo = hP + ': lo stelo dello ZF nel suo palazzo e\' in autopenalita\' e la sua ora la fa scattare: colpisce il Commander, non segue'; } }
        if (pty && pty !== pc && inPal(pty) && PB[pty].indexOf(BR[i]) >= 0) { o.completoTY = true; o.completoTYgenera = GEN[PEL[pty]] === PEL[pc]; }
        // S98 (Edu 04/12/2026, AUDUSD 13/12/2022, ora Gui Wei compatta nel TY in Kun, 108 pip con il trend al dato USA): "ZF controlla TY eppoi Gui
        // Wei fa autoclash da Gen perche' in Gen c'e' Wu che combina con Gui e Wei che sta all'opposto. Questo con il cavallo postale contro il TY
        // ... ci dice che il movimento e' contro il TY". autoTYcomb: nel palazzo di fronte al TY c'e' lo stelo che si combina (五合) con lo stelo
        // dell'ora e il ramo dell'ora e' un ramo del palazzo del TY: autoclash contro il TY, segue. QMDJ_ORE_AUTOTYCOMB=false spegne.
        if (W.QMDJ_ORE_AUTOTYCOMB !== false && pty && pty !== pc && OPP[pty] && PB[pty].indexOf(BR[i]) >= 0) {
          var COMBo = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' }[stB], dQo = c.palaces[OPP[pty]];
          if (COMBo && [dQo.tiH, dQo.ti2H, dQo.diH, dQo.di2H].indexOf(COMBo) >= 0) { o.autoTYcomb = true;
            o.autoTYcombMotivo = stB + BR[i] + ': ' + COMBo + ' (si combina con ' + stB + ') nel palazzo di fronte al TY, ' + BR[i] + ' nel palazzo del TY: autoclash contro il TY, segue'; } }
        // S96 (Edu 03/12/2026, EURJPY 12/02/2025, seme Ji Chou: Ji nel cielo di Kan, Chou portato dalla porta Birth in Kan): "il seme compatto su
        // Kan che clasha ZF". Compatta nel TY anche col ramo portato dalla stella o dalla porta del palazzo del TY.
        if (pty && pty !== pc && inPal(pty) && !o.completoTY) { var dTp = c.palaces[pty];
          if ((PB[STARHOME[dTp.star]] || '').indexOf(BR[i]) >= 0 || (PB[DOORHOME[dTp.doorName || dTp.door]] || '').indexOf(BR[i]) >= 0) o.completoTYportato = true; }
        // Edu 28/11/2026 (GBPUSD 27/11/2026, Gui Wei): "View in quanto Zhi Shi che clasha la HS, clash che si e' attivato proprio all'ora
        // Gui". viewZS: la porta View e' lo Zhi Shi, il suo palazzo sta di fronte al palazzo dell'HS, e lo stelo dell'ora sta nel CIELO del palazzo
        // di View (Gui sopra Ren in Dui; la terra e' fuori: Ren Wu 11-13 non ha mosso): l'ora accende il clash. Solo indicazione: non decide.
        { var pv = null, qv; for (qv = 1; qv <= 9; qv++) if (qv !== 5 && (c.palaces[qv].doorName || c.palaces[qv].door) === 'View') pv = qv;
          if (pv && c.palaces[pv].zhiShi && OPP[pv] && OPP[pv] === palDi(c, stemVisibile(c.pilastro)) && [c.palaces[pv].tiH, c.palaces[pv].ti2H].indexOf(stB) >= 0) { o.viewZS = true;
            o.viewZSMotivo = stB + ' nel palazzo di View (Zhi Shi), di fronte all\'HS: l\'ora accende il clash, segue'; } }
        // Edu 27/11/2026 (EURUSD 01/10/2026, Bing Chen): "Bing e' opposto a Delusion che contiene Chen (anche Assistant). Anche stelle e porte
        // contengono i rami. Si possono usare nell'interpretazione se rilevanti". Autoclash PORTATO: lo stelo dell'ora sta in un palazzo e il
        // ramo dell'ora e' contenuto nella porta o nella stella del palazzo di fronte. Segnato a parte (via 'porta' / 'stella'): "se rilevanti".
        var portato = function (q) { var d = c.palaces[q], v = [];
          var rPo = PB[DOORHOME[d.doorName || d.door]] || '', rSt = PB[STARHOME[d.star]] || '', socio = LIUHE[BR[i]];
          // Edu 01/12/2026 (EURJPY 22/09/2026, Wu Chen): "Non c'e' effetto di TY perche' Chen li' combinerebbe con You dentro Shocking".
          // Il ramo dell'ora portato da una stella (o da una porta) NON agisce se nello stesso palazzo la porta (o la stella) contiene il
          // ramo che si combina con lui (六合): resta legato. QMDJ_ORE_COMBINA=false spegne.
          var lega = W.QMDJ_ORE_COMBINA !== false;
          // S99 (Edu 05/12/2026, USDJPY 04/12/2026, ora Ding Wei, 45 pip contro il trend al dato USA: "Ding su Kan e Wei dentro Rice su Li fanno
          // autoclash e lo ZF viene spazzato via perche' molto untimely"; alla mia obiezione che Wei si combina con Wu di View: "Quando c'e' una
          // combinazione e un clash allo stesso momento l'effetto e' peggiore soprattutto in un palazzo untimely che non ha la forza di 'tenersi
          // stretto' alla combinazione per resistere al Clash"). In un palazzo untimely la combinazione NON lega il ramo portato: l'autoclash
          // agisce, e peggio (rotto = true). QMDJ_ORE_COMBINA_UNTIMELY=false rimette la regola del 01/12 dappertutto.
          var rotto = false; if (lega && W.QMDJ_ORE_COMBINA_UNTIMELY !== false && untimely(c, q) && ((rPo.indexOf(BR[i]) >= 0 && rSt.indexOf(socio) >= 0) || (rSt.indexOf(BR[i]) >= 0 && rPo.indexOf(socio) >= 0))) { lega = false; rotto = true; }
          portato.rotto = rotto;
          if (rPo.indexOf(BR[i]) >= 0 && !(lega && rSt.indexOf(socio) >= 0)) v.push('porta ' + (d.doorName || d.door));
          if (rSt.indexOf(BR[i]) >= 0 && !(lega && rPo.indexOf(socio) >= 0)) v.push('stella ' + d.star);
          return v.length ? v.join(' e ') : null; };
        if (pty && pty !== pc && !o.autoTY && OPP[pty]) { var vT = inPal(pty) ? portato(OPP[pty]) : (inPal(OPP[pty]) ? portato(pty) : null);
          if (vT) { o.autoTY = true; o.autoTYlato = 'portato'; o.autoTYvia = vT; o.autoTYgenera = GEN[PEL[pty]] === PEL[pc]; } }
        if (!o.autoZF && OPP[pc]) { var vZ = inPal(pc) ? portato(OPP[pc]) : (inPal(OPP[pc]) ? portato(pc) : null);
          if (vZ) { o.autoZF = true; o.autoZFlato = 'portato'; o.autoZFvia = vZ;
            if (inPal(OPP[pc]) && portato.rotto) { o.autoZFspazza = true; o.autoZFspazzaMotivo = stB + BR[i] + ': ' + stB + ' di fronte allo ZF, ' + BR[i] + ' portato da ' + vZ + ' nello ZF untimely, combinazione e clash insieme: lo ZF viene spazzato via, non segue'; } } }
        // Edu 30/11/2026 (USDJPY 30/07/2026, Xin Wei, 362 pip contro il trend; la carta diceva gia' non segue): "nell'ora Xin Wei, Xin
        // trasportato dal ramo Wei su Kun clasha Wu e l'intero palazzo 'cede' ancor di piu' a favore del TY". Lo stelo dell'ora e' TRASPORTATO
        // dal ramo dell'ora nel palazzo di quel ramo e li' agisce sugli steli del palazzo. Il clash fra steli e' quello dei Sei Emblemi
        // (confermato da Edu il 30/11): ogni stelo porta il ramo del suo Jia (YIR), coppie Wu-Xin, Ji-Ren, Geng-Gui.
        // portatoZF: il ramo dell'ora e' un ramo del palazzo dello ZF e lo stelo dell'ora clasha lo stelo dello ZF nel cielo: lo ZF cede,
        // a favore del TY. Si AGGIUNGE a cio' che la carta dice gia'. Solo indicazione: non decide niente.
        { var zsP = c.palaces[pc].tiH;
          if (PB[pc].indexOf(BR[i]) >= 0 && YIR[stB] && YIR[zsP] && clash(YIR[stB], YIR[zsP])) { o.portatoZF = true;
            o.portatoZFMotivo = stB + ' portato da ' + BR[i] + ' nel palazzo dello ZF clasha ' + zsP + ': lo ZF cede a favore del TY'; } }
        // Edu 01/12/2026 (EURJPY 22/09/2026, trend LONG, 23 contro; Wu Chen 07-09 GMT 65 pip contro il trend; ZF in Xun con Ji = Jia Xu,
        // vuoti del giorno Chen Si, mese You): "Wu Chen elimina il Commander Ji (Xu) di un palazzo senza forza, vuoto e untimely".
        // eliminaCmd: il ramo dell'ora e' un ramo del palazzo dello ZF e clasha il ramo portato dallo stelo del Commander (六仪), e il
        // palazzo dello ZF e' vuoto coi vuoti del GIORNO e untimely nel mese. Solo indicazione: non decide niente.
        { var zsE = c.palaces[pc].tiH, vg = vuotiDi(c.giorno);
          if (PB[pc].indexOf(BR[i]) >= 0 && YIR[zsE] && clash(BR[i], YIR[zsE]) && untimely(c, pc) && palVuoto(c, pc, vg)) {
            o.eliminaCmd = true; o.eliminaCmdMotivo = BR[i] + ' clasha ' + YIR[zsE] + ' del Commander ' + zsE + ' nel palazzo dello ZF, vuoto e untimely: elimina il Commander, non segue'; } }
        // Edu 01/12/2026 (EURUSD 15/10/2026, trend SHORT, 24 contro; Xin Chou 01-03 GMT 46 pip contro il trend; ZF in Gen con Xin, TY in
        // Dui col DS e l'HS): "Quindi Xin Chou attiva il commander che genera il TY". attivaCmdGeneraTY: lo stelo dell'ora e' lo stelo
        // del Commander nel cielo del palazzo dello ZF, il ramo dell'ora e' un ramo di quel palazzo, e lo ZF genera il TY: l'ora accende
        // il Commander, che versa nel TY (non segue). Solo indicazione: non decide niente.
        // Edu 02/12/2026 (EURJPY 30/10/2025, Ren Yin 73 pip con il trend, Qian del TY tutto vuoto coi vuoti del giorno): "Il TY e' vuoto e Ren Yin
        // e' compatto con lo ZF". Col TY vuoto (vuoti del giorno, regola del di pan) il qi non passa al TY: l'ora compatta nello ZF lo rafforza,
        // segue (attivaCmdTYvuoto). La forma "non segue" vale solo col TY non vuoto.
        if (pty && pty !== pc && stB === c.palaces[pc].tiH && PB[pc].indexOf(BR[i]) >= 0 && GEN[PEL[pc]] === PEL[pty] && palVuoto(c, pty, vuotiDi(c.giorno)) && !tyTimelyForte(c, pty)) { o.attivaCmdTYvuoto = true;
          o.attivaCmdTYvuotoMotivo = stB + BR[i] + ' compatta con lo ZF, il TY e\' vuoto: segue'; }
        // Edu 02/12/2026 (GBPUSD 28/04/2025, mese Chen, TY in Dui; Ren Yin 27 con, giornata 146 con): "Doveva seguire ma Dui e' debole nel mese Chen
        // e il Giorno Ding Mao lo colpisce da un forte Zhen. A finire la storia c'e' l'ora Ren Yin che rende lo ZF potente". Il TY debole nel mese
        // (controllato dal mese o dalla stagione del mese, o li' controlla lui) non riceve: l'ora compatta rende lo ZF potente, segue
        // (attivaCmdTYdebole). La forma "non segue" vale solo col TY non vuoto e non debole.
        var STG = { '寅':'legno','卯':'legno','辰':'legno','巳':'fuoco','午':'fuoco','未':'fuoco','申':'metallo','酉':'metallo','戌':'metallo','亥':'acqua','子':'acqua','丑':'acqua' };
        // Edu 02/12/2026 (GBPUSD 13/11/2025: TY in Gen debole nel mese Hai ma NON colpito dal giorno; Jia Wu 26 contro): "ZF genera il TY". Il TY
        // debole basta solo se il giorno lo colpisce (GBPUSD 28/04/2025: "il Giorno Ding Mao lo colpisce da un forte Zhen"): il ramo del giorno
        // clasha un ramo del palazzo del TY. Senza il colpo del giorno resta "il Commander attivo genera il TY: non segue".
        var tyDeb = !!(pty && (untimely(c, pty) || CTL[STG[c.mese[1]]] === PEL[pty] || CTL[PEL[pty]] === STG[c.mese[1]]) && (W.QMDJ_ORE_TYDEB_COLPO === false || PB[pty].split('').some(function (y) { return clash(y, c.giorno[1]); })));
        if (pty && pty !== pc && stB === c.palaces[pc].tiH && PB[pc].indexOf(BR[i]) >= 0 && GEN[PEL[pc]] === PEL[pty] && (!palVuoto(c, pty, vuotiDi(c.giorno)) || tyTimelyForte(c, pty)) && tyDeb) {
          o.attivaCmdTYdebole = true; o.attivaCmdTYdeboleMotivo = stB + BR[i] + ' rende lo ZF potente, il TY e\' debole nel mese: segue';
          if (PB[pty].split('').some(function (y) { return clash(y, c.giorno[1]); })) o.attivaCmdTYdeboleColpito = true; }
        if (pty && pty !== pc && stB === c.palaces[pc].tiH && PB[pc].indexOf(BR[i]) >= 0 && GEN[PEL[pc]] === PEL[pty] && (!palVuoto(c, pty, vuotiDi(c.giorno)) || tyTimelyForte(c, pty)) && !tyDeb) { o.attivaCmdGeneraTY = true;
          o.attivaCmdGeneraTYMotivo = stB + BR[i] + ' attiva il Commander nel suo palazzo, e lo ZF genera il TY: non segue'; }
        // Edu 02/12/2026 (EURJPY 08/12/2025, trend LONG, 66 con; ZF in Zhen tutto vuoto coi vuoti del giorno Yin Mao, mese Zi; Xin Mao 05-07 27 con):
        // "L'ora Xin Mao attiva ZF facendolo uscire dal vuoto". CONFERMATA da Edu, ACCESA (QMDJ_ORE_RIEMPIE=false la spegne). Condizione "non
        // untimely" dalla dottrina del vuoto (Edu 11/10/2026). Nota storica della prima stesura (S92, prova di Claude): la stessa
        // ora del Commander compatto quando lo ZF e' tutto vuoto coi vuoti del giorno ma NON untimely nel mese. Lettura: l'ora porta il ramo del
        // palazzo, riempie il vuoto, il Commander diventa reale e spinge col trend (specchio di Edu 29/10/2026, USDJPY 10/09: "lo ZF e' vuoto e
        // untimely: quando arriva la sua ora inizia la discesa contro il trend"; e Edu 11/10/2026: una linea vuota timely esce dal vuoto
        // facilmente, una untimely mai). Vota segue al posto di attivaCmdGeneraTY.
        if (o.attivaCmdGeneraTY && palVuoto(c, pc, vuotiDi(c.giorno)) && !untimely(c, pc)) { o.riempieZFvuoto = true;
          o.riempieZFvuotoMotivo = stB + BR[i] + ' compatta nello ZF vuoto ma timely: riempie il vuoto, il Commander diventa reale: segue';
          if (W.QMDJ_ORE_RIEMPIE !== false) { o.riempieZFvuotoVota = true; delete o.attivaCmdGeneraTY; delete o.attivaCmdGeneraTYMotivo; } }
        // Edu 01/12/2026 (stessa carta, ora dopo, Ren Yin 03-05 GMT 24 pip CON il trend; Ren nel di pan di Gen sotto lo ZF, Yin ramo di Gen):
        // "Xin e' lo stelo del Tien Pan quindi e' attivo. Ren Yin invece e' passivo tiene a se' e richiama". richiamaCmd: lo stelo dell'ora
        // sta nel DI PAN del palazzo dello ZF (non nel cielo), il ramo dell'ora e' un ramo di quel palazzo, e lo ZF genera il TY: il palazzo
        // tiene a se' e richiama (torna col trend). Solo indicazione: non decide niente.
        { var dZ = c.palaces[pc];
          if (pty && pty !== pc && [dZ.diH, dZ.di2H].indexOf(stB) >= 0 && [dZ.tiH, dZ.ti2H].indexOf(stB) < 0 && PB[pc].indexOf(BR[i]) >= 0 && GEN[PEL[pc]] === PEL[pty]) { o.richiamaCmd = true;
            o.richiamaCmdMotivo = stB + BR[i] + ': stelo nel di pan del palazzo dello ZF (passivo), tiene a se\' e richiama: segue'; } }
        // prova di Claude (non dettata): la stessa ora quando nel palazzo del TY stanno anche DS e HS (come nella carta del 15/10).
        if (o.attivaCmdGeneraTY) { var dT2 = c.palaces[pty], inT = function (st) { return [dT2.tiH, dT2.ti2H].indexOf(st) >= 0; };
          if (inT(stemVisibile(c.giorno)) && inT(stemVisibile(c.pilastro))) o.attivaCmdGeneraTYdshs = true; }
        // Edu 01/12/2026 (EURJPY 15/10/2026, trend SHORT, 40 contro; Xin Chou 01-03 GMT 41 pip contro il trend; ZF in Qian con Ren sopra Ding,
        // TY in Kun): "Vedo il commander impegnato in una combinazione nel suo stesso palazzo, Xin Chou attiva il palazzo contrario Kun".
        // cmdLegatoAttivaTY: lo stelo del Commander nel cielo del suo palazzo si combina (五合) con uno stelo del di pan dello stesso palazzo,
        // e il ramo dell'ora clasha un ramo del palazzo del TY (lo attiva). Solo indicazione: non decide niente.
        { var dL = c.palaces[pc], WUHE = { '甲': '己', '己': '甲', '乙': '庚', '庚': '乙', '丙': '辛', '辛': '丙', '丁': '壬', '壬': '丁', '戊': '癸', '癸': '戊' };
          var socioL = WUHE[dL.tiH];
          if (pty && pty !== pc && socioL && [dL.diH, dL.di2H].indexOf(socioL) >= 0 && PB[pty].split('').some(function (y) { return clash(y, BR[i]); })) {
            o.cmdLegatoAttivaTY = true; o.cmdLegatoAttivaTYMotivo = 'il Commander ' + dL.tiH + ' e\' legato a ' + socioL + ' nel suo palazzo; ' + BR[i] + ' clasha il palazzo del TY e lo attiva: non segue';
            // PROVA DI CLAUDE (non dettata): lo stelo dell'ora e' nel cielo di un palazzo (attivo) e non e' lo stelo del Commander legato.
            if (stB !== dL.tiH && [1,2,3,4,6,7,8,9].some(function (q) { var d = c.palaces[q]; return [d.tiH, d.ti2H].indexOf(stB) >= 0; })) o.cmdLegatoAttivaTYattivo = true; } }
        // Edu 02/12/2026 (EURJPY 29/09/2026, trend SHORT, 51 con; Bing Shen 15-17 GMT 54 pip con il trend; ZF in Dui, TY in Li legato da Ding-Ren,
        // DS Bing nel cielo di Kun): "l'ora Bing Shen e' perfetta, Kun fa da ponte e genera lo ZF ancora di piu'". attivaPonteZF: lo stelo dell'ora
        // nel cielo di un palazzo P e il ramo dell'ora ramo di P (ora completa in P), con il TY che genera P e P che genera lo ZF (P = ponte).
        // attivaPonteZFlargo = PROVA DI CLAUDE (non dettata): senza la condizione sul TY. Solo indicazioni: non decidono niente.
        for (var qP = 1; qP <= 9; qP++) { if (qP === 5 || qP === pc || qP === pty) continue; var dP = c.palaces[qP];
          if ([dP.tiH, dP.ti2H].indexOf(stB) >= 0 && PB[qP].indexOf(BR[i]) >= 0 && GEN[PEL[qP]] === PEL[pc]) {
            o.attivaPonteZFlargo = true;
            if (pty && GEN[PEL[pty]] === PEL[qP]) { o.attivaPonteZF = true; o.attivaPonteZFMotivo = stB + BR[i] + ' completa nel palazzo ponte (' + qP + '), generato dal TY e che genera lo ZF: segue'; } } }
        // Edu 02/12/2026 (USDCHF 01/10/2026, trend LONG, 47 contro; Ji Wei 13-15 GMT 51 pip contro il trend; ZF in Li untimely nel mese You,
        // TY in Qian con l'HS e View, Ji nel cielo di Kun): "l'ora Ji Wei, compatta su Kun, fa da ponte e fa vincere il TY". attivaPonteTY:
        // lo specchio di attivaPonteZF. Ora completa in P (stelo nel cielo di P, ramo ramo di P), con lo ZF che genera P e P che genera il TY.
        // Solo indicazione: non decide niente.
        if (pty && pty !== pc) for (var qQ = 1; qQ <= 9; qQ++) { if (qQ === 5 || qQ === pc || qQ === pty) continue; var dQ = c.palaces[qQ];
          if ([dQ.tiH, dQ.ti2H].indexOf(stB) >= 0 && PB[qQ].indexOf(BR[i]) >= 0 && GEN[PEL[pc]] === PEL[qQ] && GEN[PEL[qQ]] === PEL[pty]) { if (deathBlocca(c, qQ)) { o.deathBlocca = qQ; continue; }
            o.attivaPonteTYlargo = true;
            // Edu 02/12/2026 (USDJPY 21/12/2023, stessa carta di USDCHF 01/10/2026, mese Zi, va con il trend 143 pip): "La carta e' la stessa ma
            // il tempo e' diverso. In quest'ultima l'acqua e' fortissima quindi il TY e' debole. [...] Ji Wei che tecnicamente dovrebbe opporsi a
            // Chou non puo' farlo perche' Chou invernale e' troppo forte". Il ponte fa vincere il TY solo se 1) il TY e' forte nel mese (stesso
            // elemento del mese o generato dal mese) e 2) il ramo dell'ora non e' clashato dal ramo del giorno della stagione del mese.
            var meE = BEL[c.mese[1]], tyForte = PEL[pty] === meE || GEN[meE] === PEL[pty];
            var STAG = ['亥子丑', '寅卯辰', '巳午未', '申酉戌'], stagM = STAG.filter(function (g) { return g.indexOf(c.mese[1]) >= 0; })[0] || '';
            var oraBloccata = clash(c.giorno[1], BR[i]) && stagM.indexOf(c.giorno[1]) >= 0;
            if (oraBloccata) o.oraBloccataGiorno = true;
            if (tyForte && !oraBloccata) { o.attivaPonteTY = true; o.attivaPonteTYMotivo = stB + BR[i] + ' completa nel palazzo ponte (' + qQ + '), generato dallo ZF e che genera il TY forte nel mese: fa vincere il TY, non segue'; } } }
        // Edu 02/12/2026 (EURJPY 29/09/2026, Ren Chen 07-09 GMT 32 pip con il trend; ZF in Dui nel mese You): "Ren dal palazzo Zhen che non e' vuoto
        // a causa del Clash interno, clasha lo ZF su Dui ma poiche' lo ZF sta in un palazzo molto timely l'effetto e' di sollecitare lo ZF ancora di
        // piu'". sollecitaZF: lo stelo dell'ora nel cielo del palazzo di fronte allo ZF, quel palazzo non vuoto coi vuoti del giorno (un clash
        // interno lo riempie), e il palazzo dello ZF dello stesso elemento del mese (molto timely). Solo indicazione: non decide niente.
        if (OPP[pc] && [c.palaces[OPP[pc]].tiH, c.palaces[OPP[pc]].ti2H].indexOf(stB) >= 0 && !palVuoto(c, OPP[pc], vuotiDi(c.giorno)) && PEL[pc] === BEL[c.mese[1]]) {
          o.sollecitaZF = true; o.sollecitaZFMotivo = stB + ' dal palazzo di fronte clasha lo ZF, che e\' molto timely: lo sollecita, segue'; }
        // Edu 02/12/2026 (EURJPY 06/10/2026, fu yin, DS Gui Chou e HS Geng Shen in Kun; Bing Chen 07-09 GMT 54 pip contro il trend): "L'ora Bing
        // genera Kun e favorisce chi e' intero la' dentro". generaIntero: DS e HS nello stesso palazzo Q, l'HS compatto li' (ramo dell'ora della
        // carta ramo di Q) e il giorno no; lo stelo dell'ora sta nel cielo di un palazzo che genera Q: rafforza l'ora, non segue. Solo indicazione.
        { var palSt = function (st) { for (var q = 1; q <= 9; q++) if (q !== 5) { var d = c.palaces[q]; if ([d.tiH, d.ti2H].indexOf(st) >= 0) return q; } return null; };
          var qD = palSt(stemVisibile(c.giorno)), qH = palSt(stemVisibile(c.pilastro));
          if (qD && qD === qH && PB[qD].indexOf(c.pilastro[1]) >= 0 && PB[qD].indexOf(c.giorno[1]) < 0) {
            for (var qG = 1; qG <= 9; qG++) { if (qG === 5 || qG === qD) continue; var dG = c.palaces[qG];
              if ([dG.tiH, dG.ti2H].indexOf(stB) >= 0 && GEN[PEL[qG]] === PEL[qD]) { o.generaIntero = true; o.generaInteroMotivo = stB + ' genera il palazzo dove l\'ora e\' intera e il giorno no: non segue'; } } } }
        // Edu 02/12/2026 (USDJPY 11/03/2026, trend LONG, 72 con; ZF in Qian, TY Heart in Gen; Bing Chen 07-09 GMT 39 pip con il trend, Bing nel
        // cielo di Xun e Chen ramo di Xun, di fronte allo ZF): "TY genera ZF e Bing Chen semplicemente lo stimola". stimolaZF: ora completa nel
        // palazzo di fronte allo ZF (stelo nel cielo, ramo ramo del palazzo) e il TY genera lo ZF: segue. Solo indicazione: non decide niente.
        if (pty && pty !== pc && OPP[pc] && [c.palaces[OPP[pc]].tiH, c.palaces[OPP[pc]].ti2H].indexOf(stB) >= 0 && PB[OPP[pc]].indexOf(BR[i]) >= 0 && GEN[PEL[pty]] === PEL[pc]) {
          // Edu (NZDUSD 28/10/2026: "Ding in Chou sta in tomba"), S91 EURJPY 18/09/2026 (Ding Chou 62 contro): lo stelo dell'ora in tomba nel ramo
          // dell'ora (丁丑 己丑 癸未 丙戌 戊戌 壬辰) non stimola. Sei anni: 17 ore in tomba al 29% nel verso della forma, 61 normali al 56%.
          // PROVA DI CLAUDE, SPENTA dopo la lettura di Edu (vedi attaccaZF): QMDJ_ORE_TOMBA=true la riaccende.
          if (W.QMDJ_ORE_TOMBA === true && ['丁丑','己丑','癸未','丙戌','戊戌','壬辰'].indexOf(gz) >= 0) o.stimolaZFtomba = true; else {
          // Edu 02/12/2026 (EURJPY 18/09/2026, Ding Chou 62 contro; ZF in Kun, TY in Li, Ding nel cielo di Gen): "Ding Chou attacca/clasha lo ZF e
          // assorbe anche le energie del TY su Li per farlo. Questo e' il primo colpo". attaccaZF: l'ora completa nel palazzo di fronte allo ZF, e il
          // TY genera QUEL palazzo (non solo lo ZF): il palazzo di fronte prende il qi del TY e colpisce lo ZF, non segue. Prende il posto di
          // stimolaZF (USDJPY 11/03/2026: li' il TY non genera il palazzo di fronte). QMDJ_ORE_ATTACCA=false spegne.
          if (W.QMDJ_ORE_ATTACCA !== false && GEN[PEL[pty]] === PEL[OPP[pc]]) { o.attaccaZF = true; o.attaccaZFMotivo = stB + BR[i] + ' completa di fronte allo ZF, nutrita dal TY: attacca lo ZF, non segue'; } else {
          o.stimolaZF = true; o.stimolaZFMotivo = stB + BR[i] + ' completa di fronte allo ZF, che il TY genera: lo stimola, segue'; } } }
        // Edu 02/12/2026 (USDJPY 24/09/2026, trend LONG, 54 con; ZF in Li, TY Hero in Qian, View in Kun che fa da ponte Li -> Kun -> Qian; Xin Mao
        // 05-07 GMT 56 pip con il trend): "Xin Mao hour punished the View door bridge helping the TY". colpiscePonteTY: il palazzo P con la porta
        // View fa da ponte (lo ZF genera P, P genera il TY) e l'ora lo colpisce con un autoclash (vedi sotto). Il ponte non aiuta piu' il TY: segue. colpiscePonteTYlargo = PROVA DI CLAUDE (non dettata): lo stesso con qualunque porta.
        if (pty && pty !== pc) { var XGo = { '子':'卯','卯':'子','寅':'巳','巳':'申','申':'寅','丑':'戌','戌':'未','未':'丑','辰':'辰','午':'午','酉':'酉','亥':'亥' };
          for (var qB = 1; qB <= 9; qB++) { if (qB === 5 || qB === pc || qB === pty) continue;
            if (!(GEN[PEL[pc]] === PEL[qB] && GEN[PEL[qB]] === PEL[pty])) continue;
            // Edu 02/12/2026, correzione: "No aspetta, Xin Mao si autoclasha. Xin sta in Gen e Aggressor (che contiene Mao) sta in Kun. L'autoclash
            // rende il ponte di View inoperativo". Colpo = autoclash sull'asse del ponte: lo stelo dell'ora nel palazzo di fronte al ponte e il ramo
            // dell'ora nel ponte (suo ramo, o portato dalla stella o dalla porta), o il contrario. QMDJ_PONTE_COLPO='elemento' = prima lettura di
            // Claude (l'elemento del ramo controlla il ponte), spenta.
            var ramiQ = function (q) { var d = c.palaces[q]; return (PB[q] || '') + (PB[STARHOME[d.star]] || '') + (PB[DOORHOME[d.doorName || d.door]] || ''); };
            var stIn = function (q) { var d = c.palaces[q]; return [d.tiH, d.ti2H, d.diH, d.di2H].indexOf(stB) >= 0; };
            var colp = W.QMDJ_PONTE_COLPO === 'elemento' ? CTL[BEL[BR[i]]] === PEL[qB] : !!(OPP[qB] && ((stIn(OPP[qB]) && ramiQ(qB).indexOf(BR[i]) >= 0) || (stIn(qB) && ramiQ(OPP[qB]).indexOf(BR[i]) >= 0)));
            if (!colp) continue; o.colpiscePonteTYlargo = true;
            var dBn = c.palaces[qB].doorName || c.palaces[qB].door;
            if (dBn === 'View') { o.colpiscePonteTY = true; o.colpiscePonteTYMotivo = BR[i] + ' colpisce il ponte View (' + qB + ') che aiuta il TY: segue'; } } }
        // Edu 02/12/2026 (EURJPY 02/09/2026, trend LONG, 177 contro; ZF in Li, TY Hero in Xun, DS Wu in Kun col ramo del mese Shen; Yi Mao 05-07
        // 70 contro, Ji Wei 13-15 82 contro): "Kun e' attivato ben tre volte: 1. Il giorno Wu Yin auto clasha 2. L'ora Yi Mao clasha da Gen con Yi e
        // Mao contenuto in Aggressor 3. L'ora Ji Wei. La forte attivazione di Kun sottrae energia allo ZF piu' di quanto il TY possa rifornire da
        // Xun". drenaZF: P = il palazzo che lo ZF genera (non il TY); l'ora attiva P: il ramo dell'ora e' un ramo di P, o l'ora e' completa o si
        // autoclasha sull'asse di P (stelo in P o nel palazzo di fronte, ramo nell'altro, suo o portato da stella o porta). drenaZFgiorno: anche
        // il pilastro del giorno si autoclasha (o e' completo) sull'asse di P. Solo indicazioni: non segue.
        if (pty && pty !== pc) { var ramiP = function (q) { var d = c.palaces[q]; return (PB[q] || '') + (PB[STARHOME[d.star]] || '') + (PB[DOORHOME[d.doorName || d.door]] || ''); };
          var stInP = function (q, st) { var d = c.palaces[q]; return [d.tiH, d.ti2H, d.diH, d.di2H].indexOf(st) >= 0; };
          var attiva = function (q, st, br) { var o2 = OPP[q]; return PB[q].indexOf(br) >= 0 || (stInP(q, st) && ramiP(q).indexOf(br) >= 0) || (o2 && ((stInP(o2, st) && ramiP(q).indexOf(br) >= 0) || (stInP(q, st) && ramiP(o2).indexOf(br) >= 0))); };
          for (var qO = 1; qO <= 9; qO++) { if (qO === 5 || qO === pc || qO === pty || GEN[PEL[pc]] !== PEL[qO]) continue; if (deathBlocca(c, qO)) { if (attiva(qO, stB, BR[i])) o.deathBlocca = qO; continue; }
            if (attiva(qO, stB, BR[i])) { o.drenaZF = true; o.drenaZFMotivo = stB + BR[i] + ' attiva ' + qO + ', che lo ZF genera: lo ZF perde energia, non segue';
              // S96 (Edu 03/12/2026, EURJPY 12/02/2025: "Giusta la tua interpretazione che Yi Wei e Bing Shen attivano Kun che drena il ZF"; in Kun lo
              // stelo del mese Wu nel cielo e lo stelo del giorno Xin nella terra). drenaZFdata: il ramo dell'ora e' un ramo del palazzo che lo ZF
              // genera e quel palazzo ospita lo stelo del giorno o del mese. QMDJ_ORE_DRENA_DATA=false spegne.
              if (W.QMDJ_ORE_DRENA_DATA !== false && PB[qO].indexOf(BR[i]) >= 0 && (stInP(qO, stemVisibile(c.giorno)) || stInP(qO, stemVisibile(c.mese)))) { o.drenaZFdata = true;
                o.drenaZFdataMotivo = stB + BR[i] + ' attiva ' + qO + ', che ospita lo stelo della data e drena lo ZF: non segue'; }
              var gS = stemVisibile(c.giorno), gB = c.giorno[1], oQ = OPP[qO];
              if ((stInP(qO, gS) && ramiP(qO).indexOf(gB) >= 0) || (oQ && ((stInP(qO, gS) && ramiP(oQ).indexOf(gB) >= 0) || (stInP(oQ, gS) && ramiP(qO).indexOf(gB) >= 0)))) { o.drenaZFgiorno = true; if (PB[qO].indexOf(c.mese[1]) >= 0) o.drenaZFgiornoMese = true; } } } }
        // Edu 02/12/2026 (EURJPY 08/12/2025, trend LONG, 66 con; TY Aggressor in Li, fuoco nel mese Zi, clash interno Ji-Ren; Geng Yin 03-05 10 con):
        // "Geng Yin attiva il palazzo Gen assorbendo il qi dal TY su Li che e' gia' molto debole di suo e in piu' ha pure un clash interno".
        // drenaTY: specchio di drenaZF. L'ora attiva un palazzo che il TY genera (non lo ZF), il TY e' untimely nel mese e ha un clash interno:
        // il TY perde energia, segue. QMDJ_ORE_DRENATY=false spegne.
        // S95 (EURJPY 20/11/2023, ora Yi Si): con ZF e TY paralleli il palazzo che il TY genera e' generato anche dallo ZF: l'ora toglie energia
        // a tutti e due, non vota. QMDJ_ORE_DRENATY_PAR=true rimette.
        if (W.QMDJ_ORE_DRENATY !== false && pty && pty !== pc && (W.QMDJ_ORE_DRENATY_PAR === true || PEL[pty] !== PEL[pc]) && untimely(c, pty) && clashInt(c, pty)) {
          for (var qT = 1; qT <= 9; qT++) { if (qT === 5 || qT === pc || qT === pty || GEN[PEL[pty]] !== PEL[qT]) continue;
            if (attiva(qT, stB, BR[i])) { o.drenaTY = true; o.drenaTYMotivo = stB + BR[i] + ' attiva ' + qT + ', che il TY genera: il TY, debole e con clash interno, perde energia, segue'; } } }
        // Edu 02/12/2026 (USDJPY 28/01/2026, trend SHORT, 96 contro; ZF in Gen controlla il TY in Kan; Bing Shen 15-17 GMT 83 contro): "L'ora Bing
        // Shen, compatto su Kun con View clasha lo ZF che non riesce piu' a controllare il TY". clashaZFView: ora compatta (stelo nel cielo, ramo
        // del palazzo) nel palazzo di fronte allo ZF, dove sta View, e lo ZF controlla il TY: non segue. Toglie sollecitaZF nella stessa ora.
        // clashaZFcompatta = PROVA DI CLAUDE (non dettata): lo stesso senza View.
        if (pty && pty !== pc && OPP[pc] && [c.palaces[OPP[pc]].tiH, c.palaces[OPP[pc]].ti2H].indexOf(stB) >= 0 && PB[OPP[pc]].indexOf(BR[i]) >= 0 && CTL[PEL[pc]] === PEL[pty]) {
          o.clashaZFcompatta = true;
          if ((c.palaces[OPP[pc]].doorName || c.palaces[OPP[pc]].door) === 'View' && !(W.QMDJ_VIEW_VUOTA !== false && vuotoP(c, OPP[pc]))) { o.clashaZFView = true;   /* S97 Edu: View vuota non clasha lo ZF */ o.clashaZFViewMotivo = stB + BR[i] + ' compatta con View di fronte allo ZF: lo clasha, lo ZF non controlla piu\' il TY, non segue'; o.sollecitaZF = false; } }
        // Edu 02/12/2026 (EURJPY 03/07/2025, trend LONG, 105 con; ZF in Kan molto untimely d'estate, stella Hero, Xin nel cielo; Bing Wu 11-13 GMT
        // 58 con): "nell'ora Bing Wu lo ZF si accende perche' Hero contiene il ramo Wu e 'si porta appresso' Bing che si combina con Xin. Questo crea
        // un legame forte che da' un push favorevole allo ZF per vincere". portaCombinaZF: il ramo dell'ora e' contenuto nella stella o nella porta
        // del palazzo dello ZF e lo stelo dell'ora si combina (五合) con lo stelo del Commander nel cielo di quel palazzo: segue.
        { var dZc = c.palaces[pc], WHc = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
          var portaRamo = (PB[STARHOME[dZc.star]] || '').indexOf(BR[i]) >= 0 || (PB[DOORHOME[dZc.doorName || dZc.door]] || '').indexOf(BR[i]) >= 0;
          if (portaRamo && WHc[stB] === dZc.tiH) { o.portaCombinaZF = true; o.portaCombinaZFMotivo = BR[i] + ' portato nel palazzo dello ZF si porta appresso ' + stB + ', che si combina con ' + dZc.tiH + ': push allo ZF, segue'; if (pty && CTL[PEL[pc]] === PEL[pty]) o.portaCombinaZFctl = true; } }
        // Edu 02/12/2026 (GBPUSD 09/12/2025, trend LONG, 28 contro; ZF in Kun con Xin, Hero in Gen di fronte; Bing Wu 11-13 GMT contro): "Lo ZF fa un
        // autoclash con Wu contenuto dentro Hero nel palazzo opposto e Bing che da li' clasha e combina con Xin". colpisceZFopposto: il ramo
        // dell'ora e' contenuto nella stella o nella porta del palazzo di fronte allo ZF e si porta appresso lo stelo dell'ora, che si combina
        // (五合) con lo stelo del Commander: lo ZF e' clashato e legato, non segue. (Lo specchio di portaCombinaZF, dove il ramo sta nello ZF.)
        if (OPP[pc]) { var dOp = c.palaces[OPP[pc]], WHo = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
          var portaOp = (PB[STARHOME[dOp.star]] || '').indexOf(BR[i]) >= 0 || (PB[DOORHOME[dOp.doorName || dOp.door]] || '').indexOf(BR[i]) >= 0;
          if (portaOp && WHo[stB] === c.palaces[pc].tiH) { o.colpisceZFopposto = true; o.colpisceZFoppostoMotivo = BR[i] + ' portato nel palazzo di fronte allo ZF, con ' + stB + ' che clasha e si combina con ' + c.palaces[pc].tiH + ': lo ZF e\' legato, non segue'; if (pty && CTL[PEL[pty]] === PEL[pc]) o.colpisceZFoppostoCtl = true; } }
        // Edu 02/12/2026 (GBPUSD 13/11/2025, Ren Chen 07-09 GMT 48 contro; TY Hero in Gen con la porta Delusion): "Ren Chen esiste in Gen in quanto
        // contenuti nella porta Delusion (Ren e' anch'esso Jia Chen Ren)". oraNelTY: il ramo dell'ora e' contenuto nella porta o nella stella del
        // palazzo del TY e lo stelo dell'ora porta lo stesso ramo (六仪): l'ora vive nel TY e lo accende; con lo ZF che genera il TY: non segue.
        if (pty && pty !== pc && GEN[PEL[pc]] === PEL[pty]) { var dTn = c.palaces[pty];
          var nelTY = (PB[STARHOME[dTn.star]] || '').indexOf(BR[i]) >= 0 || (PB[DOORHOME[dTn.doorName || dTn.door]] || '').indexOf(BR[i]) >= 0;
          // Edu 28/10/2026 (GBPUSD e USDCHF 14/10/2026, ora Jia Wu: Jia nascosto sotto Xin col Commander, Wu nella stella Hero del palazzo dello
          // ZF): e' l'ora propria del Commander, "il trend accelera" nel verso che la carta gia' mostra. Allora l'ora sta con lo ZF, non vive nel
          // palazzo del TY: oraNelTY non agisce (EURJPY 14/10/2026, stessa carta, Jia Wu 47 con). QMDJ_ORE_NELTY_CMD=false spegne.
          var cmdPropria = W.QMDJ_ORE_NELTY_CMD !== false && o.forma === 'identica';
          // S96, lettura mia su USDJPY 27/11/2024 (TY Kun con la porta Death, Jia Shen 15-17 GMT 67 CON il trend): la porta Death nel TY "non porta
          // benefici" (Edu): l'ora che vive nel TY non lo accende. DA VALIDARE. QMDJ_SEME_DEATH=false spegne.
          var deathTYn = W.QMDJ_SEME_DEATH !== false && dTn.doorCode === 'Si';
          if (nelTY && YIR[stB] === BR[i] && !cmdPropria && !deathTYn) { o.oraNelTY = true; o.oraNelTYMotivo = stB + BR[i] + ' vive nel palazzo del TY (porta o stella col ramo ' + BR[i] + ', e ' + stB + ' lo porta): accende il TY, non segue'; } }
        // Edu 02/12/2026 (GBPUSD 25/11/2025, trend SHORT, 60 contro; ZF in Kan, Gen (terra) col DS Wu e Xin, stella Rice che contiene Wei; Ji Wei 44
        // contro, Xin You 34 contro, Ren Xu 46 con): "Wei e' contenuto dentro Rice in Gen, nello stesso palazzo c'e' lo stelo del giorno Wu e lo stelo
        // dell'ora che continua ad andare contro il trend: Xin You. Quindi e' questo Gen attivato tre volte ad impedire la vittoria dello ZF. Un
        // recupero parziale lo vediamo con l'ora Ren Xu. Ren clasha Ji in Qian e pure Xu potenzia Qian che fa da ponte fra Gen e lo ZF".
        // attivaNemicoZF: G = palazzo che controlla lo ZF e ospita lo stelo del giorno; l'ora lo attiva (ramo di G, suo o portato da stella o porta,
        // o stelo dell'ora in G): non segue. ponteNemicoZF: Q = ponte fra G e lo ZF (G genera Q, Q genera lo ZF); il ramo dell'ora e' un ramo di Q:
        // il qi di G passa allo ZF, segue.
        { var dsV = stemVisibile(c.giorno), ramiG = function (q) { var d = c.palaces[q]; return (PB[q] || '') + (PB[STARHOME[d.star]] || '') + (PB[DOORHOME[d.doorName || d.door]] || ''); };
          for (var qN = 1; qN <= 9; qN++) { if (qN === 5 || qN === pc || CTL[PEL[qN]] !== PEL[pc]) continue; var dN = c.palaces[qN];
            if ([dN.tiH, dN.ti2H, dN.diH, dN.di2H].indexOf(dsV) < 0) continue;
            if (ramiG(qN).indexOf(BR[i]) >= 0 || [dN.tiH, dN.ti2H, dN.diH, dN.di2H].indexOf(stB) >= 0) { o.attivaNemicoZF = true; o.attivaNemicoZFpal = qN; o.attivaNemicoZFMotivo = stB + BR[i] + ' attiva ' + qN + ', che col giorno controlla lo ZF: non segue'; }
            for (var qQ2 = 1; qQ2 <= 9; qQ2++) { if (qQ2 === 5 || qQ2 === qN || qQ2 === pc) continue;
              if (GEN[PEL[qN]] === PEL[qQ2] && GEN[PEL[qQ2]] === PEL[pc] && PB[qQ2].indexOf(BR[i]) >= 0) { o.ponteNemicoZF = true; o.ponteNemicoZFMotivo = BR[i] + ' potenzia ' + qQ2 + ', ponte fra ' + qN + ' e lo ZF: segue'; } } } }
        // Edu 02/12/2026 (EURJPY 09/12/2025, trend LONG, 99 con; ZF in Kun, TY Rice in Zhen tutto vuoto coi vuoti del giorno, Geng e Yi sopra Ji):
        // "Il TY e' vuoto e ha una penalita' interna. Bing Wu su Li comunque fa da ponte, l'ora Shen rafforza ulteriormente. Ji You invece drena lo
        // ZF perche' Ji sta su Qian e You clasha Aggressor che sta li' attivando il palazzo".
        // tyVuotoPena: TY vuoto coi vuoti del giorno (regola del di pan) E penalita' nel suo palazzo (Ji-Geng, o Ren con Assistant/Delusion):
        // il TY non riceve e non vince; le forme che fanno vincere il TY non agiscono (QMDJ_ORE_TYVUOTOPENA=false spegne).
        // rafforzaZF: con tyVuotoPena, il ramo dell'ora e' un ramo del palazzo dello ZF: lo rafforza, segue.
        // drenaZFauto: P = palazzo che lo ZF genera (non il TY); lo stelo dell'ora nel cielo di P e il ramo dell'ora clasha il ramo portato dalla
        // stella o dalla porta di P: autoclash che attiva P, lo ZF si svuota, non segue.
        if (pty && pty !== pc && W.QMDJ_ORE_TYVUOTOPENA !== false) { var dTp = c.palaces[pty], ciT = [dTp.tiH, dTp.ti2H], teT = [dTp.diH, dTp.di2H], penaT = false;
          ciT.forEach(function (t) { teT.forEach(function (e) { if ((t === '己' && e === '庚') || (t === '庚' && e === '己')) penaT = true; }); });
          if ([dTp.tiH, dTp.ti2H, dTp.diH, dTp.di2H].indexOf('壬') >= 0 && (dTp.star === 'Assistant' || (dTp.doorName || dTp.door) === 'Delusion')) penaT = true;
          if (penaT && palVuoto(c, pty, vuotiDi(c.giorno))) { o.tyVuotoPena = true;
            // S92: Edu ha letto "Bing Wu su Li comunque fa da ponte, l'ora Shen rafforza ulteriormente": il rafforzo viene DOPO il ponte TY -> ZF
            // della stessa giornata. Senza un'ora ponte prima, la forma era una mia estensione (101 ore, -7,9 pip fino alle 21; dopo il ponte 10 ore,
            // 70% con il trend nell'ora). QMDJ_ORE_RAFFORZA_LARGA=true rimette la versione larga.
            var pontePrima = L.some(function (q) { return q && q.attivaPonteZF; });
            if (PB[pc].indexOf(BR[i]) >= 0 && (pontePrima || W.QMDJ_ORE_RAFFORZA_LARGA === true)) { o.rafforzaZF = true; o.rafforzaZFMotivo = BR[i] + ' nel palazzo dello ZF, col TY vuoto e penalizzato: lo rafforza, segue'; } } }
        if (pty && pty !== pc) { var rA = function (q) { var d = c.palaces[q]; return (W.QMDJ_ORE_DRENA_LARGO === true ? (PB[q] || '') : '') + (PB[STARHOME[d.star]] || '') + (PB[DOORHOME[d.doorName || d.door]] || ''); };   // come detto da Edu: il ramo della stella o della porta ("You clasha Aggressor"); QMDJ_ORE_DRENA_LARGO=true = anche il ramo del palazzo (Claude, 938 ore neutre)
          for (var qA = 1; qA <= 9; qA++) { if (qA === 5 || qA === pc || qA === pty || GEN[PEL[pc]] !== PEL[qA]) continue; if (deathBlocca(c, qA)) continue;
            if ([c.palaces[qA].tiH, c.palaces[qA].ti2H].indexOf(stB) >= 0 && rA(qA).split('').some(function (b) { return clash(b, BR[i]); })) {
              o.drenaZFauto = true; o.drenaZFautoMotivo = stB + BR[i] + ': ' + stB + ' nel cielo di ' + qA + ' e ' + BR[i] + ' clasha un suo ramo, attiva il palazzo che lo ZF genera: non segue'; } } }
        // Edu 02/12/2026 (EURJPY 18/09/2026, Geng Chen 07-09 GMT 102 contro; Geng col Commander in Kun, porta Shocking e stella Pillar, di casa in
        // Dui = You): "Il blocco totale dello ZF arriva con l'ora Geng Chen. Geng e' con il Commander ma Chen si combina con You dentro Shocking e
        // Pillar (doppia combinazione) e rimane bloccato". bloccaZF: lo stelo dell'ora e' lo stelo del Commander nel cielo del palazzo dello ZF e il
        // ramo dell'ora si combina (六合) col ramo portato dalla porta o dalla stella di quel palazzo: lo ZF resta legato, non segue.
        // bloccaZFdoppio: la combinazione c'e' con tutte e due (porta e stella), come nella carta.
        { var dZb = c.palaces[pc], soc = LIUHE[BR[i]], rPb = PB[DOORHOME[dZb.doorName || dZb.door]] || '', rSb = PB[STARHOME[dZb.star]] || '';
          if (stB === dZb.tiH && (rPb.indexOf(soc) >= 0 || rSb.indexOf(soc) >= 0)) { o.bloccaZFdoppio = rPb.indexOf(soc) >= 0 && rSb.indexOf(soc) >= 0; o.bloccaZFsemplice = !o.bloccaZFdoppio;
            // Edu: "(doppia combinazione)" -> conta solo la doppia; la semplice (porta o stella) e' PROVA DI CLAUDE: QMDJ_ORE_BLOCCA_SEMPLICE=true
            o.bloccaZF = o.bloccaZFdoppio || W.QMDJ_ORE_BLOCCA_SEMPLICE === true;
            o.bloccaZFMotivo = stB + BR[i] + ': ' + stB + ' col Commander, ' + BR[i] + ' si combina con ' + soc + ' portato ' + (o.bloccaZFdoppio ? 'dalla porta e dalla stella' : (rPb.indexOf(soc) >= 0 ? 'dalla porta' : 'dalla stella')) + ' dello ZF: lo ZF e\' bloccato, non segue'; } }
        // S107 (Edu 17/12/2026, GBPUSD 16/12/2026, ZF in Kan con Wu nel cielo e la stella Assistant; Wu Chen 07-09 GMT, 41 pip col trend): "L'ora Wu
        // Chen attiva moltissimo il palazzo Kan perche' sia Wu che Chen (dentro Assistant) stanno li'". attivaZFstella: lo stelo dell'ora nel cielo
        // del palazzo dello ZF e il ramo dell'ora portato dalla STELLA di quel palazzo -> lo ZF e' attivato, segue; quell'ora non "drena" lo ZF.
        // Solo la stella, come dettato (la porta: QMDJ_ORE_ATTIVA_ZF_PORTA=true, prova di Claude, spenta). QMDJ_ORE_ATTIVA_ZF_STELLA=false spegne.
        { var dZs = c.palaces[pc], rSs = PB[STARHOME[dZs.star]] || '', rPs = W.QMDJ_ORE_ATTIVA_ZF_PORTA === true ? (PB[DOORHOME[dZs.doorName || dZs.door]] || '') : '';
          if (W.QMDJ_ORE_ATTIVA_ZF_STELLA !== false && (stB === dZs.tiH || stB === dZs.ti2H) && PB[pc].indexOf(BR[i]) < 0 && (rSs.indexOf(BR[i]) >= 0 || rPs.indexOf(BR[i]) >= 0)) { o.attivaZFstella = true;
            o.attivaZFstellaMotivo = stB + BR[i] + ': ' + stB + ' nel cielo dello ZF e ' + BR[i] + ' dentro la sua stella: lo ZF e\' attivato, segue'; o.drenaZF = false; o.drenaZFdata = false; } }
        // S111 (Edu 18/12/2026, USDCAD 07/10/2026, trend LONG, 44 col trend; ZF in Kun, TY in Zhen; Geng Wu 11-13 GMT, 42 pip col trend, non segnata;
        // in Gen, di fronte allo ZF: Ji sopra Geng, stella Hero che contiene Wu): "Geng Wu sta su Gen"; "Geng sta nel di pan ma hero nel Tien Pan
        // quindi funziona uguale come attivatore dello ZF nel palazzo opposto". attivaZFfronte: lo stelo dell'ora nella TERRA del palazzo di fronte
        // allo ZF e il ramo dell'ora portato dalla STELLA di quel palazzo (cielo) -> l'ora attiva lo ZF da di fronte, segue.
        // Aggiunte di Claude, dichiarate: il palazzo di fronte non deve essere tutto vuoto (Edu 18/12: "e' vuoto e basta") e il TY non deve generarlo
        // (li' l'ora di fronte attacca lo ZF: Edu, EURJPY 18/09/2026). QMDJ_ORE_ATTIVA_ZF_FRONTE=false spegne.
        if (W.QMDJ_ORE_ATTIVA_ZF_FRONTE !== false && OPP[pc]) { var dFr = c.palaces[OPP[pc]], rFr = PB[STARHOME[dFr.star]] || '';
          if ((stB === dFr.diH || stB === dFr.di2H) && stB !== dFr.tiH && stB !== dFr.ti2H && rFr.indexOf(BR[i]) >= 0 && !palVuoto(c, OPP[pc], vuotiDi(c.giorno)) && !(pty && pty !== pc && GEN[PEL[pty]] === PEL[OPP[pc]])) {
            o.attivaZFfronte = true; o.attivaZFfronteMotivo = stB + BR[i] + ': ' + stB + ' nella terra del palazzo di fronte allo ZF e ' + BR[i] + ' dentro la sua stella: attiva lo ZF da di fronte, segue'; } }
        if (inPal(pc) && PB[pc].indexOf(BR[i]) >= 0) o.completoZF = true;   // gia' dottrina del 28/10 ("identica nel suo stesso palazzo"); qui anche con lo stelo nella terra
      }
      // Edu 02/12/2026 (USDJPY 21/12/2023: "Ji Wei che tecnicamente dovrebbe opporsi a Chou non puo' farlo perche' Chou invernale e' troppo forte";
      // confermato da GBPUSD 09/12/2025: giorno Ren Zi nel mese Zi, l'ora Bing Wu del ponte va contro). Regola generale per tutte le forme:
      // il ramo dell'ora clashato dal ramo del giorno della stagione del mese -> l'ora e' bloccata e non agisce (bloccataStagione).
      { var STGo = ['亥子丑', '寅卯辰', '巳午未', '申酉戌'].filter(function (g) { return g.indexOf(c.mese[1]) >= 0; })[0] || '';
        if (clash(c.giorno[1], BR[i]) && STGo.indexOf(c.giorno[1]) >= 0) o.bloccataStagione = true;
        // S110 (18/12/2026): tolta l'etichetta bloccataMese (prova di Claude mai dettata; non spegneva niente e le ore cosi' etichettate non vanno peggio: ora_commander.js).
      }
      // Edu (dottrina del vuoto) e GBPUSD 13/11/2025 (Jia Wu del Commander su Li tutto vuoto coi vuoti del giorno, 26 contro): con lo ZF vuoto
      // (vuoti del giorno, regola del di pan) le forme che rafforzano lo ZF non agiscono (zfVuotoGiorno).
      // S102 (Edu 11/12/2026, EURUSD 11/12/2026, fu yin, ZF in Li nel mese Zi, colpo contro il trend nell'ora Wu Chen): "Li e' troppo debole per
      // sopportare un clash da un palazzo estremamente timely come Kan"; "Il colpo e' avvenuto all'ora Wu Chen quindi Wu stava su Kan e ha
      // scatenato il crollo del trend. (In una carta fu yin basta vedere dove sta lo stelo dell'ora, non serve vedere anche il ramo)".
      // fuYinClashaZF: carta fu yin, palazzo dello ZF untimely, lo stelo dell'ora sta nel palazzo di fronte, che ha l'elemento del mese: non segue.
      if (o && t === 'fu yin' && pc && untimely(c, pc)) { var qFy = palDi(c, stemVisibile(gz));
        if (qFy && qFy === OPP[pc] && PEL[qFy] === BELM[c.mese[1]]) { o.fuYinClashaZF = true; o.fuYinClashaZFMotivo = gz[0] + ' sta nel palazzo timely di fronte allo ZF debole (fu yin): clasha lo ZF, non segue'; } }
      // S102 (Edu 11/12/2026, GBPUSD 11/12/2026, trend SHORT, ZF Qian e TY Dui paralleli, DS Ji in Xun, salito 43 pip nell'ora Wu Chen):
      // "Poiche' ZF e TY sono paralleli usiamo DS e HS. HS Ren controlla il DS in piu' il DS Ji ha il Commander contro e all'ora Wu Chen
      // scatta l'autoclash". autoCmdControDS: ZF e TY paralleli (stesso palazzo o stesso elemento), il Commander nel palazzo di fronte al DS,
      // ora di autoclash dello ZF (o.autoZF): il Commander colpisce il giorno, non segue.
      if (o && o.autoZF && o.autoZFlato === 'stelo' && pc) { var HOMEa = { 1:'Grass', 2:'Rice', 3:'Aggressor', 4:'Assistant', 6:'Heart', 7:'Pillar', 8:'Official', 9:'Hero' }, ptA = null, qDa = palDi(c, stemVisibile(c.giorno));
        for (var qa = 1; qa <= 9; qa++) if (qa !== 5 && c.palaces[qa].star === HOMEa[pc]) ptA = qa;
        if (ptA && PEL[ptA] === PEL[pc] && qDa && OPP[pc] === qDa) { o.autoCmdControDS = true; o.autoCmdControDSMotivo = gz + ': autoclash del Commander, che sta di fronte al giorno (ZF e TY paralleli): non segue'; } }
      if (pc && palVuoto(c, pc, vuotiDi(c.giorno))) o.zfVuotoGiorno = true;
      L.push(o); }
    // Edu 02/12/2026 (EURJPY 18/09/2026, Gui Wei 44 con e Jia Shen 51 con dopo il blocco di Geng Chen): "E' solo con Gui Wei e Jia Shen che torna
    // un po' di liberta' per lo ZF ma il danno era ormai fatto". liberaZF: dopo un'ora che blocca o attacca lo ZF, le ore col ramo nel palazzo dello
    // ZF lo liberano un po': nelle due ore con il trend, ma la giornata resta quella del colpo (non vota nella bilancia). Toglie portatoZF li'.
    var pcL = palCommander(c), colpito = false;
    for (var k2 = 0; k2 < L.length; k2++) { var oL = L[k2]; if (!oL) continue;
      if (colpito && pcL && PB[pcL].indexOf(oL.ramo) >= 0) { oL.liberaZF = true; oL.portatoZF = false; oL.liberaZFMotivo = oL.ramo + ' nel palazzo dello ZF dopo il colpo: un po\' di liberta\', con il trend, ma la giornata resta contro'; }
      if (oL.bloccaZF || oL.attaccaZF) colpito = true; }
    return L; }
  // barre GMT della giornata di trading (00..20) che cadono in ogni ramo: 子 23-01 -> solo 00
  function oreGMT(hb) { var i = BR.indexOf(hb); if (i === 0) return [0]; var h = [2 * i - 1, 2 * i]; return h.filter(function (x) { return x <= 20; }); }

  var API = { ore: ore, oraCommander: oraCommander, tipoCarta: tipoCarta, oreGMT: oreGMT, hourGZ: hourGZ };
  W.XKDGQimenOre = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
