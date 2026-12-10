/* كاست الشخصيات الجديد — شخصية كاملة الجسم بأسلوب flat vector بخطوط رفيعة، SVG جوه الكود من غير مكتبات.
   laylaSVG(state, cls) : idle | happy | sad | think | talk
   mountLipSync(svgEl, audioEl, onLevel) : بيحرّك الفم من الـwaveform الحقيقي (Web Audio API + AnalyserNode). */

const C = {
  line: '#3b3550',
  skin: '#f4bb90', skinShade: '#e6a67c', skinDark: '#cf8b62',
  blush: '#f28f7d',
  hijab: '#f9f9f7', hijabShade: '#e7e9ef', hijabDeep: '#d3d7e1',
  hoodie: '#4a86d8', hoodieShade: '#3a6fbb', hoodieLight: '#72a6ea',
  skirt: '#2c3c58', skirtShade: '#22304a',
  shoe: '#ef7d92', shoeShade: '#d4637a', sole: '#fdf8f8',
  book: '#2f8172', bookPage: '#f8f3e7', bookShade: '#256a5d',
  phone: '#2c313a', phoneScreen: '#5aa9e6',
  mouth: '#8a3c35', tongue: '#e07a70', teeth: '#ffffff'
};
const OL = `stroke="${C.line}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"`;

/* ---------------- الوش ---------------- */
function faceSVG(state) {
  const brows = {
    idle:  `<path d="M101 72 q8 -4 15 0"/><path d="M124 72 q8 -4 15 0"/>`,
    talk:  `<path d="M101 72 q8 -4 15 0"/><path d="M124 72 q8 -4 15 0"/>`,
    happy: `<path d="M101 70 q8 -6 15 -1"/><path d="M124 69 q8 -5 15 1"/>`,
    sad:   `<path d="M101 74 q8 4 15 -2"/><path d="M124 72 q8 -6 15 2"/>`,
    think: `<path d="M101 68 q8 -6 15 -2"/><path d="M124 70 q8 -2 15 4"/>`
  }[state] || '';
  const browSVG = `<g fill="none" ${OL} stroke-width="2.1">${brows}</g>`;

  let eyes;
  if (state === 'happy') {
    eyes = `<g fill="none" ${OL} stroke-width="2.6"><path d="M102 84 q7 -9 13 0"/><path d="M125 84 q7 -9 13 0"/></g>`;
  } else if (state === 'sad') {
    eyes = `<ellipse cx="108" cy="86" rx="4.4" ry="5" fill="${C.line}"/><ellipse cx="132" cy="86" rx="4.4" ry="5" fill="${C.line}"/>
            <circle cx="109.5" cy="84.2" r="1.4" fill="#fff"/><circle cx="133.5" cy="84.2" r="1.4" fill="#fff"/>`;
  } else if (state === 'think') {
    eyes = `<g fill="none" ${OL} stroke-width="2.6"><path d="M102 86 q7 -6 13 0"/></g>
            <ellipse cx="132" cy="85" rx="4.2" ry="4.8" fill="${C.line}"/><circle cx="133.5" cy="83.4" r="1.3" fill="#fff"/>`;
  } else {
    eyes = `<ellipse cx="108" cy="85" rx="4.6" ry="5.2" fill="${C.line}"/><ellipse cx="132" cy="85" rx="4.6" ry="5.2" fill="${C.line}"/>
            <circle cx="109.5" cy="83" r="1.6" fill="#fff"/><circle cx="133.5" cy="83" r="1.6" fill="#fff"/>`;
  }

  const closedMouth = state === 'sad'
    ? `<path d="M113 109 q7 -5 14 0" fill="none" stroke="${C.mouth}" stroke-width="2.8" stroke-linecap="round"/>`
    : state === 'think'
    ? `<ellipse cx="120" cy="106" rx="4.2" ry="3.6" fill="${C.mouth}"/>`
    : state === 'happy'
    ? `<path d="M111 103 q9 8 18 0" fill="none" stroke="${C.mouth}" stroke-width="2.8" stroke-linecap="round"/>`
    : state === 'talk'
    ? `<path d="M113 104 q7 5 14 0" fill="none" stroke="${C.mouth}" stroke-width="2.6" stroke-linecap="round"/>`
    : `<path d="M114 105 q6 3.6 12 0" fill="none" stroke="${C.mouth}" stroke-width="2.5" stroke-linecap="round"/>`;

  return `
    ${browSVG}
    ${eyes}
    <ellipse cx="99" cy="98" rx="7" ry="4.4" fill="${C.blush}" opacity=".5"/>
    <ellipse cx="141" cy="98" rx="7" ry="4.4" fill="${C.blush}" opacity=".5"/>
    <path d="M120 91 q3 4.6 -1.4 5.6" fill="none" stroke="${C.skinDark}" stroke-width="2.1" stroke-linecap="round"/>
    <g class="m-closed">${closedMouth}</g>
    <g class="m-open" style="transform-box:fill-box;transform-origin:50% 25%;transform:scaleY(0.12);opacity:0">
      <ellipse cx="120" cy="107" rx="8.4" ry="6.6" fill="${C.mouth}" ${OL} stroke-width="1.5"/>
      <ellipse cx="120" cy="104" rx="6.4" ry="2.4" fill="${C.teeth}"/>
      <ellipse cx="120" cy="110.6" rx="5.2" ry="2.6" fill="${C.tongue}"/>
    </g>`;
}

