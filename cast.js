/* كاست الشخصيات — 8 شخصيات كاملة الجسم، SVG جوه الكود من غير مكتبات ولا صور.
   charSVG(id, state, cls) / mountLipSync(svgEl, audioEl) — سكريبت عادي (مش module). */
(function(){
'use strict';
/* كاست الشخصيات — 8 شخصيات كاملة الجسم، SVG جوه الكود من غير مكتبات ولا صور.
   charSVG(id, state, cls)  : id من CAST، state = idle | happy | sad | think | talk
   laylaSVG(state, cls)     : اختصار لـ layla
   mountLipSync(svgEl, audioEl) : بيحرّك الفم من الـwaveform الحقيقي (Web Audio API + AnalyserNode). */

const LINE = '#3b3550';

const CAST = {
  layla: {
    ar: 'ليلى', en: 'Layla',
    skin: '#f4bb90', skinShade: '#e6a67c', skinDark: '#cf8b62', blush: '#f28f7d',
    hair: 'hijab', hairColor: '#f9f9f7', hairShade: '#e7e9ef',
    top: '#4a86d8', topShade: '#3a6fbb', topLight: '#72a6ea', topStyle: 'hoodie',
    bottom: '#2c3c58', bottomShade: '#22304a', bottomStyle: 'skirt',
    shoe: '#ef7d92', shoeShade: '#d4637a',
    rightProp: 'phone', leftProp: 'book'
  },
  kenji: {
    ar: 'كينجي', en: 'Kenji',
    skin: '#f6c79b', skinShade: '#e8b184', skinDark: '#d1966a', blush: '#ef9b83',
    hair: 'short', hairColor: '#2b2b33', hairShade: '#1d1d24',
    top: '#f0c14e', topShade: '#d8a838', topLight: '#f8d878', topStyle: 'sweater',
    bottom: '#3f5f8a', bottomShade: '#32506f', bottomStyle: 'jeans',
    shoe: '#f2f4f8', shoeShade: '#cfd6e2',
    rightProp: 'none', leftProp: 'backpack'
  },
  mateo: {
    ar: 'ماتيو', en: 'Mateo',
    skin: '#e8a97a', skinShade: '#d99564', skinDark: '#bd7b4d', blush: '#e0806f',
    hair: 'curly', hairColor: '#6b3f2a', hairShade: '#57311f',
    top: '#e2504a', topShade: '#c23c37', topLight: '#f0706a', topStyle: 'tee',
    bottom: '#4a6f9e', bottomShade: '#3a5a83', bottomStyle: 'jeans',
    shoe: '#f2f4f8', shoeShade: '#cfd6e2',
    rightProp: 'bubble', leftProp: 'none'
  },
  aisha: {
    ar: 'عائشة', en: 'Aisha',
    skin: '#8d5a3c', skinShade: '#7a4c31', skinDark: '#653d26', blush: '#c46f57',
    hair: 'headband', hairColor: '#241a17', hairShade: '#170f0d',
    top: '#3fae7a', topShade: '#2f8e62', topLight: '#5cc793', topStyle: 'tee',
    bottom: '#4b5f86', bottomShade: '#3b4c6d', bottomStyle: 'jeans',
    shoe: '#7fd3a6', shoeShade: '#57b487',
    rightProp: 'tablet', leftProp: 'none'
  },
  david: {
    ar: 'ديفيد', en: 'David',
    skin: '#f8cfa8', skinShade: '#eab98d', skinDark: '#d49b6d', blush: '#f0a08a',
    hair: 'short', hairColor: '#c98b4b', hairShade: '#a86f36',
    top: '#3d7bd1', topShade: '#2f64ad', topLight: '#5f9ae8', topStyle: 'jacket',
    bottom: '#b98d5c', bottomShade: '#a07447', bottomStyle: 'pants',
    shoe: '#4f9be0', shoeShade: '#3a7dbb',
    rightProp: 'flag', leftProp: 'none'
  },
  maria: {
    ar: 'ماريا', en: 'Maria',
    skin: '#a86743', skinShade: '#91552f', skinDark: '#77411f', blush: '#c9765c',
    hair: 'long', hairColor: '#2a1a16', hairShade: '#1b100d',
    top: '#f4f6fa', topShade: '#d9dfea', topLight: '#ffffff', topStyle: 'striped',
    bottom: '#33455f', bottomShade: '#26364c', bottomStyle: 'jeans',
    shoe: '#8b4a4a', shoeShade: '#6f3737',
    rightProp: 'globe', leftProp: 'none'
  },
  alex: {
    ar: 'أليكس', en: 'Alex',
    skin: '#f0c39c', skinShade: '#dfae83', skinDark: '#c48f63', blush: '#e3947e',
    hair: 'buzz', hairColor: '#b58be8', hairShade: '#9a6fd0',
    top: '#6f8fc9', topShade: '#57749f', topLight: '#8ea9da', topStyle: 'jacket',
    bottom: '#3f5f8a', bottomShade: '#32506f', bottomStyle: 'jeans',
    shoe: '#f2f4f8', shoeShade: '#cfd6e2',
    rightProp: 'passport', leftProp: 'backpack'
  },
  oliver: {
    ar: 'أوليفر', en: 'Oliver',
    skin: '#f3c49f', skinShade: '#e2b088', skinDark: '#c9906a', blush: '#eb9a85',
    hair: 'curly', hairColor: '#8a5a34', hairShade: '#6f4526',
    top: '#ef8a3c', topShade: '#d4702a', topLight: '#ffa45e', topStyle: 'hoodie',
    bottom: '#3b6ea8', bottomShade: '#2d5684', bottomStyle: 'jeans',
    shoe: '#f0b24a', shoeShade: '#cf9134',
    rightProp: 'headset', leftProp: 'none'
  },
  yuki: {
    ar: 'يوكي', en: 'Yuki', pose: 'up',
    skin: '#f8d3b4', skinShade: '#eabd9a', skinDark: '#d29a76', blush: '#f0a08f',
    hair: 'bob', hairColor: '#20222b', hairShade: '#12141a',
    top: '#3a4f8a', topShade: '#2c3d6c', topLight: '#5570b0', topStyle: 'kimono',
    accent: '#d8b45a',
    bottom: '#2f3648', bottomShade: '#232a38', bottomStyle: 'pants',
    shoe: '#f4f0e6', shoeShade: '#d8d0be',
    rightProp: 'fan', leftProp: 'none'
  },
  priya: {
    ar: 'بريا', en: 'Priya', pose: 'pocket',
    skin: '#a9714b', skinShade: '#94603d', skinDark: '#7c4d2d', blush: '#c4715a',
    hair: 'braid', hairColor: '#241a18', hairShade: '#150f0e',
    top: '#d94f70', topShade: '#b93a58', topLight: '#f07795', topStyle: 'sari',
    accent: '#f0c14e',
    bottom: '#d94f70', bottomShade: '#b93a58', bottomStyle: 'skirt',
    shoe: '#e8b4c8', shoeShade: '#c98ba6',
    rightProp: 'diya', leftProp: 'none'
  },
  dmitri: {
    ar: 'ديمتري', en: 'Dmitri', pose: 'shoulder',
    skin: '#f2c6a6', skinShade: '#e0ae8c', skinDark: '#c48f6d', blush: '#e39482',
    hair: 'short', hairColor: '#4a3a2e', hairShade: '#362a20',
    hat: 'ushanka', hatColor: '#6b4a33', hatShade: '#8a6a4d',
    top: '#3f4b63', topShade: '#313a4d', topLight: '#5a6a86', topStyle: 'coat',
    bottom: '#2f3746', bottomShade: '#242b37', bottomStyle: 'pants',
    shoe: '#2b2f38', shoeShade: '#1d2026',
    rightProp: 'doll', leftProp: 'none'
  },
  tyler: {
    ar: 'تايلر', en: 'Tyler', pose: 'hip',
    skin: '#7a4a2f', skinShade: '#683c25', skinDark: '#54301d', blush: '#a9603f',
    hair: 'short', hairColor: '#241a16', hairShade: '#150f0d',
    hat: 'cap', hatColor: '#d13b3b', hatShade: '#a92c2c',
    top: '#2f5f9e', topShade: '#244c80', topLight: '#4a7fbe', topStyle: 'hoodie',
    bottom: '#3f5f8a', bottomShade: '#32506f', bottomStyle: 'jeans',
    shoe: '#f2f4f8', shoeShade: '#cfd6e2',
    rightProp: 'basketball', leftProp: 'none'
  },
  rafael: {
    ar: 'رافاييل', en: 'Rafael', pose: 'front',
    skin: '#c98a58', skinShade: '#b47646', skinDark: '#96602f', blush: '#d9765a',
    hair: 'curly', hairColor: '#2a1d17', hairShade: '#1a110d',
    top: '#f2c94c', topShade: '#d8ab2c', topLight: '#ffe082', topStyle: 'jersey',
    accent: '#1f6b3a',
    bottom: '#1f9d55', bottomShade: '#177a41', bottomStyle: 'pants',
    shoe: '#f2c94c', shoeShade: '#d8ab2c',
    rightProp: 'football', leftProp: 'none'
  },
  amelie: {
    ar: 'أميلي', en: 'Amélie', pose: 'shoulderL',
    skin: '#f6cdb0', skinShade: '#e4b693', skinDark: '#c99a76', blush: '#ee9b88',
    hair: 'bun', hairColor: '#8a5a34', hairShade: '#6b4324',
    hat: 'beret', hatColor: '#c0392b', hatShade: '#96291d',
    top: '#f4f6fa', topShade: '#d9dfea', topLight: '#ffffff', topStyle: 'striped',
    bottom: '#2c3c58', bottomShade: '#22304a', bottomStyle: 'skirt',
    shoe: '#2b2f38', shoeShade: '#1d2026',
    rightProp: 'none', leftProp: 'baguette'
  },
  chidi: {
    ar: 'تشيدي', en: 'Chidi', pose: 'chest',
    skin: '#6b4326', skinShade: '#5a3720', skinDark: '#472a17', blush: '#9c5a3a',
    hair: 'buzz', hairColor: '#1a1310', hairShade: '#0e0a08',
    hat: 'wrap', hatColor: '#1f8a5b', hatShade: '#166a45',
    top: '#e07b39', topShade: '#c2642a', topLight: '#f19a5c', topStyle: 'dashiki',
    accent: '#2f6f4a',
    bottom: '#2f3b52', bottomShade: '#242d3f', bottomStyle: 'pants',
    shoe: '#8a5a34', shoeShade: '#6b4324',
    rightProp: 'drum', leftProp: 'none'
  },
  minjun: {
    ar: 'مين-جون', en: 'Min-jun', pose: 'up',
    skin: '#f4c9a5', skinShade: '#e2b48c', skinDark: '#c9946b', blush: '#ee9d8a',
    hair: 'short', hairColor: '#1c1e26', hairShade: '#0f1116',
    top: '#5f6b46', topShade: '#4a5436', topLight: '#7d8a5e', topStyle: 'bomber',
    bottom: '#3f5f8a', bottomShade: '#32506f', bottomStyle: 'jeans',
    shoe: '#f2f4f8', shoeShade: '#cfd6e2',
    rightProp: 'camera', leftProp: 'none'
  }
};

/* ---------------- الوش ---------------- */
function faceSVG(c, state) {
  const brows = {
    idle:  `<path d="M101 72 q8 -4 15 0"/><path d="M124 72 q8 -4 15 0"/>`,
    talk:  `<path d="M101 72 q8 -4 15 0"/><path d="M124 72 q8 -4 15 0"/>`,
    happy: `<path d="M101 70 q8 -6 15 -1"/><path d="M124 69 q8 -5 15 1"/>`,
    sad:   `<path d="M101 74 q8 4 15 -2"/><path d="M124 72 q8 -6 15 2"/>`,
    think: `<path d="M101 68 q8 -6 15 -2"/><path d="M124 70 q8 -2 15 4"/>`
  }[state] || '';
  const browSVG = `<g fill="none" stroke="${LINE}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">${brows}</g>`;

  let eyes;
  if (state === 'happy') {
    eyes = `<g fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"><path d="M102 84 q7 -9 13 0"/><path d="M125 84 q7 -9 13 0"/></g>`;
  } else if (state === 'sad') {
    eyes = `<ellipse cx="108" cy="86" rx="4.4" ry="5" fill="${LINE}"/><ellipse cx="132" cy="86" rx="4.4" ry="5" fill="${LINE}"/>
            <circle cx="109.5" cy="84.2" r="1.4" fill="#fff"/><circle cx="133.5" cy="84.2" r="1.4" fill="#fff"/>`;
  } else if (state === 'think') {
    eyes = `<g fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"><path d="M102 86 q7 -6 13 0"/></g>
            <ellipse cx="132" cy="85" rx="4.2" ry="4.8" fill="${LINE}"/><circle cx="133.5" cy="83.4" r="1.3" fill="#fff"/>`;
  } else {
    eyes = `<ellipse cx="108" cy="85" rx="4.6" ry="5.2" fill="${LINE}"/><ellipse cx="132" cy="85" rx="4.6" ry="5.2" fill="${LINE}"/>
            <circle cx="109.5" cy="83" r="1.6" fill="#fff"/><circle cx="133.5" cy="83" r="1.6" fill="#fff"/>`;
  }

  const mouth = '#8a3c35';
  const closedMouth = state === 'sad'
    ? `<path d="M113 109 q7 -5 14 0" fill="none" stroke="${mouth}" stroke-width="2.8" stroke-linecap="round"/>`
    : state === 'think'
    ? `<ellipse cx="120" cy="106" rx="4.2" ry="3.6" fill="${mouth}"/>`
    : state === 'happy'
    ? `<path d="M111 103 q9 8 18 0" fill="none" stroke="${mouth}" stroke-width="2.8" stroke-linecap="round"/>`
    : state === 'talk'
    ? `<path d="M113 104 q7 5 14 0" fill="none" stroke="${mouth}" stroke-width="2.6" stroke-linecap="round"/>`
    : `<path d="M114 105 q6 3.6 12 0" fill="none" stroke="${mouth}" stroke-width="2.5" stroke-linecap="round"/>`;

  return `
    ${browSVG}
    <g class="cast-eyes">${eyes}</g>
    <ellipse cx="99" cy="98" rx="7" ry="4.4" fill="${c.blush}" opacity=".5"/>
    <ellipse cx="141" cy="98" rx="7" ry="4.4" fill="${c.blush}" opacity=".5"/>
    <path d="M120 91 q3 4.6 -1.4 5.6" fill="none" stroke="${c.skinDark}" stroke-width="2.1" stroke-linecap="round"/>
    <g class="m-closed">${closedMouth}</g>
    <g class="m-open" style="transform-box:fill-box;transform-origin:50% 25%;transform:scaleY(0.12);opacity:0">
      <ellipse cx="120" cy="107" rx="8.4" ry="6.6" fill="${mouth}" stroke="${LINE}" stroke-width="1.5"/>
      <ellipse cx="120" cy="104" rx="6.4" ry="2.4" fill="#fff"/>
      <ellipse cx="120" cy="110.6" rx="5.2" ry="2.6" fill="#e07a70"/>
    </g>`;
}

/* ---------------- الشعر / الطرحة ---------------- */
function hairSVG(c, state) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round"`;
  if (c.hair === 'hijab') {
    return `
      <ellipse cx="120" cy="80" rx="37" ry="41" fill="${c.hairColor}" ${OL}/>
      <path d="M104 106 c-4 14 -3 26 1 36 c4 3 26 3 30 0 c4 -10 5 -22 1 -36 z" fill="${c.hairColor}" ${OL}/>
      <path d="M120 39 c-20 0 -34 15 -36 34 c6 -17 19 -27 36 -27 c17 0 30 10 36 27 c-2 -19 -16 -34 -36 -34 z" fill="${c.hairShade}" opacity=".5"/>
      <ellipse cx="120" cy="88" rx="29" ry="31" fill="${c.skin}" ${OL}/>
      <path d="M120 57 c-14 0 -25 9 -28 22 c6 -10 16 -15 28 -15 c12 0 22 5 28 15 c-3 -13 -14 -22 -28 -22 z" fill="${c.hairShade}" opacity=".35"/>
      ${faceSVG(c, state)}
      <path d="M106 113 q14 10 28 0 q-2 10 -14 10 q-12 0 -14 -10 z" fill="${c.hairColor}" ${OL}/>
      <path d="M109 115 q11 7 22 0" stroke="${c.hairShade}" stroke-width="1.5" fill="none" opacity=".6"/>`;
  }
  /* شعر عادي: طبقة ورا الراس + وش */
  const back = {
    short: `<path d="M120 44 c-21 0 -36 15 -36 37 c0 12 2 21 6 27 l7 -5 c-2 -9 -2 -17 0 -23 c4 -10 13 -16 24 -16 c11 0 20 6 24 16 c2 6 2 14 0 23 l7 5 c4 -6 6 -15 6 -27 c0 -22 -15 -37 -36 -37 z" fill="${c.hairColor}" ${OL}/>
      <path d="M92 78 q-3 12 1 20 l7 -4 q-3 -8 -1 -17 z" fill="${c.hairColor}" ${OL}/>
      <path d="M148 78 q3 12 -1 20 l-7 -4 q3 -8 1 -17 z" fill="${c.hairColor}" ${OL}/>`,
    curly: `<g fill="${c.hairColor}" ${OL}>
        <circle cx="96" cy="62" r="13"/><circle cx="120" cy="52" r="14"/><circle cx="144" cy="62" r="13"/>
        <circle cx="88" cy="78" r="10"/><circle cx="152" cy="78" r="10"/>
      </g>`,
    headband: `<path d="M120 46 c-19 0 -33 13 -34 33 c-1 10 2 18 5 24 l6 -6 c-2 -8 -2 -16 0 -22 c4 -10 12 -15 23 -15 c11 0 19 5 23 15 c2 6 2 14 0 22 l6 6 c3 -6 6 -14 5 -24 c-1 -20 -15 -33 -34 -33 z" fill="${c.hairColor}" ${OL}/>
      <circle cx="88" cy="66" r="9" fill="${c.hairColor}" ${OL}/><circle cx="152" cy="66" r="9" fill="${c.hairColor}" ${OL}/>`,
    long: `<path d="M120 44 c-22 0 -36 15 -37 36 c-1 14 1 26 3 34 c-6 8 -8 18 -6 28 l14 2 c-2 -12 0 -22 4 -28 l2 0 c-2 8 -1 16 1 22 l14 -2 c-2 -10 -1 -20 2 -26 c3 6 4 16 2 26 l14 2 c2 -6 3 -14 1 -22 l2 0 c4 6 6 16 4 28 l14 -2 c2 -10 0 -20 -6 -28 c2 -8 4 -20 3 -34 c-1 -21 -15 -36 -37 -36 z" fill="${c.hairColor}" ${OL}/>`,
    buzz: `<path d="M120 48 c-18 0 -31 12 -32 31 c0 6 1 11 3 15 c2 -10 4 -18 8 -22 c5 -6 12 -9 21 -9 c9 0 16 3 21 9 c4 4 6 12 8 22 c2 -4 3 -9 3 -15 c-1 -19 -14 -31 -32 -31 z" fill="${c.hairColor}" ${OL}/>`,
    bob: `<path d="M120 42 c-24 0 -38 16 -38 38 c0 13 2 24 7 31 l12 -3 c-5 -12 -6 -25 -3 -34 c4 -10 13 -16 22 -16 c9 0 18 6 22 16 c3 9 2 22 -3 34 l12 3 c5 -7 7 -18 7 -31 c0 -22 -14 -38 -38 -38 z" fill="${c.hairColor}" ${OL}/>`,
    braid: `<path d="M120 42 c-23 0 -37 15 -37 37 c0 12 2 22 6 29 l8 -2 c-3 -11 -3 -23 -1 -31 c4 -10 12 -15 24 -15 c12 0 20 5 24 15 c2 8 2 20 -1 31 l8 2 c4 -7 6 -17 6 -29 c0 -22 -14 -37 -37 -37 z" fill="${c.hairColor}" ${OL}/>
      <g fill="${c.hairColor}" ${OL}>
        <circle cx="150" cy="108" r="6.6"/><circle cx="153" cy="121" r="5.9"/><circle cx="155" cy="133" r="5.2"/><circle cx="156" cy="144" r="4.6"/>
      </g>`,
    bun: `<circle cx="120" cy="36" r="13" fill="${c.hairColor}" ${OL}/><path d="M120 44 c-20 0 -34 14 -34 35 c0 11 2 20 5 26 l7 -3 c-2 -9 -2 -19 0 -26 c4 -9 12 -14 22 -14 c10 0 18 5 22 14 c2 7 2 17 0 26 l7 3 c3 -6 5 -15 5 -26 c0 -21 -14 -35 -34 -35 z" fill="${c.hairColor}" ${OL}/>`
  }[c.hair] || '';

  const fringe = c.hair === 'long'
    ? `<path d="M92 62 c6 -14 16 -20 28 -20 c12 0 22 6 28 20 c-6 -6 -16 -9 -28 -9 c-12 0 -22 3 -28 9 z" fill="${c.hairColor}" ${OL}/>`
    : c.hair === 'curly'
    ? `<path d="M94 66 c6 -12 15 -18 26 -18 c11 0 20 6 26 18 c-8 -5 -16 -8 -26 -8 c-10 0 -18 3 -26 8 z" fill="${c.hairColor}" ${OL}/>`
    : `<path d="M92 64 c4 -12 14 -18 28 -18 c14 0 24 6 28 18 c-8 -6 -17 -9 -28 -9 c-11 0 -20 3 -28 9 z" fill="${c.hairColor}" ${OL}/>`;

  const band = c.hair === 'headband'
    ? `<path d="M90 70 q30 -14 60 0 l-2 7 q-28 -12 -56 0 z" fill="#e2607f" ${OL} stroke-width="2"/>`
    : '';

  return `
    ${back}
    <ellipse cx="120" cy="88" rx="29" ry="31" fill="${c.skin}" ${OL}/>
    ${faceSVG(c, state)}
    ${fringe}
    ${band}
    ${hatSVG(c)}`;
}

/* ---------------- سماعة على الجنب (مش على الوش) ---------------- */
function headsetSVG(c) {
  const OL = `stroke="${LINE}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
  return `<g class="cast-headset">
    <path d="M84 86 a36 38 0 0 1 72 0" fill="none" stroke="#4a5262" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M84 86 a36 38 0 0 1 72 0" fill="none" stroke="#8b94a6" stroke-width="2" stroke-linecap="round"/>
    <rect x="78" y="78" width="13" height="22" rx="6" fill="#4a5262" ${OL}/>
    <rect x="149" y="78" width="13" height="22" rx="6" fill="#4a5262" ${OL}/>
    <rect x="80.5" y="82" width="4" height="14" rx="2" fill="#a8b1c2"/>
    <path d="M155 99 q-2 13 -12 16" fill="none" stroke="#4a5262" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="141" cy="116" r="3.4" fill="#4a5262" ${OL} stroke-width="1.6"/>
  </g>`;
}

/* ---------------- قبعات وأغطية راس ---------------- */
function hatSVG(c) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"`;
  if (c.hat === 'ushanka') {
    return `<path d="M120 38 c-23 0 -38 14 -38 30 l0 5 l76 0 l0 -5 c0 -16 -15 -30 -38 -30 z" fill="${c.hatColor}" ${OL}/>
      <rect x="80" y="66" width="80" height="12" rx="6" fill="${c.hatShade}" ${OL}/>
      <path d="M82 72 q-7 12 -2 24 q11 3 15 -4 q-6 -8 -6 -20 z" fill="${c.hatColor}" ${OL}/>
      <path d="M158 72 q7 12 2 24 q-11 3 -15 -4 q6 -8 6 -20 z" fill="${c.hatColor}" ${OL}/>`;
  }
  if (c.hat === 'cap') {
    return `<path d="M120 42 c-20 0 -34 13 -34 29 l68 0 c0 -16 -14 -29 -34 -29 z" fill="${c.hatColor}" ${OL}/>
      <path d="M86 71 q34 -7 68 0 l0 5 q-34 -7 -68 0 z" fill="${c.hatShade}" ${OL}/>
      <path d="M152 70 q26 2 31 11 q-2 6 -11 6 q-14 0 -21 -11 z" fill="${c.hatShade}" ${OL}/>
      <circle cx="120" cy="46" r="3" fill="${c.hatShade}"/>`;
  }
  if (c.hat === 'beret') {
    return `<ellipse cx="118" cy="52" rx="35" ry="18" transform="rotate(-8 118 52)" fill="${c.hatColor}" ${OL}/>
      <circle cx="130" cy="34" r="4.2" fill="${c.hatShade}" ${OL} stroke-width="1.6"/>
      <path d="M86 62 q32 -7 64 2" stroke="${c.hatShade}" stroke-width="3" fill="none"/>`;
  }
  if (c.hat === 'wrap') {
    return `<path d="M120 30 c-22 0 -36 12 -36 26 c0 8 6 14 14 16 c-2 -10 4 -18 14 -20 l16 0 c10 2 16 10 14 20 c8 -2 14 -8 14 -16 c0 -14 -14 -26 -36 -26 z" fill="${c.hatColor}" ${OL}/>
      <path d="M92 52 q28 -12 56 0" stroke="${c.hatShade}" stroke-width="3" fill="none"/>
      <path d="M94 63 q26 -10 52 0" stroke="${c.hatShade}" stroke-width="2.6" fill="none"/>`;
  }
  return '';
}

/* ---------------- الرجلين / الجيبة / البنطلون ---------------- */
function lowerSVG(c) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"`;
  const shoes = `
    <g>
      <path d="M92 318 q0 -10 11 -10 l11 0 q7 0 7 7 l0 6 q0 7 -8 7 l-14 0 q-7 0 -7 -7 z" fill="${c.shoe}" ${OL}/>
      <path d="M114 314 q7 -1 8 5" stroke="${c.shoeShade}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="90" y="323" width="32" height="7" rx="3.5" fill="#fdf8f8" ${OL} stroke-width="1.9"/>
      <path d="M98 314 q7 -2 13 0" stroke="${c.shoeShade}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <path d="M124 318 q0 -10 11 -10 l11 0 q7 0 7 7 l0 6 q0 7 -8 7 l-14 0 q-7 0 -7 -7 z" fill="${c.shoe}" ${OL}/>
      <path d="M146 314 q7 -1 8 5" stroke="${c.shoeShade}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="122" y="323" width="32" height="7" rx="3.5" fill="#fdf8f8" ${OL} stroke-width="1.9"/>
      <path d="M130 314 q7 -2 13 0" stroke="${c.shoeShade}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
    </g>`;

  if (c.bottomStyle === 'skirt') {
    return `
    <ellipse cx="120" cy="336" rx="52" ry="9.5" fill="#e6edf6" opacity=".9"/>
    <rect x="107" y="288" width="12" height="30" rx="5.5" fill="${c.bottom}" ${OL}/>
    <rect x="122" y="288" width="12" height="30" rx="5.5" fill="${c.bottom}" ${OL}/>
    ${shoes}
    <path d="M97 198 l46 0 l13 90 q1 7 -8 7 l-56 0 q-9 0 -8 -7 z" fill="${c.bottom}" ${OL}/>
    <path d="M120 198 l23 0 l13 90 q1 7 -8 7 l-28 0 z" fill="${c.bottomShade}" opacity=".7"/>
    <path d="M108 206 q-4 42 -6 80" stroke="${c.bottomShade}" stroke-width="2" fill="none" opacity=".75"/>`;
  }
  /* بنطلون / جينز */
  return `
  <ellipse cx="120" cy="336" rx="52" ry="9.5" fill="#e6edf6" opacity=".9"/>
  <path d="M98 196 l44 0 l0 30 l-44 0 z" fill="${c.bottom}" ${OL}/>
  <path d="M100 224 l18 0 l0 92 q0 6 -6 6 l-6 0 q-6 0 -6 -6 z" fill="${c.bottom}" ${OL}/>
  <path d="M122 224 l18 0 l0 92 q0 6 -6 6 l-6 0 q-6 0 -6 -6 z" fill="${c.bottom}" ${OL}/>
  <path d="M122 224 l18 0 l0 92 q0 6 -6 6 l-6 0 z" fill="${c.bottomShade}" opacity=".45"/>
  <path d="M120 198 l0 26" stroke="${c.bottomShade}" stroke-width="1.8" opacity=".7"/>
  <path d="M104 232 q-1 40 0 82 M136 232 q1 40 0 82" stroke="${c.bottomShade}" stroke-width="1.6" fill="none" opacity=".45"/>
  ${shoes}`;
}

