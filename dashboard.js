(function () {
  'use strict';
  const { fmt, MODELS, THRESHOLDS } = WR;
  const { n0, n1, esc } = UI;
  const $ = id => document.getElementById(id);
  const S = { settings: null, data: null, view: 48, perModel: false, winOnly: false };
  const ic = UI.icon;
  const CHARTS = [['sky', 'Sky & visibility', 'cloud'], ['rain', 'Rain', 'rain'], ['temp', 'Temperature', 'thermo'], ['wind', 'Wind', 'wind'], ['ice', 'Snow & ice', 'snow'], ['sun', 'Sun', 'theme']];

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3800);
  }

  function applyTheme() {
    const th = S.settings.theme || 'auto';
    if (th === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', th);
    $('themeLabel').textContent = th;
  }

  /* ============================== Loading =============================== */
  async function load(force) {
    $('error').innerHTML = '';
    $('updated').textContent = 'Loading…';
    if (!S.data) { $('tiles').innerHTML = '<div class="sk"></div>'.repeat(6); $('charts').innerHTML = '<div class="sk" style="min-height:220px"></div>'; }
    try {
      const json = await WR.fetchForecast(S.settings.lat, S.settings.lon, S.settings.models, force);
      S.data = WR.build(json, S.settings.models);
      $('updated').textContent = 'Models: ' + S.settings.models.map(id => MODELS.find(m => m.id === id).label).join(' · ') +
        ' — fetched ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
        ' (cached up to 10 min; data from Open-Meteo)';
      renderAll();
    } catch (e) {
      $('error').innerHTML = '<div class="err">Could not load the forecast: ' + esc(e.message) + '. Check your connection and press Refresh.</div>';
      $('updated').textContent = 'Failed to load';
    }
  }

  function save() { WR.saveSettings(S.settings); }

  /* ============================== Header ================================ */
  function renderHeader() {
    const s = S.settings;
    $('place').textContent = '· ' + s.name;
    $('places').innerHTML = s.places.map((p, i) =>
      '<button class="chip' + (Math.abs(p.lat - s.lat) < 1e-4 && Math.abs(p.lon - s.lon) < 1e-4 ? ' on' : '') + '" data-p="' + i + '">' + (p.loc ? '📍 ' : '') + esc(p.name) + '</button>').join('');
    $('places').querySelectorAll('button').forEach(b => b.onclick = () => setPlace(s.places[+b.dataset.p]));
  }

  function setPlace(p) {
    const s = S.settings;
    s.name = p.name; s.lat = p.lat; s.lon = p.lon;
    if (p.loc) s.places = s.places.filter(x => !x.loc);
    if (p.loc || !s.places.some(x => Math.abs(x.lat - p.lat) < 1e-4 && Math.abs(x.lon - p.lon) < 1e-4)) {
      s.places.unshift({ name: p.name, lat: p.lat, lon: p.lon, loc: !!p.loc });
      s.places = s.places.slice(0, 6);
    }
    save(); renderHeader(); load(false);
  }

  /* ----------------------------- Geolocation ----------------------------- */
  function locate(silent) {
    const btn = $('locate');
    if (!navigator.geolocation) { if (!silent) toast('Geolocation is not available in this browser.'); return; }
    btn.classList.add('busy');
    navigator.geolocation.getCurrentPosition(async pos => {
      btn.classList.remove('busy'); btn.classList.add('fix');
      const lat = +pos.coords.latitude.toFixed(3), lon = +pos.coords.longitude.toFixed(3);
      let name = 'My location';
      try { name = (await WR.reverseName(lat, lon)) || name; } catch (e) { /* keep fallback name */ }
      const s = S.settings;
      if (Math.abs(s.lat - lat) < 0.005 && Math.abs(s.lon - lon) < 0.005 && s.places.some(p => p.loc)) { toast('📍 Already at ' + name); return; }
      setPlace({ name, lat, lon, loc: true });
      toast('📍 Located: ' + name);
    }, err => {
      btn.classList.remove('busy');
      if (!silent) toast('Could not get your position (' + (err.code === 1 ? 'permission denied' : err.message || 'unavailable') + '). Allow location access for Chrome and try again.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60e3 });
  }

  let qTimer;
  function wireSearch() {
    const q = $('q'), box = $('suggest');
    q.addEventListener('input', () => {
      clearTimeout(qTimer);
      const v = q.value.trim();
      if (v.length < 2) { box.hidden = true; return; }
      qTimer = setTimeout(async () => {
        try {
          const res = await WR.geocode(v);
          box.innerHTML = res.length ? res.map((r, i) => '<button data-i="' + i + '">' + esc(r.name) + ' <small>' + esc(r.detail) + '</small></button>').join('') :
            '<button disabled>No match</button>';
          box.hidden = false;
          box.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => {
            box.hidden = true; q.value = ''; setPlace(res[+b.dataset.i]);
          });
        } catch (e) { box.innerHTML = '<button disabled>Search failed</button>'; box.hidden = false; }
      }, 250);
    });
    document.addEventListener('click', e => { if (!box.contains(e.target) && e.target !== q) box.hidden = true; });
    $('refresh').onclick = () => load(true);
  }

  /* ============================ Ride window ============================= */
  function wireRideControls() {
    const hours = Array.from({ length: 24 }, (_, h) => '<option value="' + h + '">' + String(h).padStart(2, '0') + ':00</option>').join('');
    $('from').innerHTML = hours; $('to').innerHTML = hours;
    document.querySelectorAll('[data-next]').forEach(b => b.onclick = () => {
      S.settings.ride = Object.assign(S.settings.ride, { mode: 'next', hours: +b.dataset.next });
      save(); renderAll();
    });
    const custom = () => {
      S.settings.ride = Object.assign(S.settings.ride, { mode: 'custom', day: $('day').value, from: +$('from').value, to: +$('to').value });
      if (S.settings.ride.to < S.settings.ride.from) S.settings.ride.to = S.settings.ride.from;
      save(); renderAll();
    };
    ['day', 'from', 'to'].forEach(id => $(id).onchange = custom);
  }

  function renderWindow() {
    const { data, settings } = S, r = settings.ride;
    const days = [];
    data.rows.forEach(x => { const k = fmt.dayKey(x.t); if (!days.some(d => d.k === k)) days.push({ k, l: fmt.dayLabel(x.t) }); });
    $('day').innerHTML = days.map(d => '<option value="' + d.k + '">' + d.l + '</option>').join('');
    const [a, b] = WR.windowIndices(data, r);
    const an = S.an = WR.analyze(data, a, b);
    $('day').value = r.mode === 'custom' && r.day ? r.day : fmt.dayKey(data.rows[data.iNow].t);
    $('from').value = r.mode === 'custom' ? r.from : fmt.hour(data.rows[a].t);
    $('to').value = r.mode === 'custom' ? r.to : fmt.hour(data.rows[b].t);
    document.querySelectorAll('[data-next]').forEach(btn => btn.classList.toggle('on', r.mode === 'next' && r.hours === +btn.dataset.next));
    $('windowLabel').textContent = UI.windowLabel(data, an);
    $('verdict').innerHTML = UI.verdictHTML(an);
    $('tiles').innerHTML = UI.tilesHTML(an, data);
    UI.animateNums($('tiles'));
    $('means').innerHTML = UI.meaningHTML(an);
    $('models').innerHTML = UI.modelsHTML(data, an);
    $('guide').innerHTML = UI.guideHTML(an);
  }

  /* ============================== Charts ================================ */
  const widthFor = host => Math.max(340, Math.min(1400, Math.round(host.clientWidth || 1000)));
  function niceTicks(lo, hi, count) {
    if (hi - lo < 1e-9) { hi = lo + 1; }
    const raw = (hi - lo) / count, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    const a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step;
    const t = []; for (let v = a; v <= b + 1e-9; v += step) t.push(+v.toFixed(6));
    return t;
  }

  function colorOf(s) { return s.color; }

  function drawChart(host, data, i0, i1, an, spec) {
    const W = widthFor(host);
    const rows = data.rows;
    const H = spec.h || 220, ml = 44, mr = spec.hasRight ? 44 : 10, mt = 10, mb = 24;
    const pw = W - ml - mr, ph = H - mt - mb, n = i1 - i0 + 1, slot = pw / n, step = slot * 6 >= 46 ? 6 : slot * 12 >= 64 ? 12 : 0;
    const X = i => ml + (i - i0 + 0.5) * slot;
    const axes = {};
    for (const ax of ['l', 'r']) {
      const ss = spec.series.filter(s => (s.axis || 'l') === ax);
      if (!ss.length) continue;
      let lo = Infinity, hi = -Infinity;
      for (const s of ss) for (let i = i0; i <= i1; i++) { const v = s.get(rows[i]); if (fmt.nn(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (spec[ax + 'Min'] !== undefined) lo = Math.min(lo, spec[ax + 'Min']);
      if (spec[ax + 'Max'] !== undefined) hi = Math.max(hi, spec[ax + 'Max']);
      (spec.refs || []).filter(r => (r.axis || 'l') === ax).forEach(r => { lo = Math.min(lo, r.y); hi = Math.max(hi, r.y); });
      const ticks = niceTicks(lo, hi, 4);
      axes[ax] = { ticks, lo: ticks[0], hi: ticks[ticks.length - 1] };
    }
    const Y = (ax, v) => { const a = axes[ax]; return mt + ph - (v - a.lo) / (a.hi - a.lo) * ph; };
    let svg = '<svg class="c" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">';
    // grid + left/right labels
    for (const ax of ['l', 'r']) {
      if (!axes[ax]) continue;
      for (const t of axes[ax].ticks) {
        const y = Y(ax, t);
        if (ax === 'l') svg += '<line class="grid" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y + '" y2="' + y + '"/>';
        svg += '<text x="' + (ax === 'l' ? ml - 6 : W - mr + 6) + '" y="' + (y + 4) + '" text-anchor="' + (ax === 'l' ? 'end' : 'start') + '">' + (spec[ax + 'Fmt'] ? spec[ax + 'Fmt'](t) : t) + '</text>';
      }
    }
    svg += nightBands(data, i0, i1, ml, slot, mt, ph);
    // ride window band
    const wa = Math.max(an.a, i0), wb = Math.min(an.b, i1);
    if (wb >= wa) svg += '<rect x="' + (ml + (wa - i0) * slot) + '" y="' + mt + '" width="' + ((wb - wa + 1) * slot) + '" height="' + ph + '" fill="var(--accent)" opacity=".13"/>';
    // x axis: day separators + hour labels
    for (let i = i0; i <= i1; i++) {
      const hr = fmt.hour(rows[i].t);
      const x = ml + (i - i0) * slot;
      if (hr === 0) {
        svg += '<line class="daysep" x1="' + x + '" x2="' + x + '" y1="' + mt + '" y2="' + (mt + ph) + '"/>';
        svg += '<text x="' + (x + 4) + '" y="' + (H - 6) + '">' + fmt.dayShort(rows[i].t) + '</text>';
      } else if (step && hr % step === 0) {
        svg += '<text x="' + (x + slot / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + String(hr).padStart(2, '0') + 'h</text>';
      }
    }
    // reference lines
    for (const r of spec.refs || []) {
      const y = Y(r.axis || 'l', r.y);
      svg += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y + '" y2="' + y + '" stroke="' + r.color + '" stroke-dasharray="5 4" opacity=".8"/>';
      svg += '<text x="' + (W - mr - 4) + '" y="' + (y - 4) + '" text-anchor="end" style="fill:' + r.color + '">' + r.label + '</text>';
    }
    // series (revealed left-to-right)
    const cid = 'cp' + (drawChart._n = (drawChart._n || 0) + 1);
    svg += '<defs><clipPath id="' + cid + '"><rect class="rv" x="' + ml + '" y="0" width="' + pw + '" height="' + H + '"/></clipPath></defs><g clip-path="url(#' + cid + ')">';
    for (const s of spec.series) {
      const ax = s.axis || 'l';
      if (s.type === 'bar') {
        const base = Y(ax, Math.max(0, axes[ax].lo));
        for (let i = i0; i <= i1; i++) {
          const v = s.get(rows[i]); if (!fmt.nn(v) || v <= 0) continue;
          const y = Y(ax, v), w = Math.max(1.5, slot * 0.72);
          svg += '<rect x="' + (X(i) - w / 2) + '" y="' + y + '" width="' + w + '" height="' + Math.max(1, base - y) + '" fill="' + s.color + '" opacity="' + (s.opacity || 1) + '" rx="1.5" class="bar"/>';
        }
      } else {
        let d = '', pen = false;
        for (let i = i0; i <= i1; i++) {
          const v = s.get(rows[i]);
          if (!fmt.nn(v)) { pen = false; continue; }
          d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(ax, v).toFixed(1); pen = true;
        }
        svg += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.width || 1.5) + '"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') +
          ' stroke-linejoin="round" opacity="' + (s.opacity || 1) + '" vector-effect="non-scaling-stroke"/>';
      }
    }
    svg += '</g>';
    // now marker
    if (data.iNow >= i0 && data.iNow <= i1) svg += '<line class="now" x1="' + X(data.iNow) + '" x2="' + X(data.iNow) + '" y1="' + mt + '" y2="' + (mt + ph) + '"/>';
    svg += '<line class="cursor" y1="' + mt + '" y2="' + (mt + ph) + '" style="display:none"/></svg>';
    host.insertAdjacentHTML('beforeend', svg);
    const el = host.lastElementChild;
    el._m = { ml, pw, slot, i0, i1, spec, W };
  }

  /* Shaded night hours (sunset to sunrise), shared by every chart. */
  function nightBands(data, i0, i1, ml, slot, y, h) {
    let out = '', start = null;
    for (let i = i0; i <= i1 + 1; i++) {
      const night = i <= i1 && WR.isNight(data, data.rows[i].t + 18e5) === true;
      if (night && start === null) start = i;
      if (!night && start !== null) { out += '<rect class="night" x="' + (ml + (start - i0) * slot) + '" y="' + y + '" width="' + ((i - start) * slot) + '" height="' + h + '"/>'; start = null; }
    }
    return out;
  }
  const hhmm = t => fmt.hh(t) + ':' + String(new Date(t).getUTCMinutes()).padStart(2, '0');

  /* Sun lane: the sun's path, bright above the horizon, dim below, with the sun at the current hour. */
  function drawSun(host, data, i0, i1, an, spec) {
    const W = widthFor(host), rows = data.rows, ml = 44, mr = 10, mt = 8, ph = 80, mb = 36, H = mt + ph + mb;
    const pw = W - ml - mr, n = i1 - i0 + 1, slot = pw / n;
    const t0 = rows[i0].t, HR = 36e5;
    const ref = WR.sunCurve(data, data.nowLocal) || WR.sunCurve(data, rows[i0].t + 12 * 36e5);
    // one linear scale above and below the horizon: a smooth cosine with no kink at 0°
    const kk = (ph - 6) / (ref.vmax - ref.vmin), hz = mt + 3 + ref.vmax * kk;
    const X = t => ml + ((t - t0) / HR + 0.5) * slot;
    const Yv = c => hz - c.v * kk;
    let svg = '<svg class="c" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><defs>' +
      '<clipPath id="sunU"><rect x="0" y="0" width="' + W + '" height="' + hz + '"/></clipPath>' +
      '<clipPath id="sunD"><rect x="0" y="' + hz + '" width="' + W + '" height="' + (H - hz) + '"/></clipPath>' +
      '<radialGradient id="sunG"><stop offset="0" stop-color="#facc15" stop-opacity=".6"/><stop offset="1" stop-color="#facc15" stop-opacity="0"/></radialGradient></defs>';
    svg += nightBands(data, i0, i1, ml, slot, mt, ph);
    const wa = Math.max(an.a, i0), wb = Math.min(an.b, i1);
    if (wb >= wa) svg += '<rect x="' + (ml + (wa - i0) * slot) + '" y="' + mt + '" width="' + ((wb - wa + 1) * slot) + '" height="' + ph + '" fill="var(--accent)" opacity=".13"/>';
    for (let i = i0; i <= i1; i++) {
      const hr = fmt.hour(rows[i].t), x = ml + (i - i0) * slot;
      if (hr === 0) { svg += '<line class="daysep" x1="' + x + '" x2="' + x + '" y1="' + mt + '" y2="' + (mt + ph) + '"/><text x="' + (x + 4) + '" y="' + (H - 6) + '">' + fmt.dayShort(rows[i].t) + '</text>'; }
      else if (slot * 6 >= 46 ? hr % 6 === 0 : slot * 12 >= 64 && hr % 12 === 0) svg += '<text x="' + (x + slot / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + String(hr).padStart(2, '0') + 'h</text>';
    }
    let d = '', pen = false;
    for (let t = t0; t <= rows[i1].t + HR; t += 15 * 6e4) {
      const c = WR.sunCurve(data, t);
      if (!c) { pen = false; continue; }
      d += (pen ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Yv(c).toFixed(1); pen = true;
    }
    if (d) {
      svg += '<text x="' + (ml - 6) + '" y="' + (hz + 4) + '" text-anchor="end">0°</text>';
      svg += '<path d="' + d + 'L' + X(rows[i1].t + HR) + ' ' + hz + 'L' + X(t0) + ' ' + hz + 'Z" fill="#facc15" opacity=".14" clip-path="url(#sunU)"/>';
      svg += '<path d="' + d + '" fill="none" stroke="#7d8da3" stroke-width="2" stroke-linecap="round" clip-path="url(#sunD)"/>';
      svg += '<path d="' + d + '" fill="none" stroke="#facc15" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#sunU)"/>';
    }
    svg += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + hz + '" y2="' + hz + '" stroke="var(--muted)" opacity=".55"/>';
    // sunrise / sunset markers
    const seen = new Set();
    for (let i = i0; i <= i1; i++) {
      const dd = WR.sunDay(data, rows[i].t);
      if (!dd || seen.has(dd.sr)) continue;
      seen.add(dd.sr);
      [[dd.sr, 'start', '↑'], [dd.ss, 'end', '↓']].forEach(([t, anchor, ar]) => {
        if (t < t0 || t > rows[i1].t + HR) return;
        const x = X(t);
        svg += '<line x1="' + x + '" x2="' + x + '" y1="' + mt + '" y2="' + (mt + ph) + '" stroke="#f47230" stroke-width="1.1" stroke-dasharray="5 4" opacity=".8"/><circle cx="' + x + '" cy="' + hz + '" r="3.2" fill="#f47230"/>';
        if (slot >= 6) svg += '<text x="' + (x + (anchor === 'start' ? 4 : -4)) + '" y="' + (mt + ph + 12) + '" text-anchor="' + anchor + '" fill="#f47230">' + ar + hhmm(t) + '</text>';
      });
    }
    // the sun now
    const nc = WR.sunCurve(data, data.nowLocal);
    if (nc && data.iNow >= i0 && data.iNow <= i1) {
      const nx = X(data.nowLocal), ny = Yv(nc), up = nc.v >= 0;
      svg += '<line class="now" x1="' + nx + '" x2="' + nx + '" y1="' + mt + '" y2="' + (mt + ph) + '"/>';
      if (up) {
        svg += '<circle cx="' + nx + '" cy="' + ny + '" r="17" fill="url(#sunG)"/><g transform="translate(' + nx + ' ' + ny + ')"><circle r="10" fill="var(--card-solid)"/><circle r="4.6" fill="#facc15"/>';
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; svg += '<line x1="' + (Math.cos(a) * 6.8).toFixed(1) + '" y1="' + (Math.sin(a) * 6.8).toFixed(1) + '" x2="' + (Math.cos(a) * 9.4).toFixed(1) + '" y2="' + (Math.sin(a) * 9.4).toFixed(1) + '" stroke="#facc15" stroke-width="1.7" stroke-linecap="round"/>'; }
        svg += '</g>';
      } else svg += '<circle cx="' + nx + '" cy="' + ny + '" r="5" fill="#9fb2c7" stroke="var(--card-solid)" stroke-width="1.5"/>';
    }
    svg += '<line class="cursor" y1="' + mt + '" y2="' + (mt + ph) + '" style="display:none"/></svg>';
    host.insertAdjacentHTML('beforeend', svg);
    host.lastElementChild._m = { ml, pw, slot, i0, i1, spec, W };
  }

  function drawStrip(host, data, i0, i1, an, spec) {
    const W = widthFor(host);
    const rows = data.rows, ml = 44, mr = 10, rowH = 22, mt = 4, mb = 24;
    const H = mt + spec.rows.length * rowH + mb, pw = W - ml - mr, n = i1 - i0 + 1, slot = pw / n, step = slot * 6 >= 46 ? 6 : slot * 12 >= 64 ? 12 : 0;
    let svg = '<svg class="c" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">';
    spec.rows.forEach((r, k) => {
      const y = mt + k * rowH;
      svg += '<text x="' + (ml - 6) + '" y="' + (y + 15) + '" text-anchor="end">' + r.label + '</text>';
      for (let i = i0; i <= i1; i++) {
        const fill = r.fill(rows[i]);
        svg += '<rect x="' + (ml + (i - i0) * slot + 0.5) + '" y="' + (y + 1) + '" width="' + Math.max(1, slot - 1) + '" height="' + (rowH - 3) + '" fill="' + fill + '" rx="2"/>';
      }
    });
    svg += nightBands(data, i0, i1, ml, slot, mt, spec.rows.length * rowH);
    const wa = Math.max(an.a, i0), wb = Math.min(an.b, i1);
    if (wb >= wa) svg += '<rect x="' + (ml + (wa - i0) * slot) + '" y="' + mt + '" width="' + ((wb - wa + 1) * slot) + '" height="' + (spec.rows.length * rowH) + '" fill="none" stroke="var(--accent)" stroke-width="1.5"/>';
    for (let i = i0; i <= i1; i++) {
      const hr = fmt.hour(rows[i].t), x = ml + (i - i0) * slot;
      if (hr === 0) svg += '<text x="' + (x + 4) + '" y="' + (H - 6) + '">' + fmt.dayShort(rows[i].t) + '</text>';
      else if (step && hr % step === 0) svg += '<text x="' + (x + slot / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + String(hr).padStart(2, '0') + 'h</text>';
    }
    if (data.iNow >= i0 && data.iNow <= i1) svg += '<line class="now" x1="' + (ml + (data.iNow - i0 + 0.5) * slot) + '" x2="' + (ml + (data.iNow - i0 + 0.5) * slot) + '" y1="' + mt + '" y2="' + (mt + spec.rows.length * rowH) + '"/>';
    svg += '<line class="cursor" y1="' + mt + '" y2="' + (mt + spec.rows.length * rowH) + '" style="display:none"/></svg>';
    host.insertAdjacentHTML('beforeend', svg);
    host.lastElementChild._m = { ml, pw, slot, i0, i1, spec, W };
  }

  const tipEl = $('tip');
  document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('svg.c')) tipEl.style.display = 'none'; });
  function wireTooltips(container) {
    container.querySelectorAll('svg.c').forEach(svg => {
      svg.style.touchAction = 'pan-y';
      svg.addEventListener('pointermove', e => {
        const m = svg._m, rect = svg.getBoundingClientRect();
        const xv = (e.clientX - rect.left) / rect.width * m.W;
        const i = Math.min(m.i1, Math.max(m.i0, m.i0 + Math.floor((xv - m.ml) / m.slot)));
        container.querySelectorAll('svg.c').forEach(o => {
          const c = o.querySelector('.cursor'), mm = o._m, x = mm.ml + (i - mm.i0 + 0.5) * mm.slot;
          c.setAttribute('x1', x); c.setAttribute('x2', x); c.style.display = '';
        });
        const row = S.data.rows[i];
        tipEl.innerHTML = '<b>' + fmt.dayShort(row.t) + ' ' + fmt.hh(row.t) + ':00</b>' + m.spec.tip(row).map(t => '<div><span>' + t[0] + '</span><span>' + t[1] + '</span></div>').join('');
        tipEl.style.display = 'block';
        const tw = tipEl.offsetWidth;
        tipEl.style.left = Math.min(window.innerWidth - tw - 8, e.clientX + 14) + 'px';
        tipEl.style.top = (e.clientY + 14) + 'px';
      });
      svg.addEventListener('pointerleave', e => {
        if (e.pointerType === 'touch') return;
        tipEl.style.display = 'none';
        container.querySelectorAll('.cursor').forEach(c => (c.style.display = 'none'));
      });
    });
  }

  function legend(items) {
    return '<span class="legend">' + items.map(i => '<span><i style="background:' + i[1] + '"></i>' + i[0] + '</span>').join('') + '</span>';
  }

  function renderCharts() {
    const { data, an } = { data: S.data, an: S.an };
    const win = S.view === 0, last = data.rows.length - 1;
    const i0 = win ? Math.max(0, an.a - 2) : Math.max(0, data.iNow - 3);
    const i1 = win ? Math.min(last, an.b + 2) : Math.min(last, data.iNow + S.view);
    const host = $('charts');
    host.innerHTML = '';
    const on = S.settings.charts, ML = S.settings.modelLines !== false;
    const modelLines = (key, extra) => (!ML ? [] : data.modelIds).map(id => ({
      type: 'line', color: MODELS.find(m => m.id === id).color, width: 1.1, opacity: .75, get: r => r[key].by[id], ...(extra || {})
    }));
    const modelTip = (key, f) => r => data.modelIds.map(id => [MODELS.find(m => m.id === id).label, f(r[key].by[id])]);
    const mkChart = (title, leg, spec, drawer, icn) => {
      const div = document.createElement('div'); div.className = 'chart';
      div.innerHTML = '<h3>' + ic(icn, 'sm') + title + ' ' + leg + '</h3>';
      host.appendChild(div);
      (drawer || drawChart)(div, data, i0, i1, an, spec);
    };
    const mlegend = !ML ? '' : legend(data.modelIds.map(id => [MODELS.find(m => m.id === id).label, MODELS.find(m => m.id === id).color]));

    // cumulative rain from the first plotted row (consensus + per model)
    const cum = {}; cum.c = []; data.modelIds.forEach(id => (cum[id] = []));
    let accC = 0; const accM = {}; data.modelIds.forEach(id => (accM[id] = 0));
    for (let i = i0; i <= i1; i++) {
      const r = data.rows[i];
      if (i > data.iNow) { if (fmt.nn(r.precip.c)) accC += r.precip.c; data.modelIds.forEach(id => { if (fmt.nn(r.precip.by[id])) accM[id] += r.precip.by[id]; }); }
      cum.c[i] = i < data.iNow ? null : accC; data.modelIds.forEach(id => (cum[id][i] = i < data.iNow ? null : (fmt.nn(r.precip.by[id]) || i === data.iNow ? accM[id] : null)));
    }

    const visK = r => (fmt.nn(r.vis.c) ? Math.min(r.vis.c / 1000, 10) : null);
    if (on.sky) {
      mkChart('Cloud cover & visibility', legend([['Cloud cover % (bars)', '#94a3b8'], ['Visibility km, capped at 10 (right axis)', 'var(--accent)']]) + mlegend, {
        h: 230, hasRight: true, lMin: 0, lMax: 100, rMin: 0, rMax: 10,
        refs: [{ axis: 'r', y: THRESHOLDS.visBad / 1000, color: '#ef4444', label: 'fog < 1 km' }, { axis: 'r', y: THRESHOLDS.visWarn / 1000, color: '#f59e0b', label: 'mist < 4 km' }],
        series: [
          { type: 'bar', color: '#94a3b8', get: r => r.cloud.c, opacity: .45 },
          ...(!ML ? [] : data.modelIds).map(id => ({ type: 'line', axis: 'r', color: MODELS.find(m => m.id === id).color, width: 1.1, opacity: .6, get: r => (fmt.nn(r.vis.by[id]) ? Math.min(r.vis.by[id] / 1000, 10) : null) })),
          { type: 'line', axis: 'r', color: 'var(--accent)', width: 2.6, get: visK }
        ],
        lFmt: v => v + '%', rFmt: v => v + ' km',
        tip: r => { const w = fmt.wmo(r.code.c); return [['Sky', w.e + ' ' + w.t], ['Cloud cover', n0(r.cloud.c) + '%'], ['Visibility', fmt.vis(r.vis.c)], ['Fog', r.fog || (fmt.nn(r.vis.c) && r.vis.c < THRESHOLDS.visBad) ? 'yes' : 'no'],
          ...modelTip('vis', v => fmt.vis(v))(r)]; }
      }, null, 'cloud');
      mkChart('Sky strip', legend([['Sun', '#facc15'], ['Cloud', '#94a3b8'], ['Clear night', '#6366f1'], ['Fog', '#e2e8f0']]), {
        rows: [
          { label: 'Sky', fill: r => { const c = r.cloud.c; if (r.fog) return '#e2e8f0'; if (!fmt.nn(c)) return 'transparent'; const day = !fmt.nn(r.day.c) || r.day.c >= .5;
            return c < 25 ? (day ? 'rgba(250,204,21,.65)' : 'rgba(99,102,241,.35)') : 'rgba(148,163,184,' + (0.15 + c / 100 * 0.65).toFixed(2) + ')'; } },
          { label: 'Vis', fill: r => { const v = r.vis.c; return !fmt.nn(v) ? 'transparent' : v < THRESHOLDS.visBad ? 'var(--ice3)' : v < THRESHOLDS.visWarn ? 'var(--ice1)' : 'var(--ice0)'; } }
        ],
        tip: r => { const w = fmt.wmo(r.code.c); return [['Sky', w.e + ' ' + w.t], ['Cloud cover', n0(r.cloud.c) + '%'], ['Visibility', fmt.vis(r.vis.c)], ['Daylight', fmt.nn(r.day.c) ? (r.day.c >= .5 ? 'day' : 'night') : '–']]; }
      }, drawStrip, 'cloud');
    }

    if (on.rain) mkChart('Rain – mm per hour & accumulation from now', legend([['Consensus mm/h', 'var(--rain)'], ['Accumulated mm (right axis)', 'var(--text)']]) + mlegend, {
      h: 250, hasRight: true, lMin: 0, lMax: 1, rMin: 0, rMax: 2,
      series: [
        { type: 'bar', color: 'var(--rain)', get: r => r.precip.c, opacity: .85 },
        ...modelLines('precip'),
        ...(!ML ? [] : data.modelIds).map(id => ({ type: 'line', axis: 'r', color: MODELS.find(m => m.id === id).color, width: 1.2, dash: '4 3', opacity: .8, get: r => cum[id][r.i] })),
        { type: 'line', axis: 'r', color: 'var(--text)', width: 2.4, get: r => cum.c[r.i] }
      ],
      lFmt: v => v + '', rFmt: v => v + ' mm',
      tip: r => [['Consensus', n1(r.precip.c) + ' mm/h'], ['Range', n1(r.precip.min) + '–' + n1(r.precip.max) + ' mm/h'], ['Chance', n0(r.prob.c) + '%'],
        ['Accumulated', fmt.nn(cum.c[r.i]) ? n1(cum.c[r.i]) + ' mm' : '–'], ...modelTip('precip', v => (fmt.nn(v) ? v.toFixed(1) : '–'))(r)]
    }, null, 'rain');

    if (on.temp) mkChart('Temperature & feels like (°C)', legend([['Temperature', 'var(--temp)'], ['Feels like', 'var(--feels)']]) + mlegend, {
      h: 230, lFmt: v => v + '°',
      refs: [{ y: 0, color: '#38bdf8', label: '0 °C' }, { y: THRESHOLDS.iceFrostTemp, color: '#f59e0b', label: THRESHOLDS.iceFrostTemp + ' °C' }],
      series: [
        ...modelLines('temp', { opacity: .55 }),
        { type: 'line', color: 'var(--temp)', width: 2.6, get: r => r.temp.c },
        { type: 'line', color: 'var(--feels)', width: 2.2, dash: '6 3', get: r => r.feels.c }
      ],
      tip: r => [['Temperature', n1(r.temp.c) + ' °C'], ['Feels like', n1(r.feels.c) + ' °C'], ['Range', n1(r.temp.min) + '…' + n1(r.temp.max)], ...modelTip('temp', v => (fmt.nn(v) ? v.toFixed(1) : '–'))(r)]
    }, null, 'thermo');

    if (on.wind) mkChart('Wind & gusts (km/h)', legend([['Wind', 'var(--wind)'], ['Gusts', 'var(--gust)']]) + mlegend, {
      h: 230, lMin: 0, lMax: 30,
      refs: [{ y: THRESHOLDS.gustWarn, color: '#f59e0b', label: 'gust caution' }, { y: THRESHOLDS.gustBad, color: '#ef4444', label: 'gust poor' }],
      series: [
        ...modelLines('gust', { opacity: .45 }),
        { type: 'line', color: 'var(--gust)', width: 2.4, get: r => r.gust.c },
        { type: 'line', color: 'var(--wind)', width: 2.6, get: r => r.wind.c }
      ],
      tip: r => [['Wind', n0(r.wind.c) + ' km/h ' + fmt.compass(r.dir.c)], ['Gusts', n0(r.gust.c) + ' km/h'], ['Gust range', n0(r.gust.min) + '–' + n0(r.gust.max)], ...modelTip('gust', v => (fmt.nn(v) ? Math.round(v) + '' : '–'))(r)]
    }, null, 'wind');

    const iceCol = l => ['var(--ice0)', 'var(--ice1)', 'var(--ice2)', 'var(--ice3)'][l];
    if (on.ice) mkChart('Snow & ice risk', legend([['None', '#8fd3a4'], ['Watch', '#e8c547'], ['Possible', '#f0a35e'], ['Likely', '#e66a6a']]), {
      rows: [
        { label: 'Ice', fill: r => iceCol(r.ice) },
        { label: 'Snow', fill: r => { const s = r.snow.c; return !fmt.nn(s) || s <= 0 ? 'var(--ice0)' : s < 0.2 ? '#bcd9ff' : s < 1 ? '#6ea8ff' : '#2f6fe0'; } },
        { label: 'Frz lvl', fill: r => { const f = r.frz.c; return !fmt.nn(f) ? 'transparent' : f < 300 ? 'var(--ice3)' : f < 700 ? 'var(--ice2)' : f < 1200 ? 'var(--ice1)' : 'var(--ice0)'; } }
      ],
      tip: r => [['Ice risk', ['None', 'Watch', 'Possible', 'Likely'][r.ice]], ['Snow', n1(r.snow.c) + ' cm/h'], ['Snow cover', n1(r.depth.c) + ' cm'],
        ['Freezing level', fmt.nn(r.frz.c) ? Math.round(r.frz.c) + ' m' : 'n/a'], ['Ground temp', n1(r.soil.c) + ' °C'], ['Freezing rain', r.frzRain ? 'yes' : 'no']]
    }, drawStrip, 'snow');

    if (on.sun && Object.keys(data.sun || {}).length) {
      const today = WR.sunDay(data, data.nowLocal);
      const times = today ? '<span class="legend"><span><i style="background:#f47230"></i>↑ sunrise ' + hhmm(today.sr) + '</span><span><i style="background:#f47230"></i>↓ sunset ' + hhmm(today.ss) + '</span></span>' : '';
      mkChart('Sun', legend([['Above horizon', '#facc15'], ['Below horizon', '#7d8da3'], ['Night', '#6c7fa8']]) + times, {
        tip: r => { const c = WR.sunCurve(data, r.t + 18e5); return c ? [['Sun', c.v >= 0 ? 'above horizon' : 'below horizon'], ['Sunrise', hhmm(c.d.sr)], ['Sunset', hhmm(c.d.ss)]] : [['Sun', '–']]; }
      }, drawSun, 'theme');
    }
    if (!host.children.length) host.innerHTML = '<div class="empty">No graph selected – tick at least one above.</div>';
    S.lastW = host.clientWidth;
    wireTooltips(host);
  }

  function renderToggles() {
    const on = S.settings.charts;
    $('toggles').innerHTML = CHARTS.map(c => '<label class="toggle">' + '<input type="checkbox" data-c="' + c[0] + '"' + (on[c[0]] ? ' checked' : '') + '>' + ic(c[2]) + c[1] + '</label>').join('') +
      '<label class="toggle" title="Show the individual model lines on the charts"><input type="checkbox" id="mlines"' + (S.settings.modelLines !== false ? ' checked' : '') + '>' + ic('chart') + 'Model lines</label>';
    $('toggles').querySelectorAll('input[data-c]').forEach(i => i.onchange = () => { S.settings.charts[i.dataset.c] = i.checked; save(); renderCharts(); });
    $('mlines').onchange = e => { S.settings.modelLines = e.target.checked; save(); renderCharts(); };
  }

  function renderViews() {
    const opts = [[0, 'Ride hours'], [24, '24 h'], [48, '48 h'], [72, '3 days'], [168, '7 days']];
    $('views').innerHTML = opts.map(o => '<button data-v="' + o[0] + '" class="' + (S.view === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join(' ');
    $('views').querySelectorAll('button').forEach(b => b.onclick = () => { S.view = +b.dataset.v; S.settings.view = S.view; save(); renderViews(); renderCharts(); renderTable(); });
  }

  /* ============================== Table ================================= */
  function cls(v, warn, bad) { return !fmt.nn(v) ? '' : v >= bad ? ' cell-2' : v >= warn ? ' cell-1' : ''; }

  function tableRows() {
    const { data, an } = { data: S.data, an: S.an };
    const only = S.winOnly || S.view === 0;
    const i0 = only ? an.a : Math.max(0, data.iNow - 3);
    const i1 = only ? an.b : Math.min(data.rows.length - 1, data.iNow + S.view);
    return { rows: data.rows.slice(i0, i1 + 1), i0 };
  }

  function renderTable() {
    const { data, an } = { data: S.data, an: S.an };
    const { rows } = tableRows();
    const head = ['Time', 'Sky', 'Cloud %', 'Vis', 'Rain mm', 'Range', 'Chance', 'Σ mm', 'Temp °C', 'Feels °C', 'Wind', 'Gust', 'Dir', 'Snow cm', 'Cover cm', 'Frz level m', 'Ground °C', 'Ice risk'];
    let acc = 0, lastDay = '';
    let html = '<thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>';
    for (const r of rows) {
      const dk = fmt.dayKey(r.t);
      if (dk !== lastDay) { html += '<tr class="day"><td colspan="' + head.length + '">' + fmt.dayLabel(r.t) + '</td></tr>'; lastDay = dk; }
      if (r.i > data.iNow && fmt.nn(r.precip.c)) acc += r.precip.c;
      const w = fmt.wmo(r.code.c);
      const inwin = r.i >= an.a && r.i <= an.b;
      const trc = (inwin ? 'inwin ' : '') + (r.i < data.iNow ? 'past' : '');
      const p = r.precip.c;
      html += '<tr class="' + trc + '"><td>' + fmt.hh(r.t) + ':00</td>' +
        '<td title="' + w.t + (r.frzRain ? ' – freezing rain in at least one model' : '') + '">' + w.e + '</td>' +
        '<td>' + (fmt.nn(r.cloud.c) ? Math.round(r.cloud.c) : '–') + '</td>' +
        '<td class="' + (fmt.nn(r.vis.c) && (r.vis.c < THRESHOLDS.visBad || r.fog) ? 'cell-2' : fmt.nn(r.vis.c) && r.vis.c < THRESHOLDS.visWarn ? 'cell-1' : '') + '">' + fmt.vis(r.vis.c) + '</td>' +
        '<td class="' + cls(p, 0.1, THRESHOLDS.rainPeakBad).trim() + '">' + (fmt.nn(p) ? p.toFixed(1) : '–') + '</td>' +
        '<td>' + (fmt.nn(r.precip.min) ? r.precip.min.toFixed(1) + '–' + r.precip.max.toFixed(1) : '–') + '</td>' +
        '<td class="' + cls(r.prob.c, THRESHOLDS.probWarn, 101).trim() + '">' + (fmt.nn(r.prob.c) ? Math.round(r.prob.c) + '%' : '–') + '</td>' +
        '<td>' + (r.i > data.iNow ? acc.toFixed(1) : '') + '</td>' +
        '<td class="' + (fmt.nn(r.temp.c) && r.temp.c <= 0 ? 'cell-2' : fmt.nn(r.temp.c) && r.temp.c <= THRESHOLDS.iceFrostTemp ? 'cell-1' : '') + '">' + n1(r.temp.c) + '</td>' +
        '<td class="' + (fmt.nn(r.feels.c) && r.feels.c <= THRESHOLDS.feelsBad ? 'cell-2' : fmt.nn(r.feels.c) && r.feels.c <= THRESHOLDS.feelsWarn ? 'cell-1' : '') + '">' + n1(r.feels.c) + '</td>' +
        '<td>' + n0(r.wind.c) + '</td>' +
        '<td class="' + cls(r.gust.c, THRESHOLDS.gustWarn, THRESHOLDS.gustBad).trim() + '">' + n0(r.gust.c) + '</td>' +
        '<td>' + fmt.compass(r.dir.c) + '</td>' +
        '<td class="' + (fmt.nn(r.snow.c) && r.snow.c > 0 ? 'cell-2' : '') + '">' + (fmt.nn(r.snow.c) ? r.snow.c.toFixed(1) : '–') + '</td>' +
        '<td>' + (fmt.nn(r.depth.c) ? r.depth.c.toFixed(1) : '–') + '</td>' +
        '<td>' + (fmt.nn(r.frz.c) ? Math.round(r.frz.c) : '–') + '</td>' +
        '<td>' + n1(r.soil.c) + '</td>' +
        '<td class="ice' + r.ice + '">' + ['–', 'watch', 'possible', 'likely'][r.ice] + '</td></tr>';
      if (S.perModel) {
        for (const id of data.modelIds) {
          const m = MODELS.find(x => x.id === id), g = k => r[k].by[id];
          const lvl = r.iceBy[id];
          html += '<tr class="mod ' + trc + '"><td><span class="dot" style="background:' + m.color + '"></span> ' + m.label + '</td><td></td>' +
            '<td>' + (fmt.nn(g('cloud')) ? Math.round(g('cloud')) : '–') + '</td><td>' + fmt.vis(g('vis')) + '</td>' +
            '<td>' + (fmt.nn(g('precip')) ? g('precip').toFixed(1) : '–') + '</td><td></td><td>' + (fmt.nn(g('prob')) ? Math.round(g('prob')) + '%' : '–') + '</td><td></td>' +
            '<td>' + n1(g('temp')) + '</td><td>' + n1(g('feels')) + '</td><td>' + n0(g('wind')) + '</td><td>' + n0(g('gust')) + '</td><td>' + fmt.compass(g('dir')) + '</td>' +
            '<td>' + (fmt.nn(g('snow')) ? g('snow').toFixed(1) : '–') + '</td><td>' + (fmt.nn(g('depth')) ? g('depth').toFixed(1) : '–') + '</td>' +
            '<td>' + (fmt.nn(g('frz')) ? Math.round(g('frz')) : '–') + '</td><td>' + n1(g('soil')) + '</td>' +
            '<td class="' + (lvl === null ? '' : 'ice' + lvl) + '">' + (lvl === null ? '–' : ['–', 'watch', 'possible', 'likely'][lvl]) + '</td></tr>';
        }
      }
    }
    $('table').innerHTML = html + '</tbody>';
  }

  function exportCSV() {
    const { data } = S;
    const keys = ['cloud', 'vis', 'precip', 'prob', 'temp', 'feels', 'wind', 'gust', 'dir', 'snow', 'depth', 'frz', 'soil'];
    const cols = ['time', 'ice_risk'];
    keys.forEach(k => { cols.push(k + '_consensus'); data.modelIds.forEach(id => cols.push(k + '_' + id)); });
    const lines = [cols.join(',')];
    for (const r of data.rows) {
      const vals = [new Date(r.t).toISOString().slice(0, 16).replace('T', ' '), r.ice];
      keys.forEach(k => { vals.push(fmt.round(r[k].c, 2) ?? ''); data.modelIds.forEach(id => vals.push(fmt.round(r[k].by[id], 2) ?? '')); });
      lines.push(vals.join(','));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = 'ride-weather-' + S.settings.name.replace(/\W+/g, '_') + '.csv';
    a.click();
  }

  /* ================================ Boot ================================ */
  function renderAll() { renderHeader(); renderWindow(); renderViews(); renderToggles(); renderCharts(); renderTable(); }

  async function init() {
    S.settings = await WR.loadSettings();
    S.view = S.settings.view === 0 ? 0 : (S.settings.view || 48);
    const slots = { 'ic-search': 'search', 'ic-locate': 'locate', 'ic-refresh': 'refresh', 'ic-theme': 'theme', 'ic-clock': 'clock', 'ic-book': 'book', 'ic-chart': 'chart', 'ic-table': 'table', 'ic-dl': 'download' };
    Object.entries(slots).forEach(([id, name]) => { if (!$(id)) return; $(id).outerHTML = ic(name, id === 'ic-search' ? 'sm' : id === 'ic-clock' || id === 'ic-book' || id === 'ic-chart' || id === 'ic-table' ? '' : 'sm'); });
    applyTheme();
    $('theme').onclick = () => { const o = ['auto', 'dark', 'light']; S.settings.theme = o[(o.indexOf(S.settings.theme || 'auto') + 1) % 3]; save(); applyTheme(); };
    $('locate').onclick = () => locate(false);
    $('auto').checked = !!S.settings.autoLocate;
    $('auto').onchange = e => { S.settings.autoLocate = e.target.checked; save(); if (e.target.checked) locate(false); };
    wireSearch(); wireRideControls();
    $('permodel').onchange = e => { S.perModel = e.target.checked; renderTable(); };
    $('winonly').onchange = e => { S.winOnly = e.target.checked; renderTable(); };
    $('csv').onclick = exportCSV;
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.data && Math.abs($('charts').clientWidth - (S.lastW || 0)) > 40) renderCharts(); }, 250); });
    renderHeader();
    await load(false);
    if (S.settings.autoLocate) locate(true);
  }
  init();
})();