/* ---------------- الراس والطرحة ---------------- */
function headSVG(state) {
  const tilt = state === 'think' ? -5 : state === 'sad' ? 5 : 0;
  return `
  <g class="head" transform="rotate(${tilt} 120 90)">
    <path d="M110 112 l20 0 l0 16 q-10 5 -20 0 z" fill="${C.skinShade}" ${OL}/>
    <ellipse cx="120" cy="80" rx="37" ry="41" fill="${C.hijab}" ${OL}/>
    <path d="M109 104 c-2 12 -1 22 2 31 c3 2 15 2 18 0 c3 -9 4 -19 2 -31 z" fill="${C.hijab}" ${OL}/>
    <path d="M120 39 c-20 0 -34 15 -36 34 c6 -17 19 -27 36 -27 c17 0 30 10 36 27 c-2 -19 -16 -34 -36 -34 z" fill="${C.hijabShade}" opacity=".5"/>
    <ellipse cx="120" cy="88" rx="29" ry="31" fill="${C.skin}" ${OL}/>
    <path d="M120 57 c-14 0 -25 9 -28 22 c6 -10 16 -15 28 -15 c12 0 22 5 28 15 c-3 -13 -14 -22 -28 -22 z" fill="${C.hijabShade}" opacity=".35"/>
    ${faceSVG(state)}
    <path d="M106 113 q14 10 28 0 q-2 10 -14 10 q-12 0 -14 -10 z" fill="${C.hijab}" ${OL}/>
    <path d="M109 115 q11 7 22 0" stroke="${C.hijabDeep}" stroke-width="1.5" fill="none" opacity=".6"/>
  </g>`;
}

/* ---------------- النص السفلي: رجلين وجيبة وجزمة ---------------- */
function lowerSVG() {
  return `
  <ellipse cx="120" cy="336" rx="52" ry="9.5" fill="#e6edf6" opacity=".9"/>
  <rect x="107" y="288" width="12" height="30" rx="5.5" fill="${C.skirt}" ${OL}/>
  <rect x="122" y="288" width="12" height="30" rx="5.5" fill="${C.skirt}" ${OL}/>
  <g>
    <path d="M96 318 q0 -10 11 -10 l13 0 q7 0 7 7 l0 6 q0 7 -8 7 l-16 0 q-7 0 -7 -7 z" fill="${C.shoe}" ${OL}/>
    <path d="M120 314 q8 -1 9 5" stroke="${C.shoeShade}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <rect x="96" y="323" width="32" height="7" rx="3.5" fill="${C.sole}" ${OL} stroke-width="1.9"/>
    <path d="M103 314 q8 -2 14 0" stroke="${C.shoeShade}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
    <path d="M124 318 q0 -9 10 -9 l12 0 q6.5 0 6.5 6.5 l0 6.5 q0 6 -7.5 6 l-15 0 q-6 0 -6 -6.5 z" fill="${C.shoe}" ${OL}/>
    <rect x="122" y="323" width="32" height="7" rx="3.5" fill="${C.sole}" ${OL} stroke-width="1.9"/>
    <path d="M129 314 q8 -2 14 0" stroke="${C.shoeShade}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
  </g>
  <path d="M97 198 l46 0 l13 90 q1 7 -8 7 l-56 0 q-9 0 -8 -7 z" fill="${C.skirt}" ${OL}/>
  <path d="M120 198 l23 0 l13 90 q1 7 -8 7 l-28 0 z" fill="${C.skirtShade}" opacity=".7"/>
  <path d="M108 206 q-4 42 -6 80" stroke="${C.skirtShade}" stroke-width="2" fill="none" opacity=".75"/>`;
}