/* ---------------- الهودي / التيشيرت / الجاكيت ---------------- */
function torsoSVG(c) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"`;
  const base = `<path d="M120 126 c-16 0 -29 6 -31 18 l-4 50 q-1 11 10 12 l50 0 q11 -1 10 -12 l-4 -50 c-2 -12 -15 -18 -31 -18 z" fill="${c.top}" ${OL}/>`;
  if (c.topStyle === 'hoodie') {
    return `${base}
      <path d="M120 126 c-16 0 -29 6 -31 18 l-2 11 c7 -10 18 -15 33 -15 c15 0 26 5 33 15 l-2 -11 c-2 -12 -15 -18 -31 -18 z" fill="${c.topLight}" opacity=".5"/>
      <path d="M120 130 c-13 0 -22 5 -22 12 c0 5 4 8 9 8 c3 -6 7 -9 13 -9 c6 0 10 3 13 9 c5 0 9 -3 9 -8 c0 -7 -9 -12 -22 -12 z" fill="${c.topShade}" ${OL}/>
      <path d="M101 176 q19 6 38 0 l2 17 q-21 6 -42 0 z" fill="${c.topShade}" opacity=".85" ${OL} stroke-width="1.7"/>
      <path d="M113 134 l-1.5 19 M127 134 l1.5 19" stroke="#eef4ff" stroke-width="2.3" stroke-linecap="round"/>
      <circle cx="111.5" cy="154" r="2.3" fill="#eef4ff"/><circle cx="128.5" cy="154" r="2.3" fill="#eef4ff"/>`;
  }
  if (c.topStyle === 'sweater') {
    return `${base}
      <path d="M120 126 c-16 0 -29 6 -31 18 l-2 12 c7 -10 18 -15 33 -15 c15 0 26 5 33 15 l-2 -12 c-2 -12 -15 -18 -31 -18 z" fill="${c.topLight}" opacity=".5"/>
      <path d="M108 120 q12 8 24 0 l-2 8 q-10 6 -20 0 z" fill="${c.topShade}" ${OL} stroke-width="2"/>
      <path d="M100 196 q20 6 40 0" stroke="${c.topShade}" stroke-width="2.4" fill="none"/>
      <path d="M104 168 q16 5 32 0" stroke="${c.topShade}" stroke-width="1.6" fill="none" opacity=".7"/>`;
  }
  if (c.topStyle === 'tee') {
    return `${base}
      <path d="M120 126 c-16 0 -29 6 -31 18 l-2 8 c7 -9 18 -14 33 -14 c15 0 26 5 33 14 l-2 -8 c-2 -12 -15 -18 -31 -18 z" fill="${c.topLight}" opacity=".45"/>
      <path d="M109 122 q11 8 22 0 l-1 7 q-10 5 -20 0 z" fill="${c.topShade}" ${OL} stroke-width="2"/>`;
  }
  if (c.topStyle === 'striped') {
    return `${base}
      <g clip-path="url(#stripeClip)">
        ${[0,1,2,3,4].map(i=>`<rect x="84" y="${136 + i*15}" width="72" height="8" fill="#3f5f8a" opacity=".9"/>`).join('')}
      </g>
      <clipPath id="stripeClip"><path d="M120 126 c-16 0 -29 6 -31 18 l-4 50 q-1 11 10 12 l50 0 q11 -1 10 -12 l-4 -50 c-2 -12 -15 -18 -31 -18 z"/></clipPath>
      <path d="M109 122 q11 8 22 0 l-1 7 q-10 5 -20 0 z" fill="${c.topShade}" ${OL} stroke-width="2"/>`;
  }
  if (c.topStyle === 'kimono') {
    return `${base}
      <path d="M120 128 l-20 10 l20 26 l20 -26 z" fill="${c.topLight}" ${OL}/>
      <path d="M120 129 l-8 6 l8 12 l8 -12 z" fill="${c.skin}" ${OL} stroke-width="1.6"/>
      <rect x="84" y="166" width="72" height="15" rx="4" fill="${c.accent}" ${OL}/>
      <path d="M120 172 l0 9" stroke="${c.topShade}" stroke-width="2"/>`;
  }
  if (c.topStyle === 'sari') {
    return `${base}
      <path d="M120 126 c-16 0 -29 6 -31 18 l-4 50 q-1 11 10 12 l25 0 l0 -80 z" fill="${c.top}" ${OL}/>
      <path d="M120 126 q24 6 30 22 l-8 42 q-10 -34 -22 -44 z" fill="${c.accent}" ${OL}/>
      <path d="M92 152 q28 8 56 0" stroke="${c.topShade}" stroke-width="2" fill="none" opacity=".8"/>`;
  }
  if (c.topStyle === 'coat') {
    return `${base}
      <path d="M89 194 l62 0 l0 14 l-62 0 z" fill="${c.top}" ${OL}/>
      <path d="M120 128 c-8 0 -15 2 -20 6 l-3 24 l23 0 z" fill="${c.topLight}" opacity=".95" ${OL}/>
      <path d="M120 128 c8 0 15 2 20 6 l3 24 l-23 0 z" fill="${c.topLight}" opacity=".95" ${OL}/>
      <path d="M100 126 q20 10 40 0 l0 9 q-20 9 -40 0 z" fill="#cfd8e6" ${OL}/>
      <circle cx="120" cy="172" r="2.6" fill="${c.topShade}"/><circle cx="120" cy="186" r="2.6" fill="${c.topShade}"/>`;
  }
  if (c.topStyle === 'jersey') {
    return `${base}
      <path d="M109 122 q11 8 22 0 l-1 7 q-10 5 -20 0 z" fill="${c.topShade}" ${OL} stroke-width="2"/>
      <path d="M88 142 l7 0 M145 142 l7 0" stroke="${c.accent}" stroke-width="4" stroke-linecap="round"/>
      <path d="M92 192 q28 7 56 0" stroke="${c.accent}" stroke-width="4" fill="none"/>
      <text x="120" y="184" text-anchor="middle" font-size="25" font-weight="800" fill="${c.accent}" font-family="system-ui,sans-serif">10</text>`;
  }
  if (c.topStyle === 'dashiki') {
    return `${base}
      <path d="M109 122 q11 8 22 0 l-1 7 q-10 5 -20 0 z" fill="${c.topShade}" ${OL} stroke-width="2"/>
      <g fill="${c.accent}" opacity=".92">
        <path d="M103 150 l6 -7 l6 7 l-6 7 z"/><path d="M125 150 l6 -7 l6 7 l-6 7 z"/>
        <path d="M114 168 l6 -7 l6 7 l-6 7 z"/>
        <path d="M99 178 l5 -6 l5 6 l-5 6 z"/><path d="M131 178 l5 -6 l5 6 l-5 6 z"/>
      </g>`;
  }
  if (c.topStyle === 'bomber') {
    return `${base}
      <path d="M100 128 q20 10 40 0 l0 8 q-20 9 -40 0 z" fill="${c.topLight}" ${OL}/>
      <rect x="88" y="192" width="64" height="11" rx="4" fill="${c.topShade}" ${OL}/>
      <path d="M120 138 l0 54" stroke="${c.topShade}" stroke-width="2.2"/>
      <circle cx="120" cy="160" r="2.6" fill="#eef4ff"/>`;
  }
  /* jacket: جاكيت مفتوح فوق تيشيرت */
  return `${base}
    <path d="M120 128 c-7 0 -13 2 -18 5 l-3 58 q0 8 8 8 l6 0 z" fill="${c.topLight}" opacity=".9" ${OL}/>
    <path d="M120 128 c7 0 13 2 18 5 l3 58 q0 8 -8 8 l-6 0 z" fill="${c.topLight}" opacity=".9" ${OL}/>
    <path d="M120 132 l0 60" stroke="${c.topShade}" stroke-width="2.4"/>
    <path d="M111 122 q9 7 18 0 l-1 7 q-8 5 -16 0 z" fill="#f2f5fa" ${OL} stroke-width="2"/>`;
}

