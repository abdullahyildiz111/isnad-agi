(() => {
'use strict';
// ---- src/site/ag-yollari.ts
// İki râvî arasındaki yollar: yalnız Müslim'in senedlerinde gerçekten bulunan kollar.
// Ayrı hadislerdeki bağlar uç uca eklenip yeni bir sened kurulmaz.

/** Kol Müslim tarafından Hz. Peygamber'e doğru yazılır; yerler: bu parçanın geçtiği rivayetler */

/** a tek verilirse ondan geçen bütün kollar, b de verilirse ikisinin arasında kalan parçalar. */
function yollariBul(yollar           , a        , b         )           {
  const m = new Map                ();
  for (const [id, ...kollar] of yollar) for (const k of kollar              ) {
    const x = k.indexOf(a), y = b === undefined ? x : k.indexOf(b);
    if (x < 0 || y < 0) continue;
    const kol = b === undefined ? k : k.slice(Math.min(x, y), Math.max(x, y) + 1), an = kol.join();
    const v = m.get(an);
    if (!v) m.set(an, { kol, yerler: [id] });
    else if (v.yerler.at(-1) !== id) v.yerler.push(id);
  }
  return [...m.values()].sort((p, q) => q.yerler.length - p.yerler.length || p.kol.length - q.kol.length);
}

// ---- src/metin.ts
// Arapça metni karşılaştırmak için sadeleştirir. Dosya okumaz; sitede de aynı kod çalışır.

const DUALAR =
  /صلي الله عليه و ?سلم|رضي الله (?:تعالي )?عن(?:هما|هم|ها|ه)|عليه السلام|(?<![\u0621-\u064A])ص(?![\u0621-\u064A])/g;

/**
 * Yalnızca karşılaştırma içindir, hiçbir yerde gösterilmez. Harekeyi, hemze
 * ve ye/te yazım farklarını ve dua ibarelerini yok sayar.
 */
function kelimeler(metin        )           {
  const t = metin
    .replace(/\{\{صل\}\}/g, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/وو/g, 'و') // رؤوس / رءوس
    .replace(DUALAR, ' ')
    .replace(/[^\u0621-\u064A]+/g, ' ')
    .trim();
  return t ? t.split(' ').map((k) => (/^[وف]?ابن$/.test(k) ? k.replace('ابن', 'بن') : k)) : [];
}

// ---- src/site/arama.ts
// Râvî ve metin araması. Arapça yazılış harekesiz ve hemzesiz karşılaştırılır. Latin harfle
// yazılan isim iki yoldan aranır: sitedeki Türkçe okunuşlarda (şapkasız, noktasız yazmak da olur)
// ve harflerin Arapça karşılıklarında: "Sufyan" → س ف ي ا ن. İkincisi, okunuşu bilinmeyen
// veya başka türlü yazılan isimleri de bulur.

const arapcaMi = (q        ) => /[\u0621-\u064A]/.test(q);

/** Bir Latin ünsüzünün Arapçada yazılabileceği harfler (sadeleştirilmiş metinde). */
const UNSUZ                         = {
  b: 'ب', c: 'ج', ç: 'ج', d: '[دضذ]', f: 'ف', g: '[غج]', ğ: 'غ', h: '[هحخ]', j: 'ج', k: '[كق]', l: 'ل', m: 'م', n: 'ن', p: 'ب', q: 'ق',
  r: 'ر', s: '[سصث]', ş: 'ش', t: '[تط]', v: 'و', w: 'و', y: 'ي', x: 'خ', z: '[زذظض]',
};
const UNLU                         = { a: 'اعهي', e: 'اعهي', i: 'يعا', ı: 'يعا', o: 'وعا', ö: 'وعا', u: 'وعا', ü: 'وعا' };
const CIFT                         = { sh: 'ش', kh: 'خ', gh: 'غ', th: 'ث', dh: '[ذظ]' };

function kelimeDeseni(kelime        )         {
  let d = '', i = 0;
  while (i < kelime.length) {
    const c = kelime[i], iki = kelime.slice(i, i + 2);
    if (UNLU[c]) d += `[${UNLU[c]}${/[aeiı]/.test(c) && i === kelime.length - 1 ? 'ه' : ''}]{0,2}`;
    else if (CIFT[iki]) { d += `(?:${UNSUZ[c]}${UNSUZ.h}|${CIFT[iki]})`; i++; }
    else if (UNSUZ[c]) { d += UNSUZ[c]; if (kelime[i + 1] === c) i++; } // şedde: iki harf tek yazılır
    i++;
  }
  return d;
}

/** "Ebu'z-Zübeyr", "Abdürrezzak", "Süfyan b. Uyeyne" → aranacak desenler; her biri bir kelime veya "بن X", "ابو X". */
function latinDesenleri(sorgu        )           {
  const s = sorgu
    .toLocaleLowerCase('tr')
    .normalize('NFD').replace(/[\u0302\u0304\u0301\u0331\u0323]/g, '').normalize('NFC') // â, ā, ḥ
    .replace(/[ʿʾ`´‘’]/g, "'")
    .replace(/\b(eb[uüi]|ab[uü])'?[lrzsşdtn]?-/g, '$1 ')
    .replace(/(^|\s|')[aeiuü]?([lrzsşdtn])-(?=\p{L})/gu, ' ')
    .replace(/'/g, '')
    .replace(/[^\p{L}. ]+/gu, ' ');
  const cikti           = [];
  let on = '';
  for (const w of s.split(/\s+/)) {
    const k = w.replace(/\./g, '');
    if (!k) continue;
    if (/^(?:b|bin|ibn|bn|ibnu|ibni)$/.test(k)) { on += 'بن '; continue; }
    if (/^(?:bint|binti|bnt)$/.test(k)) { on += '(?:بنت|ابنه) '; continue; }
    if (/^(?:eb[uüi]|ab[ui]|eba|aba)$/.test(k)) { on += 'اب[ويا] '; continue; }
    if (/^(?:umm|ummu|ümm|ümmü|ümmi)$/.test(k)) { on += 'ام '; continue; }
    // "abdullah", "abdürrahman", "ubeydullah": kul adı ile Allah'ın adı ayrı yazılır
    const kul = /^(abd|[uü]beyd)[uüiıe]*(?:ll|l|r(?=r)|s(?=s)|z(?=z)|ş(?=ş)|d(?=d)|n(?=n)|t(?=t))?(\p{L}{3,})$/u.exec(k);
    const allah = /^(abd|[uü]beyd)[uüiı]*ll?ah?$/.exec(k);
    const kulu = (x        ) => (x === 'abd' ? 'عبد' : 'عبيد');
    const govde = allah ? `${kulu(allah[1])} الله` : kul ? `${kulu(kul[1])} (?:ال)?${kelimeDeseni(kul[2])}` : kelimeDeseni(k);
    if (!govde) continue;
    cikti.push(`(?<![\\u0621-\\u064A])${on}(?:ال|(?!ال))${govde}`);
    on = '';
  }
  return cikti;
}

/** Türkçe ismin arama için sade hali: "Ebü’z-Zübeyr el-Mekkî" → "ebu zubeyr mekki", "Süfyân b. Uyeyne" → "sufyan b uyeyne" */
const sadeTurkce = (s        ) =>
  s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[ʿʾ`´‘’']/g, '')
    .replace(/(^|\s)(eb|umm|ibn)[ui]?[a-z]{1,2}-(?=\p{L})/gu, '$1$2u ')
    .replace(/(^|\s)e?[a-z]{1,2}-(?=\p{L})/gu, '$1')
    .replace(/[^\p{L} ]+/gu, ' ').replace(/(^|\s)hz(?=\s)/g, '$1')
    // "ebuz zubeyr", "ebuzzubeyr", "ibnul museyyeb", "ebulyeman"
    .replace(/(^|\s)(eb|umm|ibn)[ui]([a-z]{1,2}) ?(?=\3)/g, '$1$2u ').replace(/(^|\s)(eb|umm|ibn)ul ?(?=[a-z]{4})/g, '$1$2u ')
    .trim().split(/\s+/)
    .map((w) => (/^(?:b|bin|ibn|ibnu|ibni)$/.test(w) ? 'b' : /^(?:ebu|ebi|eba|abu)$/.test(w) ? 'ebu' : w === 'binti' ? 'bint' : w)).join(' ');

/** Râvî adında arar. Sıra: yazılışa tam uyanlar, sonra Müslim'de çok geçenler. Puan yalnız sıralama içindir. */
function raviAra(sorgu        , liste                                                                )               {
  const q = arapcaMi(sorgu) ? '' : sadeTurkce(sorgu), qk = q.split(' ').filter((w) => w !== 'b');
  /** Türkçe okunuşa uyma: 0 uymuyor, sonra kelime başı, bütün kelimeler, yan yana, yazılışın tamamı */
  const trPuan = (tr        )         => {
    if (q.length < 2 || !qk.length) return 0;
    if (`|${tr}|`.includes(`|${q}|`)) return 9000;
    const t = ` ${tr.replaceAll('|', ' | ')} `;
    return `|${tr}`.includes(`|${q} `) ? 8200 : t.includes(` ${q} `) ? 7500 : qk.every((w) => t.includes(` ${w} `)) ? 4000 : qk.every((w) => t.includes(` ${w}`)) ? 1000 : 0;
  };
  const desenler = arapcaMi(sorgu)
    ? [`(?<![\\u0621-\\u064A])(?:ال)?${kelimeler(sorgu.replace(/(^|\s)(عبد|عبيد)(ال)/g, '$1$2 $3')).join(' ')}`]
    : latinDesenleri(sorgu);
  const kisaSorgu = !desenler.length || desenler.every((d) => d.length < 26);
  if (kisaSorgu && q.length < 2) return [];
  const bul = desenler.map((d) => new RegExp(d)), tam = desenler.map((d) => new RegExp(d + '(?![\\u0621-\\u064A])'));
  const ardarda = new RegExp(desenler.map((d) => d.replace('(?<![\\u0621-\\u064A])', '')).join(' ') + '(?![\\u0621-\\u064A])');
  const tamami = new RegExp(`^${ardarda.source}$`);
  const cikti               = [];
  for (const { ozet, ad, yazilis, tr } of liste) {
    const hepsi = `${ad}|${yazilis}`, t = trPuan(tr);
    if (kisaSorgu || !bul.every((r) => r.test(hepsi))) { if (t) cikti.push({ ozet, puan: t + Math.min(ozet[6], 999) }); continue; }
    const yazili = ardarda.test(yazilis), adda = ardarda.test(ad);
    const aynen = yazilis.split('|').some((y) => tamami.test(y)); // metinde tek başına böyle anılıyor
    cikti.push({ ozet, puan: t + (aynen ? 3000 : 0) + (tam.every((r) => r.test(hepsi)) ? 4000 : 0) + (yazili ? 2000 : 0) + (adda ? 1500 : 0) + Math.min(ozet[6], 999) });
  }
  return cikti.sort((a, b) => b.puan - a.puan);
}
const raviDizini = (l             ) => l.map((ozet) => ({ ozet, ad: kelimeler(ozet[2]).join(' '), yazilis: ozet[7], tr: [...new Set([ozet[8], ...ozet[9].split('|')].map(sadeTurkce).filter(Boolean))].join('|') }));

/** Metinde Arapça söz arar: kelimeler yan yana, son kelime yarım olabilir. */
function metinAra(sorgu        , sade                    )           {
  const q = kelimeler(sorgu).join(' ');
  if (q.length < 2) return [];
  return sade.filter(([, m]) => (' ' + m).includes(' ' + q)).map(([id]) => id);
}

/** Bulunan sözün asıl metindeki yeri; sonuçta metnin kendisi gösterilir. */
function metindeYeri(metin        , sorgu        )                          {
  const q = kelimeler(sorgu);
  const k = [...metin.matchAll(/\S+/g)].map((m) => ({ s: kelimeler(m[0])[0] ?? '', b: m.index, e: m.index + m[0].length })).filter((x) => x.s);
  for (let i = 0; i + q.length <= k.length; i++)
    if (q.every((w, j) => (j === q.length - 1 ? k[i + j].s.startsWith(w) : k[i + j].s === w))) return [k[i].b, k[i + q.length - 1].e];
  return null;
}

// ---- src/site/dom.ts
// Sayfanın küçük yardımcıları: öğe kurma, Arapça metin, veri dosyalarını yükleme.

/** Öğe kurar. Metin her zaman metin olarak eklenir, HTML olarak okunmaz. */
function el                                       (ad   , oz     = {}, ...cocuk         )                           {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (k === 'tikla') e.addEventListener('click', v                 );
    else if (k === 'sinif') e.className = String(v ?? '');
    else if (v !== undefined && v !== false && v !== null) e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...(cocuk.flat(9     )           ).filter((c)                     => c !== undefined && c !== null && c !== false && c !== ''));
  return e;
}
const ar = (s        , sinif = '', ad                                           = 'span') => el(ad, { lang: 'ar', dir: 'rtl', sinif: sinif || undefined }, s);
const bagla = (adres        , ...ic         ) => el('a', { href: adres }, ...ic);

const bekleyen = new Map                                       (), yuklenen = new Map                          ();
(globalThis                           ).veri = (ad        , icerik         ) => bekleyen.get(ad)?.coz(icerik);

/** site/veri/<ad>.js dosyasını bir kez yükler. Betik olarak yüklendiği için sayfa çift tıklanınca da çalışır. */
function yukle   (ad        )             {
  let p = yuklenen.get(ad)                          ;
  if (p) return p;
  p = new Promise   ((coz, reddet) => {
    bekleyen.set(ad, { coz: coz                         });
    const s = document.createElement('script');
    s.src = `veri/${ad}.js?s=${document.documentElement.dataset.surum}`;
    s.onload = () => { bekleyen.delete(ad); s.remove(); reddet(new Error(`${ad} boş geldi`)); };
    s.onerror = () => { bekleyen.delete(ad); yuklenen.delete(ad); s.remove(); reddet(new Error(`veri/${ad}.js yüklenemedi`)); };
    document.head.append(s);
  });
  yuklenen.set(ad, p);
  return p;
}

// ---- src/site/isim.ts
// Râvî isminin iki yazısı: Türkçe okunuşu ve kitaptaki Arapça yazılışı. İkisi hep birlikte durur.
// Okunuşu kaynaklarda bulunamayan isim yalnız Arapça yazılır.

/** Metindeki bir yazılışın Türkçesi; okunuşu bilinmiyorsa boş. */
function yazilisTurkcesi(z           , soz        )         {
  const i = soz ? z[7].split('|').indexOf(kelimeler(soz).join(' ')) : -1;
  return i < 0 ? '' : z[9].split('|')[i];
}
/** Yazılış, kısa adın başından ibaretse ayrıca yazmaya değmez: "Süfyân" ile "Süfyân b. Uyeyne". */
function ayriYazilis(z           , soz        )         {
  const y = yazilisTurkcesi(z, soz);
  return y && !`${z[8]} `.startsWith(`${y} `) ? y : '';
}
/** Tek satırlık isim: "İbn Şihâb" gibi meşhur anılışı, yoksa kısa adı. */
const tekIsim = (z           )         => ayriYazilis(z, z[3]) || z[8] || z[1];

/** Satır sonu "el-" ile "Esedî"nin, "b." ile sonraki ismin arasına gelmesin. */
const turkce = (s        ) => s.match(/(?:b\. )?\S+/g) .map((w, i) => [i > 0 && ' ', /[- ]/.test(w) ? el('span', { sinif: 'bitisik' }, w) : w]);

/** Listelerde: "Süleyman b. Mihrân el-Esedî «A’meş» سليمان بن مهران الأسدي" */
function isimYaz(z           )         {
  const y = ayriYazilis(z, z[3]);
  if (!z[8]) return [ar(z[1]), ...(z[3] && z[3] !== z[1] ? [ar(`«${z[3]}»`, 'aslen')] : [])];
  return [el('span', {}, turkce(z[8]), y && [' ', el('span', { sinif: 'anilis' }, turkce(`«${y}»`))]), ar(z[1], 'aslen')];
}
/** Kartın, râvî sayfasının ve denetim satırının başlığı; altında kitaptaki tam ad durur. */
function isimBasligi(z           , duzey                   )         {
  const y = ayriYazilis(z, z[3]);
  return [
    z[8] ? el(duzey, {}, turkce(z[8]), y && [' ', el('span', { sinif: 'anilis' }, turkce(`«${y}»`))]) : ar(z[1], '', duzey),
    ...(z[8] || z[2] !== z[1] ? [ar(z[2], 'tamad', 'p')] : []),
  ];
}

// ---- src/site/tipler.ts
// Site verisinin biçimi: src/site-veri.ts yazar, src/site/*.ts okur.

                                                                          
                                                                                                                                        

                                                                 

                                                                                

/**
 * [id, kısa ad, tam ad, Müslim'de en çok yazılış, sahâbîlik (SAHABILIK; 0: kitaplar öyle demiyor), İbn Hacer'in hükmü,
 * geçtiği rivayet sayısı, sade yazılışlar, kısa adın Türkçesi (okunuşu bilinmiyorsa boş), sade yazılışların Türkçesi (aynı sırayla)]
 */

/** İsmin bir kelimesinin okunuşu nereden biliniyor. Harekeli metin yayınlanmaz; yalnız kaynağı söylenir. */

                                        

const SAHABILIK = { evet: 1, ihtilafli: 2, ruyet: 3 }         ;
const RAVI_PARCA = 25;
const hadisParcasi = (no        ) => `h${Math.floor(no / 20)}`;
const tuhfeParcasi = (madde        ) => `t${Math.floor(parseInt(madde, 10) / 100)}`;

/** Ana sayfa ve yöntem sayfası için */

                       

                                                   

                        

                                                                        

                                             
                                                               
                                              
                                                          

/** Uzman denetimi sayfasının taşıdığı veri (src/denetim-sayfasi.ts): site bu rivayetlerde ne gösteriyorsa o. */

                                              
                                                                                                                                                                                    
                                      

/** Ağın bütünü (src/ag.ts). Râvîler, râvî özetlerindeki sıra numarasıyla anılır. */

                                  

                                                             

                        

/** [rivayet, kol, kol, …]; kol Müslim'den yukarı doğrudur. -1: kim olduğu belirlenemeyen isim, -2: Hz. Peygamber */

// ---- src/site/ortam.ts
// Bütün ekranların kullandığı veri: râvî özetleri ve kitap dizini.

                                        

let ortam                            ;
const ortamAl = () => (ortam ??= Promise.all([yukle             ('raviler'), yukle             ('kitaplar')]).then(([raviler, kitaplar]) => ({
  raviler, kitaplar, sira: new Map(raviler.map((r, i) => [r[0], i])),
  numaralar: [...new Set(kitaplar.flatMap((k) => k.bablar.flatMap((b) => b.rivayetler.map((i) => parseInt(i, 10)))))],
})).catch((h) => { ortam = undefined; throw h; }));

async function raviAl(o       , id        )                                 {
  const i = o.sira.get(id);
  if (i === undefined) return undefined;
  return (await yukle             (`r${Math.floor(i / RAVI_PARCA)}`)).raviler.find((r) => r.id === id);
}
const ozetAl = (o       , id        ) => o.raviler[o.sira.get(id) ];

/** Bir numaranın rivayetleri ve senedi önceki rivayette başlayanlar için o rivayetler. */
async function hadisAl(no        )                                                                                                                         {
  const p = await yukle              (hadisParcasi(no));
  const hepsi = new Map(p.rivayetler.map((r) => [r.id, r]));
  const rivayetler = p.rivayetler.filter((r) => r.no === no);
  const kuyruk = [...rivayetler], bakilan = new Set        ();
  for (let r; (r = kuyruk.pop()); ) for (const x of r.sened.onceki ?? []) {
    if (bakilan.has(x.id)) continue;
    bakilan.add(x.id);
    if (!hepsi.has(x.id)) for (const y of (await yukle              (hadisParcasi(parseInt(x.id, 10)))).rivayetler) hepsi.set(y.id, y);
    kuyruk.push(hepsi.get(x.id) );
  }
  return { rivayetler, baglar: p.baglar, bul: (id) => hepsi.get(id) };
}

// ---- src/kitaplar.ts
// Râvî kitaplarının künyesi. Dosya okumaz; sitede de aynı liste kullanılır.

const KITAPLAR                                                                = {
  takrib: { dosya: 'takrib.txt', ad: "Takrîbü't-Tehzîb", muellif: 'İbn Hacer (ö. 852)' },
  tehzib: { dosya: 'tehzib-kemal.txt', ad: "Tehzîbü'l-Kemâl", muellif: 'Mizzî (ö. 742)' },
  tuhfe: { dosya: 'tuhfe.txt', ad: "Tuhfetü'l-Eşrâf", muellif: 'Mizzî (ö. 742)' },
  mencuye: { dosya: 'ibn-mencuye.txt', ad: 'Ricâlü Sahîhi Müslim', muellif: 'İbn Mencûye (ö. 428)' },
};

// ---- src/site/sozler.ts
// Sitenin kendi cümleleri: bir kimliğin neye dayandığını, künyeyi ve sened notlarını anlatır.
// Kaynaktan gelen sözler burada yazılmaz; onlar veriden, yazıldığı gibi gösterilir.

const kunye = (k                                         ) =>
  `${KITAPLAR[k.kitap].ad}, ${k.madde ? `no. ${k.madde.replace(/b$/, ' (ikinci kez kullanılmış numara)')}, ` : ''}${k.kitap === 'takrib' ? `s. ${k.sayfa}` : `${k.cilt}. cilt, s. ${k.sayfa}`}`;

/** İsmin okunuşunu veren sözün yeri; Nevevî'nin şerhi yalnız burada kullanılıyor. */
const sozKunyesi = (y         ) => (y.kitap === 'nevevi' ? `Nevevî, el-Minhâc (Müslim şerhi), ${y.cilt}. cilt, s. ${y.sayfa}` : kunye({ ...y, kitap: y.kitap }));

const DAYANAK                                                      = {
  'tek-aday': "Müslim'in râvîleri arasında bu yazılışa uyan tek kişi.",
  liste: 'Bu yazılışa birden çok râvî uyuyor. Hoca ve talebe listeleri, senedin bu yerinde yalnız bu kişiyi gösteriyor.',
  rumuz: "Bu yazılışa uyan birden çok kişi listelerde var. Müslim'in rumuzu (م) yalnız bu kişiyle olan bağda yazılı.",
  karsilikli: 'Bu yazılışa uyan birden çok kişi var. Yalnız bu kişinin ve senedde yanındaki râvînin maddeleri birbirini karşılıklı anıyor.',
  yazilis: 'Bu yazılışa uyan birden çok kişi listede var. Kitap yalnız bu kişiyi, metinde geçtiği yazılışla anıyor.',
  isim: 'Bu yazılışa uyan birden çok kişi listede var. Adı metindeki yazılışa en çok uyan bu kişi.',
  yakinlik: 'Metin isim değil yakınlık bildiriyor. Kitaplardaki nesebe göre bu kişi.',
  tuhfe: "Bu kimlik, Mizzî'nin Tuhfetü'l-Eşrâf'ta bu hadis için yazdığına dayanıyor.",
};
const dayanakSozu = (k             ) => (k.dayanak ? DAYANAK[k.dayanak] : '');

const DURUM                                                                 = {
  dogrulandi: { ad: 'Mizzî ile doğrulandı', aciklama: "Mizzî aynı senedde bu kişiyi Tuhfetü'l-Eşrâf'ta da yazıyor." },
  destekli: { ad: 'Mizzî ile doğrulanamadı', aciklama: "Râvî kitaplarındaki bilgilere dayanıyor. Tuhfetü'l-Eşrâf'ta bu yerdeki isim ya bulunamadı ya da kişiyi ayırt etmeyecek kadar kısa yazılmış." },
  kesinlesmedi: { ad: 'Kesinleşmedi', aciklama: 'Kaynaklar tek bir kişiyi göstermiyor.' },
  muphem: { ad: 'Adı verilmemiş', aciklama: 'Metin bu râvînin adını söylemiyor.' },
  'kitapta-yok': { ad: 'Râvî kitaplarında yok', aciklama: "Kullandığımız râvî kitaplarında Müslim'in râvîsi olarak bulunamadı." },
};

const LISTE = { hocalari: 'hocaları arasında', talebeleri: 'talebeleri arasında' }         ;

const KOPYA                         = { samile: 'Şâmile nüshası', vikikaynak: 'Vikikaynak nüshası' };
const kopyaAdi = (k        ) => KOPYA[k] ?? k;

/** SAHABILIK sırasıyla; 0: kitaplar sahâbî demiyor */
const SAHABI_ADI = ['', 'sahâbî', 'sahâbîliği ihtilaflı', "Hz. Peygamber'i görmüş"]         ;

// ---- src/site/ravi-karti.ts
// Bir râvî hakkında kaynakların yazdıkları. Hadis ekranındaki kart ve râvînin kendi sayfası kullanır.

const alinti = (soz        , kaynak        , on         ) =>
  el('blockquote', {}, on && el('p', {}, on), ar(soz), el('cite', {}, kaynak));

/** İbn Hacer'in hükmü, tabakası, vefatı. Kaynakta yoksa yok denir. */
function bilgiler(k           )              {
  const t = k.takrib, yer = t && kunye({ kitap: 'takrib', madde: t.madde, cilt: 1, sayfa: t.sayfa });
  const satir = (ad        , soz         ) => [el('dt', {}, ad), el('dd', {}, soz ? ar(soz) : el('span', { sinif: 'yok' }, 'kaynakta belirtilmemiş'))];
  return el('div', { sinif: 'bilgi' },
    el('dl', {}, satir("İbn Hacer'in hükmü", t?.hukum), satir('Tabakası', t?.tabaka), satir('Vefatı', t?.vefat)),
    el('cite', {}, yer ?? "Takrîbü't-Tehzîb'de maddesi bulunamadı"),
    k.tehzib?.vefat.length ? alinti(k.tehzib.vefat[0].cumle, kunye({ kitap: 'tehzib', ...k.tehzib }), 'Vefatı hakkında Mizzî:') : null);
}

/** "Tehzîbü'l-Kemâl, no. 2407: talebeleri arasında «وكيع بن الجراح»" */
function deliller(l             )              {
  if (!l.length) return el('p', { sinif: 'yok' }, 'Bu bağ, taradığımız hoca ve talebe listelerinde bulunamadı; yalnız senedin kendisinden biliniyor.');
  return el('ul', { sinif: 'deliller' }, l.map((d) =>
    el('li', {}, ar(d.soz), el('cite', {}, `${LISTE[d.liste]}${d.muslim && d.kitap === 'tehzib' ? ", Müslim'in rumuzuyla" : ''}. ${kunye(d)}`))));
}

const raviBagi = (z           ) => el('a', { href: `#/ravi/${z[0]}`, sinif: 'isim-bagi' }, isimYaz(z));

/** Kısa adın kelimeleri, okunuşlarının dayanağına göre. "عبد", "أبو" ve "أم" sonraki kelimeyle birlikte yazılır. */
function okunusDelilleri(k                  )              {
  const gruplar = new Map                                                 ();
  let on = '';
  for (const x of k) {
    if (/^(?:بن|ابن|بنت|ابنة|مولى)$/.test(x.ar)) continue;
    if (/^(?:عبد|أب[ويا]|أم)$/.test(x.ar) && x !== k.at(-1)) { on += x.ar + ' '; continue; }
    const an = [x.dayanak, x.elle, x.soz, x.metinde, x.dogru, x.turev, x.kok].join('|'), g = gruplar.get(an) ?? { sozler: [], k: x };
    gruplar.set(an, g);
    if (!g.sozler.includes(on + x.ar)) g.sozler.push(on + x.ar);
    on = '';
  }
  const neden = (x                ) =>
    x.dayanak === 'takrib' ? 'İbn Hacer okunuşunu bu râvînin maddesinde tarif ediyor.'
      : x.dayanak === 'kendi' ? "Harekeli Müslim metninde, bu râvînin geçtiği senedlerde böyle okunuyor."
        : x.dayanak === 'nevevi' ? "Nevevî, Müslim'deki isimler için bu kuralı veriyor."
          : x.dayanak === 'genel' ? (x.turev ? "Bu râvî için ayrı bir kayıt bulunamadı. Kelimenin takısı farklı bir biçimi harekeli Müslim metninde böyle okunuyor." : "Bu râvî için ayrı bir kayıt bulunamadı. Kelime, harekeli Müslim metninin bütün senedlerinde yalnız böyle okunuyor.")
            : x.elle === 'metin' ? 'Senedlerde geçmiyor; harekeli Müslim metninde hadisin içinde böyle okunuyor.'
              : x.elle === 'serh' ? 'Senedlerde geçmiyor; harekeli nüshanın şerhinde böyle okunuyor.'
                : x.elle === 'kok' ? 'Kelimenin kendisi harekeli metinde geçmiyor; aynı kökten gelen kelimeye göre okundu:'
                  : x.elle === 'tarif' ? 'Kaynak okunuşunu tarif ediyor.'
                    : 'Okunuşunu gösteren bir kaynak bulunamadı. Tahmin yürütülmedi; Türkçe yazılışa alınmadı.';
  return el('ul', { sinif: 'okunus' }, [...gruplar.values()].map(({ sozler, k: x }) => el('li', {},
    sozler.map((s, i) => [i > 0 && ' · ', ar(s, '', 'b')]), el('p', {}, neden(x), x.kok && [' ', ar(x.kok)]),
    x.soz && x.yer && alinti(x.soz, sozKunyesi(x.yer)),
    x.metinde && el('p', {}, 'Harekeli metin burada farklı: ', ar(x.metinde), '. Kaynağın tarifi esas alındı.'),
    x.dogru && x.dogruSoz && x.dogruYer && alinti(x.dogruSoz, sozKunyesi(x.dogruYer), "Tehzîb'in kullandığımız dijital metninde yanlış yazılmış; doğrusu:"))));
}
const hadisBagi = (id        ) => bagla(`#/hadis/${id}`, id.replace('.', '/'));

// ---- src/site/ag-ekrani.ts
// Ağın bütünü: bütün râvîler tek resimde. Yerler hazır gelir (src/ag.ts), burada çizilir.

const binlik = (n        ) => n.toLocaleString('tr');

async function agEkrani(o       , ilkA         , ilkB         ) {
  const [ag, yollar] = await Promise.all([yukle          ('ag'), yukle           ('yollar')]);
  const yer = new Map(ag.dugumler.map((d) => [d[0], { x: d[1], y: d[2], r: d[3], tabaka: d[4] }]));
  const DIS = ag.halkalar.at(-1) [1] + 40, adi = (i        ) => tekIsim(o.raviler[i]), sayisi = (i        ) => o.raviler[i][6];
  const buyukten = [...yer.keys()].sort((a, b) => sayisi(b) - sayisi(a));
  const sirasi = (id         ) => { const i = id === undefined ? undefined : o.sira.get(id); return i !== undefined && yer.has(i) ? i : null; };
  let A = sirasi(ilkA), B = A === null ? null : sirasi(ilkB);
  let secilen                                                                            = null;

  // ------------------------------------------------------------------ çizim
  const tuval = el('canvas', { role: 'img', 'aria-label': 'Bütün râvîler ve aralarındaki hoca talebe bağları. Râvîleri yandaki listeden ve aramadan da seçebilirsiniz.' });
  const ipucu = el('div', { sinif: 'ag-ipucu', hidden: true }), kutu = el('div', { sinif: 'ag' }, tuval, ipucu);
  let olcek = 1, kx = 0, ky = 0, enaz = .1, bekleyenKare = 0, ustunde                = null;
  const ciz = () => { bekleyenKare ||= requestAnimationFrame(() => { bekleyenKare = 0; cizimYap(); }); };
  const ekranda = (x        , y        )                   => [kx + x * olcek, ky + y * olcek];

  /** Bağ, iki râvînin arasından merkeze doğru hafifçe bükülür */
  function dal(c                          , t                          , h                          ) {
    const [x, y] = ekranda(t.x, t.y), [u, v] = ekranda(h.x, h.y), [m, n] = ekranda((t.x + h.x) * .44, (t.y + h.y) * .44);
    c.moveTo(x, y);
    c.quadraticCurveTo(m, n, u, v);
  }

  function cizimYap() {
    const c = tuval.getContext('2d') , o2 = devicePixelRatio || 1, en = kutu.clientWidth, boy = kutu.clientHeight;
    if (!en) return;
    if (tuval.width !== Math.round(en * o2) || tuval.height !== Math.round(boy * o2)) { tuval.width = Math.round(en * o2); tuval.height = Math.round(boy * o2); }
    const st = getComputedStyle(kutu), renk = (ad        ) => st.getPropertyValue(`--${ad}`).trim();
    const [murekkep, soluk, cizgi, dalRengi, vurgu, zemin] = ['murekkep', 'soluk', 'cizgi', 'dal', 'vurgu', 'zemin'].map(renk);
    c.setTransform(o2, 0, 0, o2, 0, 0);
    c.clearRect(0, 0, en, boy);

    c.lineWidth = 1;
    c.strokeStyle = cizgi;
    for (const [, r] of ag.halkalar) { c.beginPath(); c.arc(kx, ky, r * olcek, 0, 2 * Math.PI); c.stroke(); }

    // Bağlar: parça parça çizilir ki sık yerler koyulaşsın
    c.strokeStyle = dalRengi;
    c.globalAlpha = secilen ? .05 : .16;
    ag.baglar.forEach(([t, h], i) => {
      if (i % 400 === 0) { if (i) c.stroke(); c.beginPath(); }
      dal(c, yer.get(t) , yer.get(h) );
    });
    c.stroke();
    c.beginPath();
    for (const i of ag.peygambere) { c.moveTo(kx, ky); c.lineTo(...ekranda(yer.get(i) .x, yer.get(i) .y)); }
    c.stroke();
    c.globalAlpha = 1;
    if (secilen) {
      c.strokeStyle = vurgu;
      for (const [an, n] of secilen.bag) {
        const [t, h] = an.split('>').map(Number);
        c.lineWidth = Math.min(1 + Math.sqrt(n) * .5, 6) * Math.min(1, .3 + olcek * .7);
        c.globalAlpha = .75;
        c.beginPath();
        dal(c, yer.get(t) , h === -2 ? { x: 0, y: 0 } : yer.get(h) );
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    const buyut = Math.max(olcek, .34); // uzaktan bakınca noktalar kaybolmasın
    for (const [i, d] of yer) {
      const [x, y] = ekranda(d.x, d.y), r = Math.max(1.1, d.r * buyut), acik = !secilen || secilen.dugum.has(i);
      if (x < -20 || y < -20 || x > en + 20 || y > boy + 20) continue;
      c.globalAlpha = acik ? 1 : .22;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      // İçi boş nokta: tabakası Takrîb'de yazılı değil
      if (d.tabaka) { c.fillStyle = d.tabaka === 1 || (secilen && acik) ? vurgu : soluk; c.fill(); if (r > 3) { c.strokeStyle = zemin; c.lineWidth = 1; c.stroke(); } }
      else { c.fillStyle = zemin; c.fill(); c.strokeStyle = secilen && acik ? vurgu : soluk; c.lineWidth = 1.5; c.stroke(); }
    }
    c.globalAlpha = 1;
    for (const i of [A, B]) if (i !== null) {
      const d = yer.get(i) ;
      c.beginPath(); c.arc(...ekranda(d.x, d.y), Math.max(1.1, d.r * buyut) + 4, 0, 2 * Math.PI);
      c.strokeStyle = vurgu; c.lineWidth = 2.5; c.stroke();
    }

    // İsimler: önce seçilenler, sonra çok nakledenler; üst üste binen yazılmaz
    const dolu                                     = [];
    const yazi = (s        , x        , y        , boyu        , kalin         , zorla = false) => {
      // Türkçe harfler aynı puntoda Arapçadan büyük görünür
      c.font = arapcaMi(s) ? `${kalin ? '600 ' : ''}${boyu}px ${st.getPropertyValue('--arapca')}` : `${kalin ? '600 ' : ''}${boyu - 1.5}px ${st.fontFamily}`;
      const g = c.measureText(s).width / 2 + 3;
      if (x + g < 0 || x - g > en || y < 0 || y > boy) return;
      x = Math.max(g, Math.min(en - g, x)); // kenardaki isim yarım kalmasın
      const k                                   = [x - g, y - boyu * .75, x + g, y + boyu * .75];
      if (!zorla && dolu.some((d) => d[0] < k[2] && k[0] < d[2] && d[1] < k[3] && k[1] < d[3])) return;
      dolu.push(k);
      c.lineWidth = 4; c.strokeStyle = zemin; c.lineJoin = 'round';
      c.strokeText(s, x, y);
      c.fillText(s, x, y);
    };
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = vurgu;
    yazi('رسول الله ﷺ', kx, ky, 17, true, true);
    c.fillStyle = murekkep;
    const altinda = (i        ) => { const d = yer.get(i) , [x, y] = ekranda(d.x, d.y); return [x, y + Math.max(1.1, d.r * buyut) + 11]         ; };
    for (const i of [A, B, ustunde]) if (i !== null) {
      const [x, y] = altinda(i), z = o.raviler[i];
      yazi(adi(i), x, y, 16, true, true);
      if (z[8]) yazi(z[1], x, y + 20, 16, false, true); // Arapça adı altında
    }
    let kalan = secilen ? 60 : Math.round(en * boy / 26000);
    for (const i of secilen ? buyukten.filter((x) => secilen .dugum.has(x)) : buyukten) {
      if (kalan <= 0) break;
      const [x, y] = altinda(i);
      if (x < 0 || y < 0 || x > en || y > boy || i === A || i === B) continue;
      yazi(adi(i), x, y, 14, false);
      kalan--;
    }
    // Halkaların adı, halkanın sağında
    c.fillStyle = soluk;
    if (!secilen && olcek > .3) for (const [h, r] of ag.halkalar) { c.save(); c.direction = 'ltr'; yazi(h === 1 ? 'sahâbe' : `${h}. tabaka`, ...ekranda(r * Math.SQRT1_2, -r * Math.SQRT1_2), 12, false); c.restore(); }
  }

  function sigdir() {
    const en = kutu.clientWidth, boy = kutu.clientHeight;
    olcek = enaz = Math.min(en, boy) / 2 / DIS;
    kx = en / 2; ky = boy / 2;
    ciz();
  }
  const yakinlas = (k        , x = kutu.clientWidth / 2, y = kutu.clientHeight / 2) => {
    const yeni = Math.min(4, Math.max(enaz * .8, olcek * k)), g = yeni / olcek;
    kx = x - (x - kx) * g; ky = y - (y - ky) * g; olcek = yeni;
    ciz();
  };
  const bul = (x        , y        , pay        ) => {
    let en                = null, uzak = Infinity;
    for (const [i, d] of yer) {
      if (secilen && !secilen.dugum.has(i)) continue;
      const [u, v] = ekranda(d.x, d.y), m = Math.hypot(u - x, v - y) - d.r * Math.max(olcek, .34);
      if (m < pay && m < uzak) { uzak = m; en = i; }
    }
    return en;
  };

  // Sürükleme, iki parmakla yakınlaştırma, dokunma
  const parmak = new Map                                  ();
  let oynadi = 0;
  const yerel = (e                           ) => { const b = tuval.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  tuval.addEventListener('pointerdown', (e) => { if (!parmak.size) oynadi = 0; parmak.set(e.pointerId, yerel(e)); tuval.setPointerCapture(e.pointerId); });
  tuval.addEventListener('pointermove', (e) => {
    const p = yerel(e), once = parmak.get(e.pointerId);
    if (!once) {
      const i = bul(p.x, p.y, 6);
      if (i !== ustunde) { ustunde = i; tuval.style.cursor = i === null ? '' : 'pointer'; ciz(); }
      ipucu.hidden = i === null;
      if (i !== null) { ipucu.replaceChildren(...isimYaz(o.raviler[i]), el('small', {}, `${binlik(sayisi(i))} rivayet`)); ipucu.style.left = Math.max(0, Math.min(p.x + 14, kutu.clientWidth - ipucu.offsetWidth - 4)) + 'px'; ipucu.style.top = p.y + 16 + 'px'; }
      return;
    }
    const oteki = [...parmak].find(([id]) => id !== e.pointerId)?.[1];
    oynadi += Math.hypot(p.x - once.x, p.y - once.y);
    if (oteki) yakinlas(Math.hypot(p.x - oteki.x, p.y - oteki.y) / Math.max(20, Math.hypot(once.x - oteki.x, once.y - oteki.y)), (p.x + oteki.x) / 2, (p.y + oteki.y) / 2);
    kx += (p.x - once.x) / parmak.size; ky += (p.y - once.y) / parmak.size;
    parmak.set(e.pointerId, p);
    ciz();
  });
  const kaldir = (e              ) => {
    const p = parmak.get(e.pointerId);
    parmak.delete(e.pointerId);
    if (!p || e.type !== 'pointerup' || oynadi > 6 || parmak.size) return;
    const i = bul(p.x, p.y, e.pointerType === 'mouse' ? 6 : 14);
    if (i !== null || A !== null) sec(i, null);
  };
  tuval.addEventListener('pointerup', kaldir);
  tuval.addEventListener('pointercancel', kaldir);
  tuval.addEventListener('pointerleave', () => { ipucu.hidden = true; if (ustunde !== null) { ustunde = null; ciz(); } });
  // Sayfa kaydırılırken ağ kendiliğinden yakınlaşmasın: tekerlek Ctrl ile
  tuval.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = yerel(e); yakinlas(Math.exp(-e.deltaY / 240), p.x, p.y); }, { passive: false });

  // ------------------------------------------------------------------- kart
  const kart = el('section', { sinif: 'kart ag-karti', 'aria-live': 'polite', 'aria-label': 'Seçilen râvî' });
  const dizin = raviDizini(o.raviler.filter((_, i) => yer.has(i)));

  /** Râvî seçme kutusu: yazdıkça uyan râvîler altında sıralanır */
  function secici(etiket        , secince                     ) {
    const liste = el('ul', { sinif: 'oneriler' }), g = el('input', { type: 'search', autocomplete: 'off', spellcheck: 'false', placeholder: 'Türkçe veya Arapça yazın' });
    g.addEventListener('input', () => {
      const q = g.value.trim();
      liste.replaceChildren(...(q.length < 2 ? [] : raviAra(q, dizin).slice(0, 8).map(({ ozet: z }) => el('li', {}, el('button', { type: 'button', sinif: 'isim', tikla: () => secince(o.sira.get(z[0]) ) }, isimYaz(z)), el('small', {}, `${binlik(z[6])} rivayet`)))));
      if (q.length >= 2 && !liste.children.length) liste.append(el('li', {}, 'Uyan râvî yok'));
    });
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter') liste.querySelector('button')?.click(); });
    return el('div', { sinif: 'secici' }, el('label', {}, etiket, g), liste);
  }
  const dugme = (i        ) => el('button', { type: 'button', sinif: 'isim', tikla: () => sec(i, null) }, isimYaz(o.raviler[i]));
  /** Kol, metindeki sırayla: Müslim tarafından Hz. Peygamber'e doğru */
  const kolYaz = (kol          ) => el('ol', { sinif: 'kol' }, kol.map((i) => el('li', {},
    i === -2 ? [el('span', {}, 'Hz. Peygamber'), ar('رسول الله ﷺ', 'aslen')] : i === -1 ? el('span', { sinif: 'yok' }, 'kim olduğu kesin değil') : i === A || i === B ? el('b', {}, isimYaz(o.raviler[i])) : dugme(i))));
  const yerleri = (l          ) => {
    const bas = (x          ) => el('p', { sinif: 'yerler' }, x.map(hadisBagi));
    return [bas(l.slice(0, 12)), l.length > 12 && el('details', {}, el('summary', {}, `${binlik(l.length - 12)} rivayet daha`), bas(l.slice(12)))];
  };

  function kartYaz() {
    if (A === null) return void kart.replaceChildren(
      secici('Bir râvî seçin', (i) => sec(i, null)),
      el('h2', {}, 'En çok nakledenler'),
      el('ol', { sinif: 'komsu' }, buyukten.slice(0, 25).map((i) => el('li', {}, dugme(i), el('small', {}, `${binlik(sayisi(i))} rivayet`)))));
    const z = o.raviler[A], y = secilen .yollar;
    const kapat = el('button', { type: 'button', sinif: 'kapat', 'aria-label': 'Seçimi kaldır', tikla: () => (B === null ? sec(null, null) : sec(A, null)) }, '×');
    if (B === null) {
      const t = yer.get(A) .tabaka, hoca = new Set        (), talebe = new Set        ();
      for (const [x, h] of ag.baglar) { if (x === A) hoca.add(h); if (h === A) talebe.add(x); }
      return void kart.replaceChildren(kapat, ...isimBasligi(z, 'h2'),
        el('p', { sinif: 'rozetler' }, z[4] > 0 && el('span', { sinif: 'rozet' }, SAHABI_ADI[z[4]]), el('span', { sinif: 'soluk' }, t > 1 ? `${t}. tabaka` : t ? '' : "Tabakası Takrîb'de yazılı değil")),
        el('p', {}, `Müslim'de ${binlik(z[6])} rivayetin senedinde. ${binlik(hoca.size)} hocası, ${binlik(talebe.size)} talebesi var.`),
        el('p', {}, el('a', { href: `#/ravi/${z[0]}` }, 'Kaynakların yazdıkları ve bütün rivayetleri')),
        secici('Başka bir râvîyle arasındaki yollar', (i) => { if (i !== A) sec(A, i); }));
    }
    const yerler = [...new Set(y.flatMap((p) => p.yerler))];
    kart.replaceChildren(kapat, el('h2', { sinif: 'bagbaslik' }, raviBagi(z), el('span', { sinif: 'ara-soz' }, 'ile'), raviBagi(o.raviler[B])),
      y.length
        ? el('p', {}, `Müslim'in senedlerinde ${binlik(yerler.length)} rivayette aynı koldalar; aralarında ${binlik(y.length)} ayrı yol var.`)
        : el('p', {}, "Müslim'in senedlerinde bu iki râvî hiçbir kolda birlikte geçmiyor."),
      ...y.slice(0, 40).map((p) => el('section', { sinif: 'arayol' }, kolYaz(p.kol), yerleri(p.yerler))),
      y.length > 40 ? el('p', { sinif: 'soluk' }, `En çok geçen 40 yol gösterildi; ${binlik(y.length - 40)} yol daha var.`) : '');
  }

  function hesapla() {
    if (A === null) { secilen = null; return; }
    const y = yollariBul(yollar, A, B ?? undefined), dugum = new Set        (B === null ? [A] : [A, B]), bag = new Map                ();
    for (const { kol, yerler } of y) kol.forEach((i, x) => {
      if (i >= 0) dugum.add(i);
      const h = kol[x + 1];
      if (i >= 0 && h !== undefined && h !== -1) bag.set(`${i}>${h}`, (bag.get(`${i}>${h}`) ?? 0) + yerler.length);
    });
    secilen = { yollar: y, dugum, bag };
  }
  function sec(a               , b               ) {
    A = a; B = a === null ? null : b;
    hesapla();
    kartYaz();
    kart.scrollTop = 0;
    history.replaceState(history.state, '', '#/ag' + (A === null ? '' : `/${o.raviler[A][0]}`) + (B === null ? '' : `/${o.raviler[B][0]}`));
    ciz();
  }

  // ---------------------------------------------------------------- iskelet
  const bosluklu = ag.dugumler.filter((d) => !d[4]).length;
  const icerik = el('div', { sinif: 'ag-ekrani' },
    el('h1', {}, 'Ağın bütünü'),
    el('p', { sinif: 'soluk' }, `${binlik(ag.dugumler.length)} râvî, ${binlik(ag.baglar.length)} hoca talebe bağı. Ortada Hz. Peygamber, ilk halkada sahâbîler, sonra İbn Hacer'in tabakaları var. Nokta ne kadar büyükse râvî o kadar çok rivayette geçiyor.`),
    el('div', { sinif: 'duzen' },
      el('div', { sinif: 'agac-alani' },
        el('div', { sinif: 'ust-cubuk' }, el('div', { sinif: 'araclar' },
          el('button', { type: 'button', 'aria-label': 'Küçült', tikla: () => yakinlas(1 / 1.4) }, '−'), el('button', { type: 'button', 'aria-label': 'Büyüt', tikla: () => yakinlas(1.4) }, '+'), el('button', { type: 'button', tikla: sigdir }, 'Sığdır'))),
        kutu,
        el('ul', { sinif: 'gosterge' },
          el('li', {}, `İçi boş nokta: tabakası Takrîb'de yazılı değil (${binlik(bosluklu)} râvî); hocalarıyla talebelerinin arasına kondu`),
          el('li', {}, "Halkadaki yerin sağda veya solda olması bir bilgi taşımaz; bağlı olanlar yakın dursun diye seçildi. Müslim'e giden son bağlar çizilmedi."))),
      kart));

  let en = 0;
  const olculdu = () => { if (kutu.clientWidth === en) return; en = kutu.clientWidth; sigdir(); };
  const koyu = matchMedia('(prefers-color-scheme: dark)');
  return {
    baslik: 'Ağın bütünü', icerik,
    ac: () => { hesapla(); kartYaz(); olculdu(); addEventListener('resize', olculdu); koyu.addEventListener('change', ciz); },
    kapat: () => { removeEventListener('resize', olculdu); koyu.removeEventListener('change', ciz); cancelAnimationFrame(bekleyenKare); },
  };
}

// ---- src/site/bildir.ts
// Hata bildirme sayfası. Sitenin sunucusu yok; yazılanlar tek soruluk bir Google formuna gönderilir.
// Google'ın cevabı aynı sayfada gösterilir: gönderilip gönderilmediğini site değil, Google söyler.

/** Google formu ve içindeki "Bildirim" sorusunun alan adı. Form değişirse ikisi de yenilenir. */
const GOOGLE_FORMU = { adres: 'https://docs.google.com/forms/d/e/1FAIpQLSduIG5-9R2AugAYCUJLIJS4lKqzH5x8I9xJKVWvRd7teWdhbQ/formResponse?embedded=true', alan: 'entry.1961417285' };
const HATA_TURLERI = ['İsim başka birine ait', 'Senedin sırası veya kolları yanlış', 'İsmin Türkçe okunuşu yanlış', 'Arapça metinde hata var', 'Kaynak, cilt veya sayfa yanlış', 'Site düzgün çalışmıyor', 'Başka'];

const bildirimMetni = (b          ) => [`Yer: ${b.yer}`, `Yanlış olan: ${b.tur}`, `Açıklama: ${b.aciklama}`, `Dayandığı kaynak: ${b.kaynak || 'yazılmadı'}`, `Site sürümü: ${b.surum}`].join('\n');

/** Hata bildirme sayfasının adresi; yer ve kişi formda hazır gelir. */
const bildirYolu = (yer                , kisi         ) => {
  const p = new URLSearchParams({ ...(yer && { yer }), ...(kisi && { kisi }) }).toString();
  return `#/bildir${p && '?' + p}`;
};

/** Metni gönderir; Google'ın cevabı çerçevede açılınca biter, cevap gelmezse hata verir. */
function gonder(metin        , cerceve                   )                {
  return new Promise((coz, reddet) => {
    const sure = setTimeout(() => reddet(new Error('cevap gelmedi')), 20_000);
    cerceve.addEventListener('load', () => {
      // Boş çerçevenin kendisi de "yüklendi" der. Google'ın sayfası gelince içi okunamaz olur
      try { if (cerceve.contentWindow .location.href === 'about:blank') return; } catch { /* Google'ın sayfası */ }
      clearTimeout(sure);
      coz();
    });
    const f = el('form', { method: 'post', action: GOOGLE_FORMU.adres, target: cerceve.name, hidden: true }, el('textarea', { name: GOOGLE_FORMU.alan }));
    f.querySelector('textarea') .value = metin;
    document.body.append(f);
    f.submit();
    f.remove();
  });
}

function bildirEkrani(o       , p                 ) {
  const no = p.get('yer') ?? '', kisi = p.get('kisi') ?? '', z = o.sira.has(kisi) ? ozetAl(o, kisi) : null;
  const yerSozu = [/^\d+(?:\.\d+)?$/.test(no) && `${no.replace('.', '/')} numaralı hadis`, z && `${z[8] || z[1]} (${kisi})`].filter(Boolean).join(', ');

  const yer = el('input', { type: 'text', id: 'b-yer', required: true, maxlength: 200, value: yerSozu, placeholder: 'Hadis numarası veya râvî adı' });
  const tur = el('select', { id: 'b-tur' }, HATA_TURLERI.map((t) => el('option', {}, t)));
  const aciklama = el('textarea', { id: 'b-aciklama', required: true, rows: 6, maxlength: 4000 });
  const kaynak = el('input', { type: 'text', id: 'b-kaynak', maxlength: 300, placeholder: 'Kitap, cilt, sayfa' });
  const soz = el('p', { role: 'status' }), durum = el('div', { sinif: 'bildirim-durumu' }, soz);
  const dugme = el('button', { type: 'submit', sinif: 'gonder' }, 'Gönder');
  const alan = (ad        , e             ) => el('p', {}, el('label', { for: e.id }, ad), e);

  const form = el('form', { sinif: 'bildirim' },
    alan('Nerede?', yer), alan('Ne yanlış?', tur), alan('Yanlış olan ne, doğrusu ne?', aciklama), alan('Doğrusu hangi kaynakta yazıyor? (biliyorsanız)', kaynak),
    dugme, durum);
  form.addEventListener('input', () => { dugme.textContent = 'Gönder'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (dugme.disabled) return;
    dugme.disabled = true;
    soz.textContent = 'Gönderiliyor…';
    const cerceve = el('iframe', { name: 'bildirim-cevabi', title: "Google'ın cevabı" });
    durum.replaceChildren(soz, cerceve);
    try {
      await gonder(bildirimMetni({ yer: yer.value.trim(), tur: tur.value, aciklama: aciklama.value.trim(), kaynak: kaynak.value.trim(), surum: document.documentElement.dataset.surum ?? '' }), cerceve);
      soz.textContent = "Aşağıda “Yanıtınız kaydedildi” yazıyorsa bildiriminiz ulaştı, teşekkürler. Yazmıyorsa yeniden gönderin.";
    } catch {
      cerceve.remove();
      soz.textContent = 'Google cevap vermedi, bildirim gitmemiş olabilir. Bağlantınızı denetleyip yeniden gönderin.';
    }
    dugme.textContent = 'Yeniden gönder';
    dugme.disabled = false;
  });

  const icerik = el('div', { sinif: 'yazi' },
    el('h1', {}, 'Hata bildirin'),
    el('p', {}, 'Yanlış bir isim, sened veya okunuş gördüyseniz yazın. Senedlerdeki isimleri kişilere bağlayan kuralları yapay zekâ (Claude) yazdı; düzeltmeleriniz bu yüzden değerli.'),
    el('p', { sinif: 'soluk' }, 'Hesap açmanız gerekmez, adınız ve e-postanız sorulmaz. Yazdıklarınız Google Formlar üzerinden siteyi hazırlayana gider.'),
    form);
  return { baslik: 'Hata bildirin', icerik, ac: () => {}, kapat: () => {} };
}

// ---- src/genislet.ts
// Başı önceki rivayette kalan senedi oradaki halkalarla birleştirir ("قال الزهري وأخبرني عروة …").
// Hem kimlik belirlemede hem sitede kullanılır; dosya okumaz.

                                                                     
/** Başı önceki rivayette olan senedi, oradaki halkalarla birlikte verir. Eklenen isimler başa konur. */
function genislet(s                        , hepsi                                                      )             {
  if (!s.onceki?.length) return { ...s, gelen: 0, gelenYeri: [] };
  const gelen                                                     = [], no = new Map                ();
  const halkalar          = [], ayni                     = [];
  const bitisler                        = {};
  const baglar                                     = [], esler                                = [];
  for (const o of s.onceki) {
    const p = genislet(hepsi(o.id) , hepsi), kok = o.gecis + p.gelen;
    const al = (i        )         => {
      const yer = i < p.gelen ? p.gelenYeri[i] : { id: p.id, gecis: i - p.gelen }, an = `${yer.id}:${yer.gecis}`;
      const var_ = no.get(an);
      if (var_ !== undefined) return var_;
      const n = gelen.length;
      no.set(an, n);
      gelen.push({ g: { ...p.gecisler[i], bas: -1, son: -1 }, yer });
      for (const h of p.halkalar) if (h.hoca === i && !halkalar.some((x) => x.hoca === n && x.talebe === (h.talebe === null || h.talebe < 0 ? h.talebe : no.get(anahtar(h.talebe))))) halkalar.push({ ...h, talebe: h.talebe === null || h.talebe < 0 ? h.talebe : al(h.talebe), hoca: n, adaylar: undefined });
      for (const [a, b] of p.ayni) if (b === i) ayni.push([al(a), n]);
      const k = p.gecisler[i].kimin;
      if (typeof k === 'number') gelen[n].g.kimin = al(k);
      return n;
    };
    const anahtar = (i        ) => { const yer = i < p.gelen ? p.gelenYeri[i] : { id: p.id, gecis: i - p.gelen }; return `${yer.id}:${yer.gecis}`; };
    const dis = al(kok);
    if (o.hoca === null) bitisler[dis] = { tur: 'metin' };
    else if (o.ayni) esler.push({ dis, ic: o.hoca });
    else baglar.push({ talebe: dis, hoca: o.hoca });
  }
  const n = gelen.length, y = (i        ) => (i < 0 ? i : i + n);
  return {
    ...s, gelen: n, gelenYeri: gelen.map((x) => x.yer),
    gecisler: [...gelen.map((x) => x.g), ...s.gecisler.map((g) => ({ ...g, ...(typeof g.kimin === 'number' && { kimin: g.kimin + n }) }))],
    halkalar: [...halkalar, ...baglar.map((b) => ({ talebe: b.talebe, hoca: b.hoca + n, lafiz: null })), ...s.halkalar.map((h) => ({ ...h, talebe: h.talebe === null ? null : y(h.talebe), hoca: y(h.hoca) }))],
    ayni: [...ayni, ...esler.map((e)                   => [e.dis, e.ic + n]), ...s.ayni.map(([a, b])                   => [a + n, b + n])],
    bitisler: { ...bitisler, ...Object.fromEntries(Object.entries(s.bitisler).map(([i, b]) => [+i + n, b])) },
  };
}

// ---- src/site/cizge.ts
// Aynı numaradaki rivayetlerin senedlerini tek ağaçta birleştirir. Kişileri belirlemez;
// belirlenmiş olanları birleştirir, belirlenmemiş olanları her rivayette ayrı bırakır.

const PEYGAMBER = 'peygamber', MUSLIM_DUGUMU = 'muslim';

                                                                        

                                 

                                                                                            

/**
 * sened: metindeki sened halkası; devam: son râvî, adını olayın içinde söylüyor (Tuhfe de yazıyor);
 * olay: sened sahâbîde bitiyor, anlattığı olayda Hz. Peygamber geçiyor; gonderme: sened öncekine gönderiyor.
 */

const ANMA = /النبي|رسول الله|نبي الله|(?:محمدا?|أبو القاسم|أبا القاسم) صلى الله/;

const genisSened = (r              , bul                                          ) => {
  const al = (x              ) => ({ id: x.id, ...x.sened })                                     ;
  const g = genislet(al(r), (id) => { const x = bul(id); return x && al(x); });
  return { g, kimlikler: [...g.gelenYeri.map((y) => bul(y.id) .kimlikler[y.gecis]), ...r.kimlikler] };
};

function cizgeKur(rivayetler                , bul                                          , sahabi                         )        {
  const dugumler = new Map               (), baglar = new Map                  (), yollar             = [];
  const dugum = (id        , tur              , soz        , yer                           ) => {
    let d = dugumler.get(id);
    if (!d) dugumler.set(id, (d = { id, tur, soz, yerler: [] }));
    if (yer) d.yerler.push(yer);
    return id;
  };
  const bagla = (talebe        , hoca        , r        , lafiz               , tur         ) => {
    if (talebe === hoca) return;
    const an = `${talebe}>${hoca}`;
    let b = baglar.get(an);
    if (!b) baglar.set(an, (b = { talebe, hoca, kollar: [] }));
    const v = b.kollar.find((k) => k.r === r && k.tur === tur);
    if (!v) b.kollar.push({ r, lafiz, tur });
    else if (lafiz && !v.lafiz?.split('، ').includes(lafiz)) v.lafiz = v.lafiz ? `${v.lafiz}، ${lafiz}` : lafiz;
  };

  const senedler = rivayetler.map((r) => genisSened(r, bul));
  senedler.forEach(({ g, kimlikler }, r) => {
    const riv = rivayetler[r];
    // Aynı kişinin iki kolda ayrı yazılışı tek düğümdür
    const es = g.gecisler.map((_, i) => i);
    const kok = (i        )         => (es[i] === i ? i : kok(es[i]));
    for (const [a, b] of g.ayni) { const x = kok(a), y = kok(b); es[Math.max(x, y)] = Math.min(x, y); }
    const kumeRavisi = new Map                ();
    kimlikler.forEach((k, i) => { if (k.ravi && !kumeRavisi.has(kok(i))) kumeRavisi.set(kok(i), k.ravi); });
    const ad = g.gecisler.map((x, i) => {
      const ravi = kimlikler[i].ravi ?? kumeRavisi.get(kok(i)), b = kok(i);
      const yer = b < g.gelen ? g.gelenYeri[b] : { id: riv.id, gecis: b - g.gelen };
      return dugum(ravi ?? `${yer.id}:${yer.gecis}`, ravi ? 'ravi' : 'belirsiz', x.soz, { r, i });
    });

    const adim = new Map                                                  ();
    for (const h of g.halkalar) {
      const t = h.talebe === null ? dugum(`${riv.id}:?`, 'yazilmamis', '؟') : h.talebe < 0 ? dugum(MUSLIM_DUGUMU, 'muslim', 'مسلم') : ad[h.talebe];
      bagla(t, ad[h.hoca], r, h.lafiz, 'sened');
      if (h.talebe === null || h.talebe < 0) adim.set(t, [...(adim.get(t) ?? []), { hoca: ad[h.hoca], lafiz: h.lafiz }]);
    }

    // Uçlar: senedin son isminden sonrası
    const uclar = new Map                    ();
    const tasiyor = (i        ) => g.halkalar.some((h) => h.talebe !== null && h.talebe >= 0 && kok(h.talebe) === kok(i));
    for (const [n, b] of Object.entries(g.bitisler)) {
      const i = +n, son = ad[i];
      // Olay iki kişiden de dinlenmiş olabilir: her biri ayrı koldur
      const devamlar = riv.devam?.filter((x) => x.gecis + g.gelen === i) ?? [];
      if (!devamlar.length && tasiyor(i)) continue; // aynı kişi öbür kolda hocasıyla anılıyor
      for (const d of devamlar.length ? devamlar : [null]) {
        const ek           = [];
        let uc = son;
        for (const z of d?.zincir ?? []) { bagla(uc, dugum(z.ravi, 'ravi', z.soz, { r, i: -1 }), r, null, 'devam'); ek.push((uc = z.ravi)); }
        if (b.tur === 'peygamber' && !d) { bagla(son, dugum(PEYGAMBER, 'peygamber', 'النبي'), r, null, 'sened'); ek.push(PEYGAMBER); }
        else if (b.tur !== 'gonderme' && dugumler.get(uc) .tur === 'ravi' && sahabi(uc)) {
          const bas = Math.max(0, g.gecisler[i].son), sinir = g.gecisler.find((x, y) => y > i && x.ic && x.bas > bas)?.bas;
          if (ANMA.test(riv.metin.slice(bas, sinir))) { bagla(uc, dugum(PEYGAMBER, 'peygamber', 'النبي'), r, null, 'olay'); ek.push(PEYGAMBER); }
        }
        uclar.set(kok(i), [...(uclar.get(kok(i)) ?? []), ek]);
      }
    }

    // Yollar: bir râvî seçilince yalnız onun gerçekten geçtiği kollar parlasın
    const gez = (yolu          , i        , gorulen             ) => {
      const cocuk = g.halkalar.filter((h) => h.talebe !== null && h.talebe >= 0 && kok(h.talebe) === i && !gorulen.has(kok(h.hoca)));
      if (!cocuk.length) return void (uclar.get(i) ?? [[]]).forEach((u) => yollar.push({ r, dugumler: [...yolu, ...u] }));
      for (const h of cocuk) gez([...yolu, ad[h.hoca]], kok(h.hoca), new Set([...gorulen, kok(h.hoca)]));
    };
    for (const h of g.halkalar) if (h.talebe === null || h.talebe < 0) gez([h.talebe === null ? `${riv.id}:?` : MUSLIM_DUGUMU, ad[h.hoca]], kok(h.hoca), new Set([kok(h.hoca)]));
  });

  // "بهذا الإسناد": gönderilen sened aynı ağaçta yoksa yol boşta kalmasın, metnin ne dediği yazılsın
  const cikan = new Set([...baglar.values()].map((b) => b.talebe));
  senedler.forEach(({ g }, r) => {
    for (const [n, b] of Object.entries(g.bitisler)) {
      if (b.tur !== 'gonderme') continue;
      const d = [...dugumler.values()].find((x) => x.yerler.some((y) => y.r === r && y.i === +n)) ;
      if (cikan.has(d.id)) continue;
      const u = dugum('gonderme', 'gonderme', 'بهذا الإسناد');
      bagla(d.id, u, r, null, 'gonderme');
      for (const y of yollar) if (y.r === r && y.dugumler.at(-1) === d.id) y.dugumler.push(u);
    }
  });
  return { dugumler, baglar: [...baglar.values()], yollar, senedler };
}

// ---- src/site/yerlesim.ts
// Ağacın yerleşimi (katmanlı çizim): kök altta, Müslim üstte. Hazır kütüphane yerine burada
// yazıldı; bir hadisin en büyük ağacı yüz düğüm kadar. Yalnız sayılarla çalışır, sayfayı bilmez.

                                         

/** `en`: düğümün enine kapladığı yer; `araEn`: düğümlerin arasından geçen uzun bir dalın payı. */
function yerlestir(idler          , baglar       , en                        , kok         , araEn = 18)           {
  const alt = new Map                  (idler.map((i) => [i, []])), ust = new Map                  (idler.map((i) => [i, []]));
  // İki râvî birbirinden de nakledebilir: halka kapanıyorsa o bağ katmanlamada ters sayılır
  const renk = new Map               (), ters = new Set     ();
  const hoca = Map.groupBy(baglar, (b) => b.talebe);
  const gez = (i        ) => {
    renk.set(i, 1);
    for (const b of hoca.get(i) ?? []) {
      if (renk.get(b.hoca) === 1) ters.add(b);
      else if (!renk.has(b.hoca)) gez(b.hoca);
    }
    renk.set(i, 2);
  };
  const hocasi = new Set(baglar.map((b) => b.hoca));
  for (const i of [...idler.filter((x) => !hocasi.has(x)), ...idler]) if (!renk.has(i)) gez(i);
  for (const b of baglar) {
    const [t, h] = ters.has(b) ? [b.hoca, b.talebe] : [b.talebe, b.hoca];
    alt.get(t) .push(h);
    ust.get(h) .push(t);
  }

  // Kat: köke en uzun yol. Kökü olmayan uçlar sahâbî katında durur.
  const kat = new Map                ();
  const katBul = (i        )         => {
    let k = kat.get(i);
    if (k === undefined) kat.set(i, (k = i === kok ? 0 : Math.max(kok ? 0 : -1, ...alt.get(i) .map(katBul)) + 1));
    return k;
  };
  idler.forEach(katBul);
  // Talebesi hocasından çok olan düğüm talebelerine yaklaşır: uzun dallar tek dal olur
  const sirali = [...idler].sort((a, b) => kat.get(b)  - kat.get(a) );
  for (const i of sirali) if (i !== kok && ust.get(i) .length > alt.get(i) .length) kat.set(i, Math.max(kat.get(i) , Math.min(...ust.get(i) .map((u) => kat.get(u) )) - 1));
  const katSayisi = Math.max(...kat.values()) + 1;

  const katlar            = Array.from({ length: katSayisi }, () => []);
  const hucre = new Map               (), izler = new Map                 ();
  const gorulen = new Set        ();
  const ekle = (i        ) => {
    if (gorulen.has(i)) return;
    gorulen.add(i);
    const h        = { id: i, kat: kat.get(i) , en: en(i), yer: 0, ust: [], alt: [], ara: false };
    hucre.set(i, h);
    katlar[h.kat].push(h);
    for (const a of alt.get(i) ) ekle(a);
  };
  for (const i of [...idler.filter((x) => !ust.get(x) .length), ...idler]) ekle(i);
  for (const b of baglar) {
    const [t, h] = ters.has(b) ? [b.hoca, b.talebe] : [b.talebe, b.hoca];
    let once = hucre.get(t) ;
    const iz = [once], son = hucre.get(h) ;
    for (let k = once.kat - 1; k > son.kat; k--) {
      const ara        = { id: '', kat: k, en: araEn, yer: 0, ust: [once], alt: [], ara: true };
      once.alt.push(ara);
      katlar[k].push(ara);
      iz.push((once = ara));
    }
    once.alt.push(son);
    son.ust.push(once);
    iz.push(son);
    izler.set(`${b.talebe}>${b.hoca}`, ters.has(b) ? iz.reverse() : iz);
  }

  sirala(katlar);
  yerlerineOtur(katlar);
  const hepsi = katlar.flat(), sol = Math.min(...hepsi.map((h) => h.yer - h.en / 2));
  for (const h of hepsi) h.yer -= sol;
  return {
    katSayisi, en: Math.max(...hepsi.map((h) => h.yer + h.en / 2)),
    dugum: new Map([...hucre].map(([i, h]) => [i, { kat: h.kat, yer: h.yer }])),
    baglar: new Map([...izler].map(([a, z]) => [a, z.map((h) => ({ kat: h.kat, yer: h.yer }))])),
  };
}

const siraVer = (kat         ) => kat.forEach((h, i) => { h.yer = i; });

/** Komşu iki kat arasında kesişen dal sayısı. */
function kesisme(kat         )         {
  const uclar = kat.flatMap((h) => h.alt.map((a) => a.yer).sort((a, b) => a - b));
  let n = 0;
  for (let i = 0; i < uclar.length; i++) for (let j = i + 1; j < uclar.length; j++) if (uclar[i] > uclar[j]) n++;
  return n;
}
const kesismeSayisi = (katlar           ) => katlar.reduce((a, k) => a + kesisme(k), 0);

/** Kat içi sıra: komşularının ortalamasına göre, dallar en az kesişene kadar. */
function sirala(katlar           ) {
  katlar.forEach(siraVer);
  let eniyi = katlar.map((k) => [...k]), enaz = kesismeSayisi(katlar);
  for (let tur = 0; tur < 24 && enaz; tur++) {
    const asagi = tur % 2 === 0, sira = asagi ? [...katlar.keys()].reverse() : [...katlar.keys()];
    for (const k of sira) {
      const orta = new Map(katlar[k].map((h) => { const n = asagi ? h.ust : h.alt; return [h, n.length ? n.reduce((a, x) => a + x.yer, 0) / n.length : h.yer]; }));
      katlar[k].sort((a, b) => orta.get(a)  - orta.get(b)  || a.yer - b.yer);
      siraVer(katlar[k]);
    }
    // Yan yana iki düğümün yerini değiştirmek kesişmeyi azaltıyorsa değiştir
    for (const kat of katlar) for (let i = 0; i + 1 < kat.length; i++) {
      const [a, b] = [kat[i], kat[i + 1]];
      const say = (x       , y       ) => [x.ust, y.ust, x.alt, y.alt].reduce((t, _, j, l) => t + (j % 2 ? 0 : l[j].reduce((s, p) => s + l[j + 1].filter((q) => p.yer > q.yer).length, 0)), 0);
      if (say(b, a) < say(a, b)) { kat[i] = b; kat[i + 1] = a; b.yer = i; a.yer = i + 1; }
    }
    const n = kesismeSayisi(katlar);
    if (n < enaz) { enaz = n; eniyi = katlar.map((k) => [...k]); }
  }
  eniyi.forEach((k, i) => { katlar[i] = k; siraVer(k); });
}

/** Sıra bozulmadan her düğüm komşularının hizasına çekilir. */
function yerlerineOtur(katlar           ) {
  for (const k of katlar) { let x = 0; for (const h of k) { h.yer = x + h.en / 2; x += h.en; } }
  const TUR = 40;
  for (let tur = 0; tur < TUR; tur++) {
    const asagi = tur % 2 === 0, sira = asagi ? [...katlar.keys()].reverse() : [...katlar.keys()];
    for (const i of sira) {
      const kat = katlar[i];
      const istek = kat.map((h) => {
        const n = tur > TUR / 2 ? [...h.ust, ...h.alt] : asagi ? h.ust : h.alt;
        let t = 0, a = 0;
        for (const x of n) { const w = h.ara && x.ara ? 8 : h.ara || x.ara ? 2 : 1; t += w; a += w * x.yer; }
        return t ? { yer: a / t, agirlik: t } : { yer: h.yer, agirlik: .01 };
      });
      diz(kat, istek);
    }
  }
}

/** En az oynamayla, aralarındaki mesafeyi koruyarak dizer (sıralı en küçük kareler). */
function diz(kat         , istek                                    ) {
  let kayma = 0;
  const kaymalar = kat.map((h, i) => (kayma += i ? (kat[i - 1].en + h.en) / 2 : 0));
  const obek                                        = [];
  istek.forEach((d, i) => {
    obek.push({ t: d.agirlik, a: d.agirlik * (d.yer - kaymalar[i]), n: 1 });
    while (obek.length > 1 && obek.at(-2) .a / obek.at(-2) .t > obek.at(-1) .a / obek.at(-1) .t) {
      const s = obek.pop() , o = obek.at(-1) ;
      o.t += s.t; o.a += s.a; o.n += s.n;
    }
  });
  let i = 0;
  for (const o of obek) for (let j = 0; j < o.n; j++, i++) kat[i].yer = o.a / o.t + kaymalar[i];
}

// ---- src/site/agac-cizimi.ts
// Ağacı ekrana çizer: dallar SVG, râvîler düğme. Ne çizileceğini cizge.ts, yerini yerlesim.ts söyler.

                                                                                                                                     

                                                                             

                                                               

const NS = 'http://www.w3.org/2000/svg';
const bagAdi = (b                                  ) => `${b.talebe}>${b.hoca}`;

function agacKur({ cizge: C, yazi, renkli, sec, dogrulanamadi }             )               {
  const kutu = el('div', { sinif: 'agac', role: 'group', 'aria-label': 'Sened ağacı' });
  let yon             = null, olcek = 1, gorunen        = null, icEn = 0;
  const idler = [...C.dugumler.keys()];
  const dallar = new Map                     (), lafizlar = new Map                     (), dugmeler = new Map                           ();
  const cokDal = C.baglar.length > 26;
  let yerler                                           = () => ({ x: 0, y: 0 });

  /** Düğüm eni, dallara kalan boşluk (dik ve yan), yan yana iki düğümün arası */
  const olcu = () => (innerWidth <= 700 ? { w: 118, dikAra: 46, yanAra: 70, araX: 8 } : { w: 166, dikAra: 46, yanAra: 80, araX: 14 });
  const kok = C.dugumler.has(PEYGAMBER) ? PEYGAMBER : undefined;

  function yerlesimAl() {
    const o = olcu(), boyu = (id        ) => dugmeler.get(id) .offsetHeight;
    const dik = yerlestir(idler, C.baglar, () => o.w + o.araX, kok);
    // Ağaç ekrana göre çok genişse yana yatırılır: satırlar aşağı doğru uzar, kaydırmak kolaylaşır
    yon ??= dik.en > Math.max(1500, kutu.clientWidth * 1.6) ? 'yan' : 'dik';
    return { o, boyu, y: yon === 'dik' ? dik : yerlestir(idler, C.baglar, (id) => boyu(id) + 10, kok, 12) };
  }

  function ciz() {
    // Önce düğümler konur: ismin kaç satır tuttuğu bilinmeden yer ayrılamaz
    const ic = el('div', { sinif: 'agac-ic' }), dis = el('div', { sinif: 'agac-dis' }, ic);
    dallar.clear(); lafizlar.clear(); dugmeler.clear();
    for (const d of C.dugumler.values()) {
      const s = yazi(d), isaret = dogrulanamadi?.(d);
      dugmeler.set(d.id, el('button', { type: 'button', sinif: `dugum ${d.tur}${isaret ? ' dogrulanamadi' : ''}`, 'aria-pressed': 'false', title: s.tam, style: `width:${olcu().w}px`, tikla: () => sec({ tur: 'dugum', id: d.id }) },
        ar(s.ust, 'ust'), s.anilis && el('span', { sinif: 'anilis' }, turkce(s.anilis)), s.alt && el('span', { sinif: 'alt' }, turkce(s.alt)), s.altAr && ar(s.altAr, 'alt'), s.not && el('small', {}, s.not), isaret && el('span', { sinif: 'gorunmez' }, ' (Mizzî ile doğrulanamadı)')));
    }
    ic.append(...dugmeler.values());
    kutu.replaceChildren(dis);
    const { o, boyu, y } = yerlesimAl(), dik = yon === 'dik';
    // Katların yeri: dikte her kat kendi en uzun düğümü kadar
    const kalin = Array.from({ length: y.katSayisi }, () => (dik ? 0 : o.w));
    if (dik) for (const [id, k] of y.dugum) kalin[k.kat] = Math.max(kalin[k.kat], boyu(id));
    const katYeri           = [];
    let uzun = 4;
    for (const k of dik ? [...kalin.keys()].reverse() : kalin.keys()) { katYeri[k] = uzun + kalin[k] / 2; uzun += kalin[k] + (dik ? o.dikAra : o.yanAra); }
    uzun += 4 - (dik ? o.dikAra : o.yanAra);
    const nokta = (k      ) => (dik ? { x: k.yer, y: katYeri[k.kat] } : { x: katYeri[k.kat], y: k.yer });
    const [en, boy] = dik ? [y.en, uzun] : [uzun, y.en];
    icEn = en;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${en} ${boy}`);
    svg.setAttribute('width', String(en));
    svg.setAttribute('height', String(boy));
    svg.setAttribute('aria-hidden', 'true');
    ic.prepend(svg);

    const giren = new Map                (), cikan = new Map                ();
    for (const b of C.baglar) { giren.set(b.hoca, (giren.get(b.hoca) ?? 0) + 1); cikan.set(b.talebe, (cikan.get(b.talebe) ?? 0) + 1); }
    for (const b of C.baglar) {
      const an = bagAdi(b), iz = y.baglar.get(an) .map(nokta);
      const g = document.createElementNS(NS, 'g');
      const yol = (kayma        ) => {
        let d = '';
        iz.forEach((p, i) => {
          const x = p.x + (dik ? kayma : 0), z = p.y + (dik ? 0 : kayma);
          if (!i) { d = `M${x} ${z}`; return; }
          const q = { x: iz[i - 1].x + (dik ? kayma : 0), y: iz[i - 1].y + (dik ? 0 : kayma) };
          d += dik ? ` C${q.x} ${(q.y + z) / 2} ${x} ${(q.y + z) / 2} ${x} ${z}` : ` C${(q.x + x) / 2} ${q.y} ${(q.x + x) / 2} ${z} ${x} ${z}`;
        });
        return d;
      };
      const ekle = (d        , sinif        , r         ) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('class', sinif);
        if (r !== undefined) { p.dataset.r = String(r); if (renkli) p.style.stroke = `var(--kol${r})`; }
        g.append(p);
        return p;
      };
      if (renkli) b.kollar.forEach((k, i) => ekle(yol((i - (b.kollar.length - 1) / 2) * 5), `dal ${k.tur}`, k.r));
      else ekle(yol(0), `dal ${b.kollar.some((k) => k.tur === 'sened') ? 'sened' : b.kollar[0].tur}`).style.strokeWidth = String(1.5 + Math.min(b.kollar.length - 1, 6) * .6);
      ekle(yol(0), 'tutamak').addEventListener('click', () => sec({ tur: 'bag', id: an }));
      svg.append(g);
      dallar.set(an, g);

      const lafiz = [...new Set(b.kollar.flatMap((k) => k.lafiz?.split('، ') ?? []))];
      if (lafiz.length) {
        // Dalın kalabalık olmayan ucuna yakın durur
        const uc = (cikan.get(b.talebe) ?? 0) > (giren.get(b.hoca) ?? 0) ? [iz.at(-2) , iz.at(-1) ] : [iz[0], iz[1]];
        const l = ar(lafiz.slice(0, 2).join('، ') + (lafiz.length > 2 ? ' …' : ''), 'lafiz');
        l.style.left = (uc[0].x + uc[1].x) / 2 + 'px';
        l.style.top = (uc[0].y + uc[1].y) / 2 + 'px';
        lafizlar.set(an, l);
        ic.append(l);
      }
    }

    // Okuma sırası metindeki gibi: Müslim'den Hz. Peygamber'e
    const sirali = [...C.dugumler.values()].sort((a, b) => y.dugum.get(b.id) .kat - y.dugum.get(a.id) .kat || y.dugum.get(a.id) .yer - y.dugum.get(b.id) .yer);
    for (const d of sirali) {
      const p = nokta(y.dugum.get(d.id) ), e = dugmeler.get(d.id) ;
      Object.assign(e.style, { left: p.x + 'px', top: p.y + 'px' });
      ic.append(e);
    }
    Object.assign(ic.style, { width: en + 'px', height: boy + 'px' });
    yerler = (id) => nokta(y.dugum.get(id) );
    const bosluk = getComputedStyle(kutu), gen = kutu.clientWidth - parseFloat(bosluk.paddingLeft) * 2;
    // Biraz küçültünce sığıyorsa sığdır; çok büyük ağaç okunur boyda kalır, kaydırılır
    olcek = gen / en >= .74 ? Math.min(1, gen / en) : 1;
    uygula();
    // Kaydırma kökün hizasından başlar
    const kp = kok ? yerler(kok) : { x: en / 2, y: boy };
    kutu.scrollLeft = dik ? kp.x * olcek - gen / 2 : 0;
    kutu.scrollTop = dik ? 0 : kp.y * olcek - kutu.clientHeight / 2;
    boya(gorunen);
  }

  function uygula() {
    const dis = kutu.firstElementChild               , ic = dis.firstElementChild               ;
    ic.style.transform = olcek === 1 ? '' : `scale(${olcek})`;
    dis.style.width = ic.offsetWidth * olcek + 'px';
    dis.style.height = ic.offsetHeight * olcek + 'px';
  }

  /** Seçime göre: seçilen râvîden gerçekten geçen kollar öne çıkar. */
  function boya(s       ) {
    gorunen = s;
    const acikBag = new Map                     (), acikDugum = new Set        ();
    if (s) for (const y of C.yollar) {
      const ciftler = y.dugumler.slice(1).map((h, i) => `${y.dugumler[i]}>${h}`);
      if (s.tur === 'kol' ? y.r !== s.r : s.tur === 'dugum' ? !y.dugumler.includes(s.id) : !ciftler.includes(s.id)) continue;
      y.dugumler.forEach((d) => acikDugum.add(d));
      for (const c of ciftler) { let k = acikBag.get(c); if (!k) acikBag.set(c, (k = new Set())); k.add(y.r); }
    }
    for (const [an, g] of dallar) {
      const k = acikBag.get(an);
      g.classList.toggle('sonuk', !!s && !k);
      g.classList.toggle('acik', !!s && !!k);
      if (renkli) g.querySelectorAll                ('.dal').forEach((p) => p.classList.toggle('sonuk', !!s && !!k && !k.has(+p.dataset.r )));
    }
    for (const [an, l] of lafizlar) { l.classList.toggle('sonuk', !!s && !acikBag.has(an)); l.classList.toggle('gizli', cokDal && !acikBag.has(an)); }
    for (const [id, e] of dugmeler) {
      e.classList.toggle('sonuk', !!s && !acikDugum.has(id));
      e.setAttribute('aria-pressed', String(s?.tur === 'dugum' && s.id === id));
    }
  }

  // Büyük ağaç fareyle tutulup sürüklenir
  let tut                                                          = null;
  kutu.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || (e.target           ).closest('button, .tutamak')) return;
    tut = { x: e.clientX, y: e.clientY, sl: kutu.scrollLeft, st: kutu.scrollTop };
    kutu.setPointerCapture(e.pointerId);
    kutu.classList.add('tutuluyor');
  });
  kutu.addEventListener('pointermove', (e) => { if (tut) { kutu.scrollLeft = tut.sl - (e.clientX - tut.x); kutu.scrollTop = tut.st - (e.clientY - tut.y); } });
  const birak = () => { tut = null; kutu.classList.remove('tutuluyor'); };
  kutu.addEventListener('pointerup', birak);
  kutu.addEventListener('pointercancel', birak);

  return {
    kutu, boya, ciz,
    genis: () => icEn > 900,
    yon: () => yon ?? 'dik',
    cevir: () => { yon = yon === 'dik' ? 'yan' : 'dik'; ciz(); },
    olcekle: (k) => {
      const eski = olcek, ox = (kutu.scrollLeft + kutu.clientWidth / 2) / eski, oy = (kutu.scrollTop + kutu.clientHeight / 2) / eski;
      olcek = k ? Math.min(1.6, Math.max(.3, olcek * k)) : Math.min(1, kutu.clientWidth / icEn);
      uygula();
      kutu.scrollLeft = ox * olcek - kutu.clientWidth / 2;
      kutu.scrollTop = oy * olcek - kutu.clientHeight / 2;
    },
    goster: (id) => {
      const e = dugmeler.get(id);
      if (!e) return;
      const p = yerler(id);
      const sakin = matchMedia('(prefers-reduced-motion: reduce)').matches;
      kutu.scrollTo({ left: p.x * olcek - kutu.clientWidth / 2, top: p.y * olcek - kutu.clientHeight / 2, behavior: sakin ? 'auto' : 'smooth' });
    },
  };
}

// ---- src/site/dugum-yazisi.ts
// Ağaçtaki düğümlerin yazısı ve senedin uyarıları. Hadis ekranı ile uzman denetimi sayfası aynısını kullanır:
// denetleyen, sitede ne görünüyorsa onu görmelidir. Yalnız iki işaret denetim sayfasında yoktur: Mizzî ile
// doğrulanamayan isimler ve elle yazılan senedler. Denetleyen hepsine aynı dikkatle baksın diye konmadı.

/** Belirlenememiş ismin kaydı */
const kimlikKaydi = (C       , d       )              => { const y = d.yerler.find((x) => x.i >= 0) ; return C.senedler[y.r].kimlikler[y.i]; };

/**
 * Ağaç rivayetleri birleştirir: kişi, geçtiği rivayetlerin hepsinde Mizzî ile doğrulandıysa doğrulanmış sayılır.
 * Senedde değil yalnız olayın içinde anılanı Mizzî zaten yazıyor; onun kaydı yoktur, null döner.
 */
function dugumDurumu(C       , d       )                                   {
  const l = d.tur === 'ravi' ? d.yerler.filter((y) => y.i >= 0).map((y) => C.senedler[y.r].kimlikler[y.i].durum) : [];
  return !l.length ? null : l.every((x) => x === 'dogrulandi') ? 'dogrulandi' : 'destekli';
}

const dugumYazisi =(C       , ozet                           )                      => (d) => {
  if (d.tur === 'peygamber') return { ust: 'رسول الله ﷺ', alt: 'Hz. Peygamber' };
  if (d.tur === 'muslim') return { ust: 'مسلم بن الحجاج', alt: 'Müslim b. Haccâc', not: 'kitabın müellifi' };
  if (d.tur === 'yazilmamis') return { ust: '؟', not: 'metinde yazılı değil' };
  if (d.tur === 'gonderme') return { ust: d.soz, not: 'öncekinin senediyle' };
  if (d.tur === 'belirsiz') return { ust: d.soz, not: DURUM[kimlikKaydi(C, d).durum].ad.toLocaleLowerCase('tr') };
  // Üstte metindeki yazılış, altta kitaplardaki adının Türkçesi. "أبيه" gibi söz isim değildir, üste yazılmaz.
  const z = ozet(d.id), ilk = d.yerler.map((y) => (y.i >= 0 ? C.senedler[y.r].g.gecisler[y.i] : null)).find((g) => g && !g.akraba);
  const ust = ilk?.soz ?? z[1], ayni = kelimeler(ust).join(' ') === kelimeler(z[1]).join(' ');
  return { ust, anilis: ayriYazilis(z, ust), alt: z[8], altAr: z[8] || ayni ? undefined : z[1], not: SAHABI_ADI[z[4]] || undefined, tam: z[2] };
};

/** cizildi: ağaçta bu rivayetin en az bir kolu var. hadis: bir rivayetin numarası nasıl yazılsın? */
function uyarilar(r              , cizildi         , hadis                      )                     {
  const s = r.sened, l                    = [];
  if (s.sorunlar.length) l.push(el('span', {}, 'Bu sened kesin olarak çözülemedi; ağaçtaki dalları eksik veya yanlış olabilir. Takılan yer: ', ar(s.sorunlar.map((y) => y.soz.replace(/ \(.*$/, '')).join(' ؛ '))));
  if (r.cokOkuyus) l.push('Bu senedde kolların nerede birleştiği birden çok türlü anlaşılabiliyor (“hepsi filandan” sözünün kaç kolu topladığı açık değil). Ağaçta bir okuyuş çizildi.');
  if (s.ilave) l.push("Bu sened Müslim'in değil; Sahîh'i ondan nakledenlerin ilavesi. Bu yüzden ağaca çizilmedi.");
  else if (!cizildi) l.push('Bu rivayetin senedi ağaca çizilemedi.');
  if (s.onceki) l.push(el('span', {}, 'Senedin başı önceki rivayette: ', s.onceki.map((y, i) => [i ? ', ' : '', hadis(y.id)]), '. Ağaçta o baş da çizildi.'));
  if (Object.values(s.bitisler).some((b) => b.tur === 'gonderme')) l.push('Bu sened, devamı için önceki rivayetin senedine gönderiyor (“bu isnadla”).');
  return l.length ? el('div', { sinif: 'uyari' }, l.map((y) => el('p', {}, y))) : null;
}

// ---- src/site/hadis.ts
// Hadis ekranı: aynı numaradaki rivayetlerin ağacı, metinleri ve seçilen râvînin kartı.

async function hadisEkrani(o       , adres        )                                                                                             {
  const [noSoz, altNo] = adres.split('.'), no = +noSoz;
  if (!o.numaralar.includes(no)) {
    const once = Math.max(...o.numaralar.filter((x) => x < no)), sonra = Math.min(...o.numaralar.filter((x) => x > no));
    if (!isFinite(once) || !isFinite(sonra)) return null;
    return { baslik: `${no}. hadis`, ac() {}, kapat() {}, icerik: el('div', {}, el('h1', {}, `${no}. hadis yok`), el('p', {}, `Kitabın numaralaması bu sayıyı atlıyor; kullandığımız metinde de iki kontrol kopyasında da böyle. Komşuları: `, bagla(`#/hadis/${once}`, `${once}. hadis`), ' ve ', bagla(`#/hadis/${sonra}`, `${sonra}. hadis`), '.')) };
  }
  const { rivayetler: R, baglar, bul } = await hadisAl(no);
  const sahabi = (id        ) => ozetAl(o, id)[4] === 1;
  const C = cizgeKur(R, bul, sahabi);
  const kitap = o.kitaplar[R[0].yer[0]], bab = kitap.bablar[R[0].yer[1]];
  const cizilen = R.filter((_, r) => C.yollar.some((y) => y.r === r)).length;
  const renkli = R.length <= 4;
  let secili        = altNo && R.some((r) => r.id === adres) && R.length > 1 ? { tur: 'kol', r: R.findIndex((r) => r.id === adres) } : null;

  const adi = (d       )         => {
    if (d.tur === 'ravi') return isimYaz(ozetAl(o, d.id));
    const iki = (tr        , asli        ) => [el('span', {}, tr), ar(asli, 'aslen')];
    return d.tur === 'peygamber' ? iki('Hz. Peygamber', 'رسول الله ﷺ') : d.tur === 'muslim' ? iki('Müslim b. Haccâc', 'مسلم بن الحجاج') : [ar(d.soz)];
  };
  const isaretli = (d       ) => dugumDurumu(C, d) === 'destekli';
  const agac = agacKur({ cizge: C, renkli, sec, yazi: dugumYazisi(C, (id) => ozetAl(o, id)), dogrulanamadi: isaretli });

  // ------------------------------------------------------------- rivayetler
  const isimler                                      = [];
  const metinler = el('section', { sinif: 'metinler', 'aria-label': 'Rivayetlerin metni' }, R.map((r, x) => rivayetYaz(r, x)));

  function rivayetYaz(r              , x        ) {
    const { g, kimlikler } = C.senedler[x];
    // Ağaç rivayetleri birleştirir, metin birleştirmez: burada işaret yalnız doğrulanamayan yerin kendisindedir
    const parca                                                                = [];
    g.gecisler.forEach((s, i) => { if (s.bas >= 0) parca.push({ bas: s.bas, son: s.son, dugum: [...C.dugumler.values()].find((d) => d.yerler.some((y) => y.r === x && y.i === i)) .id, sinif: kimlikler[i].durum === 'destekli' ? 'dogrulanamadi' : undefined }); });
    for (const d of r.devam ?? []) for (const z of d.zincir) parca.push({ bas: z.bas, son: z.son, dugum: z.ravi, sinif: 'devam' });
    parca.sort((a, b) => a.bas - b.bas);
    const p = el('p', { lang: 'ar', dir: 'rtl' });
    let yer = 0;
    for (const y of parca) {
      if (y.bas < yer) continue;
      p.append(r.metin.slice(yer, y.bas));
      const b = el('button', { type: 'button', sinif: y.sinif, title: y.sinif === 'dogrulanamadi' ? DURUM.destekli.ad : undefined, tikla: () => sec({ tur: 'dugum', id: y.dugum }) }, r.metin.slice(y.bas, y.son));
      isimler.push({ e: b, dugum: y.dugum });
      p.append(b);
      yer = y.son;
    }
    // Uzun metnin sonu katlanır; bütün isimler hep görünür
    let kes = r.metin.length - yer > 520 ? r.metin.indexOf(' ', yer + 380) : -1;
    if (kes < 0) kes = r.metin.length;
    p.append(r.metin.slice(yer, kes));
    if (kes < r.metin.length) {
      const d = el('button', { type: 'button', sinif: 'devami', lang: 'tr', dir: 'ltr', tikla: () => d.replaceWith(r.metin.slice(kes)) }, 'metnin devamı');
      p.append(' ', d);
    }
    return el('article', { id: `r${r.id}`, 'data-r': x },
      el('h3', {}, renkli && R.length > 1 && el('i', { style: `background:var(--kol${x})` }), bagla(`#/hadis/${r.id}`, r.id.replace('.', '/')), el('small', {}, `${r.cilt}. cilt, s. ${r.sayfa}`),
        r.yer[0] !== R[0].yer[0] && el('a', { sinif: 'baska-yer', lang: 'ar', href: `#/kitap/${r.yer[0]}/${r.yer[1]}`, title: 'Bu rivayet kitabın başka bir yerinde, aynı numarayla' }, o.kitaplar[r.yer[0]].ad)),
      p, uyarilar(r, C.yollar.some((y) => y.r === x), hadisBagi), elleUyarisi(r), notlar(r, x), el('p', { sinif: 'bildir' }, bagla(bildirYolu(r.id), 'Hata bildirin')));
  }

  /** Kuralların okuyamadığı, elle yazılan yer. Kapalı notların içinde kalmaz, metnin altında durur. */
  function elleUyarisi(r              ) {
    if (!r.elle) return null;
    return el('div', { sinif: 'uyari' }, el('p', {}, 'Bu senedin bir kısmını program okuyamadı. Yapay zekâ (Claude) metne bakarak elle yazdı; hadis bilen biri denetlemedi.'),
      // Açıklamadaki tırnak içi sözler metinden alıntıdır, Arapça yazılır
      r.elle.map((e) => el('p', {}, 'Açıklaması: ', e.sebep.split(/"([^"]*)"/).map((s, i) => (i % 2 ? ['“', /[\u0621-\u064a]/.test(s) ? ar(s) : s, '”'] : s)), '.', e.tuhfe && [' Bu okuyuşu destekleyen yer: ', tuhfeBagi(e.tuhfe), '.'])));
  }

  function notlar(r              , x        ) {
    const l         = [];
    const not = (...ic                            ) => l.push(el('li', {}, ic));
    if (r.devam) for (const d of r.devam) not('Son râvî, hadisi kimden aldığını olayın içinde söylüyor: ', ar(d.zincir.map((z) => z.soz).join(' ← ')), ". Mizzî de aynı senedi bu kişiyle yazıyor (", tuhfeBagi(d.madde), ').');
    if (r.sened.gecisler.some((g) => g.ic)) not('Metnin ortasında ikinci bir sened başlıyor; ağaçta o da çizildi.');
    for (const n of r.notlar ?? []) not(n.not + (n.tuhfe ? ' (' : ''), n.tuhfe && tuhfeBagi(n.tuhfe), n.tuhfe && ')');
    C.senedler[x].kimlikler.forEach((k, i) => { if (k.not && i >= C.senedler[x].g.gelen) not(ar(C.senedler[x].g.gecisler[i].soz), ': ' + k.not); });
    if (r.numaraNotu) not('Numara: ' + r.numaraNotu);
    for (const n of r.nusha ?? []) not(`${kopyaAdi(n.kopya)} burada farklı: `, ar(`${n.once} [${n.diger || '—'}] ${n.sonra}`), ' — bizim metnimizde: ', ar(n.ana || '—'));
    return l.length ? el('details', {}, el('summary', {}, `Notlar (${l.length})`), el('ul', {}, l)) : null;
  }

  function tuhfeBagi(madde        ) {
    const b = el('button', { type: 'button', sinif: 'bag-dugme', tikla: async () => {
      b.setAttribute('disabled', '');
      const m = (await yukle              (tuhfeParcasi(madde)))[madde];
      b.after(alinti(m.metin, kunye({ kitap: 'tuhfe', madde, cilt: m.cilt, sayfa: m.sayfa })));
    } }, `Tuhfetü'l-Eşrâf no. ${madde}`);
    return b;
  }

  // ------------------------------------------------------------------- kart
  const kart = el('section', { sinif: 'kart bos', 'aria-live': 'polite', 'aria-label': 'Seçilen râvî' });
  let kartSira = 0;
  async function kartYaz() {
    const sira = ++kartSira, s = secili;
    kart.classList.toggle('bos', !s || s.tur === 'kol');
    document.body.classList.toggle('kart-acik', !!s && s.tur !== 'kol');
    if (!s || s.tur === 'kol') return void kart.replaceChildren(el('p', {}, 'Ağaçta veya metinde bir râvîye dokunun: kim olduğu, kaynakları ve neden o kişi olduğu burada açılır. Bir dala dokunursanız o bağın delili açılır.'));
    const kapat = el('button', { type: 'button', sinif: 'kapat', 'aria-label': 'Kapat', tikla: () => sec(null) }, '×');
    const ic = s.tur === 'dugum' ? await dugumKarti(C.dugumler.get(s.id) ) : bagKarti(s.id);
    if (sira !== kartSira) return;
    const kisi = s.tur === 'dugum' && C.dugumler.get(s.id) .tur === 'ravi' ? s.id : undefined;
    kart.replaceChildren(kapat, ...ic, el('p', { sinif: 'bildir' }, bagla(bildirYolu(String(no), kisi), 'Burada yanlış mı var? Bildirin')));
    kart.scrollTop = 0;
  }

  const satir = (l               , id        , bagId        ) => {
    const d = C.dugumler.get(id) ;
    return el('li', {}, el('button', { type: 'button', sinif: 'isim', tikla: () => sec({ tur: 'dugum', id }) }, adi(d)), l && ar(l, 'l'), el('button', { type: 'button', sinif: 'bag-dugme', tikla: () => sec({ tur: 'bag', id: bagId }) }, 'delili'));
  };
  const komsular = (id        ) => {
    const h = C.baglar.filter((b) => b.talebe === id && b.hoca !== 'gonderme'), t = C.baglar.filter((b) => b.hoca === id);
    const lafiz = (b                    ) => [...new Set(b.kollar.map((k) => k.lafiz).filter(Boolean))].join('، ') || null;
    return [
      h.length ? [el('h3', {}, 'Bu hadisi kimden alıyor?'), el('ul', { sinif: 'komsu' }, h.map((b) => satir(lafiz(b), b.hoca, bagAdi(b))))] : [],
      t.length ? [el('h3', {}, 'Ondan kim naklediyor?'), el('ul', { sinif: 'komsu' }, t.map((b) => satir(lafiz(b), b.talebe, bagAdi(b))))] : [],
    ].flat()          ;
  };

  async function dugumKarti(d       )                  {
    if (d.tur === 'peygamber') return [el('h2', {}, 'Hz. Peygamber'), ar('رسول الله ﷺ', 'tamad', 'p'), el('p', {}, 'Bu ağaçtaki dalların kökü.'), ...komsular(d.id)];
    if (d.tur === 'muslim') return [el('h2', {}, 'Müslim b. Haccâc'), ar('مسلم بن الحجاج', 'tamad', 'p'), el('p', {}, "Sahîh'in müellifi. Aşağıdakiler bu hadisi kendisinden aldığı hocaları."), ...komsular(d.id)];
    if (d.tur === 'yazilmamis') return [ar('؟', '', 'h2'), el('p', {}, 'Metin, bu parçanın kimden nakledildiğini söylemiyor. Tahmin yürütülmedi.'), ...komsular(d.id)];
    if (d.tur === 'gonderme') return [ar(d.soz, '', 'h2'), el('p', {}, 'Metin burada, senedin kalanı için önceki rivayetin senedine gönderiyor.'), ...komsular(d.id)];
    if (d.tur === 'belirsiz') return belirsizKarti(d);
    const k = (await raviAl(o, d.id)) ;
    return [
      ...isimBasligi(ozetAl(o, d.id), 'h2'),
      el('p', { sinif: 'rozetler' }, k.sahabi && el('span', { sinif: 'rozet', title: `${k.sahabi.soz} (${kunye(k.sahabi)})` }, SAHABI_ADI[k.sahabi.durum]), bagla(`#/ravi/${k.id}`, `Bütün bilgileri ve ${k.rivayetler.length} rivayeti`)),
      bilgiler(k),
      ...nedenBuKisi(d),
      ...komsular(d.id),
    ].filter(Boolean)          ;
  }

  /** "Neden bu kişi?": metindeki yazılış, kimliğin dayanağı ve Mizzî'nin aynı yerde yazdığı. */
  function nedenBuKisi(d       )         {
    const gorulen = new Set        (), l         = [];
    for (const y of d.yerler) {
      const id = R[y.r].id.replace('.', '/');
      if (y.i < 0) { l.push(el('li', {}, el('b', {}, id), ' Senedde değil, anlatılan olayın içinde anılıyor; Mizzî de senedi onunla yazıyor.')); continue; }
      const k = C.senedler[y.r].kimlikler[y.i], g = C.senedler[y.r].g.gecisler[y.i];
      if (!k.ravi) continue;
      const an = [g.soz, g.aciklama, k.dayanak, k.tuhfe?.madde].join('|');
      if (gorulen.has(an)) continue;
      gorulen.add(an);
      l.push(el('li', {},
        el('b', {}, id), ' Metinde ', ar(g.soz + (g.aciklama ? ` (${g.aciklama})` : '')), '. ', dayanakSozu(k), ' ',
        k.tuhfe ? [`Mizzî aynı yerde şöyle yazıyor: `, ar(k.tuhfe.ad), ' (', tuhfeBagi(k.tuhfe.madde), ').'] : el('span', { sinif: 'soluk' }, DURUM.destekli.aciklama)));
    }
    if (!l.length) return [];
    const durum = dugumDurumu(C, d);
    return [el('h3', {}, 'Neden bu kişi?', durum && el('span', { sinif: `rozet ${durum}`, title: DURUM[durum].aciklama }, DURUM[durum].ad)), el('ul', { sinif: 'neden' }, l.slice(0, 4)), l.length > 4 && el('details', {}, el('summary', {}, `${l.length - 4} yer daha`), el('ul', { sinif: 'neden' }, l.slice(4)))].filter(Boolean)          ;
  }

  function belirsizKarti(d       )         {
    const k = kimlikKaydi(C, d), y = d.yerler.find((x) => x.i >= 0) , g = C.senedler[y.r].g.gecisler[y.i];
    return [
      ar(d.soz, '', 'h2'), el('p', { sinif: 'rozetler' }, el('span', { sinif: 'rozet destekli' }, DURUM[k.durum].ad)),
      el('p', {}, DURUM[k.durum].aciklama, ' ', g.disarida ? g.disarida + '.' : ''), k.not && el('p', {}, k.not),
      ...(k.adaylar?.length ? [el('h3', {}, 'Adaylar'), el('ul', { sinif: 'komsu' }, k.adaylar.map((a) => el('li', {}, raviBagi(ozetAl(o, a)))))] : []),
      ...komsular(d.id),
    ].filter(Boolean)          ;
  }

  function bagKarti(an        )         {
    const b = C.baglar.find((x) => bagAdi(x) === an) , t = C.dugumler.get(b.talebe) , h = C.dugumler.get(b.hoca) ;
    const dugme = (d       ) => el('button', { type: 'button', sinif: 'isim', tikla: () => sec({ tur: 'dugum', id: d.id }) }, adi(d));
    const D = baglar[an], turler = new Set(b.kollar.map((k) => k.tur));
    return [
      el('h2', { sinif: 'bagbaslik' }, dugme(t), el('span', { sinif: 'ara-soz' }, 'bu hadisi ondan alıyor:'), dugme(h)),
      el('ul', { sinif: 'neden' }, b.kollar.map((k) => el('li', {}, el('b', {}, R[k.r].id.replace('.', '/')), ' ', k.lafiz ? ['Metindeki söz: ', ar(k.lafiz)] : k.tur === 'devam' ? 'Son râvî bu kişiyi, anlattığı olayın içinde anıyor.' : k.tur === 'olay' ? 'Sened sahâbîde bitiyor; devamındaki metinde Hz. Peygamber geçiyor.' : k.tur === 'gonderme' ? 'Metin önceki senede gönderiyor.' : h.id === PEYGAMBER ? "Sened Hz. Peygamber'e ulaşıyor." : 'Metin bu kişi için ayrı bir söz kullanmıyor.'))),
      ...(t.tur === 'belirsiz' || h.tur === 'belirsiz' || h.id === PEYGAMBER || turler.has('gonderme') || t.tur === 'yazilmamis' ? [] : [
        el('h3', {}, 'Râvî kitaplarında'), D?.yakinlik && el('p', {}, 'Kitap yakınlığı da yazıyor: ', ar(D.yakinlik)), deliller(D?.deliller ?? [])]),
    ].filter(Boolean)          ;
  }

  // ------------------------------------------------------------------ seçim
  function sec(s       ) {
    const ayni = secili && s && JSON.stringify(secili) === JSON.stringify(s);
    secili = ayni ? null : s;
    boyaHepsi();
    void kartYaz();
    if (secili?.tur === 'dugum') agac.goster(secili.id);
    if (secili?.tur === 'kol') document.getElementById(`r${R[secili.r].id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function boyaHepsi() {
    agac.boya(secili);
    for (const { e, dugum } of isimler) e.classList.toggle('secili', secili?.tur === 'dugum' && secili.id === dugum);
    cipler.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.r === undefined ? !secili : secili?.tur === 'kol' && secili.r === +b.dataset.r)));
    const basili = cipler.querySelector             ('[aria-pressed="true"]');
    if (basili) cipler.scrollLeft = basili.offsetLeft - cipler.offsetLeft - cipler.clientWidth / 2;
    metinler.querySelectorAll('article').forEach((a) => a.classList.toggle('secili', R.length > 1 && secili?.tur === 'kol' && secili.r === +a.dataset.r ));
  }

  // ---------------------------------------------------------------- iskelet
  const cipler = el('div', { sinif: 'cipler', role: 'group', 'aria-label': 'Rivayetler' }, R.length > 1 && [
    el('button', { type: 'button', 'aria-pressed': 'true', tikla: () => sec(null) }, 'Hepsi'),
    R.map((r, x) => el('button', { type: 'button', 'aria-pressed': 'false', 'data-r': x, tikla: () => sec({ tur: 'kol', r: x }) }, renkli && el('i', { style: `background:var(--kol${x})` }), R.length > 6 ? el('span', { 'aria-label': r.id.replace('.', '/') }, r.id.split('.')[1]) : r.id.replace('.', '/')))]);
  const yonDugme = el('button', { type: 'button', tikla: () => { agac.cevir(); yonYaz(); } });
  const yonYaz = () => { yonDugme.textContent = agac.yon() === 'dik' ? 'Yana yatır' : 'Dik göster'; };
  const araclar = el('div', { sinif: 'araclar' },
    el('button', { type: 'button', 'aria-label': 'Küçült', tikla: () => agac.olcekle(1 / 1.25) }, '−'), el('button', { type: 'button', 'aria-label': 'Büyüt', tikla: () => agac.olcekle(1.25) }, '+'),
    el('button', { type: 'button', tikla: () => agac.olcekle(0) }, 'Sığdır'), yonDugme);
  const turler = new Set(C.baglar.flatMap((b) => b.kollar.map((k) => k.tur)));
  const elYazisi = R.filter((r) => r.elle);
  const gosterge = el('ul', { sinif: 'gosterge' },
    [...C.dugumler.values()].some(isaretli) && el('li', {}, el('i', { sinif: 'dogrulanamadi' }), el('span', {}, "Kesik çizgili isim: kim olduğu râvî kitaplarından bulundu, Mizzî'nin kitabıyla doğrulanamadı. ", bagla('#/yontem', 'Ne demek?'))),
    elYazisi.length > 0 && el('li', {}, el('span', {}, 'Senedinin bir kısmı elle yazılan rivayet: ', elYazisi.map((r, i) => [i > 0 && ', ', hadisBagi(r.id)]))),
    turler.has('devam') && el('li', {}, el('i', { sinif: 'devam' }), 'Son râvî bu kişiyi olayın içinde anıyor, Mizzî de senedi onunla yazıyor'),
    turler.has('olay') && el('li', {}, el('i', { sinif: 'olay' }), 'Sened sahâbîde bitiyor; devamındaki metinde Hz. Peygamber geçiyor'),
    !renkli && el('li', {}, 'Kalın dal: birden çok rivayet oradan geçiyor'));
  const s = o.numaralar.indexOf(no), once = o.numaralar[s - 1], sonra = o.numaralar[s + 1];
  const duzen = el('div', { sinif: 'duzen' },
    el('div', { sinif: 'agac-alani' }, el('div', { sinif: 'ust-cubuk' }, cipler, cizilen > 0 && araclar), cizilen > 0 && agac.kutu, gosterge.children.length > 0 && gosterge),
    el('aside', {}, kart, metinler));
  const icerik = el('div', { sinif: 'hadis' },
    el('nav', { sinif: 'yol', 'aria-label': 'Yeriniz' }, bagla('#/', 'Kitaplar'), ' › ', el('a', { href: `#/kitap/${R[0].yer[0]}`, lang: 'ar' }, kitap.ad)),
    el('header', { sinif: 'baslik' }, el('h1', {}, `${no}. hadis`), el('nav', { 'aria-label': 'Komşu hadisler' }, once !== undefined && bagla(`#/hadis/${once}`, `‹ ${once}`), sonra !== undefined && bagla(`#/hadis/${sonra}`, `${sonra} ›`))),
    bab.ad && el('a', { sinif: 'bab', lang: 'ar', dir: 'rtl', href: `#/kitap/${R[0].yer[0]}/${R[0].yer[1]}` }, bab.ad),
    el('p', { sinif: 'soluk' }, `${R.length === 1 ? 'Bir rivayet' : `${R.length} rivayet`}. ${cizilen ? "Kök Hz. Peygamber'dir; dallar, hadisi nakledenlerden geçip Müslim'e ulaşır." : ''}`),
    duzen);

  let gen = 0;
  const yenile = () => { if (innerWidth !== gen) { gen = innerWidth; agac.ciz(); } };
  return {
    baslik: `${no}. hadis`, icerik,
    ac: () => {
      if (cizilen) { agac.ciz(); gen = innerWidth; duzen.classList.toggle('genis', agac.genis()); if (agac.genis()) agac.ciz(); yonYaz(); addEventListener('resize', yenile); }
      boyaHepsi();
      void kartYaz();
      if (secili?.tur === 'kol') document.getElementById(`r${adres}`)?.scrollIntoView({ block: 'center' });
    },
    kapat: () => { removeEventListener('resize', yenile); document.body.classList.remove('kart-acik'); },
  };
}

// ---- src/site/ravi.ts
// Râvînin kendi sayfası: kaynaklardaki maddeleri, Müslim'deki hocaları, talebeleri ve rivayetleri.

const RAVI_DURUMU                         = { kitap: "Râvî kitapları onu Müslim'in râvîsi olarak yazıyor.", mukaddime: 'Kitaplar onu yalnız mukaddimenin râvîsi olarak yazıyor.', ihtilafli: "Kaynaklar burada ayrılıyor: bir kitap onu Müslim'in râvîsi sayıyor, öbürü saymıyor." };

async function raviEkrani(o       , id        ) {
  const k = await raviAl(o, id);
  if (!k) return null;
  const ilk = 12, z = ozetAl(o, id);
  const bagListesi = (ad        , l            , bos        ) => {
    const satir = (b          ) => el('li', {}, el('details', {},
      el('summary', {}, b.id === 'muslim' ? [el('span', {}, 'Müslim b. Haccâc'), ar('مسلم بن الحجاج', 'aslen')] : isimYaz(ozetAl(o, b.id)), el('small', {}, `${b.yerler.length} rivayet`), !b.deliller.length && el('small', { sinif: 'uyar' }, 'listelerde yok')),
      b.id !== 'muslim' && el('p', {}, el('a', { href: `#/ravi/${b.id}`, lang: 'ar', dir: 'rtl' }, ozetAl(o, b.id)[2])), b.yakinlik && el('p', {}, 'Yakınlığı: ', ar(b.yakinlik)),
      deliller(b.deliller), yerler(b.yerler)));
    const kalan = l.slice(ilk);
    return el('section', {}, el('h2', {}, ad, el('small', {}, String(l.length))), l.length ? el('ul', { sinif: 'baglar' }, l.slice(0, ilk).map(satir)) : el('p', { sinif: 'yok' }, bos),
      kalan.length > 0 && el('details', { sinif: 'kalan' }, el('summary', {}, `${kalan.length} kişi daha`), el('ul', { sinif: 'baglar' }, kalan.map(satir))));
  };
  const yerler = (l          ) => el('p', { sinif: 'yerler' }, l.slice(0, 40).map((i) => hadisBagi(i)), l.length > 40 && el('details', {}, el('summary', {}, `${l.length - 40} rivayet daha`), l.slice(40).map((i) => hadisBagi(i))));

  const tamListe = k.listeler.map((l) => el('details', {}, el('summary', {}, `${kunye(l)}: ${l.hocalar.length} hoca, ${l.talebeler.length} talebe`),
    (['hocalar', 'talebeler']         ).map((t) => l[t].length > 0 && el('div', {}, el('h4', {}, t === 'hocalar' ? 'Hocaları' : 'Talebeleri'),
      el('p', { lang: 'ar', dir: 'rtl', sinif: 'liste' }, l[t].map((x) => x.soz + (x.rumuz ? ` (${x.rumuz})` : x.yer ? ` [${x.yer}]` : '')).join('، '))))));

  const icerik = el('div', { sinif: 'ravi' },
    el('nav', { sinif: 'yol', 'aria-label': 'Yeriniz' }, bagla('#/ara', 'Râvîler')),
    isimBasligi(z, 'h1'),
    el('p', { sinif: 'rozetler' }, k.sahabi && el('span', { sinif: 'rozet' }, SAHABI_ADI[k.sahabi.durum]), el('span', { sinif: 'soluk' }, `Sahîh-i Müslim'de ${k.rivayetler.length} rivayetin senedinde`), k.hocalar.length + k.talebeler.length > 0 && bagla(`#/ag/${k.id}`, 'Ağdaki yeri')),
    k.yazilislar.length > 0 && el('p', {}, 'Metindeki yazılışları: ', k.yazilislar.slice(0, 10).map(([s, n, tr], i) => [i ? ' · ' : '', el('span', { sinif: 'yazilis' }, tr && tr + ' ', ar(s), ` (${n})`)]), k.yazilislar.length > 10 && ` ve ${k.yazilislar.length - 10} yazılış daha`),
    el('section', {}, el('h2', {}, 'Kaynaklar ne diyor?'), bilgiler(k), k.sahabi && alinti(k.sahabi.soz, kunye(k.sahabi), `Neden “${SAHABI_ADI[k.sahabi.durum]}”?`), maddeleri(k),
      el('details', {}, el('summary', {}, 'İsmin okunuşu nereden?'), el('p', { sinif: 'soluk' }, 'Okunuşlar henüz bir uzman tarafından denetlenmedi. ', bagla('#/yontem', 'Nasıl çıkarıldı?')), okunusDelilleri(k.okunus))),
    el('div', { sinif: 'ikili' }, bagListesi("Müslim'deki hocaları", k.hocalar, "Müslim'deki senedlerde kimden aldığı yazılı değil."), bagListesi("Müslim'deki talebeleri", k.talebeler, "Müslim'deki senedlerde ondan nakleden yok.")),
    tamListe.length > 0 && el('section', {}, el('h2', {}, 'Kitaplardaki bütün hoca ve talebeleri'), el('p', { sinif: 'soluk' }, "Yalnız Müslim'deki değil, kitapların saydığı herkes. Ayraç içindeki harfler, bağın hangi kitapta geçtiğini gösteren rumuzlardır (م Müslim)."), tamListe),
    k.rivayetler.length > 0 && rivayetleri(o, k),
    el('p', { sinif: 'bildir' }, bagla(bildirYolu(null, id), 'Bu râvîde yanlış mı var? Bildirin')));
  return { baslik: z[8] || k.kisa, icerik, ac: () => {}, kapat: () => {} };
}

function maddeleri(k           ) {
  return el('details', {}, el('summary', {}, 'Maddelerin metni'),
    k.takrib && alinti(k.takrib.metin, kunye({ kitap: 'takrib', cilt: 1, ...k.takrib })),
    k.tehzib && alinti(k.tehzib.ad, kunye({ kitap: 'tehzib', ...k.tehzib }), 'Mizzî maddenin başında adını şöyle yazıyor:'),
    k.mencuye.map((m) => alinti(m.metin, kunye({ kitap: 'mencuye', ...m }))),
    el('h4', {}, "Müslim'in râvîsi olduğunun delili"), RAVI_DURUMU[k.durum] && el('p', {}, RAVI_DURUMU[k.durum]), k.muslimDelilleri.map((d) => alinti(d.soz, kunye(d))));
}

function rivayetleri(o       , k           ) {
  const kitapNo = new Map                ();
  o.kitaplar.forEach((x, i) => x.bablar.forEach((b) => b.rivayetler.forEach((r) => kitapNo.set(r, i))));
  const g = [...Map.groupBy(k.rivayetler, (r) => kitapNo.get(r) )];
  return el('section', {}, el('h2', {}, 'Rivayetleri', el('small', {}, String(k.rivayetler.length))),
    g.map(([i, l]) => el('details', { open: k.rivayetler.length <= 40 }, el('summary', {}, ar(o.kitaplar[i].ad), el('small', {}, String(l.length))), el('p', { sinif: 'yerler' }, l.map((r) => hadisBagi(r))))));
}

// ---- src/site/sayfalar.ts
// Ana sayfa, kitap ve bab listeleri, arama ve yöntem sayfası.

const say = (n        ) => n.toLocaleString('tr');
const duz = (baslik        , icerik             ) => ({ baslik, icerik, ac: () => {}, kapat: () => {} });
/** Baskıda bazı hadisler ileride eski numarasıyla tekrar geçer; aralığın sonu en büyük numaradır. */
const aralik = (l          ) => { const n = l.map((i) => parseInt(i, 10)), b = n.reduce((x, y) => Math.max(x, y)); return n[0] === b ? String(b) : `${n[0]}–${b}`; };

async function anaSayfa(o       ) {
  const z = await yukle           ('ozet');
  return duz('', el('div', { sinif: 'ana' },
    el('h1', {}, "Sahîh-i Müslim'in senedleri"),
    el('p', { sinif: 'giris' }, `Her hadisi Hz. Peygamber'den Müslim'e kimlerin naklettiğini ağaç olarak gösterir. ${say(z.rivayet)} rivayet, ${say(z.ravi)} râvî. Bir isme dokununca kim olduğu ve hangi kaynağa dayandığı açılır.`),
    el('p', {}, 'Bir örnekle başlayın: ', bagla('#/hadis/49', '49. hadis'), ' (iki rivayet), ', bagla('#/hadis/1', '1. hadis'), ' veya ', bagla('#/hadis/1211', '1211. hadis'), ' (kitabın en geniş ağacı).'),
    el('h2', {}, 'Kitaplar'),
    el('ul', { sinif: 'kitaplar' }, o.kitaplar.map((k, i) => el('li', {}, el('a', { href: `#/kitap/${i}` }, ar(k.ad), el('small', {}, `hadis ${aralik(k.bablar.flatMap((b) => b.rivayetler))}`)))))));
}

function kitapEkrani(o       , no        , babNo         ) {
  const k = o.kitaplar[+no];
  if (!k) return null;
  const s = duz(k.ad, el('div', { sinif: 'kitap' },
    el('nav', { sinif: 'yol', 'aria-label': 'Yeriniz' }, bagla('#/', 'Kitaplar')),
    ar(k.ad, '', 'h1'),
    el('ol', { sinif: 'bablar' }, k.bablar.map((b, i) => {
      const g = [...Map.groupBy(b.rivayetler, (r) => parseInt(r, 10))];
      return el('li', { id: `bab${i}`, sinif: babNo === String(i) ? 'secili' : undefined }, b.ad ? ar(b.ad, '', 'h2') : el('p', { sinif: 'yok' }, 'Kaynakta bab başlığı yok'), el('p', { sinif: 'yerler' }, g.map(([n, l]) => el('a', { href: `#/hadis/${n}` }, String(n), l.length > 1 && el('small', {}, `${l.length} rivayet`)))));
    }))));
  s.ac = () => { if (babNo) document.getElementById(`bab${babNo}`)?.scrollIntoView({ block: 'center' }); };
  return s;
}

// ------------------------------------------------------------------- arama
let sadeMetin                                                                              ;
const metinAl = () => (sadeMetin ??= yukle                    ('metin').then((m) => ({ asil: new Map(m), sade: m.map(([i, t])                   => [i, kelimeler(t).join(' ')]) })).catch((h) => { sadeMetin = undefined; throw h; }));

function aramaEkrani(o       , ilkSorgu        ) {
  const dizin = raviDizini(o.raviler), sonuc = el('div', { 'aria-live': 'polite' });
  let sira = 0;
  const raviSatiri = ({ ozet: z }            ) => el('li', {}, raviBagi(z), el('small', {}, z[4] ? SAHABI_ADI[z[4]] + ', ' : '', `${say(z[6])} rivayet`));
  const liste = (l              , ilk        ) => [el('ul', { sinif: 'sonuclar' }, l.slice(0, ilk).map(raviSatiri)), l.length > ilk && el('details', {}, el('summary', {}, `${say(l.length - ilk)} râvî daha`), el('ul', { sinif: 'sonuclar' }, l.slice(ilk, ilk + 300).map(raviSatiri)))];

  async function ara(q        ) {
    const s = ++sira;
    q = q.trim();
    if (!q) {
      const l = [...o.raviler].sort((a, b) => b[6] - a[6]).slice(0, 60).map((ozet) => ({ ozet, puan: 0 }));
      return void sonuc.replaceChildren(el('h2', {}, 'Senedlerde en çok geçen râvîler'), ...liste(l, 60).filter((x)                   => !!x));
    }
    const m = /^(\d+)(?:[./](\d+))?$/.exec(q);
    if (m) {
      const var_ = o.numaralar.includes(+m[1]);
      return void sonuc.replaceChildren(var_ ? el('p', {}, bagla(`#/hadis/${m[1]}${m[2] ? '.' + m[2] : ''}`, `${m[1]}. hadise git`)) : el('p', {}, `${m[1]} numaralı hadis yok. Numaralar 1 ile ${o.numaralar.reduce((a, b) => Math.max(a, b))} arasında.`));
    }
    const r = raviAra(q, dizin);
    const raviler = el('section', {}, el('h2', {}, 'Râvîler', el('small', {}, say(r.length))), r.length ? liste(r, 20) : el('p', {}, 'Bu yazılışa uyan râvî bulunamadı.'));
    if (!arapcaMi(q)) return void sonuc.replaceChildren(raviler, el('p', { sinif: 'soluk' }, 'Hadis metninde aramak için sözü Arapça yazın.'));
    const bekle = el('p', { sinif: 'soluk' }, 'Metinde aranıyor…');
    sonuc.replaceChildren(raviler, bekle);
    const { asil, sade } = await metinAl();
    if (s !== sira) return;
    const h = metinAra(q, sade), ILK = 30;
    const satir = (id        ) => {
      const t = asil.get(id) , y = metindeYeri(t, q) ?? [0, 0];
      const b = Math.max(0, t.lastIndexOf(' ', Math.max(0, y[0] - 70)) + 1), e = t.indexOf(' ', y[1] + 90);
      return el('li', {}, bagla(`#/hadis/${id}`, id.replace('.', '/')), el('span', { lang: 'ar', dir: 'rtl' }, b ? '… ' : '', t.slice(b, y[0]), el('mark', {}, t.slice(...y)), t.slice(y[1], e < 0 ? undefined : e), e < 0 ? '' : ' …'));
    };
    bekle.replaceWith(el('section', {}, el('h2', {}, 'Hadis metinleri', el('small', {}, say(h.length))), h.length ? el('ul', { sinif: 'metin-sonuclari' }, h.slice(0, ILK).map(satir)) : el('p', {}, 'Bu söz metinlerde bulunamadı.'),
      h.length > ILK && el('details', {}, el('summary', {}, `${say(h.length - ILK)} rivayet daha`), el('p', { sinif: 'yerler' }, h.slice(ILK, ILK + 600).map((i) => bagla(`#/hadis/${i}`, i.replace('.', '/')))))));
  }
  const s = duz(ilkSorgu ? `Arama: ${ilkSorgu}` : 'Râvîler', el('div', { sinif: 'ara' }, el('h1', {}, ilkSorgu ? 'Arama' : 'Râvîler'),
    el('p', { sinif: 'soluk' }, 'Hadis numarası, râvî adı veya Arapça bir söz yazın. İsimleri Türkçe de arayabilirsiniz (Süfyân b. Uyeyne); şapka ve kesme işareti koymanız gerekmez.'), sonuc));
  return { ...s, ac: () => void ara(ilkSorgu), ara };
}

// ------------------------------------------------------------------ yöntem
/** Uzman denetimi: cevaplar gelene kadar oran yazılmaz. */
function denetimBolumu(d                      )         {
  if (!d) return [];
  const yuzde = (x        ) => `%${(x * 100).toLocaleString('tr', { maximumFractionDigits: 1 })}`, s = d.sonuc;
  const yerler = (l          ) => el('p', { sinif: 'yerler' }, l.map(hadisBagi));
  const secim = el('details', {}, el('summary', {}, `Seçilen ${say(d.secilen)} rivayet`), el('p', { sinif: 'soluk' }, 'Seçimi kimse elle yapmadı: rivayet numaraları sabit bir kuralla (SHA-256) karıştırıldı ve ilk sıradakiler alındı. Liste sonradan değiştirilmez.'), yerler(d.rivayetler));
  if (!s) return [el('h2', { id: 'denetim' }, 'Hata oranı'), el('p', {}, `Hata oranı henüz ölçülmedi. Bunun için kitaptaki ${say(d.toplam)} rivayet arasından ${say(d.secilen)} tanesi rastgele seçildi. Hadis bilen biri bunları tek tek kontrol edince sonuç burada yazacak.`), secim];
  const satir = (ad        , n        ) => el('tr', {}, el('th', { scope: 'row' }, ad), el('td', {}, n));
  return [
    el('h2', { id: 'denetim' }, 'Hata oranı'),
    el('p', {}, `${s.denetleyen ?? 'Hadis bilen biri'}, rastgele seçilen ${say(d.secilen)} rivayet${s.bakilan === d.secilen ? 'in hepsine' : `ten ${say(s.bakilan)} tanesine`} baktı. ${s.hatali.length ? `${say(s.hatali.length)} tanesinde hata buldu (${yuzde(s.oran)}). ` : 'Hata bulmadı. '}Kitabın bütününde bu oranın ${yuzde(s.aralik[0])} ile ${yuzde(s.aralik[1])} arasında olması beklenir.`),
    el('div', { sinif: 'tablo' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Denetimin sonucu'), el('th', { scope: 'col' }, 'Sayı'))), el('tbody', {},
      satir('Hatasız rivayet', say(s.hatasiz)),
      satir('Hatalı rivayet: ağacı yanlış veya bir ismi yanlış kişiye bağlı', say(s.hatali.length)),
      satir('Emin olunamayan rivayet (orana katılmadı)', say(s.eminDegil.length)),
      satir('Yanlış kişiye bağlanmış isim', `${say(s.isimYanlis)} / ${say(s.isim)}`),
      s.baskiAyni + s.baskiFarkli.length > 0 && [satir('Senedi basılı kitapla karşılaştırılan rivayet', say(s.baskiAyni + s.baskiFarkli.length)), satir('Bunlardan basılı kitapta farklı olan', say(s.baskiFarkli.length))]))),
    s.hatali.length > 0 && el('details', {}, el('summary', {}, 'Hatalı bulunan rivayetler'), el('p', { sinif: 'soluk' }, 'Oran, denetim sırasındaki hali gösterir; bulunan hatalar sonradan düzeltilmiş olabilir.'), yerler(s.hatali)),
    secim,
  ].filter((x)                   => !!x);
}

async function yontemSayfasi(o       ) {
  const z = await yukle           ('ozet');
  const top = Object.values(z.durum).reduce((a, b) => a + b, 0), yuzde = (n        ) => `%${(n / top * 100).toLocaleString('tr', { maximumFractionDigits: 1 })}`;
  const satir = (d                          ) => el('tr', {}, el('th', { scope: 'row' }, DURUM[d].ad), el('td', {}, say(z.durum[d])), el('td', {}, z.durum[d] < 100 ? '' : yuzde(z.durum[d])), el('td', {}, DURUM[d].aciklama));
  return duz('Kaynaklar ve yöntem', el('div', { sinif: 'yazi' },
    el('h1', {}, 'Kaynaklar ve yöntem'),
    el('p', { sinif: 'uyari' }, z.denetim?.sonuc ? `Hadis bilen biri bu sitenin yalnız rastgele seçilmiş ${say(z.denetim.sonuc.bakilan)} rivayetine baktı. ` : 'Bu site henüz hadis ilmiyle uğraşan biri tarafından denetlenmedi. ', 'Bir bilgiyi kullanmadan önce yanında yazan kaynağa bakın.'),
    el('h2', {}, 'Neyi gösteriyor, neyi göstermiyor?'),
    el('p', {}, "Hadis metinleri ve râvîler hakkındaki bilgiler kitaplardan yazıldığı gibi alındı. İki şey ise kitaplardan bizim çıkardığımız sonuçtur: senedin kollara ayrılması ve “buradaki isim şu kişidir” demek. Yanlış varsa en çok bu ikisinde olur."),
    el('p', {}, "Hadisler hakkında sahih, zayıf gibi bir hüküm vermez; râvîler hakkındaki sözler İbn Hacer'in ve Mizzî'nin kendi sözleridir. Bir bilgi kaynakta yoksa boş bırakılır ve “kaynakta belirtilmemiş” yazılır. "),
    el('p', {}, 'Siteyi, isimleri kişilerle eşleştiren kuralları, okunuşları Türkçe harflere çeviren kuralları ve rivayet notlarındaki Türkçe açıklamaları yapay zekâ (Claude) yazdı. Bunlar kaynak sözü değildir; kaynağın sözü her zaman Arapça aslıyla ve künyesiyle ayrıca gösterilir.'),
    el('h2', {}, 'Kullanılan eserler'),
    el('ul', {}, z.kaynaklar.map((k) => el('li', {}, el('a', { href: k.adres, rel: 'noopener' }, k.eser), `: ${k.gorev}. Lisans: ${k.lisans}.`))),
    el('p', {}, "Metinler OpenITI derlemesinden ve Vikikaynak'tan alındı. Sahîh-i Müslim'in üç dijital nüshası birbiriyle karşılaştırıldı; ayrıldıkları yer ilgili rivayetin notlarında yazar."),
    el('h2', {}, 'Bir isim nasıl kişiye bağlanıyor?'),
    el('ol', {},
      el('li', {}, 'Senedin metni kurallarla okunur: kim, hangi sözle (haddesenâ, ahberanâ, an…), kimden naklediyor.'),
      el('li', {}, "Metindeki yazılışa uyan râvîler, Takrîb, Tehzîb ve İbn Mencûye'nin Müslim râvîsi saydığı kişiler arasından bulunur."),
      el('li', {}, 'Birden çok aday varsa kitaplardaki hoca ve talebe listelerine bakılır: bu kişi, seneddeki hocasından ve talebesiyle birlikte anılıyor mu?'),
      el('li', {}, `Sonuç, ${KITAPLAR.tuhfe.muellif} ${KITAPLAR.tuhfe.ad} kitabında aynı hadis için yazdığı senedle karşılaştırılır.`),
      el('li', {}, 'Kaynaklar yine de tek kişiyi göstermiyorsa isim kesinleşmemiş sayılır ve adaylar yazılır.')),
    el('h2', {}, 'Sonuç'),
    el('div', { sinif: 'tablo' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Senedlerdeki isimler'), el('th', { scope: 'col' }, 'Sayı'), el('th', { scope: 'col' }, 'Oran'), el('th', { scope: 'col' }, 'Anlamı'))),
      el('tbody', {}, (['dogrulandi', 'destekli', 'kesinlesmedi', 'muphem', 'kitapta-yok']         ).map(satir)))),
    el('p', { sinif: 'ustu-acik' }, "Mizzî ile doğrulanamayan isimler ağaçta ve metinde kesik çizgilidir. Bu, yanlış oldukları anlamına gelmez; ikinci bir kitapla karşılaştırılamadıkları anlamına gelir. Aynı numaradaki rivayetler tek ağaçta birleştiği için, bir kişi rivayetlerin birinde bile doğrulanamadıysa ağaçta kesik çizgiyle gösterilir; hangi rivayette olduğu metinden görülür."),
    ...denetimBolumu(z.denetim),
    el('h2', { id: 'okunus' }, 'İsimlerin Türkçe okunuşu'),
    el('p', {}, `Kullandığımız metinlerde hareke yok; aynı harfler birden çok türlü okunabiliyor. Okunuşlar bu yüzden ayrı kaynaklardan çıkarıldı ve henüz bir uzman tarafından denetlenmedi. ${say(z.ravi)} râvînin ${say(z.okunus.tam)} tanesinin kısa adı eksiksiz okundu.`),
    el('div', { sinif: 'tablo' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Okunuşun dayanağı'), el('th', { scope: 'col' }, 'Kelime'))),
      el('tbody', {}, ([
        ['takrib', "İbn Hacer, Takrîb'de o râvînin okunuşunu harf harf tarif ediyor"],
        ['kendi', 'Harekeli Müslim metninde, o râvînin geçtiği senedlerde böyle okunuyor'],
        ['nevevi', "Nevevî'nin Müslim şerhinin başında verdiği kural (el-Minhâc 1/40-41)"],
        ['genel', 'O râvî için ayrı kayıt yok; kelime harekeli metnin bütün senedlerinde yalnız böyle okunuyor'],
        ['elle', 'Yukarıdakiler yetmedi, yapay zekâ (Claude) kaynaklara tek tek baktı; dayandığı söz veya kelime râvînin sayfasında yazıyor'],
        ['yok', 'Kaynak bulunamadı; tahmin yürütülmedi, kelime Türkçe yazılışa alınmadı'],
      ]         ).map(([d, a]) => el('tr', {}, el('th', { scope: 'row' }, a), el('td', {}, say(z.okunus.kelime[d]))))))),
    el('p', {}, 'Harekeli metin yalnız isimleri okumak için kullanıldı; kendisi bu sitede yayınlanmıyor. Her ismin dayanağı râvînin sayfasında, “İsmin okunuşu nereden?” başlığının altında durur.'),
    el('p', {}, `Harekeli metin ${say(z.okunus.farklar.length)} râvîde kaynakların tarifinden ayrılıyor. Hepsinde kaynağın tarifi esas alındı:`),
    el('ul', {}, z.okunus.farklar.map((f) => el('li', {}, raviBagi(ozetAl(o, f.id)), ' Harekeli metinde ', ar(f.metinde), '. ', alinti(f.soz, sozKunyesi(f.yer))))),
    el('p', {}, `Yazıda uzun ünlüler şapkayla gösterilir. Türkçede yerleşmiş isimler harekesine göre değil, alışılmış haliyle yazılır: ${z.okunus.yerlesik.join(', ')}. Bu listeyi yapay zekâ (Claude) hazırladı; okunuşu değiştirmez, yalnız harf seçimidir.`),
    el('h2', {}, 'Bilinen eksikler'),
    el('ul', {},
      el('li', {}, `${say(z.sorunlu.length)} rivayetin senedi kesin çözülemedi. Bunların ağacı eksik olabilir; sayfalarında uyarı var. `, el('details', {}, el('summary', {}, 'Listesi'), el('p', { sinif: 'yerler' }, z.sorunlu.map((i) => bagla(`#/hadis/${i}`, i.replace('.', '/')))))),
      z.ilave.length > 0 && el('li', {}, `${say(z.ilave.length)} sened Müslim'in değil, Sahîh'i ondan nakledenlerin ilavesi; ağaca çizilmedi: `, z.ilave.map((i, x) => [x > 0 && ', ', bagla(`#/hadis/${i}`, i.replace('.', '/'))]), '.'),
      el('li', {}, `${say(z.elle.length)} senedin bir kısmını program okuyamadı; yapay zekâ (Claude) metne bakarak elle yazdı. Bu rivayetlerin metni altında uyarısı ve açıklaması var. `, el('details', {}, el('summary', {}, 'Listesi'), el('p', { sinif: 'yerler' }, z.elle.map(hadisBagi)))),
      el('li', {}, `${say(z.bag)} hoca talebe bağının ${say(z.delilsizBag)} tanesi kitapların listelerinde bulunamadı; yalnız senedin kendisinden biliniyor.`),
      el('li', {}, "Mukaddimenin hadis dışındaki kısmı ve oradaki râvî haberleri ağaca alınmadı.")),
    el('p', {}, 'Bunların dışında bir yanlış görürseniz ', bagla('#/bildir', 'hata bildirin'), '.'),
    el('h2', {}, 'Veriyi indirin'),
    el('ul', {},
      el('li', {}, el('a', { href: 'indir/raviler.csv', download: true }, 'raviler.csv'), ': râvîler, künyeleriyle. Excel ile açılır.'),
      el('li', {}, el('a', { href: 'indir/baglar.csv', download: true }, 'baglar.csv'), ': kim kimden naklediyor, hangi rivayetlerde ve kitaplardaki delilleri.'),
      el('li', {}, el('a', { href: 'indir/isnad.cypher', download: true }, 'isnad.cypher'), ': iki dosyayı Neo4j grafik veritabanına aktarır.'),
      el('li', {}, el('a', { href: 'indir/OKU.txt', download: true }, 'OKU.txt'), ': sütunların anlamı ve lisans.')),
    el('h2', {}, 'Lisans'),
    el('p', {}, 'Kaynak metinlerin çoğu CC BY-NC-SA 4.0 lisanslıdır: kaynak gösterilerek, ticari olmayan amaçla ve aynı lisansla paylaşılabilir. Bu sitenin verisi de aynı şartlarla paylaşılır.')));
}

// ---- src/site/uygulama.ts
// Sitenin girişi: adres çubuğundaki "#/hadis/49" gibi yolu okuyup ekranı açar.

const ana = document.getElementById('ana') , kutu = document.getElementById('sorgu')                    ;
const ADI = document.title;
let acik               = null, sira = 0;
const kaydirma = new Map                ();
let simdiki = '';

async function ekranKur(yol        )                        {
  const o = await ortamAl();
  const [ad, a, b] = yol.split('?')[0].split('/').slice(1).map(decodeURIComponent);
  if (!ad) return anaSayfa(o);
  if (ad === 'kitap') return kitapEkrani(o, a, b);
  if (ad === 'hadis') return hadisEkrani(o, a ?? '');
  if (ad === 'ravi') return raviEkrani(o, a ?? '');
  if (ad === 'ara') return aramaEkrani(o, new URLSearchParams(yol.split('?')[1] ?? '').get('q') ?? '');
  if (ad === 'ag') return agEkrani(o, a, b);
  if (ad === 'yontem') return yontemSayfasi(o);
  if (ad === 'bildir') return bildirEkrani(o, new URLSearchParams(yol.split('?')[1] ?? ''));
  return null;
}

async function git(geri = false) {
  const s = ++sira, yol = location.hash.slice(1) || '/';
  if (simdiki) kaydirma.set(simdiki, scrollY);
  const bekle = setTimeout(() => { if (s === sira) ana.replaceChildren(el('p', { sinif: 'soluk' }, 'Yükleniyor…')); }, 250);
  let e               = null, hata                = null;
  try { e = await ekranKur(yol); } catch (h) { hata = (h         ).message; console.error(h); }
  clearTimeout(bekle);
  if (s !== sira) return;
  acik?.kapat();
  acik = e;
  simdiki = yol;
  history.replaceState('gezildi', '');
  document.title = e?.baslik ? `${e.baslik} | ${ADI}` : ADI;
  ana.replaceChildren(e ? e.icerik : hata ? el('div', {}, el('h1', {}, 'Sayfa açılamadı'), el('p', {}, `${hata}. Bağlantınızı denetleyip sayfayı yenileyin.`)) : el('div', {}, el('h1', {}, 'Böyle bir sayfa yok'), el('p', {}, bagla('#/', 'Kitap listesine dönün'), ' veya yukarıdan arayın.')));
  document.querySelectorAll('.tepe nav a').forEach((x) => x.toggleAttribute('aria-current', x.getAttribute('href') === (yol.startsWith('/ag') ? '#/ag' : '#' + yol.split('?')[0])));
  if (!yol.startsWith('/ara')) kutu.value = '';
  else if (document.activeElement !== kutu) kutu.value = new URLSearchParams(yol.split('?')[1] ?? '').get('q') ?? '';
  scrollTo(0, geri ? kaydirma.get(yol) ?? 0 : 0);
  e?.ac();
  if (geri) scrollTo(0, kaydirma.get(yol) ?? 0); // ağaç çizilince sayfa uzadı
}

// Gezilen her adıma işaret konur: işaretli adıma dönülüyorsa geri/ileri tuşudur, sayfa kaldığı yerden açılır.
// Bağlantıya basınca yeni adım işaretsizdir, sayfa baştan açılır.
history.scrollRestoration = 'manual';
let geriMi = false;
addEventListener('popstate', (e) => { geriMi = e.state === 'gezildi'; });
addEventListener('hashchange', () => { void git(geriMi); geriMi = false; });

// Yazarken arama ekranı kendini yeniler; Enter ayrıca adresi değiştirir
let yazmaBeklemesi = 0;
document.getElementById('ara-formu') .addEventListener('submit', (e) => {
  e.preventDefault();
  const q = kutu.value.trim(), no = /^(\d+)(?:[./](\d+))?$/.exec(q);
  location.hash = no ? `#/hadis/${no[1]}${no[2] ? '.' + no[2] : ''}` : `#/ara?q=${encodeURIComponent(q)}`;
});
kutu.addEventListener('input', () => {
  clearTimeout(yazmaBeklemesi);
  yazmaBeklemesi = setTimeout(() => { if (acik?.ara) { acik.ara(kutu.value); history.replaceState('gezildi', '', `#/ara?q=${encodeURIComponent(kutu.value.trim())}`); simdiki = location.hash.slice(1); } }, 180)                     ;
});
void git();
})();
