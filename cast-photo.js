/* كاست الصور — ١٧ شخصية عالية الجودة (PNG بخلفية شفافة) من data/cast-assets.json.
   مش مستخدم في التطبيق لسه — ده الأساس لخطوة استبدال كاست الـSVG.
   charIMG(id, cls, opts) : بيرجّع <img> جاهز
   photoId(oldId)         : بيحوّل أسماء الكاست القديم للصور الجديدة */
(function(){
'use strict';

/* أسماء الكاست القديم (SVG/شيت) → الشخصية الجديدة */
const MAP = {
  layla: 'salma', kenji: 'leo', mateo: 'tyrese', aisha: 'nadia',
  david: 'hazem', kyoko: 'mei', ravi: 'fares', anastasia: 'laila',
  sam: 'rami', pedro: 'tiago', lea: 'zoe', babatunde: 'tyrese', jiho: 'mei'
};

/* الأدوار اللي بيستخدمها التطبيق */
const ROLES = {
  home: 'mia',        /* صف الشخصيات في الرئيسية */
  teacher: 'hazem',   /* شرح القواعد */
  review: 'leo',      /* شاشة الغلطات */
  presenter: 'laila'  /* فيديو المقابلات */
};

let assets = null;

async function load(){
  if (assets) return assets;
  const r = await fetch('data/cast-assets.json', {cache: 'no-cache'});
  assets = await r.json();
  return assets;
}

function photoId(oldId){ return MAP[oldId] || oldId; }

function info(id){
  const a = assets && (assets[id] || assets[photoId(id)]);
  if (!a) return null;
  return {id: assets[id] ? id : photoId(id), w: a.w, h: a.h, base: a.base, eyesImg: a.eyesImg || null};
}

/* بيرجّع HTML لصورة شخصية. cls = كلاس إضافي. opts.size = أقصى عرض بالـpx */
function charIMG(id, cls, opts){
  const o = opts || {};
  const it = info(id);
  if (!it) return '';
  const style = o.size ? ` style="max-width:${o.size}px"` : '';
  return `<img class="cast-photo ${cls || ''}" src="${it.base}" width="${it.w}" height="${it.h}" alt="" loading="lazy" decoding="async"${style}>`;
}

window.PhotoCast = {load, list: () => Object.keys(assets || {}), photoId, info, charIMG, ROLES, MAP};
})();