/* ---------------- الإكسسوارات ---------------- */
function propSVG(kind, x, y, rot = 0) {
  const OL = `stroke="${LINE}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
  const BIG = new Set(['fan', 'diya', 'doll', 'basketball', 'football', 'drum', 'camera', 'baguette']);
  const wrap = (inner) => {
    const k = BIG.has(kind) ? 1.35 : 1;
    const t = k === 1
      ? `rotate(${rot} ${x} ${y})`
      : `rotate(${rot} ${x} ${y}) translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`;
    return `<g transform="${t}">${inner}</g>`;
  };
  if (kind === 'phone') {
    return wrap(`<rect x="${x - 10}" y="${y - 17}" width="20" height="34" rx="5" fill="#2c313a" ${OL}/>
      <rect x="${x - 7}" y="${y - 14}" width="14" height="24" rx="3" fill="#5aa9e6"/>
      <circle cx="${x}" cy="${y + 13}" r="1.6" fill="#8b93a3"/>`);
  }
  if (kind === 'book') {
    return wrap(`<path d="M${x - 22} ${y - 16} l44 -7 l4 36 l-44 7 z" fill="#2f8172" ${OL}/>
      <path d="M${x - 18} ${y - 13} l37 -6 l2.6 28 l-37 6 z" fill="#f8f3e7"/>
      <path d="M${x} ${y - 17} l1.8 29" stroke="#256a5d" stroke-width="1.7"/>
      <path d="M${x - 15} ${y - 8} q11 -2 12 0 M${x - 15} ${y - 2} q11 -2 12 0" stroke="#256a5d" stroke-width="1.4" fill="none" opacity=".55"/>`);
  }
  if (kind === 'tablet') {
    return wrap(`<rect x="${x - 16}" y="${y - 20}" width="32" height="40" rx="4" fill="#3b4250" ${OL}/>
      <rect x="${x - 13}" y="${y - 17}" width="26" height="32" rx="2.5" fill="#eaf1fb"/>
      <path d="M${x - 9} ${y - 10} h18 M${x - 9} ${y - 4} h14 M${x - 9} ${y + 2} h18" stroke="#9db4d6" stroke-width="1.6"/>
      <circle cx="${x + 14}" cy="${y - 8}" r="3.4" fill="#3f7bd1"/>`);
  }
  if (kind === 'flag') {
    return wrap(`<rect x="${x - 2}" y="${y - 24}" width="3" height="44" rx="1.5" fill="#b98d5c" ${OL} stroke-width="1.6"/>
      <rect x="${x + 1}" y="${y - 24}" width="26" height="16" fill="#1f4e9c" ${OL} stroke-width="1.6"/>
      <path d="M${x + 1} ${y - 24} l9 8 l-9 8 M${x + 10} ${y - 24} l9 8 l-9 8" stroke="#fff" stroke-width="2.4" fill="none"/>
      <path d="M${x + 19} ${y - 24} l8 8 l-8 8" stroke="#fff" stroke-width="2.4" fill="none"/>`);
  }
  if (kind === 'globe') {
    return wrap(`<circle cx="${x}" cy="${y}" r="17" fill="#5aa9e6" ${OL}/>
      <path d="M${x - 15} ${y - 4} q7 -5 14 -1 q7 4 15 0" stroke="#3fae7a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M${x - 9} ${y + 9} q6 -4 12 0" stroke="#3fae7a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M${x - 17} ${y} q17 6 34 0" stroke="#8fd0f5" stroke-width="2" fill="none"/>`);
  }
  if (kind === 'headset') {
    return wrap(`<path d="M${x - 14} ${y} a14 14 0 0 1 28 0" fill="none" stroke="#3b4250" stroke-width="4"/>
      <rect x="${x - 18}" y="${y - 2}" width="9" height="14" rx="4" fill="#3b4250" ${OL} stroke-width="1.8"/>
      <rect x="${x + 9}" y="${y - 2}" width="9" height="14" rx="4" fill="#3b4250" ${OL} stroke-width="1.8"/>
      <path d="M${x - 13} ${y + 10} q4 12 14 12" fill="none" stroke="#3b4250" stroke-width="3"/>
      <circle cx="${x + 3}" cy="${y + 22}" r="3" fill="#3b4250"/>`);
  }
  if (kind === 'passport') {
    return wrap(`<rect x="${x - 12}" y="${y - 16}" width="24" height="32" rx="3" fill="#2f4a6b" ${OL}/>
      <circle cx="${x}" cy="${y - 3}" r="6" fill="none" stroke="#e9d9a8" stroke-width="1.8"/>
      <path d="M${x - 8} ${y + 9} h16" stroke="#e9d9a8" stroke-width="1.8"/>`);
  }
  if (kind === 'baguette') {
    return wrap(`<ellipse cx="${x}" cy="${y}" rx="8.5" ry="21" fill="#d9a45b" ${OL}/>
      <path d="M${x - 5} ${y - 12} l10 6 M${x - 6} ${y - 3} l11 6 M${x - 5} ${y + 6} l10 6" stroke="#b07d3a" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  }
  if (kind === 'fan') {
    return wrap(`<path d="M${x} ${y + 8} L${x - 28} ${y - 14} a32 32 0 0 1 56 0 Z" fill="#f4f6fa" ${OL}/>
      <path d="M${x} ${y + 8} L${x - 28} ${y - 14} a32 32 0 0 1 28 -7 Z" fill="#d94f70" ${OL}/>
      <path d="M${x} ${y + 8} L${x - 18} ${y - 21} M${x} ${y + 8} L${x - 6} ${y - 24} M${x} ${y + 8} L${x + 7} ${y - 24} M${x} ${y + 8} L${x + 19} ${y - 21}" stroke="#9aa4b4" stroke-width="1.5" fill="none"/>
      <circle cx="${x}" cy="${y + 8}" r="3.6" fill="#d94f70" ${OL} stroke-width="1.6"/>`);
  }
  if (kind === 'diya') {
    return wrap(`<path d="M${x - 15} ${y - 2} a15 10 0 0 0 30 0 z" fill="#c1663a" ${OL}/>
      <path d="M${x - 15} ${y - 2} h30" stroke="#8f4526" stroke-width="2"/>
      <path d="M${x - 15} ${y - 2} q15 6 30 0" stroke="#8f4526" stroke-width="1.4" fill="none" opacity=".45"/>
      <path d="M${x} ${y - 17} q7.5 9 0 15 q-7.5 -6 0 -15 z" fill="#f7c948" ${OL} stroke-width="1.6"/>
      <path d="M${x} ${y - 11} q3 5 0 8 q-3 -3 0 -8 z" fill="#fbe08a"/>`);
  }
  if (kind === 'doll') {
    return wrap(`<path d="M${x} ${y - 20} c9 0 14 7 14 15 c0 9 -6 15 -14 15 c-8 0 -14 -6 -14 -15 c0 -8 5 -15 14 -15 z" fill="#e05a5a" ${OL}/>
      <circle cx="${x}" cy="${y - 8}" r="7.6" fill="#f8f3e7" ${OL} stroke-width="1.8"/>
      <circle cx="${x - 2.6}" cy="${y - 9}" r="1.1" fill="#3b3550"/><circle cx="${x + 2.6}" cy="${y - 9}" r="1.1" fill="#3b3550"/>
      <path d="M${x - 2} ${y - 4.6} q2 1.8 4 0" stroke="#c0455f" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <path d="M${x - 8} ${y + 4} q8 4 16 0" stroke="#f7c948" stroke-width="3" fill="none"/>`);
  }
  if (kind === 'basketball') {
    return wrap(`<circle cx="${x}" cy="${y}" r="15" fill="#e07b39" ${OL}/>
      <path d="M${x - 15} ${y} h30" stroke="#8f4526" stroke-width="2"/>
      <path d="M${x} ${y - 15} v30" stroke="#8f4526" stroke-width="2"/>
      <path d="M${x - 11} ${y - 11} q11 11 0 22 M${x + 11} ${y - 11} q-11 11 0 22" stroke="#8f4526" stroke-width="2" fill="none"/>`);
  }
  if (kind === 'football') {
    return wrap(`<circle cx="${x}" cy="${y}" r="15" fill="#f4f6fa" ${OL}/>
      <path d="M${x} ${y - 6.5} l6.2 4.5 l-2.4 7.3 l-7.6 0 l-2.4 -7.3 z" fill="#2c313a"/>
      <path d="M${x - 15} ${y - 1} l4 -3 M${x + 15} ${y - 1} l-4 -3 M${x - 9} ${y + 12} l2 -4 M${x + 9} ${y + 12} l-2 -4" stroke="#2c313a" stroke-width="2.6" stroke-linecap="round"/>`);
  }
  if (kind === 'drum') {
    return wrap(`<path d="M${x - 14} ${y - 16} L${x + 14} ${y - 16} L${x + 5} ${y} L${x + 14} ${y + 16} L${x - 14} ${y + 16} L${x - 5} ${y} Z" fill="#b5651d" ${OL}/>
      <path d="M${x - 13} ${y - 13} l4 6 l-4 6 l4 6 M${x + 13} ${y - 13} l-4 6 l4 6 l-4 6" stroke="#f2e3c8" stroke-width="1.8" fill="none"/>
      <path d="M${x - 14} ${y - 16} q14 -5 28 0" stroke="#8f4526" stroke-width="2.4" fill="none"/>`);
  }
  if (kind === 'camera') {
    return wrap(`<rect x="${x - 16}" y="${y - 12}" width="32" height="24" rx="5" fill="#2c313a" ${OL}/>
      <rect x="${x - 6}" y="${y - 16}" width="12" height="5" rx="2" fill="#3b4250" ${OL} stroke-width="1.6"/>
      <circle cx="${x}" cy="${y}" r="8.4" fill="#8fb8e8" ${OL} stroke-width="1.8"/>
      <circle cx="${x}" cy="${y}" r="4" fill="#3b6fa8"/>
      <circle cx="${x + 11}" cy="${y - 6}" r="2" fill="#f7c948"/>`);
  }
  if (kind === 'bubble') {
    return `<g transform="rotate(${rot} ${x} ${y})">
      <path d="M${x - 30} ${y - 26} l60 0 q7 0 7 7 l0 18 q0 7 -7 7 l-38 0 l-11 10 l0 -10 l-11 0 q-7 0 -7 -7 l0 -18 q0 -7 7 -7 z" fill="#fff" ${OL}/>
      <text x="${x}" y="${y - 9}" text-anchor="middle" font-size="13" font-family="system-ui,sans-serif" font-weight="700" fill="#3b3550">Hola!</text>
    </g>`;
  }
  return '';
}

