/* كاست الصور — ١٧ شخصية عالية الجودة (PNG بخلفية شفافة) من data/cast-assets.json.
   charIMG(id, cls, opts) : بيرجّع <img> جاهز
   forTopic(topic)       : الشخصية المناسبة للموضوع */
(function(){
'use strict';

/* الشخصيات المناسبة لموضوع الجملة أو الدرس */
const roles = {
  home: 'mia', teacher: 'hazem', review: 'leo', practice: 'leo', presenter: 'laila',
  greetings: 'salma', smalltalk: 'nagwa', polite: 'mei', travel: 'rami',
  airport: 'rami', hotel: 'rami', transport: 'rami', directions: 'rami',
  restaurant: 'zoe', cooking: 'fatma', shopping: 'tiago', market: 'fatma',
  money: 'fares', banking: 'fares', email: 'fares', work: 'fares',
  phone: 'tyrese', technology: 'youssef', sports: 'leo', beauty: 'nadia',
  housing: 'hassan', doctor: 'nadia', feelings: 'adam2', social: 'nagwa',
  time: 'mei', complaints: 'hazem', emergency: 'hassan'
};

function forTopic(topic) { return Object.hasOwn(roles, topic) ? roles[topic] : roles.home; }

let assets = null;

async function load(){
  if (assets) return assets;
  const r = await fetch('data/cast-assets.json', {cache: 'no-cache'});
  if (!r.ok) throw new Error(`Cast assets: ${r.status}`);
  assets = await r.json();
  return assets;
}

function info(id){
  return assets && Object.hasOwn(assets, id) ? assets[id] : null;
}

/* بيرجّع HTML لصورة شخصية. cls = كلاس إضافي. opts.size = أقصى عرض بالـpx */
function charIMG(id, cls, opts){
  const o = opts || {};
  const it = info(id);
  if (!it) return '';
  const style = o.size ? ` style="max-width:${o.size}px"` : '';
  return `<img class="cast-photo ${cls || ''}" src="${it.base}" width="${it.w}" height="${it.h}" alt="" loading="lazy" decoding="async"${style}>`;
}

window.PhotoCast = {load, list: () => Object.keys(assets || {}), forTopic, charIMG};
})();