/* ---------------- الهودي ---------------- */
function torsoSVG() {
  return `
  <path d="M120 126 c-16 0 -29 6 -31 18 l-4 50 q-1 11 10 12 l50 0 q11 -1 10 -12 l-4 -50 c-2 -12 -15 -18 -31 -18 z" fill="${C.hoodie}" ${OL}/>
  <path d="M120 126 c-16 0 -29 6 -31 18 l-2 11 c7 -10 18 -15 33 -15 c15 0 26 5 33 15 l-2 -11 c-2 -12 -15 -18 -31 -18 z" fill="${C.hoodieLight}" opacity=".5"/>
  <path d="M120 112 c-18 0 -30 8 -30 20 c0 7 5 11 11 11 c4 -9 11 -13 19 -13 c8 0 15 4 19 13 c6 0 11 -4 11 -11 c0 -12 -12 -20 -30 -20 z" fill="${C.hoodieShade}" ${OL}/>
  <path d="M101 176 q19 6 38 0 l2 17 q-21 6 -42 0 z" fill="${C.hoodieShade}" opacity=".85" ${OL} stroke-width="1.7"/>
  <path d="M113 134 l-1.5 19 M127 134 l1.5 19" stroke="#eef4ff" stroke-width="2.3" stroke-linecap="round"/>
  <circle cx="111.5" cy="154" r="2.3" fill="#eef4ff"/><circle cx="128.5" cy="154" r="2.3" fill="#eef4ff"/>`;
}

/* ---------------- الأذرع والإكسسوارات (فوق كل حاجة) ---------------- */
function hand(cx, cy, r = 9.4) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.skin}" ${OL}/>`;
}
function phoneSVG(x, y, rot = -8) {
  return `<g transform="rotate(${rot} ${x + 10} ${y + 17})">
    <rect x="${x}" y="${y}" width="20" height="34" rx="5" fill="${C.phone}" ${OL}/>
    <rect x="${x + 3}" y="${y + 3.2}" width="14" height="24" rx="3" fill="${C.phoneScreen}"/>
    <circle cx="${x + 10}" cy="${y + 30.6}" r="1.6" fill="#8b93a3"/>
  </g>`;
}
function bookSVG(x, y, rot) {
  return `<g transform="rotate(${rot} ${x + 22} ${y + 16})">
    <path d="M${x} ${y} l44 -7 l4 36 l-44 7 z" fill="${C.book}" ${OL}/>
    <path d="M${x + 4} ${y + 2.6} l37 -6 l2.6 28 l-37 6 z" fill="${C.bookPage}"/>
    <path d="M${x + 22} ${y - 0.6} l1.8 29" stroke="${C.bookShade}" stroke-width="1.7"/>
    <path d="M${x + 7} ${y + 8} q11 -2 12 0 M${x + 7} ${y + 14} q11 -2 12 0 M${x + 26} ${y + 6} q10 -1 11 1 M${x + 26} ${y + 12} q10 -1 11 1" stroke="${C.bookShade}" stroke-width="1.4" fill="none" opacity=".55"/>
  </g>`;
}