function backpackSVG(c, side) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round"`;
  const x = side === 'left' ? 92 : 148;
  return `<g>
    <rect x="${x - 16}" y="${140}" width="32" height="46" rx="10" fill="${c.topShade}" ${OL}/>
    <path d="M${x - 12} 152 q12 6 24 0" stroke="${LINE}" stroke-width="1.8" fill="none" opacity=".6"/>
    <rect x="${x - 6}" y="160" width="12" height="10" rx="3" fill="${c.top}" ${OL} stroke-width="1.6"/>
  </g>`;
}

/* ---------------- الأذرع ---------------- */
/* ---------------- الوضعيات: كل شخصية لها وقفة ----------------
   l/r = شكل الذراع، lh/rh = مكان الإيد، pr = مكان الأداة اليمين، pl = الأداة الشمال */
const POSES = {
  hip:       { l: 'hip',  lh: [99, 173],  r: 'in',    rh: [160, 186], pr: [170, 192], pl: [82, 158] },
  up:        { l: 'down', lh: [77, 190],  r: 'up',    rh: [172, 116], pr: [180, 102], pl: [82, 158] },
  shoulder:  { l: 'down', lh: [77, 190],  r: 'bent',  rh: [166, 128], pr: [178, 118], pl: [82, 158] },
  chest:     { l: 'down', lh: [77, 190],  r: 'front', rh: [148, 166], pr: [146, 176], pl: [82, 158] },
  front:     { l: 'in',   lh: [94, 182],  r: 'front', rh: [150, 176], pr: [148, 186], pl: [82, 158] },
  pocket:    { l: 'in',   lh: [86, 180],  r: 'in',    rh: [152, 186], pr: [176, 208], pl: [82, 158] },
  shoulderL: { l: 'up',   lh: [96, 132],  r: 'out',   rh: [168, 176], pr: [176, 178], pl: [86, 104] },
};

