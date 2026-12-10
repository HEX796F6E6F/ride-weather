/* Ride Weather – animated icon set.
 * Each builder returns an <svg> string for one state. Colours come from CSS variables (icons.css).
 * Note: CSS selectors cannot reach inside <use>, so anything that is animated or styled per part is inlined.
 */
(function (root) {
  'use strict';

  const DEFS =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    '<g id="wr-arm"><path d="M0 0V-4.6M-1.3-3.4 0-2.1 1.3-3.4"/></g>' +
    '<g id="wr-mini"><path d="M0-1.7V1.7M-1.5-.85 1.5.85M-1.5.85 1.5-.85" stroke-width="1.2"/></g>' +
    '<g id="wr-star"><path d="M0-2V2M-2 0H2" stroke-width="1.2"/></g>' +
    '<g id="wr-flake"><use href="#wr-arm"/><use href="#wr-arm" transform="rotate(60)"/><use href="#wr-arm" transform="rotate(120)"/><use href="#wr-arm" transform="rotate(180)"/><use href="#wr-arm" transform="rotate(240)"/><use href="#wr-arm" transform="rotate(300)"/></g>' +
    '<g id="wr-car"><path d="M5.4 8.8 7.6 5.7c.4-.8 1.1-1.3 2-1.3h4.8c.9 0 1.6.5 2 1.3l2.2 3.1"/>' +
    '<path d="M5 9h14a1.5 1.5 0 0 1 1.5 1.5v.8a1.5 1.5 0 0 1-1.2 1.5l-.5.1v2.3a1 1 0 0 1-1 1h-1.4a1 1 0 0 1-1-1v-.8H8.6v.8a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1v-2.3l-.5-.1a1.5 1.5 0 0 1-1.2-1.5v-.8A1.5 1.5 0 0 1 5 9Z"/>' +
    '<path d="M6.7 11.4h2.1M15.2 11.4h2.1"/></g>' +
    '<clipPath id="wr-bodyclip"><path d="M5.4 8.8 7.6 5.7c.4-.8 1.1-1.3 2-1.3h4.8c.9 0 1.6.5 2 1.3l2.2 3.1Z"/>' +
    '<path d="M5 9h14a1.5 1.5 0 0 1 1.5 1.5v.8a1.5 1.5 0 0 1-1.2 1.5l-.5.1v2.3a1 1 0 0 1-1 1h-1.4a1 1 0 0 1-1-1v-.8H8.6v.8a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1v-2.3l-.5-.1a1.5 1.5 0 0 1-1.2-1.5v-.8A1.5 1.5 0 0 1 5 9Z"/></clipPath>' +
    '</defs></svg>';

  const SLASH = '<path class="ic-cut ic-cutd" d="M4 3.5 20 20.5"/><path class="ic-slash ic-cutd" d="M4 3.5 20 20.5"/>';
  const RAIN_CLOUD = '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/>';
  const CLOUD = 'M17.5 20H8.5a4 4 0 1 1 .8-7.9A5.5 5.5 0 0 1 20 14.5 2.8 2.8 0 0 1 17.5 20Z';
  const WIND = '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>';
  const THERM = '<path d="M8 4v10.5a4 4 0 1 0 4 0V4a2 2 0 0 0-4 0Z"/>';
  const SHEEN = (s) => '<g clip-path="url(#wr-bodyclip)"><path class="ic-sheen" style="--sh:' + s + 's" d="M0 3h3.2l-2.8 14H-2.8z"/></g>';

  const svg = (inner, cls, o, style) =>
    '<svg class="ic ' + (o && o.plain ? '' : (cls.pal || '')) + ' ' + (cls.x || '') + '" viewBox="0 0 24 24" aria-hidden="true"' +
    (style ? ' style="' + style + '"' : '') + (cls.data || '') + '>' + inner + '</svg>';

  /* ------------------------- Ice track geometry --------------------------- */
  const Y0 = 18.4, Y1 = 23.8, WL = 6.5, XL = 6.4, XR = 17.6;
  function tracks(A, T, t) {
    const k = 2 * Math.PI / WL, ph = 2 * Math.PI / T * t;
    let d1 = 'M', d2 = 'M';
    for (let y = Y0; y <= Y1 + 0.01; y += 0.4) {
      const off = A * Math.sin(k * (y - Y0) - ph);
      d1 += (y > Y0 ? 'L' : '') + (XL + off).toFixed(2) + ' ' + y.toFixed(2);
      d2 += (y > Y0 ? 'L' : '') + (XR + off).toFixed(2) + ' ' + y.toFixed(2);
    }
    return { d1, d2, car: A * Math.sin(-ph), k, ph };
  }
  const SPK = [[XL, 19.8, 0.9, 0], [XR, 21.2, 1.1, -0.4], [XL, 22.6, 1, -0.7], [XR, 23, 1.2, -0.2]];
  function iceLive(level, o) {
    const A = level === 3 ? 2.9 : 1.5, T = level === 3 ? 1.3 : 2.6, g = tracks(A, T, 0);
    const sp = (level === 3 ? SPK : SPK.slice(0, 2).map((s, i) => [s[0], i ? 22.2 : 20.2, 1.6 + i * 0.3, -i * 0.8]))
      .map(s => {
        const off = A * Math.sin(g.k * (s[1] - Y0));
        return '<g class="ic-sp" data-sx="' + s[0] + '" data-sy="' + s[1] + '" transform="translate(' + (s[0] + off + 1.8).toFixed(2) + ' ' + s[1] + ')"><g class="ic-spk" style="--d:' + s[2] + 's;--o:' + s[3] + 's"><use href="#wr-star"/></g></g>';
      }).join('');
    const tint = level === 3 ? '<path d="M5 9h14a1.5 1.5 0 0 1 1.5 1.5v.8a1.5 1.5 0 0 1-1.2 1.5l-.5.1v2.3a1 1 0 0 1-1 1h-1.4a1 1 0 0 1-1-1v-.8H8.6v.8a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1v-2.3l-.5-.1a1.5 1.5 0 0 1-1.2-1.5v-.8A1.5 1.5 0 0 1 5 9Z" fill="currentColor" fill-opacity=".18" stroke="none"/>' : '';
    const live = !(o && (o.plain || o.still));
    return svg('<g class="ic-car" transform="translate(' + g.car.toFixed(2) + ' 0)">' + tint + '<use href="#wr-car"/>' + SHEEN(level === 3 ? 1.3 : 2.8) + '</g>' +
      '<path class="ic-t1" d="' + g.d1 + '"/><path class="ic-t2" d="' + g.d2 + '"/>' + sp,
      { pal: level === 3 ? 'p-l3' : 'p-l2', x: 'iceic ' + (level === 3 ? 'ic-glow3' : 'ic-glow2'), data: live ? ' data-a="' + A + '" data-t="' + T + '"' : '' }, o);
  }

  /* ------------------------------ Builders -------------------------------- */
  const IC = {
    DEFS,
    rain(state, o) {
      const p = { pal: 'p-rain' };
      if (state === 'dry') return svg('<g class="ic-faded">' + RAIN_CLOUD + '</g>' + SLASH, p, o);
      if (state === 'heavy') return svg(RAIN_CLOUD + '<g class="ic-hv"><path d="M7 14.5v7" style="--d:.55s;--o:-.1s"/><path d="M10.5 16v6.5" style="--d:.42s;--o:-.35s"/><path d="M14 14.5v7" style="--d:.62s;--o:-.5s"/><path d="M17.5 15.5v6" style="--d:.48s;--o:-.25s"/></g>', p, o);
      return svg(RAIN_CLOUD + '<g class="ic-lt"><path d="M8 15.5v5.5" style="--d:1.4s;--o:-.2s"/><path d="M12 17v5" style="--d:1s;--o:-.7s"/><path d="M16 15v6" style="--d:1.7s;--o:-1.1s"/></g>', p, o);
    },
    wind(state, o, dur) {
      const p = { pal: 'p-wind' };
      if (state === 'none') return svg('<g class="ic-air ic-nw">' + WIND + '</g>' + SLASH, p, o);
      return svg('<g class="ic-air">' + WIND + '</g>', p, o, '--d:' + (dur || (state === 'strong' ? 0.6 : 2.6)) + 's');
    },
    temp(state, o, lv) {
      const l = (lv == null ? (state === 'cold' ? 0.2 : state === 'hot' ? 0.95 : 0.55) : lv).toFixed(2);
      const merc = '<path class="ic-m" style="--lv:' + l + '" d="M10 18V6"/><circle class="ic-ball' + (state === 'hot' ? ' ic-beat' : '') + '" cx="10" cy="18" r="1.8"/>';
      if (state === 'cold') return svg('<g class="ic-shiver">' + THERM + merc + '</g><g class="ic-flkw"><g class="ic-flk"><g transform="translate(18.5 6)" stroke-width="1.2"><use href="#wr-flake"/></g></g></g>', { pal: 'p-cold' }, o);
      if (state === 'hot') return svg(THERM + merc + '<g class="ic-ht"><path d="M18 3v3M21 5v3" stroke-width="1.5"/></g>', { pal: 'p-hot' }, o);
      return svg(THERM + merc + '<g class="ic-leaf"><path d="M15.5 10.5C15 6.5 18 3.5 22.5 3.5 23 7.5 20 10.8 15.5 10.5Z" stroke-width="1.5"/><path d="M15.5 10.5 14 12" stroke-width="1.5"/></g>', { pal: 'p-mild' }, o);
    },
    sky(state, o) {
      if (state === 'sunny') return svg('<g class="ic-rays"><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g><circle class="ic-core" cx="12" cy="12" r="4"/>', { pal: 'p-sun' }, o);
      if (state === 'partly') return svg('<g class="ic-rays2"><path d="M8.5 3.7V1.9M8.5 13.3v1.8M3.7 8.5H1.9M13.3 8.5h1.8M5.1 5.1 3.8 3.8M11.9 5.1l1.3-1.3M5.1 11.9l-1.3 1.3M11.9 11.9l1.3 1.3"/></g><circle cx="8.5" cy="8.5" r="3"/><g class="ic-f1"><path class="ic-cl" d="M18 21H10.5a3.5 3.5 0 1 1 .6-6.95A5 5 0 0 1 20.8 16.5 2.3 2.3 0 0 1 18 21Z"/></g>', { pal: 'p-sun' }, o);
      if (state === 'cloudy') return svg('<g class="ic-b1"><path class="ic-cl ic-back" transform="translate(-.7 -1) scale(.75)" d="' + CLOUD + '"/></g><g class="ic-f2"><path class="ic-cl" d="' + CLOUD + '"/></g>', { pal: 'p-cloud' }, o);
      if (state === 'fog') return svg('<path class="ic-cl" d="M17 11H8a4 4 0 1 1 .8-7.9A5.5 5.5 0 0 1 19.5 5.5 2.8 2.8 0 0 1 17 11Z"/><g class="ic-mist"><path class="ic-m1" d="M3 15h13"/><path class="ic-m2" d="M8 18h13"/><path class="ic-m3" d="M4 21h10"/></g>', { pal: 'p-fog' }, o);
      return svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/><g class="ic-tw"><path d="M17 3v3M15.5 4.5h3" stroke-width="1.4"/></g>', { pal: 'p-night' }, o);
    },
    snow(state, o) {
      const f = (sc, sw, x, y) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')" stroke-width="' + sw + '"><use href="#wr-flake"/></g>';
      const fall = (x, y, d, off) => '<g transform="translate(' + x + ' ' + y + ')"><g class="ic-fall" style="--d:' + d + 's;--o:' + off + 's"><use href="#wr-mini"/></g></g>';
      if (state === 'none') return svg('<g class="ic-faded">' + f(1.35, 1.3, 12, 12) + '</g>' + SLASH, { pal: 'p-l0' }, o);
      if (state === 'light') return svg('<g class="ic-spin" style="--sp:20s">' + f(0.8, 2, 12, 8) + '</g>' + fall(7, 16, 2.6, -0.4) + fall(17, 17, 3.2, -1.6), { pal: 'p-l2' }, o);
      if (state === 'heavy') return svg('<g class="ic-spin" style="--sp:12s">' + f(1.15, 1.5, 12, 8.5) + '</g>' + fall(4.5, 17, 1.5, -0.2) + fall(9.5, 19, 1.9, -1) + fall(14.5, 18, 1.3, -0.6) + fall(19.5, 17.5, 1.7, -1.3), { pal: 'p-l3' }, o);
      const tw = (x, y, d, off) => '<g transform="translate(' + x + ' ' + y + ')"><g class="ic-tw" style="--d:' + d + 's;--o:' + off + 's"><use href="#wr-mini"/></g></g>';
      return svg('<g class="ic-mound"><path d="M2 21.5c1.6-6.2 5.6-9.7 10-9.7s8.4 3.5 10 9.7Z"/></g>' + tw(8.6, 7.2, 2.2, 0) + tw(14, 4.8, 2.7, -1) + tw(18.2, 8.6, 2.4, -0.5), { pal: 'p-l1' }, o);
    },
    ice(level, o) {
      const stubs = '<path d="M6.4 18.4v4.1M17.6 18.4v4.1"/>';
      if (!level) return svg('<g class="ic-faded"><use href="#wr-car"/>' + stubs + '</g>' + SLASH, { pal: 'p-l0' }, o);
      if (level === 1) return svg('<use href="#wr-car"/><path class="ic-rim" d="M5 9h14a1.5 1.5 0 0 1 1.5 1.5"/>' + stubs +
        '<g class="ic-gl" style="--d:2.4s"><path d="M2.5 1.5v3M1 3h3" stroke-width="1.3"/></g><g class="ic-gl" style="--d:2.9s;--o:-1s"><path d="M21.5 1.5v3M20 3h3" stroke-width="1.3"/></g>',
        { pal: 'p-l1', x: 'ic-glow1' }, o);
      return iceLive(level, o);
    }
  };

  /* --------------------------- Ice animation loop ------------------------- */
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(ms) {
    const t = ms / 1000;
    document.querySelectorAll('svg.iceic[data-a]').forEach(el => {
      const A = +el.dataset.a, T = +el.dataset.t, g = tracks(A, T, t);
      el.querySelector('.ic-t1').setAttribute('d', g.d1);
      el.querySelector('.ic-t2').setAttribute('d', g.d2);
      el.querySelector('.ic-car').setAttribute('transform', 'translate(' + g.car.toFixed(2) + ' 0)');
      el.querySelectorAll('.ic-sp').forEach(s => {
        const y = +s.dataset.sy, x = +s.dataset.sx, off = A * Math.sin(g.k * (y - Y0) - g.ph);
        s.setAttribute('transform', 'translate(' + (x + off + 1.8).toFixed(2) + ' ' + y + ')');
      });
    });
    requestAnimationFrame(tick);
  }
  function boot() {
    if (!document.getElementById('wr-arm')) document.body.insertAdjacentHTML('afterbegin', DEFS);
    if (!reduced) requestAnimationFrame(tick);
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);

  root.IC = IC;
})(self);
