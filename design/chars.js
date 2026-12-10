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
    ? `<path class="ch-beak" d="M80 66 q11 2 11 8 q0 9 -11 9 q-11 0 -11 -9 q0 -6 11 -8 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.4"/>`
    : `<path class="ch-beak" d="M80 66 q9 2 9 6 q0 6 -9 6 q-9 0 -9 -6 q0 -4 9 -6 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.4"/>`;
  const sadMouth = mood === 'sad' ? `<path d="M73 82 q7 -5 14 0" fill="none" stroke="#d98a1f" stroke-width="2.6" stroke-linecap="round"/>` : '';
  const wingUp = mood === 'cheer';
  return `<svg class="ch ch-parrot${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="153" rx="27" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <path class="ch-tail" d="M58 126 C46 138 42 152 50 156 C60 158 70 148 76 134 Z" fill="${C}" fill-opacity=".45" stroke="${C}" stroke-width="3" stroke-linejoin="round"/>
    <path class="ch-crest" d="M66 22 C58 12 60 2 70 0 C72 8 74 14 78 18 Z M80 16 C80 6 86 0 94 1 C92 8 90 14 88 18 Z M94 22 C100 14 108 12 114 16 C108 20 102 24 98 28 Z" fill="${C}" fill-opacity=".45" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
    <path class="ch-blob" d="M80 16 C100 16 116 31 116 50 C116 60 112 68 105 73 C124 81 134 97 134 114 C134 139 110 154 80 154 C50 154 26 139 26 114 C26 97 36 81 55 73 C48 68 44 60 44 50 C44 31 60 16 80 16 Z" fill="${C}" fill-opacity=".16" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="57" rx="31" ry="27" fill="#ffffff" fill-opacity=".07"/>
    <ellipse cx="80" cy="120" rx="25" ry="23" fill="#ffffff" fill-opacity=".06"/>
    <g class="ch-wing ch-wing-l" style="transform-origin:44px 96px"><path d="M46 90 C30 94 24 112 30 128 C36 138 48 132 50 116 C51 106 50 96 46 90 Z" fill="${C}" fill-opacity=".45" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    <g class="ch-wing ch-wing-r" style="transform-origin:116px 96px"><path d="M114 90 C130 94 136 112 130 128 C124 138 112 132 110 116 C109 106 110 96 114 90 Z" fill="${C}" fill-opacity=".45" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    ${blush(mood, 58, 102, 62)}
    ${eyes(mood, C, 66, 94, 50, 6.4)}
    ${beak}${sadMouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="126" cy="34" r="3" fill="${C}" opacity=".7"/><circle cx="132" cy="24" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M26 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M134 44 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
    <path d="M70 152 v6 M90 152 v6" stroke="#ffb84d" stroke-width="3.6" stroke-linecap="round"/>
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
  const mouth = mood === 'sad'
    ? `<path d="M74 84 q6 -4 12 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`
    : mood === 'happy' || mood === 'cheer'
      ? `<path d="M72 80 q8 10 16 0" fill="none" stroke="#0a1016" stroke-width="2.8" stroke-linecap="round"/>`
      : `<path d="M75 82 q5 4 10 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`;
  const specs = `<g class="ch-specs" fill="none" stroke="#cfe6ff" stroke-width="2.4" opacity=".85">
      <circle cx="68" cy="54" r="11"/><circle cx="92" cy="54" r="11"/><path d="M79 54 h2"/>
    </g>`;
  return `<svg class="ch ch-turtle${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="154" rx="30" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <g class="ch-legs"><ellipse cx="46" cy="140" rx="12" ry="8" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3"/><ellipse cx="114" cy="140" rx="12" ry="8" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3"/></g>
    <path class="ch-shell" d="M80 78 C112 78 134 98 134 122 C134 140 110 150 80 150 C50 150 26 140 26 122 C26 98 48 78 80 78 Z" fill="${C}" fill-opacity=".22" stroke="${C}" stroke-width="3.6"/>
    <g class="ch-shell-pattern" fill="none" stroke="${C}" stroke-width="1.8" opacity=".4">
      <path d="M80 92 v50 M60 100 l-4 40 M100 100 l4 40"/>
      <path d="M62 116 q18 8 36 0"/>
    </g>
    <path class="ch-neck" d="M70 74 h20 v10 h-20 Z" fill="${C}" fill-opacity=".3"/>
    <circle class="ch-head" cx="80" cy="54" r="27" fill="${C}" fill-opacity=".34" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="60" rx="19" ry="15" fill="#ffffff" fill-opacity=".08"/>
    ${blush(mood, 58, 102, 68)}
    ${eyes(mood, C, 68, 92, 54, 6.6)}
    ${specs}
    ${mouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="128" cy="34" r="3" fill="${C}" opacity=".7"/><circle cx="134" cy="24" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M22 42 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 44 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
  </g>
</svg>`;
}