function armsSVG(c, state) {
  const OL = `stroke="${LINE}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"`;
  const sleeveL = `<path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${c.top}" ${OL}/>`;
  const cuffL = `<rect x="68" y="176" width="19" height="10" rx="5" fill="${c.topShade}" ${OL} stroke-width="1.8"/>`;
  const hand = (cx, cy, r = 9.4) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.skin}" ${OL}/>`;

  const leftProp = (kind) => {
    if (kind === 'book') return propSVG('book', 84, 158, -8);
    if (kind === 'baguette') return propSVG('baguette', 82, 158, -22);
    return '';
  };

  if (state === 'happy') {
    return `
      ${sleeveL}${cuffL}${hand(77, 190)}
      ${leftProp(c.leftProp)}
      <path d="M150 138 c16 -2 26 -12 31 -27 l-14 -7 c-4 11 -11 17 -22 20 z" fill="${c.top}" ${OL}/>
      <g transform="rotate(22 186 96)">
        <circle cx="186" cy="96" r="10" fill="${c.skin}" ${OL}/>
        <path d="M177 89 l-3 -11 M184 86 l0 -13 M192 89 l4 -11 M198 95 l7 -6" stroke="${c.skin}" stroke-width="5.4" stroke-linecap="round"/>
        <path d="M177 89 l-3 -11 M184 86 l0 -13 M192 89 l4 -11 M198 95 l7 -6" stroke="${LINE}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".3"/>
      </g>
      ${c.rightProp === 'tablet' ? propSVG('tablet', 176, 150, 8) : ''}`;
  }
  if (state === 'think') {
    return `
      ${sleeveL}${cuffL}${hand(77, 190)}
      ${leftProp(c.leftProp)}
      <path d="M150 138 c11 10 9 25 -3 33 l-10 -10 c8 -6 10 -13 6 -19 z" fill="${c.top}" ${OL}/>
      <g transform="rotate(-18 141 104)">${hand(141, 104, 9.8)}</g>
      <path d="M136 96 q5 -6 11 -2" stroke="${c.skinDark}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".45"/>`;
  }
  if (state === 'sad') {
    return `
      ${sleeveL}${cuffL}${hand(77, 192)}
      ${leftProp(c.leftProp)}
      <path d="M150 138 c13 6 18 20 17 35 l-14 2 c1 -12 -2 -22 -10 -27 z" fill="${c.top}" ${OL}/>
      ${hand(165, 212)}`;
  }
  /* idle / talk */
  const rp = c.rightProp;
  const P = POSES[c.pose];
  if (P) {
    const tube = (d, w = 15.5) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w + 3.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c.top}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const armL = {
      down: `<path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${c.top}" ${OL}/><rect x="68" y="176" width="19" height="10" rx="5" fill="${c.topShade}" ${OL} stroke-width="1.8"/>`,
      hip: tube('M92 142 L68 168 L96 174'),
      in: tube('M92 142 L86 176'),
      up: tube('M92 142 L76 152 L94 130')
    }[P.l] || '';
    const armR = {
      out: `<path d="M150 138 c15 1 24 10 26 23 l-14 5 c-2 -10 -7 -17 -16 -20 z" fill="${c.top}" ${OL}/>`,
      in: tube('M150 142 L158 178'),
      up: tube('M150 142 L170 120'),
      bent: tube('M150 142 L170 132'),
      front: tube('M150 142 L146 172')
    }[P.r] || '';
    const px = P.pr[0], py = P.pr[1], lx = P.pl[0], ly = P.pl[1];
    return `
      ${armL}
      ${c.leftProp === 'baguette' ? propSVG('baguette', lx, ly, -42) : ''}
      ${armR}
      ${rp === 'fan' ? propSVG('fan', px, py, 6) : ''}
      ${rp === 'diya' ? propSVG('diya', px, py, 0) : ''}
      ${rp === 'doll' ? propSVG('doll', px, py, 0) : ''}
      ${rp === 'basketball' ? propSVG('basketball', px, py, 0) : ''}
      ${rp === 'football' ? propSVG('football', px, py, 0) : ''}
      ${rp === 'drum' ? propSVG('drum', px, py, 0) : ''}
      ${rp === 'camera' ? propSVG('camera', px, py, -4) : ''}
      ${hand(P.lh[0], P.lh[1])}
      ${hand(P.rh[0], P.rh[1])}`;
  }
  return `
    ${sleeveL}${cuffL}${hand(77, 190)}
    ${leftProp(c.leftProp)}
    <path d="M150 138 c15 1 24 10 26 23 l-14 5 c-2 -10 -7 -17 -16 -20 z" fill="${c.top}" ${OL}/>
    ${rp === 'phone' ? propSVG('phone', 167, 133, -10) : ''}
    ${rp === 'tablet' ? propSVG('tablet', 176, 150, 8) : ''}
    ${rp === 'flag' ? propSVG('flag', 168, 150, 4) : ''}
    ${rp === 'globe' ? propSVG('globe', 176, 140, 0) : ''}
    ${rp === 'passport' ? propSVG('passport', 168, 148, -6) : ''}
    ${rp === 'bubble' ? propSVG('bubble', 186, 108, 0) : ''}
    ${rp === 'fan' ? propSVG('fan', 170, 166, 8) : ''}
    ${rp === 'diya' ? propSVG('diya', 201, 183, 0) : ''}
    ${rp === 'doll' ? propSVG('doll', 174, 170, 0) : ''}
    ${rp === 'basketball' ? propSVG('basketball', 176, 178, 0) : ''}
    ${rp === 'football' ? propSVG('football', 176, 178, 0) : ''}
    ${rp === 'drum' ? propSVG('drum', 174, 174, 0) : ''}
    ${rp === 'camera' ? propSVG('camera', 170, 164, -6) : ''}
    ${hand(168, 176)}`;
}

