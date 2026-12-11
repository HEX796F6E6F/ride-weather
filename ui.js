/* Shared UI: icons, impact scales, tiles, verdict, guide. Used by popup + dashboard. */
(function (root) {
  'use strict';
  const { fmt, MODELS, LEVEL_TEXT, THRESHOLDS } = root.WR; const WR = root.WR;
  const n0 = v => (fmt.nn(v) ? Math.round(v) : '–');
  const n1 = v => (fmt.nn(v) ? v.toFixed(1) : '–');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ------------------------------ Icons ---------------------------------- */
  const ICON_PATHS = {
    rain: '<path class="body" d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path class="drops" d="M16 14v6M8 14v6M12 16v6"/>',
    thermo: '<path d="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path class="mercury" d="M12 18v-6"/>',
    wind: '<g class="air"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></g>',
    snow: '<g class="flake"><path d="M2 12h20M12 2v20"/><path d="m20 16-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/></g>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8v4M12 16h.01"/>',
    locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    cloud: '<path class="body" d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 0 1 0 9Z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M5.5 17.5 9 9h5l3 4.5M14 9l1-3h3M9 9l-1.5-3H5"/>'
  };
  function icon(name, cls, style) {
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') + '>' + ICON_PATHS[name] + '</svg>';
  }

  /* --------------------- Impact scales (for a rider) --------------------- */
  const INF = Infinity;
  const RAIN_SCALE = [
    { max: 0.1, lvl: 0, range: '< 0.1', name: 'Dry', look: 'Nothing falling, or a trace of mist.', ride: 'Full grip, no impact.' },
    { max: 0.5, lvl: 0, range: '0.1 – 0.5', name: 'Drizzle', look: 'Fine mist you feel more than see. Surfaces go damp.', ride: 'Visor speckles and fogs. Paint lines, manhole covers and tram tracks get slick; grip is otherwise decent.' },
    { max: 2.5, lvl: 1, range: '0.5 – 2.5', name: 'Light rain', look: 'Steady, gentle rain. Puddles form slowly; wipers on intermittent.', ride: 'Roads fully wet. Braking distance roughly 1.5–2× longer, so leave more gap. Waterproofs worth it beyond 20–30 min.' },
    { max: 7.6, lvl: 2, range: '2.5 – 7.6', name: 'Moderate rain', look: 'Clearly raining. Puddles, constant wipers, spray from trucks.', ride: 'Visibility drops (visor + spray), standing water in ruts, aquaplaning possible at speed. Slow down 10–20 km/h, avoid white paint, no hard lean.' },
    { max: 20, lvl: 2, range: '7.6 – 20', name: 'Heavy rain', look: 'Loud on roofs. Gutters run and the ground cannot absorb it.', ride: 'Poor visibility, water across the road, real aquaplaning risk. Postpone if you can, or wait it out under cover.' },
    { max: INF, lvl: 3, range: '20 +', name: 'Cloudburst', look: 'Downpour, usually a thunderstorm; flash flooding.', ride: 'Do not ride. Shelter and wait.' }
  ];
  const ACC_SCALE = [
    { max: 0.2, lvl: 0, range: '< 0.2', name: 'Dry', look: 'Effectively no rain.', ride: 'Dry roads.' },
    { max: 1, lvl: 0, range: '0.2 – 1', name: 'Sprinkle', look: 'A passing shower. Surfaces patchy damp.', ride: 'Short slick spell, dry again in 30–60 min. Gear stays mostly dry.' },
    { max: 3, lvl: 1, range: '1 – 3', name: 'Light wet spell', look: 'Roads properly wet for the whole ride.', ride: 'Visor and gloves get wet; a waterproof layer is worth wearing. Roads stay slick 1–2 h after it stops.' },
    { max: 10, lvl: 2, range: '3 – 10', name: 'Wet ride', look: 'Sustained rain, ponding in low spots (a normal rainy day).', ride: 'Full waterproofs and spare gloves, or you finish soaked and cold. Expect spray and standing water.' },
    { max: 25, lvl: 2, range: '10 – 25', name: 'Soaking', look: 'Proper wet day. Drains struggle, rivers rise.', ride: 'A long ride is tiring and cold. Plan covered stops or take another transport.' },
    { max: INF, lvl: 3, range: '25 +', name: 'Flood risk', look: 'Very wet; local flooding possible.', ride: 'Skip it. Underpasses and dips may be flooded.' }
  ];
  const WIND_SCALE = [
    { max: 12, lvl: 0, range: '< 12', name: 'Calm', look: 'Smoke rises, leaves barely move.', ride: 'No effect.' },
    { max: 20, lvl: 0, range: '12 – 20', name: 'Light breeze', look: 'Leaves rustle, flags lift.', ride: 'No real effect.' },
    { max: 29, lvl: 0, range: '20 – 29', name: 'Moderate breeze', look: 'Small branches move, dust blows.', ride: 'A faint push on open roads. Barely noticeable.' },
    { max: 39, lvl: 1, range: '29 – 39', name: 'Fresh breeze', look: 'Small trees sway.', ride: 'Buffeting on bridges and open fields; passing trucks give a shove. Relax your grip and lean slightly into it.' },
    { max: 50, lvl: 1, range: '39 – 50', name: 'Strong breeze', look: 'Large branches move, umbrellas fight back.', ride: 'Constant crosswind effort and fatigue. Exposed viaducts and gaps in tree lines can push you across the lane. Keep to mid-lane and add space.' },
    { max: 62, lvl: 2, range: '50 – 62', name: 'Near gale', look: 'Whole trees sway; walking is hard.', ride: 'A gust can move you a metre sideways and fairings act as sails. Slow down, avoid exposed bridges.' },
    { max: 75, lvl: 2, range: '62 – 75', name: 'Gale', look: 'Twigs break off, debris on the road.', ride: 'Avoid riding: debris and falling branches as well as the wind itself.' },
    { max: INF, lvl: 3, range: '75 +', name: 'Storm', look: 'Structural damage.', ride: 'Do not ride.' }
  ];
  const VIS_SCALE = [
    { max: 200, lvl: 3, range: '< 200 m', name: 'Dense fog', look: 'You can barely see the vehicle in front of you.', ride: 'Avoid riding. Almost no depth perception, the visor beads up and other drivers will not see you until the last moment.' },
    { max: 1000, lvl: 2, range: '200 m – 1 km', name: 'Fog', look: 'Traffic lights and cars appear late; everything is damp.', ride: 'Slow right down, dipped lights on, large gaps. Wet and slick, and below about 2 °C the fog can leave frost on the road.' },
    { max: 4000, lvl: 1, range: '1 – 4 km', name: 'Mist', look: 'Grey, soft horizon; distant things fade out.', ride: 'Dipped headlight, a bit more gap. Roads are often damp and the visor fogs.' },
    { max: 10000, lvl: 0, range: '4 – 10 km', name: 'Haze', look: 'Slightly milky air, far hills a bit washed out.', ride: 'No real effect.' },
    { max: INF, lvl: 0, range: '10 km +', name: 'Clear', look: 'Crisp, long view.', ride: 'Nothing to note.' }
  ];
  const pick = (scale, v) => (fmt.nn(v) ? scale.find(e => v < e.max) : null);
  const feelTag = f => (!fmt.nn(f) ? null : f <= -3 ? { name: 'Freezing', lvl: 2 } : f <= 4 ? { name: 'Cold', lvl: 1 } : f <= 10 ? { name: 'Cool', lvl: 0 } : f <= 18 ? { name: 'Mild', lvl: 0 } : { name: 'Warm', lvl: 0 });

  /* ----------------------- Animated numbers ------------------------------ */
  const num = (v, d) => (fmt.nn(v) ? '<span class="num" data-v="' + v + '" data-d="' + d + '">' + v.toFixed(d) + '</span>' : '–');
  function animateNums(scope) {
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    scope.querySelectorAll('.num').forEach(el => {
      const to = parseFloat(el.dataset.v), d = +el.dataset.d, t0 = performance.now(), dur = 700;
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (to * e).toFixed(d);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ------------------------------ Blocks --------------------------------- */
  function windowLabel(data, an) {
    const a = data.rows[an.a], b = data.rows[an.b];
    const same = fmt.dayKey(a.t) === fmt.dayKey(b.t);
    return fmt.dayShort(a.t) + ' ' + fmt.hh(a.t) + ':00 → ' + (same ? '' : fmt.dayShort(b.t) + ' ') + fmt.hh(b.t) + ':00';
  }

  function verdictHTML(an) {
    const ic = ['bike', 'info', 'shield'][an.level];
    return '<div class="verdict"><span class="badge s' + an.level + '"><i class="pulse"></i>' + icon(ic, 'sm') + an.verdict + '</span>' +
      '<span class="reasons">' + (an.reasons.length ? esc(an.reasons.join(' · ')) : 'No rain, ice, snow, strong wind or cold flagged for this window.') + '</span></div>';
  }

  const tag = (e, extra) => e ? '<span class="tag s' + e.lvl + '">' + esc(e.name) + (extra || '') + '</span>' : '';

  /* Which icon state to show for a window. */
  function iconStates(an) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const avgWind = an.windAvg || 0;
    const mid = fmt.nn(an.tMin) ? (an.tMin + an.tMax) / 2 : null;
    const day = an.daylight === null || an.daylight >= 0.5;
    const cloud = fmt.nn(an.cloudAvg) ? an.cloudAvg : 50;
    const fog = an.fogHours > 0 || (an.visMin !== null && an.visMin < THRESHOLDS.visBad);
    let sky = 'cloudy';
    if (fog) sky = 'fog';
    else if (cloud < 25) sky = day ? 'sunny' : 'night';
    else if (cloud < 60) sky = day ? 'partly' : 'night';
    const windState = avgWind < 3 ? 'none' : (avgWind >= 30 || (an.gustMax || 0) >= 50 ? 'strong' : 'light');
    return {
      rain: an.rainTotal <= 0.05 ? 'dry' : (an.rainPeak > 2.5 ? 'heavy' : 'light'),
      wind: windState,
      windDur: windState === 'strong' ? 0.6 : Math.max(1.2, 3 - avgWind / 12),
      temp: mid === null ? 'mild' : mid <= 4 ? 'cold' : mid >= 25 ? 'hot' : 'mild',
      tempLv: mid === null ? 0.55 : clamp(0.12 + (mid + 5) / 40 * 0.86, 0.12, 0.98),
      sky,
      snow: an.snowTotal > 0.05 ? (an.snowPeak < 0.5 ? 'light' : 'heavy') : (an.depthMax > 0 ? 'drift' : 'none'),
      ice: an.iceMax
    };
  }

  function tilesHTML(an, data) {
    const T = (o) => '<div class="tile s' + o.st + '"><div class="tk">' + o.k + '</div>' +
      '<div class="tico">' + o.icon + '</div><div class="wm">' + o.wm + '</div>' +
      '<div class="v mono">' + o.v + '</div><div class="d">' + o.d + '</div><div class="tg">' + (o.tag || '') + '</div></div>';
    const rainE = pick(RAIN_SCALE, an.rainPeak), feel = feelTag(an.feelsMin), gustE = pick(WIND_SCALE, an.gustMax);
    const iceTxt = an.iceMax === 0 ? 'None' : ['', 'Watch', 'Possible', 'Likely'][an.iceMax];
    const skyW = fmt.wmo(an.skyCode), visE = pick(VIS_SCALE, an.visMin);
    const st = iconStates(an), still = { plain: true, still: true };
    return [
      T({ st: an.st.vis, k: 'Sky & visibility', icon: IC.sky(st.sky), wm: IC.sky(st.sky, still),
        v: num(an.cloudAvg, 0) + ' <small>% cloud</small>', d: skyW.e + ' ' + skyW.t + ' · visibility ' + (an.fogHours ? 'fog ' + an.fogHours + ' h, ' : 'min ') + fmt.vis(an.visMin), tag: tag(visE) }),
      T({ st: an.st.rain, k: 'Rain', icon: IC.rain(st.rain), wm: IC.rain(st.rain, still),
        v: num(an.rainTotal, 1) + ' <small>mm</small>', d: 'peak ' + n1(an.rainPeak) + ' mm/h · chance ≤ ' + n0(an.probMax) + '%', tag: tag(rainE) }),
      T({ st: an.st.temp, k: 'Temperature', icon: IC.temp(st.temp, null, st.tempLv), wm: IC.temp(st.temp, still, st.tempLv),
        v: num(an.tMin, 0) + (Math.round(an.tMin) !== Math.round(an.tMax) ? '–' + num(an.tMax, 0) : '') + ' <small>°C</small>',
        d: 'feels like ' + n0(an.feelsMin) + (Math.round(an.feelsMin) !== Math.round(an.feelsMax) ? ' to ' + n0(an.feelsMax) : '') + ' °C', tag: tag(feel) }),
      T({ st: an.st.wind, k: 'Wind', icon: IC.wind(st.wind, null, st.windDur), wm: IC.wind(st.wind, still, st.windDur),
        v: num(an.windAvg, 0) + ' <small>km/h ' + fmt.compass(an.dir) + '</small>', d: 'gusts up to ' + n0(an.gustMax) + ' km/h', tag: tag(gustE, ' gusts') }),
      T({ st: an.st.snow, k: 'Snow', icon: IC.snow(st.snow), wm: IC.snow(st.snow, still),
        v: num(an.snowTotal, 1) + ' <small>cm</small>', d: an.depthMax > 0 ? 'ground cover ' + n1(an.depthMax) + ' cm' : 'no snow cover', tag: '' }),
      T({ st: an.st.ice, k: 'Ice risk', icon: IC.ice(st.ice), wm: IC.ice(st.ice, still),
        v: iceTxt, d: an.iceMax ? esc(LEVEL_TEXT[an.iceMax]) + (an.iceHours ? ' · ' + an.iceHours + ' h' : '') : 'air temp stays above ' + THRESHOLDS.iceWatchTemp + ' °C', tag: '' }),
      sunTile(an, data)
    ].join('');
  }

  /* Sun tile: next sunrise or sunset, the day's sun path and the sun right now. */
  function sunTile(an, data) {
    if (!data || !data.sun) return '';
    const DAY = 864e5, now = data.nowLocal, today = WR.sunDay(data, now);
    if (!today) return '';
    const hm = t => fmt.hh(t) + ':' + String(new Date(t).getUTCMinutes()).padStart(2, '0');
    const dayStart = Math.floor(now / DAY) * DAY, tomorrow = WR.sunDay(data, dayStart + DAY);
    let k, t1, k2, t2;
    if (now < today.sr) { k = 'Sunrise'; t1 = today.sr; k2 = 'Sunset'; t2 = today.ss; }
    else if (now < today.ss) { k = 'Sunset'; t1 = today.ss; k2 = 'Sunrise'; t2 = today.sr; }
    else { k = 'Sunrise'; t1 = tomorrow ? tomorrow.sr : today.sr; k2 = 'Sunset'; t2 = today.ss; }
    const up = now >= today.sr && now < today.ss;
    // the ride window against daylight
    const start = data.rows[an.a].t, end = data.rows[an.b].t, ds = WR.sunDay(data, start), de = WR.sunDay(data, end);
    let tag = '', st = 0;
    if (ds && de) {
      if (start >= ds.ss || end <= ds.sr) { tag = 'Night ride'; st = 1; }
      else if (end > de.ss) { tag = 'Dark from ' + hm(de.ss); st = 1; }
      else if (start < ds.sr) { tag = 'Dark until ' + hm(ds.sr); st = 1; }
      else tag = 'In daylight';
    }
    // path across the 24 h of today: x in 0..300, horizon at 58 % of the height
    // One linear scale above and below the horizon keeps the curve a smooth cosine (no kink at the horizon).
    const VW = 300, VH = 80, pts = [], ref = WR.sunCurve(data, now) || WR.sunCurve(data, dayStart + DAY / 2);
    const sc = (VH - 8) / (ref.vmax - ref.vmin), hz = 4 + ref.vmax * sc, hzp = hz / VH * 100;
    const yOf = c => hz - c.v * sc;
    for (let m = 0; m <= 288; m++) { const c = WR.sunCurve(data, dayStart + m * 5 * 6e4); pts.push([m / 288 * VW, c ? yOf(c) : hz]); }
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const nc = WR.sunCurve(data, now), px = (now - dayStart) / DAY * 100, py = nc ? yOf(nc) / VH * 100 : hzp;
    const xr = (today.sr - dayStart) / DAY * 100, xs = (today.ss - dayStart) / DAY * 100;
    return '<div class="tile sunt s' + st + '"><div class="sunl"><div class="tk">' + k + '</div><div class="v mono">' + hm(t1) + '</div>' +
      '<div class="d">' + k2 + ' ' + hm(t2) + '</div><div class="tg">' + (tag ? '<span class="tag s' + st + '">' + tag + '</span>' : '') + '</div></div>' +
      '<div class="suncurve"><svg viewBox="0 0 ' + VW + ' ' + VH + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><clipPath id="stU"><rect width="' + VW + '" height="' + hz + '"/></clipPath><clipPath id="stD"><rect y="' + hz + '" width="' + VW + '" height="' + (VH - hz) + '"/></clipPath></defs>' +
      '<path class="sfill" d="' + d + 'L' + VW + ' ' + hz + 'L0 ' + hz + 'Z" clip-path="url(#stU)"/>' +
      '<path class="sdim" d="' + d + '" clip-path="url(#stD)"/><path class="sbright" d="' + d + '" clip-path="url(#stU)"/>' +
      '<line class="shz" x1="0" x2="' + VW + '" y1="' + hz + '" y2="' + hz + '"/></svg>' +
      '<i class="sdot sr" style="left:' + xr.toFixed(1) + '%;top:' + hzp.toFixed(1) + '%"></i><i class="sdot ss" style="left:' + xs.toFixed(1) + '%;top:' + hzp.toFixed(1) + '%"></i>' +
      '<i class="sun ' + (up ? 'up' : 'dn') + '" style="left:' + px.toFixed(2) + '%;top:' + py.toFixed(1) + '%"></i></div>' +
      '<div class="tico">' + IC.sky(up ? 'sunny' : 'night') + '</div></div>';
  }

  /* Every icon in every state, for the Guide. */
  function iconLegendHTML(an) {
    const cur = iconStates(an);
    const G = (title, items) => '<div class="lg"><h4>' + title + '</h4><div class="lgrid">' + items.map(([svgStr, label, on]) =>
      '<div class="lgi' + (on ? ' here' : '') + '"><span class="lgv">' + svgStr + '</span><span>' + label + '</span></div>').join('') + '</div></div>';
    return '<div class="gblock"><h3>Icon legend <small>every state</small></h3>' +
      G('Rain', [[IC.rain('dry'), 'Dry', cur.rain === 'dry'], [IC.rain('light'), 'Light', cur.rain === 'light'], [IC.rain('heavy'), 'Heavy', cur.rain === 'heavy']]) +
      G('Wind', [[IC.wind('none'), 'Calm', cur.wind === 'none'], [IC.wind('light'), 'Breezy', cur.wind === 'light'], [IC.wind('strong'), 'Strong', cur.wind === 'strong']]) +
      G('Temperature', [[IC.temp('cold'), 'Cold, 4 °C or below', cur.temp === 'cold'], [IC.temp('mild'), 'Mild', cur.temp === 'mild'], [IC.temp('hot'), 'Hot, 25 °C or above', cur.temp === 'hot']]) +
      G('Sky', [[IC.sky('sunny'), 'Sunny', cur.sky === 'sunny'], [IC.sky('partly'), 'Partly cloudy', cur.sky === 'partly'], [IC.sky('cloudy'), 'Cloudy', cur.sky === 'cloudy'], [IC.sky('fog'), 'Fog', cur.sky === 'fog'], [IC.sky('night'), 'Clear night', cur.sky === 'night']]) +
      G('Snow', [[IC.snow('none'), 'None', cur.snow === 'none'], [IC.snow('light'), 'Light', cur.snow === 'light'], [IC.snow('heavy'), 'Heavy', cur.snow === 'heavy'], [IC.snow('drift'), 'On the ground', cur.snow === 'drift']]) +
      G('Ice', [[IC.ice(0), 'None', cur.ice === 0], [IC.ice(1), 'Watch', cur.ice === 1], [IC.ice(2), 'Possible', cur.ice === 2], [IC.ice(3), 'Likely', cur.ice === 3]]) +
      '<div class="note">The icon you see on each tile matches the highlighted one here. The ice icon swerves wider and faster as the risk grows.</div></div>';
  }

  function modelsHTML(data, an) {
    return data.modelIds.map(id => {
      const m = MODELS.find(x => x.id === id), b = an.byModel[id];
      const has = b && (b.rain !== null || b.tMin !== null);
      return '<div class="mchip" style="--mc:' + m.color + '"><b><span class="dot" style="background:' + m.color + '"></span>' + m.label + '</b>' +
        (has ? '<div class="row mono">rain ' + (b.rain === null ? '–' : b.rain.toFixed(1) + ' mm') + ' · min ' + (b.tMin === null ? '–' : Math.round(b.tMin) + '°') + '</div>' +
          '<div class="row mono">gust ' + (b.gust === null ? '–' : Math.round(b.gust) + ' km/h') + (b.snow ? ' · snow ' + b.snow.toFixed(1) + ' cm' : '') + '</div>'
          : '<div class="row">no data for this window</div>') + '</div>';
    }).join('');
  }

  /* Plain-language reading of the current window. */
  function meaningHTML(an) {
    const item = (ic, title, lvl, body) => '<div class="mean s' + lvl + '"><div class="mi">' + ic + '</div><div><b>' + title + '</b><div>' + body + '</div></div></div>';
    const peakE = pick(RAIN_SCALE, an.rainPeak), worstE = pick(RAIN_SCALE, an.rainPeakMax), totE = pick(ACC_SCALE, an.rainTotal);
    const windE = pick(WIND_SCALE, an.windAvg), gustE = pick(WIND_SCALE, an.gustMax);
    let rain;
    if (an.rainTotal < 0.2 && an.rainPeak < 0.1) {
      rain = item(icon('rain', 'sm'), 'Rain: dry', 0, 'Almost nothing expected' + (an.probMax >= 30 ? ' (chance up to ' + Math.round(an.probMax) + '% – keep an eye on it)' : '') + '.');
    } else {
      rain = item(icon('rain', 'sm'), 'Rain: ' + peakE.name.toLowerCase() + ' at worst, ' + totE.name.toLowerCase() + ' overall', Math.max(peakE.lvl, totE.lvl),
        'Peak ' + n1(an.rainPeak) + ' mm/h: ' + peakE.ride + ' Total ' + n1(an.rainTotal) + ' mm: ' + totE.ride +
        (worstE && worstE.lvl > peakE.lvl ? ' <em>The wettest model reaches ' + n1(an.rainPeakMax) + ' mm/h (' + worstE.name.toLowerCase() + ').</em>' : ''));
    }
    const wind = item(icon('wind', 'sm'), 'Wind: ' + windE.name.toLowerCase() + (gustE.name !== windE.name ? ', gusts ' + gustE.name.toLowerCase() : ''), Math.max(windE.lvl, gustE.lvl),
      'Steady ' + n0(an.windAvg) + ' km/h ' + fmt.compass(an.dir) + ', gusts to ' + n0(an.gustMax) + ' km/h. ' + (gustE.lvl >= windE.lvl ? gustE.ride : windE.ride) +
      ' Crosswind is the one that matters: compare the direction to your route.');
    const visE = pick(VIS_SCALE, an.visMin), skyW = fmt.wmo(an.skyCode);
    const sky = item(icon('cloud', 'sm'), 'Sky: ' + skyW.t.toLowerCase() + (visE && visE.lvl ? ', ' + visE.name.toLowerCase() : ''), visE ? visE.lvl : 0,
      'Cloud cover ' + n0(an.cloudAvg) + '%, visibility down to ' + fmt.vis(an.visMin) + '. ' + (visE ? visE.ride : '') + (an.fogHours ? ' Fog is forecast for ' + an.fogHours + ' h of this window.' : ''));
    return rain + wind + sky;
  }

  /* Reference tables with "you are here" markers. */
  function guideHTML(an) {
    const marks = {
      rain: [[an.rainPeak, 'peak']],
      acc: [[an.rainTotal, 'total']],
      wind: [[an.windAvg, 'steady'], [an.gustMax, 'gusts']],
      vis: [[an.visMin, 'lowest']]
    };
    const table = (title, ic, unit, scale, mk, note) => {
      const hits = (mk || []).map(([v, label]) => ({ e: pick(scale, v), label })).filter(h => h.e);
      const rows = scale.map(e => {
        const tags = hits.filter(h => h.e === e).map(h => '<span class="here-tag">' + h.label + '</span>').join('');
        return '<tr class="s' + e.lvl + (tags ? ' here' : '') + '"><td class="mono">' + e.range + '</td><td><b>' + e.name + '</b> ' + tags + '</td><td>' + e.look + '</td><td>' + e.ride + '</td></tr>';
      }).join('');
      return '<div class="gblock"><h3>' + ic + title + ' <small>' + unit + '</small></h3><div class="tscroll"><table class="guide"><thead><tr><th>Range</th><th>Level</th><th>What it is like</th><th>On the bike</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="note">' + note + '</div></div>';
    };
    return table('Rain intensity', icon('rain', 'sm'), 'mm per hour', RAIN_SCALE, marks.rain,
        '1 mm = 1 litre of water per m². Forecast values are averages over a grid cell, so a local shower can be 2–3× heavier – use the model range and the wettest model as a worst case.') +
      table('Rain accumulation', icon('rain', 'sm'), 'mm over your ride window', ACC_SCALE, marks.acc,
        'A normal rainy day in the Paris region is roughly 3–10 mm. Roads typically take 30–120 min to dry once rain stops, longer in shade or when cold.') +
      table('Wind', icon('wind', 'sm'), 'km/h, steady speed (Beaufort scale)', WIND_SCALE, marks.wind,
        'Gusts decide the ride: they are often 1.5–2× the steady wind. Headwind costs fuel and adds cold, tailwind helps, crosswind is the dangerous one. This app flags gusts from ' +
        THRESHOLDS.gustWarn + ' km/h (caution) and ' + THRESHOLDS.gustBad + ' km/h (poor).') +
      table('Visibility', icon('cloud', 'sm'), 'horizontal distance you can see', VIS_SCALE, marks.vis,
        'Models forecast fog on a coarse grid, so thin local fog (river valleys such as the Oise, fields at dawn) is often missed. Treat a calm, clear, cold night followed by a damp morning as a fog risk even when the forecast says clear.') +
      iconLegendHTML(an);
  }

  root.UI = { n0, n1, esc, icon, num, animateNums, windowLabel, verdictHTML, tilesHTML, modelsHTML, meaningHTML, guideHTML, RAIN_SCALE, ACC_SCALE, WIND_SCALE, VIS_SCALE };
})(self);
