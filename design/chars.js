/* كاست الشخصيات — SVG خالص، مفيش مكتبات */
const CH = {
  parrot: { name: 'كوكو', col: '#3ddc97', kind: 'بغبغان' },
  cat:    { name: 'مشمش', col: '#ffa94d', kind: 'قطة' },
  turtle: { name: 'تُرتو', col: '#6cb8ff', kind: 'سلحفاة' },
};

function eyes(mood, col, cx1, cx2, cy, r) {
  const pupil = (x, y, pr) => `<circle class="ch-pupil" cx="${x}" cy="${y}" r="${pr}" fill="#0a1016"/>`;
  if (mood === 'happy' || mood === 'cheer') {
    const w = mood === 'cheer' ? 11 : 9;
    return `<path class="ch-eye-open" d="M${cx1 - w},${cy + 3} q${w},-${w} ${w * 2},0" fill="none" stroke="#0a1016" stroke-width="4" stroke-linecap="round"/>`
      + `<path class="ch-eye-open" d="M${cx2 - w},${cy + 3} q${w},-${w} ${w * 2},0" fill="none" stroke="#0a1016" stroke-width="4" stroke-linecap="round"/>`;
  }
  if (mood === 'sad') {
    return `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/><circle cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/>`
      + pupil(cx1 - 1, cy + 3, r * .5) + pupil(cx2 + 1, cy + 3, r * .5)
      + `<path d="M${cx1 - r - 1},${cy - r - 2} q${r},${-4} ${r * 2},2" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path d="M${cx2 - r + 1},${cy - r - 2} q${r},${-4} ${r * 2},-2" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path class="ch-tear" d="M${cx2 + r - 2},${cy + r} q4,7 0,10 q-5,-3 0,-10 Z" fill="#7fd7ff"/>`;
  }
  if (mood === 'think') {
    return `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/><circle cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/>`
      + pupil(cx1 + 3, cy - 2, r * .45) + pupil(cx2 + 3, cy - 2, r * .45)
      + `<path d="M${cx1 - r},${cy - 1} h${r * 2}" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path d="M${cx2 - r - 2},${cy - r - 3} q${r + 2},-6 ${r * 2 + 4},-1" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<circle class="ch-eye" cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".94"/>`
    + `<circle class="ch-eye" cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".94"/>`
    + pupil(cx1 + 1, cy + 1, r * .55) + pupil(cx2 + 1, cy + 1, r * .55)
    + `<circle cx="${cx1 - 1.5}" cy="${cy - 2.5}" r="1.6" fill="#fff"/><circle cx="${cx2 - 1.5}" cy="${cy - 2.5}" r="1.6" fill="#fff"/>`;
}
function blush(mood, cx1, cx2, cy) {
  if (mood !== 'happy' && mood !== 'cheer') return '';
  return `<ellipse cx="${cx1}" cy="${cy}" rx="7" ry="4" fill="#ff7d9c" opacity=".45"/><ellipse cx="${cx2}" cy="${cy}" rx="7" ry="4" fill="#ff7d9c" opacity=".45"/>`;
}

/* ============ كوكو البغبغان ============ */
function parrotSVG(mood = 'idle', cls = '') {
  const C = CH.parrot.col;
  const open = mood === 'cheer' || mood === 'happy';
  const beak = open
    ? `<path class="ch-beak" d="M80 62 C90 63 94 70 91 77 C88 83 84 86 80 86 C76 86 72 83 69 77 C66 70 70 62 80 62 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.6" stroke-linejoin="round"/>
       <path d="M73 78 q7 5 14 0" fill="none" stroke="#d98a1f" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
    : `<path class="ch-beak" d="M80 62 C89 63 93 69 90 75 C87 81 84 84 80 84 C76 84 73 81 70 75 C67 69 71 63 80 62 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.6" stroke-linejoin="round"/>
       <path d="M80 69 v9" stroke="#d98a1f" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>`;
  const sadMouth = mood === 'sad' ? `<path d="M72 82 q8 -5 16 0" fill="none" stroke="#d98a1f" stroke-width="2.6" stroke-linecap="round"/>` : '';
  return `<svg class="ch ch-parrot${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="154" rx="27" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <g class="ch-tail">
      <path d="M74 136 C66 146 58 156 50 158 C56 148 62 140 68 134 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M86 136 C94 146 102 156 110 158 C104 148 98 140 92 134 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M80 140 C78 150 78 156 80 160 C82 156 82 150 80 140 Z" fill="${C}" fill-opacity=".55" stroke="${C}" stroke-width="2.4" stroke-linejoin="round"/>
    </g>
    <path class="ch-crest" d="M64 26 C54 16 56 4 68 2 C70 12 72 20 76 24 Z M80 18 C80 6 88 0 98 2 C94 10 91 17 88 22 Z M96 26 C104 16 114 14 122 19 C114 23 106 28 101 33 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
    <path class="ch-blob" d="M80 16 C100 16 116 31 116 50 C116 60 112 68 105 73 C124 81 134 97 134 114 C134 139 110 152 80 152 C50 152 26 139 26 114 C26 97 36 81 55 73 C48 68 44 60 44 50 C44 31 60 16 80 16 Z" fill="${C}" fill-opacity=".18" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="55" rx="30" ry="26" fill="#ffffff" fill-opacity=".08"/>
    <ellipse cx="80" cy="120" rx="25" ry="22" fill="#ffffff" fill-opacity=".06"/>
    <g class="ch-wing ch-wing-l" style="transform-origin:44px 96px"><path d="M46 88 C30 92 24 112 30 128 C36 138 48 132 50 116 C51 106 50 94 46 88 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    <g class="ch-wing ch-wing-r" style="transform-origin:116px 96px"><path d="M114 88 C130 92 136 112 130 128 C124 138 112 132 110 116 C109 106 110 94 114 88 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    ${blush(mood, 58, 102, 60)}
    ${eyes(mood, C, 66, 94, 48, 6.4)}
    ${beak}${sadMouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="128" cy="36" r="3" fill="${C}" opacity=".7"/><circle cx="134" cy="26" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M24 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 44 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
    <path d="M68 150 v7 M92 150 v7" stroke="#ffb84d" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;
}

/* ============ مشمش القطة ============ */
function catSVG(mood = 'idle', cls = '') {
  const C = CH.cat.col;
  const mouth = mood === 'sad'
    ? `<path d="M74 84 q6 -5 12 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`
    : mood === 'happy' || mood === 'cheer'
      ? `<path d="M70 80 q10 12 20 0" fill="none" stroke="#0a1016" stroke-width="2.8" stroke-linecap="round"/>`
      : `<path d="M74 82 q6 5 12 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`;
  return `<svg class="ch ch-cat${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="153" rx="26" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <path class="ch-tail" d="M112 128 C132 124 142 108 136 96" fill="none" stroke="${C}" stroke-width="6" stroke-linecap="round"/>
    <path class="ch-torso" d="M80 84 C104 84 118 100 118 122 C118 142 102 154 80 154 C58 154 42 142 42 122 C42 100 56 84 80 84 Z" fill="${C}" fill-opacity=".16" stroke="${C}" stroke-width="3.6"/>
    <path class="ch-ear" d="M54 44 L50 18 L74 32 Z" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3.4" stroke-linejoin="round"/>
    <path class="ch-ear" d="M106 44 L110 18 L86 32 Z" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3.4" stroke-linejoin="round"/>
    <circle class="ch-head" cx="80" cy="62" r="34" fill="${C}" fill-opacity=".34" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="72" rx="20" ry="14" fill="#ffffff" fill-opacity=".13"/>
    ${blush(mood, 56, 104, 74)}
    ${eyes(mood, C, 67, 93, 58, 6.4)}
    <path d="M80 70 l4.5 3.5 -4.5 3 -4.5 -3 Z" fill="#e8823a"/>
    ${mouth}
    <g class="ch-whisk" stroke="${C}" stroke-width="2.2" stroke-linecap="round" opacity=".95">
      <path d="M54 68 l-15 -2 M54 74 l-16 3"/><path d="M106 68 l15 -2 M106 74 l16 3"/>
    </g>
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="124" cy="36" r="3" fill="${C}" opacity=".7"/><circle cx="130" cy="26" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M24 44 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 40 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
  </g>
</svg>`;
}

/* ============ تُرتو السلحفاة ============ */
function turtleSVG(mood = 'idle', cls = '') {
  const C = CH.turtle.col;
  const D = '#2f7fbf';
  const mouth = mood === 'sad'
    ? `<path d="M74 60 q6 -4 12 0" fill="none" stroke="#0a1016" stroke-width="2.4" stroke-linecap="round"/>`
    : mood === 'happy' || mood === 'cheer'
      ? `<path d="M72 56 q8 9 16 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`
      : `<path d="M75 58 q5 4 10 0" fill="none" stroke="#0a1016" stroke-width="2.4" stroke-linecap="round"/>`;
  const specs = `<g class="ch-specs" fill="none" stroke="#e2f0ff" stroke-width="2.4">
      <circle cx="70" cy="42" r="9.5"/><circle cx="90" cy="42" r="9.5"/><path d="M79.5 42 h1"/>
      <path d="M60.5 40 l-6 -2 M99.5 40 l6 -2" stroke-linecap="round"/>
    </g>`;
  return `<svg class="ch ch-turtle${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="152" rx="34" ry="5.5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <g class="ch-legs">
      <ellipse cx="46" cy="140" rx="11" ry="8" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3"/>
      <ellipse cx="114" cy="140" rx="11" ry="8" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3"/>
      <path d="M80 140 l-7 11 h14 z" fill="${C}" fill-opacity=".45" stroke="${D}" stroke-width="2.6" stroke-linejoin="round"/>
    </g>
    <path class="ch-neck" d="M69 50 h22 v34 h-22 Z" fill="${C}" fill-opacity=".45" stroke="${D}" stroke-width="3"/>
    <path class="ch-shell" d="M80 74 C114 74 138 94 138 118 C138 138 112 148 80 148 C48 148 22 138 22 118 C22 94 46 74 80 74 Z" fill="${C}" fill-opacity=".34" stroke="${D}" stroke-width="3.6"/>
    <g class="ch-shell-pattern" fill="none" stroke="${D}" stroke-width="2" opacity=".75">
      <path d="M80 88 l17 11 v20 l-17 11 -17 -11 v-20 z" fill="${C}" fill-opacity=".3"/>
      <path d="M63 99 l-15 -6 M97 99 l15 -6 M63 119 l-15 8 M97 119 l15 8"/>
    </g>
    <path d="M24 116 C28 136 50 146 80 146 C110 146 132 136 136 116" fill="none" stroke="${D}" stroke-width="3" opacity=".6"/>
    <g class="ch-front-legs">
      <ellipse cx="34" cy="132" rx="13" ry="9" fill="${C}" fill-opacity=".5" stroke="${D}" stroke-width="3"/>
      <ellipse cx="126" cy="132" rx="13" ry="9" fill="${C}" fill-opacity=".5" stroke="${D}" stroke-width="3"/>
    </g>
    <circle class="ch-head" cx="80" cy="40" r="25" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3.6"/>
    <ellipse cx="80" cy="46" rx="17" ry="13" fill="#ffffff" fill-opacity=".14"/>
    ${blush(mood, 61, 99, 52)}
    ${eyes(mood, C, 70, 90, 42, 5.4)}
    ${specs}
    ${mouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="126" cy="30" r="3" fill="${C}" opacity=".7"/><circle cx="133" cy="20" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M22 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 42 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
  </g>
</svg>`;
}