function charSVG(id, state = 'idle', cls = '') {
  const c = CAST[id] || CAST.layla;
  return `<svg class="cast s-${state} ${cls}" viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${c.ar}">
    <style>
      .cast .m-open{display:none}
      .cast.talking .m-open{display:block}
      .cast.talking .m-closed{display:none}
      .cast .head{transform-box:fill-box;transform-origin:50% 92%}
      .cast.s-idle .bob,.cast.talking .bob{animation:castBob 3.4s ease-in-out infinite}
      .cast.s-happy .head{animation:castHop .9s ease}
      .cast.s-sad .head{animation:castSway 2.6s ease-in-out infinite}
      @keyframes castBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
      @keyframes castHop{0%,100%{transform:translateY(0)}35%{transform:translateY(-7px)}}
      @keyframes castSway{0%,100%{transform:rotate(0)}50%{transform:rotate(2deg)}}
      .cast .cast-eyes{transform-box:fill-box;transform-origin:50% 50%;animation:castBlink 5.4s ease-in-out infinite}
      .cast.s-happy .cast-eyes,.cast.s-sad .cast-eyes{animation:none}
      @keyframes castBlink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}
      @media (prefers-reduced-motion: reduce){.cast .cast-eyes{animation:none}}
      @media (prefers-reduced-motion: reduce){.cast .bob,.cast .head{animation:none!important}}
    </style>
    <g class="bob">
      ${lowerSVG(c)}
      ${c.leftProp === 'backpack' ? backpackSVG(c, 'left') : ''}
      ${torsoSVG(c)}
      <g class="head-wrap">${hairSVG(c, state)}</g>
      ${c.rightProp === 'headset' ? headsetSVG(c) : ''}
      ${armsSVG(c, state)}
    </g>
  </svg>`;
}

