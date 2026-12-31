/* Ingredient lookup: IFCT 2017, USDA FoodData Central and the user's own ingredients.
   No page code here, so tools/test_search.mjs can run it. Works without data/ifct2017.js. */
(() => {
'use strict';
const K = NFT.KEYS, IFCT = globalThis.DB_IFCT || [], USDA = globalThis.DB_USDA || [], GRP = globalThis.IFCT_GROUPS || {}, CAT = globalThis.USDA_CATS || [];
const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9%.]+/g, ' ').replace(/(^|\s)\.+|\.+(?=\s|$)/g, '$1').trim();

/* Everyday names -> the entries a food maker usually means, best first. The first name on each line is the English one,
   the second the name used in an Indian kitchen or factory. A star marks what recipes use most. */
const COMMON = `
*sugar,chini,cheeni,shakkar,sakhar,white sugar,refined sugar,sucrose > U169655 U746784
*powdered sugar,icing sugar,bura,boora,pisi chini > U169656
brown sugar > U168833
*jaggery,gud,gur,vellam,bellam > II001
*honey,shahad,shehad,madhu > U169640
*corn syrup,liquid glucose,glucose syrup > U168837
high fructose corn syrup,hfcs > U169659
fructose > U169896
molasses,sheera > U168820
*salt,namak,table salt,iodised salt > U173468
*water,pani,paani > U173647
*refined wheat flour,maida,all purpose flour,white flour,refined flour > IA018 U790018 U169761
*wheat flour,atta,gehu ka atta,whole wheat flour,chapati flour > IA019 U168893
*semolina,sooji,suji,rava,rawa > IA022 U168933
*chickpea flour,besan,gram flour,bengal gram flour > U174288 IB001
*bengal gram dal,chana dal > IB001
*chickpeas,kabuli chana,chole,chana > IB002 U173756
*rice flour,chawal ka atta > U169714 U790214
*rice,chawal > IA015
rice flakes,poha,chivda,beaten rice,aval > IA011
puffed rice,murmura,kurmura,mamra,muri > IA012 U2779250
vermicelli,sevai,seviyan,semiya > IA023
ragi,nachni,finger millet,mandua > IA010
bajra,pearl millet > IA003
jowar,sorghum > IA005
barley,jau > IA004
*oats,rolled oats,jai > U2346396 U173904
*corn flour,cornflour,corn starch,cornstarch,makai starch > U169698
*maize flour,makki ka atta,makai ka atta > U170290 IA006
sago,sabudana,tapioca pearls > U169717
barley malt,malt flour > U169740
*green gram dal,moong dal,mung dal > IB010
black gram dal,urad dal > IB003
red gram dal,toor dal,tur dal,arhar dal > IB021
lentil dal,masoor dal,masur dal > IB013
kidney beans,rajma > IB020
soybean,soya bean,soyabean > IB025
soy flour,soya flour,soya atta > U174275 U174273
soy protein isolate,soya protein isolate > U174276
defatted soy flour,soya chunks,soya bari,soya chunk,textured soy protein,tvp > U174275
papad > U168106
*milk,doodh,cow milk,gai ka doodh > IL002 U172217 IL001
buffalo milk,bhains ka doodh > IL001 U171280
*skimmed milk powder,smp,skim milk powder,milk solids > U170877
*milk powder,whole milk powder,doodh powder,wmp > U173454
*butter,makhan,unsalted butter > U173430 U173410
*ghee,desi ghee,clarified butter > U171314 IT013 U173412
*paneer,chhena,chenna,cottage cheese > IL003
*khoa,khoya,mawa,mava > IL004
yogurt,dahi,curd,yoghurt > U2259793 U171284
cream,malai,fresh cream > U170858 U170857 U170859
condensed milk,sweetened condensed milk,mithai mate > U171275 U2758990
whey powder > U171283
whey protein,whey protein isolate > U173177 U173180
cheese > U328637 U170845
cheddar,cheddar cheese > U328637
mozzarella,mozzarella cheese > U170845
buttermilk,chaach,chaas,mattha > U170874
non dairy creamer,creamer,whitener > U171263
*oil,tel,cooking oil,refined oil,vegetable oil > IT012 IT011 IT007 IT005
*sunflower oil,surajmukhi tel,refined sunflower oil > IT012 U171025
*soyabean oil,soybean oil,soya oil > IT011 U171411
*palm oil,palmolein,palmolein oil > IT007 U171015
*groundnut oil,peanut oil,moongphali tel > IT005 U171410
mustard oil,sarson tel,sarson ka tel > IT006 U172337
coconut oil,nariyal tel > IT001 U171412
sesame oil,til tel,til ka tel,gingelly oil > IT004 U171016
rice bran oil > IT008 U171013
cottonseed oil,kapas tel > IT003 U171024
corn oil,maize oil > IT002 U171029
olive oil,jaitun tel > U171413
canola oil,rapeseed oil > U172336
vanaspati,dalda,vegetable ghee > IT014
margarine > U171018
*shortening,bakery shortening > U171011
cocoa butter > U171421
*soy lecithin,lecithin,soya lecithin > U171426
*cashew,kaju,cashew nut > IH005 U170162
*almond,badam,almonds > IH001 U170567
pistachio,pista > IH018 U170184
walnut,akhrot > IH021 U170187
*peanut,groundnut,moongphali,mungfali,moongfali,singdana,sing dana > IH012 U172430
peanut butter > U2262072
dry coconut,desiccated coconut,copra,khopra,nariyal bura,nariyal powder,sukha nariyal > IH006 U170170
*coconut,nariyal,fresh coconut > IH007 IH006
*raisins,kishmish,raisin,munakka > IE058 U168165
*dates,khajur,khajoor,chuara,chhuara > IE019 U171726 IE017
dried figs,anjeer,anjir,fig > U174665 IE020
dried apricot,khubani,apricot > IE005
*sesame seeds,til,sesame,safed til > IH011 U170150
flax seeds,alsi,linseed,flaxseed > IH014 U169414
chia seeds,chia > U170554
pumpkin seeds,kaddu ke beej > U170556
sunflower seeds,surajmukhi ke beej > IH020 U170562
melon seeds,magaj,tarbuj ke beej,watermelon seeds > U169407
*turmeric powder,haldi,haldi powder,turmeric > IG033 U172231
*red chillies,lal mirch,chilli powder,mirch powder,red chilli powder,chili powder > IG022 U170932 U171319
*coriander seeds,dhaniya,dhania,dhaniya powder,coriander powder > IG024 U170922
*cumin seeds,jeera,zeera,jeera powder,cumin powder > IG025 U170923
*black pepper,kali mirch,kali mirch powder,pepper > IG031 U170931
*green cardamom,elaichi,elachi,ilaychi,cardamom,elaichi powder,cardamom powder > IG020 U170919
cloves,laung,lavang > IG023 U171321
cinnamon,dalchini > U171320
fennel seeds,saunf,sauf > U171323
omum,ajwain,carom seeds,carom > IG029
asafoetida,hing > IG019
mustard seeds,rai,sarson,mustard > IH013
fenugreek seeds,methi dana,methi > IG026 U171324
nutmeg,jaiphal > IG028
mace,javitri > IG027
bay leaf,tej patta > U170917
saffron,kesar > U170934
poppy seeds,khus khus,khaskhas > IG032
tamarind,imli > IE064
dry ginger powder,sonth,saunth,ginger powder > U170926
*ginger,adrak > IG014
*garlic,lehsun,lahsun,lasun > IG011 U1104647
*garlic powder,lehsun powder > U171325
*onion powder,pyaz powder > U171327
curry leaves,kadi patta,kadhi patta > IG010
curry powder > U170924
*potato,aloo,alu,batata > IF006
okra,bhindi,bhendi,ladies finger > ID056
bitter gourd,karela > ID005 ID004
bottle gourd,lauki,ghiya,doodhi,dudhi > ID007 ID008
ridge gourd,turai,torai,tori > ID068 ID069
eggplant,baingan,brinjal,began > ID031
pumpkin,kaddu > ID066
taro,arbi,arvi,colocasia > IF004
sweet potato,shakarkand,shakarkandi > IF013
radish,mooli > IF010
beets,chukandar,beetroot,beet > IF001
jackfruit,kathal > ID051 IE030
drumstick,sahjan,moringa pods > ID046
moringa leaves,sahjan patta,drumstick leaves,moringa > IC019
cluster beans,gwar,guar > ID039
pointed gourd,parwal > ID060
cucumber,kheera > ID043
cabbage,patta gobhi,band gobhi > IC015
cauliflower,phool gobhi,gobhi > ID036
green beans,french beans,beans > ID050
lotus root,kamal kakdi > IF005
water chestnut,singhara > IF016
mushroom,khumb,mushrooms > IJ001
*onion,pyaz,pyaaz,kanda > IG017
*tomato,tamatar > ID075
tomato paste > U2685580
tomato puree > U2685582
ketchup,tomato sauce,tomato ketchup > U168556
green chilli,hari mirch > IG008
green peas,matar,peas > ID061
carrot,gajar > IF002
spinach,palak > IC033
mint leaves,pudina,mint > IG016
coriander leaves,hara dhaniya,dhaniya patta > IG009
*lemon juice,nimbu,nimbu ras,lemon > IE033 U167747
capsicum,shimla mirch > ID033
*mango pulp,aam,mango,aam ka pulp > IE042 IE039 IE036
banana,kela > IE012
apple,seb > IE001
orange,santra > IE047
pineapple,ananas > IE053
guava,amrud > IE028
pomegranate,anar > IE055
gooseberry,amla,aonla > IE021
papaya,papita > IE049
grapes,angoor > IE026
litchi,lychee > IE035
sapodilla,chikoo,cheeku,sapota > IE060
sweet lime,mosambi,mausambi > IE034
watermelon,tarbuj,tarbooj > IE065
muskmelon,kharbuja > IE045
custard apple,sitaphal,sharifa > IE016
java plum,jamun > IE031
strawberry > IE063
*cocoa powder,cocoa > U169593 U169594
dark chocolate > U170272 U170273
milk chocolate,chocolate > U167587
instant coffee,coffee powder,coffee > U171893
yeast,khameer,khamir,dry yeast > U175043
*baking powder > U172804 U172803
*baking soda,meetha soda,khane ka soda,sodium bicarbonate > U175040
vinegar,sirka > U172237
soy sauce,soya sauce > U174277
vanilla extract,vanilla essence,vanilla > U173471 U172236
gelatin > U169599
pectin > U168821
jam > U169641
*egg,anda,eggs > IM001 U171287
egg white,anda safedi > IM002
egg yolk,anda zardi > IM003
*chicken,murga,murgi > IN003 IN002
mutton,goat meat,bakra > IO001
`;