function armsSVG(state) {
  if (state === 'happy') {
    return `
      <path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${C.hoodie}" ${OL}/>
      <rect x="68" y="174" width="19" height="10" rx="5" fill="${C.hoodieShade}" ${OL} stroke-width="1.8"/>
      ${hand(77, 188)}
      <path d="M150 138 c16 -2 26 -12 31 -27 l-14 -7 c-4 11 -11 17 -22 20 z" fill="${C.hoodie}" ${OL}/>
      <g transform="rotate(22 186 96)">
        <circle cx="186" cy="96" r="10" fill="${C.skin}" ${OL}/>
        <path d="M177 89 l-3 -11 M184 86 l0 -13 M192 89 l4 -11 M198 95 l7 -6" stroke="${C.skin}" stroke-width="5.4" stroke-linecap="round"/>
        <path d="M177 89 l-3 -11 M184 86 l0 -13 M192 89 l4 -11 M198 95 l7 -6" stroke="${C.line}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".3"/>
      </g>
      <path d="M90 138 c-12 7 -16 22 -15 36 l14 2 c0 -13 4 -24 11 -29 z" fill="${C.hoodie}" ${OL}/>
      <rect x="70" y="150" width="20" height="26" rx="10" fill="${C.hoodie}" ${OL} transform="rotate(12 80 163)"/>
      ${hand(80, 178)}
      ${bookSVG(60, 140, -8)}`;
  }
  if (state === 'think') {
    return `
      <path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${C.hoodie}" ${OL}/>
      <rect x="68" y="174" width="19" height="10" rx="5" fill="${C.hoodieShade}" ${OL} stroke-width="1.8"/>
      ${hand(77, 188)}
      <path d="M150 138 c11 10 9 25 -3 33 l-10 -10 c8 -6 10 -13 6 -19 z" fill="${C.hoodie}" ${OL}/>
      <g transform="rotate(-18 141 104)">${hand(141, 104, 9.8)}</g>
      <path d="M136 96 q5 -6 11 -2" stroke="${C.skinDark}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".45"/>
      <path d="M90 138 c-12 7 -16 22 -15 36 l14 2 c0 -13 4 -24 11 -29 z" fill="${C.hoodie}" ${OL}/>
      <rect x="70" y="150" width="20" height="26" rx="10" fill="${C.hoodie}" ${OL} transform="rotate(12 80 163)"/>
      ${hand(80, 178)}
      ${bookSVG(60, 140, -8)}`;
  }
  if (state === 'sad') {
    return `
      <path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${C.hoodie}" ${OL}/>
      <rect x="68" y="176" width="19" height="10" rx="5" fill="${C.hoodieShade}" ${OL} stroke-width="1.8"/>
    ${hand(77, 190)}
      <path d="M150 138 c13 6 18 20 17 35 l-14 2 c1 -12 -2 -22 -10 -27 z" fill="${C.hoodie}" ${OL}/>
      ${phoneSVG(152, 172, 8)}
      ${hand(165, 212)}`;
  }
  /* idle / talk */
  return `
    <path d="M90 138 c-13 7 -17 22 -16 37 l14 2 c0 -14 4 -25 11 -30 z" fill="${C.hoodie}" ${OL}/>
    <rect x="68" y="176" width="19" height="10" rx="5" fill="${C.hoodieShade}" ${OL} stroke-width="1.8"/>
    ${hand(77, 190)}
    <path d="M150 138 c15 1 24 10 26 23 l-14 5 c-2 -10 -7 -17 -16 -20 z" fill="${C.hoodie}" ${OL}/>
    ${phoneSVG(157, 116, -10)}
    ${hand(168, 156)}`;
}

export function laylaSVG(state = 'idle', cls = '') {
  return `<svg class="cast s-${state} ${cls}" viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ليلى">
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
      @media (prefers-reduced-motion: reduce){.cast .bob,.cast .head{animation:none!important}}
    </style>
    <g class="bob">
      ${lowerSVG()}
      ${torsoSVG()}
      ${headSVG(state)}
      ${armsSVG(state)}
    </g>
  </svg>`;
}

/* ---------- lip-sync حقيقي من الصوت ---------- */
export function mountLipSync(svgEl, audioEl, onLevel) {
  const open = svgEl.querySelector('.m-open');
  const closed = svgEl.querySelector('.m-closed');
  if (!open || !closed) return null;
  let ctx = null, analyser = null, data = null, raf = 0;
  const s = { v: 0 };

  function setMouth(v) {
    open.style.transform = `scaleY(${(0.12 + v * 1.0).toFixed(3)})`;
    open.style.opacity = v > 0.05 ? '1' : '0';
    closed.style.opacity = v > 0.05 ? '0' : '1';
    if (onLevel) onLevel(v);
  }
  function loop() {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) { const x = (data[i] - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / data.length);
    const target = Math.min(1, Math.pow(rms * 9, 0.72));
    s.v += (target - s.v) * (target > s.v ? 0.6 : 0.25);
    setMouth(s.v);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      const src = ctx.createMediaElementSource(audioEl);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.5;
      data = new Uint8Array(analyser.fftSize);
      src.connect(analyser);
      analyser.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    svgEl.classList.add('talking');
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    s.v = 0;
    setMouth(0);
    svgEl.classList.remove('talking');
  }
  ['play', 'playing'].forEach(e => audioEl.addEventListener(e, start));
  ['ended', 'pause'].forEach(e => audioEl.addEventListener(e, stop));
  return { start, stop, setMouth };
}