function laylaSVG(state = 'idle', cls = '') { return charSVG('layla', state, cls); }

/* ---------- lip-sync حقيقي من الصوت (Web Audio API) ---------- */
/* analyser واحد مشترك لعنصر الصوت الواحد في التطبيق، وأي شخصية تشتغل عليه */
const _LS = { el: null, ctx: null, an: null, data: null, dead: false };
function _analyser(audioEl) {
  if (_LS.dead) return null;
  try {
    if (_LS.el !== audioEl) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { _LS.dead = true; return null; }
      const ctx = new AC();
      const src = ctx.createMediaElementSource(audioEl);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.5;
      src.connect(an);
      an.connect(ctx.destination);
      _LS.el = audioEl; _LS.ctx = ctx; _LS.an = an;
      _LS.data = new Uint8Array(an.fftSize);
    }
    if (_LS.ctx.state === 'suspended') _LS.ctx.resume();
    return _LS.an;
  } catch (e) { _LS.dead = true; return null; }
}

function mountLipSync(svgEl, audioEl, onLevel) {
  const open = svgEl.querySelector('.m-open');
  const closed = svgEl.querySelector('.m-closed');
  if (!open || !closed) return null;
  let raf = 0, t0 = 0, v = 0, running = false;

  function setMouth(x) {
    open.style.transform = 'scaleY(' + (0.12 + x).toFixed(3) + ')';
    open.style.opacity = x > 0.05 ? '1' : '0';
    closed.style.opacity = x > 0.05 ? '0' : '1';
    if (onLevel) onLevel(x);
  }
  function loop(ts) {
    if (!running) return;
    const an = _LS.an;
    let target;
    if (an) {
      an.getByteTimeDomainData(_LS.data);
      let sum = 0;
      for (let i = 0; i < _LS.data.length; i++) { const d = (_LS.data[i] - 128) / 128; sum += d * d; }
      const rms = Math.sqrt(sum / _LS.data.length);
      target = Math.min(1, Math.pow(rms * 9, 0.72));
    } else {
      /* مفيش تحليل صوت متاح: حركة تقديرية بمقاطع متغيرة بدل لوب ثابت */
      const t = (ts - t0) / 1000;
      target = 0.18 + 0.55 * Math.abs(Math.sin(t * 7.1) * Math.sin(t * 2.3 + 0.7));
    }
    v += (target - v) * (target > v ? 0.55 : 0.22);
    setMouth(v);
    raf = requestAnimationFrame(loop);
  }
  return {
    start() {
      if (running) return;
      if (audioEl) _analyser(audioEl);
      running = true; t0 = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; v = 0;
      setMouth(0);
    }
  };
}

window.CastKit = { CAST, charSVG, laylaSVG, mountLipSync };
})();
