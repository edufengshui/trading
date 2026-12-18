/* qimen_en.js — S101 (07/12/2026). Edu (07/12): tradurre per intero in inglese i motivi del qimen nella sezione Grafici
 * (righe "Qimen", "Ore segnate", "EA") e mettere il PINYIN accanto a steli e rami scritti solo in cinese ("Edu non legge il cinese").
 *   QimenEN.pinyin(s)  -> aggiunge il pinyin davanti a ogni stelo/ramo cinese: 壬午 -> "Ren Wu 壬午", 申酉戌 -> "Shen-You-Xu 申酉戌",
 *                         庚/丙 -> "Geng/Bing 庚/丙", 反侮 -> "fan wu 反侮", 青龍逃走 -> "Qing Long Tao Zou 青龍逃走". Vale in tutte e due le lingue.
 *   QimenEN.en(s)      -> inglese dei testi del qimen (bilancia, ore della carta, canale, motivi dell'EA). Frasi intere prima, parole dopo.
 * Il vocabolario viene dai testi che qmdj.js e qmdj_registro.js possono scrivere (provato su ~6.500 motivi generati 2022-2026). */
(function (root) {
  'use strict';
  var GAN = { '甲': 'Jia', '乙': 'Yi', '丙': 'Bing', '丁': 'Ding', '戊': 'Wu', '己': 'Ji', '庚': 'Geng', '辛': 'Xin', '壬': 'Ren', '癸': 'Gui' };
  var ZHI = { '子': 'Zi', '丑': 'Chou', '寅': 'Yin', '卯': 'Mao', '辰': 'Chen', '巳': 'Si', '午': 'Wu', '未': 'Wei', '申': 'Shen', '酉': 'You', '戌': 'Xu', '亥': 'Hai' };
  var PAROLE = { '反侮': 'fan wu', '青龍逃走': 'Qing Long Tao Zou', '青龙逃走': 'Qing Long Tao Zou' };
  var GZ = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥';
  var RX_PY = new RegExp('反侮|青[龍龙]逃走|[' + GZ + '](?:[\\-/]?[' + GZ + '])*', 'g');
  function py1(c) { return GAN[c] || ZHI[c] || c; }
  function pyTok(t) {
    if (PAROLE[t]) return PAROLE[t];
    return t.split(/([\-\/])/).map(function (p) {
      if (p === '-' || p === '/') return p;
      if (p.length === 2 && GAN[p[0]] && ZHI[p[1]]) return GAN[p[0]] + ' ' + ZHI[p[1]];      // stelo+ramo: Ren Wu
      return p.split('').map(py1).join('-');                                                 // trigono: Shen-You-Xu
    }).join('');
  }
  function pinyin(s) {
    if (s == null) return s; s = String(s);
    return s.replace(RX_PY, function (t, i) { var p = pyTok(t); return s.slice(Math.max(0, i - p.length - 1), i) === p + ' ' ? t : p + ' ' + t; });
  }

  var P = '(Kan|Kun|Zhen|Xun|Qian|Dui|Gen|Li|Centro|Center)';
  // [regex, inglese] in ordine: prima le frasi lunghe e specifiche, poi i pezzi, in fondo le parole sole.
  var R = [
    // --- testata della bilancia
    [/Bilancia: per "segue" (\d+), per "non segue" (\d+) -> /g, 'Scale: "follows" $1, "does not follow" $2 -> '],
    [/-> alla pari, fermo/g, '-> tied, no trade'], [/\balla pari, fermo\b/g, 'tied, no trade'],
    [/PER NON SEGUE: /g, 'FOR "DOES NOT FOLLOW": '], [/PER SEGUE: /g, 'FOR "FOLLOWS": '],
    [/(^|: |· )niente(?=$| ·|;)/g, '$1nothing'], [/\bper LONG (\d+), per SHORT (\d+)/g, 'LONG $1, SHORT $2'],
    // --- registro: decide il qimen, EA, ingressi
    [/trend molto forte: forza ([\d.,]+) oltre ([\d.,]+)/g, 'very strong trend: strength $1 above $2'],
    [/(\d+) trade di Lio contro (\w+) forte: forza media ([\d.,]+) oltre ([\d.,]+)/g, '$1 Lio trades against a strong $2: average strength $3 above $4'],
    [/ — il qimen conferma Lio/g, ' — the qimen confirms Lio'], [/ — qimen in parita', non si entra/g, ' — qimen tied, no entry'],
    [/ — il qimen e' contro: il trade di Lio non si apre/g, ' — the qimen is against: Lio\'s trade is not opened'], [/ — lotto pieno/g, ' — full lot'],
    [/casella del cross dove Lio sta intorno al 50%/g, 'cross cell where Lio is around 50%'],
    [/Lio debole col sistema D contro/g, 'Lio weak with System D against'], [/Lio media col Semplificato e il qimen contro/g, 'Lio medium with the Simplified method and the qimen against'],
    [/prima ora segnata col verso del trade: /g, 'first marked hour in the trade direction: '], [/nessuna ora segnata: 01 GMT/g, 'no marked hour: 01 GMT'],
    [/\) e ZF scoperto, ma il qimen va col trend: 01 GMT/g, ') and ZF uncovered, but the qimen goes with the trend: 01 GMT'],
    [/\) e' debole nel mese e quello di fronte \(/g, ') is weak in the month and the one opposite ('],
    [/\) e' timely: lo ZF non regge il clash/g, ') is timely: the ZF cannot withstand the clash'],
    [/fu yin: lo stelo dell'ora nel palazzo timely di fronte allo ZF debole/g, 'fu yin: the hour stem in the timely palace opposite the weak ZF'],
    [/autoclash del Commander che sta di fronte al giorno \(ZF e TY paralleli\)/g, 'autoclash of the Commander, which sits opposite the day (ZF and TY parallel)'],
    [/il palazzo dello ZF \(/g, 'the ZF palace ('],
    [/il prezzo e' al bordo del canale del trend \(/g, 'the price is at the edge of the trend channel ('],
    [/\): possibile rimbalzo contro il trend/g, '): possible rebound against the trend'],
    [/\) e ZF scoperto: il trade di Lio non si apre, entra il qimen /g, ') and ZF uncovered: Lio\'s trade is not opened, the qimen enters '],
    [/il qimen e' contro Lio e l'ora /g, 'the qimen is against Lio and the hour '],
    [/ colpisce: entra il qimen a quell'ora/g, ' strikes: the qimen enters at that hour'],
    [/ora segnata contro il trade \(/g, 'hour marked against the trade ('],
    [/\) e ZF scoperto \(seme non con lo ZF, palazzo untimely\): non si apre/g, ') and ZF uncovered (seed not with the ZF, palace untimely): not opened'],
    [/\) ma ZF (sostenuto|scoperto|misto|non letto)/g, function (m, z) { return ') but ZF ' + ({ sostenuto: 'supported', scoperto: 'uncovered', misto: 'mixed', 'non letto': 'not read' })[z]; }],
    [/ \(seme (con|non con) lo ZF, palazzo (timely|untimely): caso non detto, da leggere\)/g, function (m, a, b) { return ' (seed ' + (a === 'con' ? 'with' : 'not with') + ' the ZF, palace ' + b + ': case not covered, to be read)'; }],
    [/ora del dato non segnata/g, 'data-release hour not marked'], [/ora del dato (\S+(?: \S+)?) segnata (LONG|SHORT)/g, 'data-release hour $1 marked $2'],
    // --- posizioni dei trader (posizioni_trader.js)
    [/\((\d+) posizioni long, (\d+) short\)/g, '($1 long positions, $2 short)'], [/prezzo medio dei long ([\d.]+), degli short ([\d.]+)/g, 'average price of the longs $1, of the shorts $2'],
    [/la maggioranza dei piccoli trader e' (LONG|SHORT) — fonte Myfxbook, si registra e si conta, non decide niente/g, 'most retail traders are $1 — source Myfxbook, recorded and counted, it decides nothing'],
    // --- pip macinati e canale
    [/lo ZF ha macinato pip sul suo percorso \(/g, 'the ZF has ground out pips along its path ('],
    [/, ma la carta e' fan yin: il tavolo e' ribaltato, i pip sono fuori dai conti/g, ', but the chart is fan yin: the table is turned over, the pips are left out of the count'],
    [/: si rafforza/g, ': it gets stronger'], [/: non vota/g, ': no vote'],
    [/ · canale: /g, ' · channel: '], [/(^|· )canale: /g, '$1channel: '],
    [/vicino al bordo, meno forza/g, 'near the edge, less strength'], [/riparte dalla linea del trend, piu' potenza/g, 'restarting from the trend line, more power'],
    [/supporto del trend/g, 'trend support'], [/resistenza del trend/g, 'trend resistance'], [/tetto del canale/g, 'channel top'], [/fondo del canale/g, 'channel bottom'],
    [/prezzo al (\d+)% del canale/g, 'price at $1% of the channel'], [/a meta' strada/g, 'midway'],
    [/vicino al tetto o appena respinto verso il basso/g, 'near the top or just pushed back down'], [/vicino al fondo o appena respinto verso l'alto/g, 'near the bottom or just pushed back up'],
    [/i pip macinati hanno meno forza/g, 'the ground-out pips carry less strength'], [/i pip macinati ingranano la marcia/g, 'the ground-out pips shift up a gear'],
    [/ha toccato il supporto del trend e ricomincia a salire/g, 'touched the trend support and is rising again'], [/ha toccato la resistenza del trend e ricomincia a scendere/g, 'touched the trend resistance and is falling again'],
    [/ha toccato trend support e ricomincia a salire/g, 'touched the trend support and is rising again'], [/ha toccato trend resistance e ricomincia a scendere/g, 'touched the trend resistance and is falling again'],
    [/il prezzo sta toccando la linea del trend \((supporto|resistenza) ([\d.]+), linea di (\d+) giorni, ultimo tocco il (\d\d\/\d\d)\): rimbalzo non ancora confermato, il canale si disegna dopo 3 giorni/g,
      function (m, a, v, g, d) { return 'the price is touching the trend line (' + (a === 'supporto' ? 'support' : 'resistance') + ' ' + v + ', a ' + g + '-day line, last touch on ' + d + '): bounce not confirmed yet, the channel is drawn after 3 days'; }],
    [/ \(linea del tratto (LONG|SHORT), contro il trend EMA\)/g, ' (line of the $1 leg, against the EMA trend)'],
    [/il software non trova un canale leggibile su questo tratto/g, 'the software finds no readable channel on this leg'],
    [/griglia di partenza: il mercato ha seguito il trend 5 giorni su 5, oggi il trend parte sfavorito/g, 'starting grid: the market followed the trend 5 days out of 5, today the trend starts at a disadvantage'],
    [/possibile giro: carta fan yin, View \(l'indice\) col TY di fronte allo ZF, in un palazzo vibrante/g, 'possible turn: fan yin chart, View (the index) with the TY opposite the ZF, in a vibrant palace'],
    // supporti e resistenze
    [/prezzo ([\d.,]+): /g, 'price $1: '], [/supporto mensile/g, 'monthly support'], [/resistenza mensile/g, 'monthly resistance'], [/ \| sul mensile: /g, ' | on the monthly: '],
    [/\bsupporto\b/g, 'support'], [/\bresistenza\b/g, 'resistance'], [/ a (\d+) pip, forza/g, ' $1 pips away, strength'],
    [/\((\d+) rimbalz[io], ultimo (\d{4}-\d\d-\d\d)\)/g, '($1 bounce(s), last $2)'], [/\((\d+) chiusure di mese: /g, '($1 month closes: '],
    [/ dal (\d{4}-\d\d-\d\d)/g, ' since $1'], [/\(tratto (LONG|SHORT)\)/g, '(leg $1)'], [/tratto (LONG|SHORT) since/g, 'leg $1 since'],
    // --- ZF e TY paralleli
    [new RegExp('ZF e TY paralleli in ' + P + ' e ' + P + ': ', 'g'), 'ZF and TY parallel in $1 and $2: '],
    [new RegExp(P + " avrebbe la stagione ma disperde il Qi attivo \\(clash nel palazzo e nel tian pan\\): parita', vince il Dun che porta piu' data, (Yang|Yin) Dun", 'g'), "$1 would have the season but scatters the active Qi (clash in the palace and in the tian pan): tie, the Dun carrying more of the date wins, $2 Dun"],
    [new RegExp("d'estate vince " + P, 'g'), 'in summer $1 wins'], [new RegExp("d'inverno vince " + P, 'g'), 'in winter $1 wins'],
    [/ZF e TY paralleli: si legge con DS e HS/g, 'ZF and TY parallel: read with DS and HS'], [/ZFTY tace: si legge con DS e HS/g, 'ZFTY silent: read with DS and HS'],
    [/\(ZF e TY paralleli\)/g, '(ZF and TY parallel)'], [/\((ZF|TY): non segue\)/g, '($1: does not follow)'], [/\((ZF|TY): segue\)/g, '($1: follows)'],
    [/DS e HS nello stesso palazzo: /g, 'DS and HS in the same palace: '],
    [/il giorno (\S+ ?\S*) e' colpito dal suo ramo, l'ora (\S+ ?\S*) e' compatta: vince l'ora/g, 'the day $1 is struck by its own branch, the hour $2 is compact: the hour wins'],
    [/DS col ZF e HS col TY: anche il DsHs dice la stessa cosa/g, 'DS with the ZF and HS with the TY: the DsHs says the same'],
    // --- ZFTY: controllo, generazione, flusso
    [/l'Output del controllato e' timely e ritorna a chi controlla: il controllo tiene/g, 'the Output of the controlled one is timely and returns to the controller: the control holds'],
    [/flusso: ZF genera TY genera View, il qi finisce su View che lo ZF controlla/g, 'flow: ZF produces TY produces View, the qi ends on View, which the ZF controls'],
    [/flusso: TY genera ZF genera View, il qi finisce su View che il TY controlla/g, 'flow: TY produces ZF produces View, the qi ends on View, which the TY controls'],
    [/lo ZS in salute genera lo ZF \(situazione ideale\)/g, 'the healthy ZS produces the ZF (ideal situation)'],
    [/(lo ZF|la controparte) genera lo ZS \(con Birth, o View e lo stelo dell'anno\) che controlla (la controparte|lo ZF) untimely/g,
      function (m, a, b) { return (a === 'lo ZF' ? 'the ZF' : 'the counterpart') + ' produces the ZS (with Birth, or View and the year stem), which controls ' + (b === 'lo ZF' ? 'the ZF' : 'the counterpart') + ' (untimely)'; }],
    [/il TY genera lo ZF ma ha un clash interno/g, 'the TY produces the ZF but has an internal clash'],
    [/\(giorno vuoto: non generato\)/g, '(day empty: not produced)'], [/\(ora vuota: non generata\)/g, '(hour empty: not produced)'],
    [/\(col Commander\)/g, '(with the Commander)'], [/\(con Birth\)/g, '(with Birth)'],
    [/Birth piu' forte di Death/g, 'Birth stronger than Death'],
    [/il ramo del mese sta con (il TY|lo ZF)/g, function (m, a) { return 'the month branch sits with the ' + (a === 'il TY' ? 'TY' : 'ZF'); }],
    [/ZF generato dal Tai Sui e dal DS/g, 'ZF produced by the Tai Sui and by the DS'],
    [/lo ZF controlla il TY e il DS timely clasha il ponte debole/g, 'the ZF controls the TY and the timely DS clashes the weak bridge'],
    [/lo ZF controlla il TY e il prossimo Commander genera lo ZF/g, 'the ZF controls the TY and the next Commander produces the ZF'],
    [/lo ZF controlla il TY e stelo del mese opposto/g, 'the ZF controls the TY and the month stem is opposite'],
    [/ZF vuoto \(vuoti del giorno\): non controlla il TY/g, 'ZF empty (day voids): it does not control the TY'],
    [/TY controlla ZF, ZF genera View che controlla il TY/g, 'TY controls ZF, ZF produces View, which controls the TY'],
    [/il TY genera lo ZF ma ha un clash interno/g, 'the TY produces the ZF but has an internal clash'],
    // giorno/ora
    [/il giorno controlla l'ora/g, 'the day controls the hour'], [/l'ora controlla il giorno/g, 'the hour controls the day'],
    [/il giorno genera l'ora/g, 'the day produces the hour'], [/l'ora genera il giorno/g, 'the hour produces the day'],
    [/giorno e ora bloccati da una combinazione/g, 'day and hour locked by a combination'],
    [/(giorno|ora) bloccat[oa] da una combinazione/g, function (m, a) { return (a === 'giorno' ? 'day' : 'hour') + ' locked by a combination'; }],
    [/(giorno|ora) colpit[oa] \(clash \+ Zhi Shi opposto\)/g, function (m, a) { return (a === 'giorno' ? 'day' : 'hour') + ' struck (clash + Zhi Shi opposite)'; }],
    [/(giorno|ora) inibit[oa] \(Commander opposto \+ (?:giorno|ora) opposta? al suo ramo\)/g, function (m, a) { return (a === 'giorno' ? 'day' : 'hour') + ' inhibited (Commander opposite + ' + (a === 'giorno' ? 'day' : 'hour') + ' opposite its branch)'; }],
    [/mese opposto al giorno/g, 'month opposite the day'], [/mese opposto all'ora/g, 'month opposite the hour'],
    [/Tai Sui timely opposto al giorno/g, 'timely Tai Sui opposite the day'], [/Tai Sui timely opposto all'ora/g, 'timely Tai Sui opposite the hour'],
    [/Tai Sui eccita il Commander col giorno/g, 'Tai Sui excites the Commander with the day'], [/Tai Sui eccita il Commander con l'ora/g, 'Tai Sui excites the Commander with the hour'],
    [/(giorno|ora) sopra /g, function (m, a) { return (a === 'giorno' ? 'day' : 'hour') + ' over '; }],
    [/View clasha il trend/g, 'View clashes the trend'], [/View clasha la controparte/g, 'View clashes the counterpart'],
    [/View drena il Commander/g, 'View drains the Commander'], [/View drena la controparte/g, 'View drains the counterpart'],
    [/ -> segue — View e' lo Zhi Shi e clasha l'HS: conta di piu'/g, ' -> follows — View is the Zhi Shi and clashes the HS: it counts more'],
    [/trigono vivo nel palazzo del trend/g, 'live three harmony in the trend palace'], [/trigono vivo nel palazzo della controparte/g, 'live three harmony in the counterpart palace'],
    [/steli in controllo nel palazzo del trend/g, 'stems in control in the trend palace'], [/steli in controllo nel palazzo della controparte/g, 'stems in control in the counterpart palace'],
    [/ nel palazzo del trend/g, ' in the trend palace'], [/ nel palazzo della controparte/g, ' in the counterpart palace'],
    [/ \(乙 sopra 辛\) sul trend: il drago fugge/g, ' (乙 over 辛) on the trend: the dragon escapes'], [/ \(乙 sopra 辛\) sul trend/g, ' (乙 over 辛) on the trend'],
    [/ \(乙 sopra 辛\) sulla controparte/g, ' (乙 over 辛) on the counterpart'],
    [/lo ZF sopra 辛 \(il drago si rompe le gambe\)/g, 'the ZF over 辛 (the dragon breaks its legs)'],
    [/Wu interno e ZF esterno/g, 'Wu inside and ZF outside'], [/controparte con clash interno/g, 'counterpart with an internal clash'],
    [/(trend|controparte) nello stadio /g, function (m, a) { return (a === 'trend' ? 'trend' : 'counterpart') + ' in stage '; }],
    [/fan yin superato dal ponte /g, 'fan yin overcome by the bridge '],
    [/il TY genera lo ZF ma ha un clash interno/g, 'the TY produces the ZF but has an internal clash'],
    // --- palazzo dello ZF / del TY
    [new RegExp("lo ZF \\((\\w+)\\) in " + P + " sta sopra Geng: clash serio, lo ZF e' indebolito", 'g'), 'the ZF ($1) in $2 sits over Geng: serious clash, the ZF is weakened'],
    [new RegExp("lo ZF \\((\\w+)\\) in " + P + " sta sopra Xin: lo ZF e' indebolito", 'g'), 'the ZF ($1) in $2 sits over Xin: the ZF is weakened'],
    [new RegExp("lo ZF \\(" + P + "\\) ha il trigono (\\S+) nel suo palazzo: e' forte", 'g'), 'the ZF ($1) has the three harmony $2 in its palace: it is strong'],
    [/combinazione direzionale del (Acqua|Fuoco|Legno|Metallo|Terra) \(/g, function (m, e) { return 'directional combination of ' + ({ Acqua: 'Water', Fuoco: 'Fire', Legno: 'Wood', Metallo: 'Metal', Terra: 'Earth' })[e] + ' ('; }],
    [/, timely nel mese e nel giorno: lo ZF e' forte/g, ', timely in the month and the day: the ZF is strong'], [/, timely nel mese: lo ZF e' forte/g, ', timely in the month: the ZF is strong'],
    [/ — ma il palazzo porta una combinazione direzionale timely: non pesa/g, ' — but the palace carries a timely directional combination: it does not weigh'],
    [/il Qi della data va (sullo ZF|sul TY) \(/g, function (m, a) { return 'the Qi of the date goes to the ' + (a === 'sullo ZF' ? 'ZF' : 'TY') + ' ('; }],
    [new RegExp('Tai Sui da ' + P + ' genera ' + P, 'g'), 'Tai Sui from $1 produces $2'], [new RegExp('Tai Sui in ' + P, 'g'), 'Tai Sui in $1'],
    [new RegExp('stelo del (mese|giorno) da ' + P + ' genera ' + P, 'g'), function (m, a, b, c) { return (a === 'mese' ? 'month' : 'day') + ' stem from ' + b + ' produces ' + c; }],
    [new RegExp("stelo dell'anno da " + P + ' genera ' + P, 'g'), 'year stem from $1 produces $2'],
    [new RegExp('stelo del (mese|giorno) in ' + P, 'g'), function (m, a, b) { return (a === 'mese' ? 'month' : 'day') + ' stem in ' + b; }],
    [/la porta (\w+) nel palazzo dello ZF \((\w+)\) e' in tomba: lo ZF ha meno energia/g, 'the $1 door in the ZF palace ($2) is in the tomb: the ZF has less energy'],
    [/porta Death nel palazzo dello ZF \((\w+)\): ferma e seppellisce/g, 'Death door in the ZF palace ($1): it stops and buries'],
    [/il ramo del mese nel palazzo dello ZF \((\w+)\) oggi esce dal vuoto: un ramo timely che esce dal vuoto agisce con potenza/g, 'the month branch in the ZF palace ($1) leaves the void today: a timely branch leaving the void acts powerfully'],
    [/la porta View, Yong Shen del trading, sta nel palazzo dello ZF \((\w+)\)/g, 'the View door, Yong Shen for trading, is in the ZF palace ($1)'],
    [/lo ZF \(Wu, Jia Zi\) in (\w+) sta sopra Xin \(Jia Wu\): con lo stesso clash gia' nel bazi \(giorno e mese contro l'anno\) e il palazzo timely, il clash eccita il Commander/g, 'the ZF (Wu, Jia Zi) in $1 sits above Xin (Jia Wu): with the same clash already in the bazi (day and month against the year) and a timely palace, the clash excites the Commander'],
    [/ — il TY \((\w+)\) ha un trigono di (acqua|legno|fuoco|metallo) timely: non e' spento, il qi dello ZF arriva/g, function (m, p, e) { return ' — the TY (' + p + ') has a timely ' + ({ acqua: 'water', legno: 'wood', fuoco: 'fire', metallo: 'metal' })[e] + ' trine: it is not spent, the ZF qi gets there'; }],
    [/ — ma Death porta un ramo del trigono ([\w-]+ \S+) del palazzo: smette di essere Death, non pesa/g, ' — but Death carries a branch of the palace trine $1: it stops being Death, no weight'],
    [/ — ma Chen entra nel trigono ([\w-]+ \S+) del palazzo: l'autopenalita' sparisce, non pesa/g, ' — but Chen joins the palace trine $1: the self-penalty disappears, no weight'],
    [/la porta View sta nel palazzo dello ZF \((\w+)\): col Commander ci sta bene \(non e' un difetto come Death\), ma da sola non dice che segue/g, 'the View door is in the ZF palace ($1): it sits well with the Commander (not a flaw like Death), but alone it does not say it follows'],
    [/la porta View in Kan: nel trading significa short/g, 'View door in Kan: in trading it means short'],
    [/ — ma View sta in Kan \(short\): non spinge in su/g, ' — but View is in Kan (short): it does not push up'],
    [/ — ma il TY e' troppo debole nel mese per controllare uno ZF fortissimo: non pesa/g, ' — but the TY is too weak in the month to control a very strong ZF: no weight'],
    [/stelo dell'ora nel cielo dello ZF e ramo dentro la sua stella: lo ZF e' attivato/g, 'hour stem in the heaven of the ZF palace and hour branch inside its star: the ZF is activated'],
    [/ — ma lo Zhi Shi e' in un palazzo vuoto, timely: conta solo un po'/g, ' — but the Zhi Shi is in an empty palace, timely: it counts only a little'],
    [/ — ma lo Zhi Shi e' in un palazzo vuoto e untimely: non conta/g, ' — but the Zhi Shi is in an empty and untimely palace: it does not count'],
    [/ora nel palazzo di fronte allo ZF, stelo nella terra e ramo dentro la stella: attiva lo ZF/g, 'hour in the palace opposite the ZF, stem in the earth plate and branch inside the star: it activates the ZF'],
    [/porta Death nel palazzo del TY \((\w+)\): non porta benefici, il TY e' indebolito/g, 'Death door in the TY palace ($1): it brings no benefit, the TY is weakened'],
    [/il TY \((\w+)\) ha la porta Death con la combinazione (\S+): e' legato/g, 'the TY ($1) has the Death door with the combination $2: it is tied up'],
    [/lo stelo del Commander \((\w+)\) clasha il suo palazzo \((\w+)\): lo ZF ha meno energia/g, 'the Commander stem ($1) clashes its palace ($2): the ZF has less energy'],
    [/clash interno nel palazzo del (TY|DS|HS) \((\w+)\): il (TY|DS|HS) e' indebolito/g, 'internal clash in the $1 palace ($2): the $3 is weakened'],
    [/clash interno nel palazzo dell'(HS|ora) \((\w+)\)/g, 'internal clash in the HS palace ($2)'],
    [/penalita' nel palazzo dello ZF \((\w+)\): (\w+) sopra (\w+) -> lo ZF e' affetto, non segue/g, 'punishment in the ZF palace ($1): $2 over $3 -> the ZF is afflicted, does not follow'],
    [/penalita' nel palazzo del TY \((\w+)\): (\w+) sopra (\w+) -> il TY e' indebolito, segue/g, 'punishment in the TY palace ($1): $2 over $3 -> the TY is weakened, follows'],
    [/autopenalita' nel palazzo del TY \((\w+)\): (\w+) con (\w+) \(([\w-]+)\) -> il TY e' indebolito, segue/g, 'self-punishment in the TY palace ($1): $2 with $3 ($4) -> the TY is weakened, follows'],
    [/autopenalita' nel palazzo dello ZF \((\w+)\): (\w+) con (\w+) \(([\w-]+)\) -> lo ZF e' indebolito, non segue/g, 'self-punishment in the ZF palace ($1): $2 with $3 ($4) -> the ZF is weakened, does not follow'],
    [/lo Zhi Shi \((\w+)\) genera il TY \((\w+)\)/g, 'the Zhi Shi ($1) produces the TY ($2)'], [/lo Zhi Shi \((\w+)\) genera lo ZF \((\w+)\)/g, 'the Zhi Shi ($1) produces the ZF ($2)'],
    [new RegExp('ZF in ' + P + ' tutto vuoto coi vuoti del giorno', 'g'), 'ZF in $1 fully empty with the day voids'],
    [new RegExp("ZF in " + P + " vuoto coi vuoti del giorno \\(lo stelo del di pan ha la polarita' del ramo vuoto\\)", 'g'), 'ZF in $1 empty with the day voids (the di pan stem has the polarity of the empty branch)'],
    [new RegExp('ZF in ' + P + ' vuoto coi vuoti del giorno', 'g'), 'ZF in $1 empty with the day voids'],
    [new RegExp('(ZF|TY|DS|HS) in ' + P + ' toccato dai vuoti del giorno', 'g'), '$1 in $2 touched by the day voids'],
    [/(ZF|TY|DS|HS) toccato dai vuoti del giorno/g, '$1 touched by the day voids'], [/(ZF|TY|DS|HS) debole nel mese/g, '$1 weak in the month'],
    [/ZF vuoto del giorno/g, 'ZF empty in the day'],
    [/ZF rafforzato col TY vuoto e penalizzato/g, 'ZF strengthened with the TY empty and punished'],
    [/View in (\w+): il cross tende a salire, lo SHORT diventa LONG/g, 'View in $1: the cross tends to rise, the SHORT becomes LONG'],
    [/: il cross tende a salire, lo SHORT diventa LONG/g, ': the cross tends to rise, the SHORT becomes LONG'],
    [/View nel palazzo del Tai Sui/g, 'View in the Tai Sui palace'], [/View vuota e fuori stagione/g, 'View empty and out of season'],
    [/: il cross tende a salire/g, ': the cross tends to rise'],
    [/il palazzo che controlla lo ZF ospita il giorno ed e' attivato dalle ore /g, 'the palace that controls the ZF hosts the day and is activated by the hours '],
    [/, ma e' tutto vuoto: non agisce/g, ', but it is entirely void: it does not act'],
    [/Commander opposto al vincitore: ribaltato/g, 'Commander opposite the winner: overturned'],
    [/fan yin totale \(stelle, steli e porte nel palazzo di fronte\)/g, 'total fan yin (stars, stems and doors in the opposite palace)'],
    [/: il cross balla molto, non dice il verso/g, ': the cross swings a lot, no direction'], [/: il cross balla, non dice il verso/g, ': the cross swings, no direction'],
    [/fan yin di sole stelle e steli \(le porte no\): pesa meno del totale/g, 'fan yin of stars and stems only (not the doors): it weighs less than the total one'],
    [/fan yin di sole stelle e steli/g, 'fan yin of stars and stems only'], [/fan yin di stelle e steli/g, 'fan yin of stars and stems'], [/fan yin totale/g, 'total fan yin'],
    [/carta fan yin a conti pari: il tavolo e' ribaltato/g, 'fan yin chart with an even count: the table is turned over'],
    // --- cavallo postale
    [/il cavallo postale \((\w+)\) sta nel palazzo (del TY|dello ZF) \((\w+)\), /g, function (m, a, b, c) { return 'the Travelling Horse (' + a + ') sits in the ' + (b === 'del TY' ? 'TY' : 'ZF') + ' palace (' + c + '), '; }],
    [/ZF e TY pesano uguale: decide il cavallo/g, 'ZF and TY weigh the same: the Horse decides'],
    [/: il cavallo corre con (il TY|lo ZF)/g, function (m, a) { return ': the Horse runs with the ' + (a === 'il TY' ? 'TY' : 'ZF'); }],
    [/il cavallo postale \((\w+)\) da (\w+) /g, 'the Travelling Horse ($1) from $2 '], [/il cavallo postale/g, 'the Travelling Horse'], [/cavallo postale/g, 'Travelling Horse'],
    [/(lo ZF|il TY) pesa piu' (dello ZF|del TY) nel mese ma lo genera: l'eccitazione passa allo ZF/g,
      function (m, a, b) { return 'the ' + (a === 'lo ZF' ? 'ZF' : 'TY') + ' weighs more than the ' + (b === 'dello ZF' ? 'ZF' : 'TY') + ' in the month but produces it: the excitement passes to the ZF'; }],
    [/(lo ZF|il TY) pesa piu' (dello ZF|del TY) nel mese/g, function (m, a, b) { return 'the ' + (a === 'lo ZF' ? 'ZF' : 'TY') + ' weighs more than the ' + (b === 'dello ZF' ? 'ZF' : 'TY') + ' in the month'; }],
    // --- ore della carta e ora del seme
    [/ore della carta: /g, 'hours of the chart: '], [/ora del seme /g, 'seed hour '],
    [/ora nel palazzo della data che drena lo ZF/g, 'hour in the date palace that drains the ZF'], [/palazzo del mese che drena lo ZF/g, 'month palace that drains the ZF'],
    [/autoclash nel palazzo che lo ZF genera/g, 'autoclash in the palace the ZF produces'],
    [/autoclash contro il TY con lo stelo combinato di fronte/g, 'autoclash against the TY with the combined stem opposite'],
    [/autoclash portato sullo ZF untimely con combinazione e clash insieme: ZF spazzato via/g, 'autoclash carried onto the untimely ZF with combination and clash together: ZF swept away'],
    [/autoclash sullo ZF con lo stelo che blocca lo ZF e clasha lo stelo sopra di se'/g, 'autoclash on the ZF with the stem that locks the ZF and clashes the stem above itself'],
    [/autopenalita' dello stelo dello ZF che scatta nella sua ora/g, "self-punishment of the ZF stem, triggered in its own hour"],
    [/autoclash che (eccita|deprime) (lo ZF|il TY|il Commander) (timely|untimely)/g, function (m, a, b, c) { return 'autoclash that ' + (a === 'eccita' ? 'excites' : 'depresses') + ' the ' + ({ 'lo ZF': 'ZF', 'il TY': 'TY', 'il Commander': 'Commander' })[b] + ' (' + c + ')'; }],
    [/autoclash dello ZF nelle ore/g, 'autoclash of the ZF in the hours'], [/autoclash (dello ZF|del TY)/g, function (m, a) { return 'autoclash of the ' + (a === 'dello ZF' ? 'ZF' : 'TY'); }],
    [/compatta nel TY, di fronte allo ZF: lo clasha/g, 'compact in the TY, opposite the ZF: it clashes it'], [/compatta nello ZF/g, 'compact in the ZF'], [/compatta nel TY/g, 'compact in the TY'],
    [/Commander attivo genera il TY/g, 'active Commander produces the TY'], [/Commander compatto, TY (debole|vuoto)/g, function (m, a) { return 'Commander compact, TY ' + (a === 'debole' ? 'weak' : 'empty'); }],
    [/Commander eliminato/g, 'Commander eliminated'], [/Commander legato, TY attivato/g, 'Commander tied up, TY activated'],
    [/ZF bloccato da combinazione/g, 'ZF locked by a combination'], [/ZF stimolato da fronte/g, 'ZF stimulated from the opposite palace'],
    [/ora che attiva il palazzo che il TY debole genera/g, 'hour that activates the palace the weak TY produces'], [/ora che genera chi e' intero/g, 'hour that produces whoever is whole'],
    [/ora che vive nel palazzo del TY/g, 'hour that lives in the TY palace'], [/ora compatta con View clasha lo ZF/g, 'compact hour with View clashes the ZF'],
    [/ora del Commander fa uscire lo ZF dal vuoto/g, 'the Commander hour brings the ZF out of emptiness'], [/ora di fronte nutrita dal TY attacca lo ZF/g, 'opposite hour fed by the TY attacks the ZF'],
    [/ramo portato (di fronte allo ZF|nello ZF) con stelo che si combina col Commander/g, function (m, a) { return 'branch carried ' + (a === 'nello ZF' ? 'into the ZF' : 'opposite the ZF') + ' with a stem that combines with the Commander'; }],
    [/stelo passivo richiama/g, 'passive stem calls back'], [/ponte View colpito/g, 'View bridge struck'],
    [/ponte (TY|ZF) -> (ZF|TY)/g, 'bridge $1 -> $2'],
    // --- ponti
    [/: passamano, vince (lo ZF|il TY|il giorno|l'ora)/g, function (m, a) { return ': hand-off, the ' + ({ 'lo ZF': 'ZF', 'il TY': 'TY', 'il giorno': 'day', "l'ora": 'hour' })[a] + ' wins'; }],
    [/\bponte /g, 'bridge '], [/(\w+) sopra (\w+)/g, '$1 over $2'],
    [/stelo del mese/g, 'month stem'], [/stelo del giorno/g, 'day stem'], [/stelo dell'anno/g, 'year stem'],
    [/(ora|giorno) segnat[ao]/g, function (m, a) { return (a === 'ora' ? 'hour' : 'day') + ' marked'; }],
    // --- supporti e resistenze (supporti_resistenze.js)
    [/supporti e resistenze: /g, 'supports and resistances: '], [/ \(il prezzo e' dentro\)/g, ' (the price is inside)'],
    [/nessun (support|resistance|monthly support|monthly resistance|supporto|resistenza)( mensile)? entro una giornata di cammino \((\d+) pip\)/g, function (m, a, b, u) { return 'no ' + a.replace('supporto', 'support').replace('resistenza', 'resistance') + (b ? ' (monthly)' : '') + ' within a day\'s range (' + u + ' pips)'; }],
    [/nessun (support|resistance|monthly support|monthly resistance)( mensile)? entro una giornata/g, function (m, a, b) { return 'no ' + a + (b ? ' (monthly)' : '') + ' within a day'; }],
    [/ — il trend (LONG|SHORT) ha davanti (?:il supporto|la resistenza|the support|the resistance|support|resistance) \((forte|debole)\)/g, function (m, t, f) { return ' — the ' + t + ' trend has ' + (t === 'SHORT' ? 'the support' : 'the resistance') + ' ahead (' + (f === 'forte' ? 'strong' : 'weak') + ')'; }],
    [/ — il trend (LONG|SHORT) non ha livelli davanti entro una giornata/g, ' — the $1 trend has no level ahead within a day'],
    // --- soggetto, verbo, oggetto (ZF, TY, Commander, cavallo): "il TY genera lo ZF", "da Kun controlla il TY e genera lo ZF"
    [/\b(genera|controlla|clasha|drena|attacca) (lo ZF|il TY|il Commander|la controparte|il giorno|l'ora)/g, function (m, v, o) {
      return ({ genera: 'produces', controlla: 'controls', clasha: 'clashes', drena: 'drains', attacca: 'attacks' })[v] + ' the ' + ({ 'lo ZF': 'ZF', 'il TY': 'TY', 'il Commander': 'Commander', 'la controparte': 'counterpart', 'il giorno': 'day', "l'ora": 'hour' })[o]; }],
    [/ e (produces|controls|clashes|drains) /g, ' and $1 '],
    [/(^|: |\(|, |· )(lo ZF|il TY) (produces|controls|clashes|drains|weighs)/g, function (m, a, b, v) { return a + 'the ' + (b === 'lo ZF' ? 'ZF' : 'TY') + ' ' + v; }],
    [/(lo ZF|il TY) \((\w+)\) ha il trigono ([^ ]+) nel suo palazzo: e' forte/g, function (m, a, p, t) { return 'the ' + (a === 'lo ZF' ? 'ZF' : 'TY') + ' (' + p + ') has the three harmony ' + t + ' in its palace: it is strong'; }],
    [/ nel palazzo (dello ZF|del TY) \((\w+)\)/g, function (m, a, p) { return ' in the ' + (a === 'dello ZF' ? 'ZF' : 'TY') + ' palace (' + p + ')'; }],
    [/ ha la porta Death con la combinazione ([^:]+): e' legato/g, ' has the Death door with the combination $1: it is tied up'], [/il TY \((\w+)\) has/g, 'the TY ($1) has'],
    [/trigono nello ZF/g, 'three harmony in the ZF'], [/trigono nel TY/g, 'three harmony in the TY'], [/\btrigono\b/g, 'three harmony'],
    [/attiva il palazzo che lo ZF genera/g, 'activates the palace the ZF produces'],
    [/palazzo nemico attivato tre volte/g, 'enemy palace activated three times'], [/stesso elemento: fermo/g, 'same element: no trade'], [/stesso palazzo: fermo/g, 'same palace: no trade'],
    [/\bvince lo ZF\b/g, 'the ZF wins'], [/\bvince il TY\b/g, 'the TY wins'],
    // --- parole sole (in fondo)
    [/\(peso (\d+)\)/g, '(weight $1)'], [/\bpeso\b/g, 'weight'],
    [/\(d'accordo\)/g, '(in agreement)'], [/\(IN DISACCORDO\)/g, '(IN DISAGREEMENT)'], [/: d'accordo/g, ': in agreement'],
    [/\(non segue\)/g, '(does not follow)'], [/\(segue\)/g, '(follows)'],
    [/, non segue/g, ', does not follow'], [/, segue\b/g, ', follows'], [/-> non segue/g, '-> does not follow'], [/-> segue\b/g, '-> follows'],
    [/\bnon segue\b/g, 'does not follow'], [/\bsegue\b/g, 'follows'], [/\btace\b/g, 'silent'], [/^fermo$/, 'no trade'], [/: fermo\b/g, ': no trade'],
    [/\bforza\b/g, 'strength'], [/\bforte\b/g, 'strong'], [/\bmedia\b/g, 'medium'], [/\bdebole\b/g, 'weak'],
    [/, col trend/g, ', with the trend'], [/, contro il trend/g, ', against the trend'], [/\btrend EMA\b/g, 'EMA trend'],
    [/ alle (\d\d:\d\d) GMT/g, ' at $1 GMT'], [/lotto pieno/g, 'full lot'], [/lotto minimo/g, 'minimum lot'], [/non si apre/g, 'not opened'], [/nessun trade/g, 'no trade'],
    [/\bpalazzo\b/g, 'palace'], [/\bvuot[oa]\b/g, 'empty'], [/\bindebolito\b/g, 'weakened']
  ];
  function en(s) { if (s == null) return s; var o = String(s); for (var i = 0; i < R.length; i++) o = o.replace(R[i][0], R[i][1]); return o; }
  // pinyin dopo l'inglese: le regole inglesi cercano i caratteri cinesi nudi (es. "乙 sopra 辛")
  function enPinyin(s) { return pinyin(en(s)); }
  var API = { en: en, pinyin: pinyin, enPinyin: enPinyin };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.QimenEN = API;
})(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : null));