const byId = new Map(), all = [];
const WORDS = new Set();
function enter(e) {
  e.n = ' ' + norm(e.name) + ' '; e.a = e.alias.map(x => ' ' + norm(x) + ' '); e.al = e.a.join('|');
  e.first = e.n.slice(1).split(' ', 1)[0]; e.len = e.name.length;
  /* brand names and finished foods are rarely raw materials */
  e.bias = (e.src === 'I' ? 2 : e.src === 'C' ? 4 : 0) + (/\braw\b/.test(e.n) ? 1 : 0) - (e.src === 'U' && /\b[A-Z][A-Z'&]{3,}/.test(e.name) ? 6 : 0) - (/^(Baby Foods|Fast Foods|Restaurant Foods|Meals|American Indian|Soups)/.test(e.group) ? 4 : 0) - (/cooked|prepared|canned|frozen|low calorie|imitation/.test(e.n) ? 2 : 0);
  byId.set(e.f, e); all.push(e);
  (e.n + e.al.replace(/\|/g, ' ')).split(' ').forEach(w => { if (w.length > 3) WORDS.add(w); });
  return e;
}
const vals = r => Object.fromEntries(K.map((k, i) => [k, r[3 + i]]));
IFCT.forEach(r => enter({ f: 'I' + r[0], src: 'I', name: r[1], group: GRP[r[2]] || '', alias: [...new Set([r[23], ...(r[21] || '').split('|')])].filter(a => a && !(r[0] === 'A018' && a === 'oat')), r }));      // "oat" is Kashmiri for flour and would turn up among the oats
USDA.forEach(r => enter({ f: 'U' + r[0], src: 'U', name: r[1].replace(/ ?\(Includes foods for USDA's Food Distribution Program\)/, ''), group: CAT[r[2]], alias: [], r }));

const PIN = new Map(), EN = new Map(), STAR = new Set(), LEAD = new Set(), CALLED = new Map(), OFTEN = [];
COMMON.trim().split('\n').forEach(l => {
  const star = l[0] === '*', [t, ids] = l.slice(star ? 1 : 0).split(' > '), raw = t.split(','), names = raw.map(norm), list = ids.split(' ');
  names.forEach((n, i) => { PIN.set(n, list); if (star) STAR.add(n); if (i < 2) LEAD.add(n); if (i && n !== names[0]) EN.set(n, names[0]); });
  list.forEach(id => { const c = CALLED.get(id) || []; c.push({ n: list.length, names: raw }); CALLED.set(id, c); });
  if (star) OFTEN.push(list[0]);
});
for (const c of CALLED.values()) c.sort((a, b) => a.n - b.n);          // the most specific line first
/* every word of the everyday names can also be the target of a spelling correction */
for (const n of PIN.keys()) n.split(' ').forEach(w => { if (w.length > 3) WORDS.add(w); });

/* ---------- search ---------- */
function near1(a, b, max) {                                   // edit distance with a cut-off
  if (Math.abs(a.length - b.length) > max) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp;
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
      lo = Math.min(lo, c[j]);
    }
    if (lo > max) return 9;
    pp = p; p = c;
  }
  return p[b.length];
}
function score(e, toks, whole, allow) {
  let s = 0, miss = 0;
  for (const t of toks) {
    if (e.n.includes(' ' + t + ' ')) s += 10;
    else if (e.n.includes(' ' + t)) s += t.length > 1 ? 7 : 3;
    else if (e.al.includes(' ' + t + ' ')) s += 8;
    else if (e.al.includes(' ' + t)) s += 5;
    else if (t.length > 3 && e.n.includes(t)) s += 2;
    else if (++miss > allow) return -1;
  }
  if (miss === toks.length) return -1;
  if (e.first === toks[0] || e.first === toks[0] + 's') s += 8; else if (e.first.startsWith(toks[0])) s += 4;
  if (e.n === whole) s += 16; else if (e.a.includes(whole)) s += 12;
  return s - 5 * miss - e.len * 0.07 + e.bias;
}
function pass(q, src, allow, out) {
  const toks = q.split(' ').filter(Boolean), whole = ' ' + q + ' ';
  for (const e of all) {
    if (src && e.src !== src) continue;
    const s = score(e, toks, whole, allow);
    if (s > 0 && s > (out.get(e) ?? 0)) out.set(e, s);
  }
}
/* swap everyday Hindi words for the English name: "haldi powder" -> "turmeric powder powder" */
function translate(q) {
  if (EN.has(q)) return EN.get(q);
  const w = q.split(' '), out = [];
  for (let i = 0; i < w.length;) {
    let n = Math.min(3, w.length - i), hit = '';
    for (; n > 0; n--) { hit = EN.get(w.slice(i, i + n).join(' ')); if (hit) break; }
    if (hit) { out.push(hit); i += n; } else out.push(w[i++]);
  }
  return [...new Set(out.join(' ').split(' '))].join(' ');
}
function run(q, src) {
  const out = new Map(), t = translate(q);
  pass(q, src, 0, out); if (t !== q) pass(t, src, 0, out);
  if (out.size < 3 && q.includes(' ')) { pass(q, src, 1, out); if (t !== q) pass(t, src, 1, out); }
  for (const [k, ids] of PIN) {
    const boost = k === q ? 80 : k.startsWith(q) ? (q.length > 1 ? 34 - Math.min(12, k.length - q.length) : 18) + (STAR.has(k) ? 6 : 0) + (LEAD.has(k) ? 4 : 0) : 0;
    if (boost) ids.forEach((id, i) => { const e = byId.get(id); if (e && (!src || e.src === src)) out.set(e, Math.max(out.get(e) ?? 0, boost - i * 4)); });
  }
  return out;
}
/* returns {hits:[entry], used: corrected spelling or ''} */
function search(text, src = '', limit = 60) {
  const q = norm(text); if (!q) return { hits: [], total: 0, used: '' };
  let out = run(q, src), used = '';
  if (!out.size) {
    const fix = q.split(' ').map(w => {
      if (w.length < 4 || WORDS.has(w)) return w;
      let best = w, d = 9;                                      // one change; two in a long word or when the first four letters agree
      for (const v of WORDS) {
        const same = v[0] === w[0], x = near1(w, v, 2);
        if (x < d && (x === 1 ? same || w.length > 6 : x === 2 && same && (w.length > 6 || v.slice(0, 4) === w.slice(0, 4)))) { d = x; best = v; if (d === 1 && same) break; }
      }
      return best;
    }).join(' ');
    if (fix !== q) { out = run(fix, src); if (out.size) used = fix; }
  }
  const rank = [...out].sort((a, b) => b[1] - a[1] || a[0].len - b[0].len);
  /* when both tables have a fair match, neither may be hidden below the first screen */
  if (!src) for (const s of ['I', 'U']) {
    let n = rank.slice(0, 5).filter(x => x[0].src === s).length;
    for (let i = 5; n < 2 && i < rank.length && rank[i][1] >= rank[0][1] * 0.4; i++) if (rank[i][0].src === s) rank.splice(3 + n++, 0, rank.splice(i, 1)[0]);
  }
  return { hits: rank.slice(0, limit).map(x => x[0]), total: rank.length, used };
}
/* the everyday name to print beside an entry: the one being typed, or else its usual local name; '' when the entry's own name says it */
function also(e, text = '') {
  const q = norm(text), said = ' ' + norm(e.name) + ' ', lines = CALLED.get(e.f) || [], fits = n => q && (' ' + norm(n)).includes(' ' + q), fresh = n => n && !said.includes(' ' + norm(n) + ' ') ? n.toLowerCase() : '';
  if (q && !said.includes(' ' + q)) for (const n of [...lines.flatMap(l => l.names), ...e.alias]) if (fits(n)) return fresh(n);
  const usual = (e.src === 'I' && e.r[23]) || lines[0]?.names[1] || ''; return norm(usual).split(' ').some(w => said.includes(' ' + w + ' ')) ? '' : usual.toLowerCase();
}

/* ---------- entry -> recipe item ---------- */
const ADDED = /^(sugars?,|honey$|molasses$|syrups?,|fruit syrup$|sweeteners?, (syrup|tabletop, fructose|for baking)|agave|jaggery|sugarcane)/i;
const MAYBE = /sweetened|sugar added|with sugar|chocolate|candies|jams?\b|jelly|preserves|marmalade|ketchup|catsup|syrup|condensed|frosting|cookie|cake|ice cream|pudding|nectar|drink|glazed|honey|sauce|cereals ready-to-eat|granola/i;
const NATCAT = /^(Beef|Pork|Lamb|Poultry|Finfish|Dairy and Egg|Sausages)/;
const isNat = e => e.src === 'I' ? (e.r[2] >= 'L' && e.r[2] <= 'S') || e.r[0] === 'T013'
  : e.src === 'U' && !/substitute|imitation|filled|hydrogenated|topping|vegetable oil/i.test(e.name) && (NATCAT.test(e.group) || (e.group === 'Fats and Oils' && /^(lard$|fat, |fish oil)/i.test(e.name)));
const source = e => e.src === 'I' ? 'IFCT 2017, ' + e.r[0] : e.src === 'U' ? 'USDA FDC ' + e.r[0] : 'Your ingredient';
function item(f, q = 0, text = '') {
  const e = byId.get(f); if (!e) return null;
  if (e.src === 'C') return { ...structuredClone(e.item), f, q };
  const v = vals(e.r);
  return { f, name: e.name, as: also(e, text), src: source(e), q, v, add: ADDED.test(e.name) ? v.sug : 0, nf: e.r[20], nat: isNat(e), fl: e.r[22] || 0 };
}
const mayHaveAdded = it => !(it.add > 0) && it.add !== null && !it.okAdd && it.v.sug !== 0 && MAYBE.test(it.name) && !/unsweetened|without (added )?sugar|no sugar/i.test(it.name);
const kcal = v => 4 * (v.prot || 0) + 4 * (v.carb || 0) + 9 * (v.fat || 0) + 2 * (v.fibre || 0) + 7 * (v.alc || 0);

/* the user's own ingredients join the same index */
function setMine(list) {
  for (let i = all.length - 1; i >= 0; i--) if (all[i].src === 'C') { byId.delete(all[i].f); all.splice(i, 1); }
  list.forEach(m => enter({ f: m.f, src: 'C', name: m.name, group: 'Your ingredient', alias: [], item: m, v: m.v }));
}

const SAMPLES = [
  { name: 'Besan laddoo', items: [['U174288', 500], ['U171314', 250], ['U169656', 300], ['IH005', 40, 'U170162'], ['IG020', 5, 'U170919']], loss: 3, form: 'g', dens: 1, serve: 40, house: '1 laddoo', packs: 12 },
  { name: 'Mango lassi', items: [['U2259793', 500], ['IE042', 250, 'U169910'], ['U169655', 80], ['U173647', 170], ['IG020', 1, 'U170919']], loss: 0, form: 'ml', dens: 1.06, serve: 200, house: '1 glass', packs: 1 }
];

globalThis.FOODS = { search, also, often: () => OFTEN.map(id => byId.get(id)).filter(Boolean), item, get: f => byId.get(f), values: e => e.v || vals(e.r), source, kcal, setMine, mayHaveAdded, SAMPLES, count: { I: IFCT.length, U: USDA.length }, PIN, translate };
})();
