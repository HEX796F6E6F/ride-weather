/* Ride Weather – data layer shared by popup and dashboard.
 * Source: Open-Meteo (free, no key) serving the same NWP models Windy displays.
 * Units: °C, km/h, mm (per hour), cm (snow), m (freezing level).
 */
(function (root) {
  'use strict';

  /* ---- Tunable thresholds (edit to taste) ------------------------------- */
  const THRESHOLDS = {
    rainPeakBad: 1.5,      // mm/h at any hour in the window -> poor
    rainTotalBad: 3,       // mm over the window -> poor
    rainTotalWarn: 0.2,    // mm over the window -> caution
    probWarn: 60,          // % precipitation probability -> caution
    gustWarn: 45,          // km/h gusts -> caution
    gustBad: 65,           // km/h gusts -> poor
    feelsWarn: 4,          // °C feels-like -> caution
    feelsBad: -3,          // °C feels-like -> poor
    iceWatchTemp: 4,       // °C air temp where cold surfaces start to matter
    iceFrostTemp: 3,       // °C air temp with moisture -> frost / black ice possible
    iceLikelyTemp: 1,      // °C air temp with moisture -> ice likely
    visWarn: 4000,         // m visibility -> caution (mist)
    visBad: 1000           // m visibility -> poor (fog)
  };

  const MODELS = [
    { id: 'meteofrance_arome_france_hd', label: 'AROME', full: 'Météo-France AROME HD (1.5 km)', color: '#e4572e', horizon: '≈2 days' },
    { id: 'ecmwf_ifs025', label: 'ECMWF', full: 'ECMWF IFS (0.25°)', color: '#3b82f6', horizon: '15 days' },
    { id: 'icon_eu', label: 'ICON-EU', full: 'DWD ICON-EU (6 km)', color: '#10b981', horizon: '5 days' },
    { id: 'gfs_seamless', label: 'GFS', full: 'NOAA GFS', color: '#a855f7', horizon: '16 days' }
  ];

  const VARS = {
    temperature_2m: 'temp',
    apparent_temperature: 'feels',
    precipitation: 'precip',
    snowfall: 'snow',
    snow_depth: 'depth',
    precipitation_probability: 'prob',
    wind_speed_10m: 'wind',
    wind_gusts_10m: 'gust',
    wind_direction_10m: 'dir',
    freezing_level_height: 'frz',
    soil_temperature_0cm: 'soil',
    weather_code: 'code',
    cloud_cover: 'cloud',
    visibility: 'vis',
    is_day: 'day'
  };
  const AGG = { precip: 'mean', snow: 'mean', depth: 'mean', prob: 'mean', dir: 'circ', code: 'mode' };

  const DEFAULTS = {
    name: 'Cergy',
    lat: 49.053,
    lon: 2.039,
    models: MODELS.map(m => m.id),
    ride: { mode: 'next', hours: 2, day: null, from: 7, to: 9 },
    view: 48,
    charts: { rain: true, temp: true, wind: true, sky: true, ice: true, sun: true },
    modelLines: true,
    theme: 'auto',
    autoLocate: false,
    places: [{ name: 'Cergy', lat: 49.053, lon: 2.039 }]
  };

  /* ---- Small helpers ----------------------------------------------------- */
  const nn = v => v !== null && v !== undefined && !Number.isNaN(v);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const mean = a => (a.length ? sum(a) / a.length : null);
  function median(a) {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function mode(a) {
    if (!a.length) return null;
    const c = {};
    a.forEach(v => (c[v] = (c[v] || 0) + 1));
    return +Object.keys(c).sort((x, y) => c[y] - c[x] || y - x)[0];
  }
  function circMean(a) {
    if (!a.length) return null;
    let x = 0, y = 0;
    a.forEach(d => { x += Math.cos(d * Math.PI / 180); y += Math.sin(d * Math.PI / 180); });
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  const visText = m => (!nn(m) ? '–' : m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km');
  const round = (v, d = 1) => (nn(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

  function parseLocal(s) {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s);
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  }
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = n => String(n).padStart(2, '0');
  const hh = t => pad(new Date(t).getUTCHours());
  const hour = t => new Date(t).getUTCHours();
  const dayKey = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
  const dayLabel = t => { const d = new Date(t); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
  const dayShort = t => { const d = new Date(t); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`; };
  const HOUR = 3600e3;

  const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const compass = d => (nn(d) ? COMPASS[Math.round(d / 22.5) % 16] : '–');

  function wmo(code) {
    if (!nn(code)) return { e: '·', t: '–' };
    if (code === 0) return { e: '☀️', t: 'Clear' };
    if (code === 1) return { e: '🌤️', t: 'Mainly clear' };
    if (code === 2) return { e: '⛅', t: 'Partly cloudy' };
    if (code === 3) return { e: '☁️', t: 'Overcast' };
    if (code === 45 || code === 48) return { e: '🌫️', t: 'Fog' };
    if (code >= 51 && code <= 55) return { e: '🌦️', t: 'Drizzle' };
    if (code === 56 || code === 57) return { e: '🧊', t: 'Freezing drizzle' };
    if (code >= 61 && code <= 65) return { e: '🌧️', t: code === 65 ? 'Heavy rain' : 'Rain' };
    if (code === 66 || code === 67) return { e: '🧊', t: 'Freezing rain' };
    if (code >= 71 && code <= 77) return { e: '❄️', t: 'Snow' };
    if (code >= 80 && code <= 82) return { e: '🌦️', t: 'Showers' };
    if (code === 85 || code === 86) return { e: '🌨️', t: 'Snow showers' };
    if (code >= 95) return { e: '⛈️', t: 'Thunderstorm' };
    return { e: '·', t: 'Code ' + code };
  }
  const FREEZING_CODES = [56, 57, 66, 67];

  /* ---- Fetching ---------------------------------------------------------- */
  function forecastUrl(lat, lon, modelIds) {
    const hourly = Object.keys(VARS).join(',');
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&hourly=' + hourly + '&models=' + modelIds.join(',') +
      '&daily=sunrise,sunset&forecast_days=7&past_hours=6&timezone=auto&wind_speed_unit=kmh';
  }

  async function fetchForecast(lat, lon, modelIds, force) {
    const key = 'fc3:' + lat.toFixed(3) + ',' + lon.toFixed(3) + ':' + modelIds.join('+');
    const store = root.chrome && chrome.storage && chrome.storage.local;
    if (!force && store) {
      try {
        const got = (await store.get(key))[key];
        if (got && Date.now() - got.at < 10 * 60e3) return got.json;
      } catch (e) { /* ignore cache errors */ }
    }
    const res = await fetch(forecastUrl(lat, lon, modelIds));
    if (!res.ok) {
      let reason = '';
      try { reason = (await res.json()).reason || ''; } catch (e) { /* noop */ }
      throw new Error('Open-Meteo ' + res.status + (reason ? ': ' + reason : ''));
    }
    const json = await res.json();
    if (json.error) throw new Error(json.reason || 'Open-Meteo error');
    if (store) { try { await store.set({ [key]: { at: Date.now(), json } }); } catch (e) { /* ignore */ } }
    return json;
  }

  async function geocode(q) {
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=' + encodeURIComponent(q));
    if (!res.ok) throw new Error('Geocoding ' + res.status);
    const j = await res.json();
    return (j.results || []).map(r => ({
      name: r.name, lat: r.latitude, lon: r.longitude,
      detail: [r.admin2 || r.admin1, r.country].filter(Boolean).join(', ')
    }));
  }

  async function reverseName(lat, lon) {
    const res = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=' + lat + '&longitude=' + lon);
    if (!res.ok) throw new Error('Reverse geocoding ' + res.status);
    const j = await res.json();
    return j.city || j.locality || j.principalSubdivision || null;
  }

  /* ---- Building hourly rows --------------------------------------------- */
  function aggregate(kind, vals) {
    if (!vals.length) return null;
    if (kind === 'mean') return mean(vals);
    if (kind === 'circ') return circMean(vals);
    if (kind === 'mode') return mode(vals);
    return median(vals);
  }

  function iceLevel(r, prev) {
    const T = THRESHOLDS;
    const temp = r.temp.c, soil = r.soil.c;
    const moist = (nn(r.precip.c) && r.precip.c >= 0.1) || (prev && nn(prev.precip.c) && prev.precip.c >= 0.1) ||
      (nn(r.snow.c) && r.snow.c > 0) || (nn(r.depth.c) && r.depth.c > 0);
    if (r.frzRain) return 3;
    if (!nn(temp)) return 0;
    if (nn(r.snow.c) && r.snow.c > 0 && temp <= 2) return 3;
    if (temp <= T.iceLikelyTemp && moist) return 3;
    if (temp <= 0) return 2;
    if (temp <= T.iceFrostTemp && moist) return 2;
    if (nn(soil) && soil <= 0 && temp <= T.iceFrostTemp) return 2;
    if (temp <= T.iceWatchTemp) return 1;
    return 0;
  }

  function build(json, modelIds) {
    const h = json.hourly;
    const n = h.time.length;
    const single = modelIds.length === 1;
    const rows = [];
    for (let i = 0; i < n; i++) {
      const r = { i, t: parseLocal(h.time[i]), frzRain: false, fog: false };
      for (const [apiVar, key] of Object.entries(VARS)) {
        const by = {}, vals = [];
        for (const m of modelIds) {
          const arr = h[single ? apiVar : apiVar + '_' + m];
          let v = arr ? arr[i] : null;
          if (!nn(v)) v = null;
          if (key === 'depth' && v !== null) v = v * 100; // m -> cm
          by[m] = v;
          if (v !== null) vals.push(v);
        }
        const c = aggregate(AGG[key] || 'median', vals);
        r[key] = { c, min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null, by, n: vals.length };
        if (key === 'code' && vals.some(v => FREEZING_CODES.includes(v))) r.frzRain = true;
        if (key === 'code' && vals.some(v => v === 45 || v === 48)) r.fog = true;
      }
      r.ice = iceLevel(r, rows[i - 1]);
      for (const m of modelIds) { // per-model ice level (for the detailed table)
        const mr = {};
        for (const key of Object.values(VARS)) mr[key] = { c: r[key].by[m] };
        mr.frzRain = FREEZING_CODES.includes(r.code.by[m]);
        const pm = rows[i - 1] ? Object.fromEntries(Object.values(VARS).map(k => [k, { c: rows[i - 1][k].by[m] }])) : null;
        (r.iceBy = r.iceBy || {})[m] = r.temp.by[m] === null ? null : iceLevel(mr, pm);
      }
      rows.push(r);
    }
    const nowLocal = Date.now() + (json.utc_offset_seconds || 0) * 1000;
    let iNow = 0;
    rows.forEach((r, i) => { if (r.t <= nowLocal) iNow = i; });
    return { rows, iNow, nowLocal, modelIds, json, sun: buildSun(json, modelIds) };
  }

  /* ---- Sun (sunrise / sunset are astronomical, identical for every model) --- */
  const DAY_MS = 864e5;
  function buildSun(json, modelIds) {
    const d = json.daily, sun = {};
    if (!d || !d.time) return sun;
    // With several models the API suffixes daily keys (sunrise_<model>); with one it does not. Same value either way.
    const sfx = [''].concat((modelIds || []).map(m => '_' + m));
    const key = base => sfx.map(x => base + x).find(k => Array.isArray(d[k]));
    const kr = key('sunrise'), ks = key('sunset');
    if (!kr || !ks) return sun;
    d.time.forEach((day, i) => {
      if (!d[kr][i] || !d[ks][i]) return;
      sun[Math.floor(parseLocal(day + 'T00:00') / DAY_MS) * DAY_MS] = { sr: parseLocal(d[kr][i]), ss: parseLocal(d[ks][i]) };
    });
    return sun;
  }
  /* Sun times for the day containing local-ms t (or null). */
  function sunDay(data, t) { return (data.sun || {})[Math.floor(t / DAY_MS) * DAY_MS] || null; }
  /* Smooth sun curve, same envelope above and below: v = sin(theta), +1 at solar noon, -1 at solar midnight,
     0 exactly at sunrise and sunset. theta is a smooth, monotone warp of the clock phase, so there are no kinks. */
  function sunCurve(data, t) {
    const d = sunDay(data, t);
    if (!d) return null;
    const w = 2 * Math.PI / DAY_MS, noon = (d.sr + d.ss) / 2, half = (d.ss - d.sr) / 2;
    const eps = Math.max(-0.95, Math.min(0.95, (Math.PI / 2 - w * half) / Math.sin(w * half)));
    const tau = w * (t - noon);
    return { v: Math.sin(Math.PI / 2 + tau + eps * Math.sin(tau)), vmax: 1, vmin: -1, d };
  }
  const isNight = (data, t) => { const d = sunDay(data, t); return d ? (t < d.sr || t >= d.ss) : null; };

  /* ---- Ride window analysis --------------------------------------------- */
  const LEVEL_TEXT = ['No ice concern', 'Cold surfaces – watch bridges / shade', 'Frost / black ice possible', 'Ice likely'];

  function windowIndices(data, ride) {
    const { rows, iNow } = data;
    let a, b;
    if (!ride || ride.mode === 'next') {
      a = iNow; b = Math.min(rows.length - 1, iNow + (ride && ride.hours ? ride.hours : 2));
    } else {
      const day = ride.day || dayKey(rows[iNow].t);
      const t0 = Date.parse(day + 'T00:00:00Z') + ride.from * HOUR;
      const t1 = Date.parse(day + 'T00:00:00Z') + ride.to * HOUR;
      a = rows.findIndex(r => r.t >= t0);
      b = rows.length - 1;
      for (let i = 0; i < rows.length; i++) if (rows[i].t <= t1) b = i;
      if (a < 0) a = rows.length - 1;
      if (b < a) b = a;
    }
    return [a, b];
  }

  function analyze(data, a, b) {
    const T = THRESHOLDS;
    const rows = data.rows.slice(a, b + 1);
    const precipRows = rows.length > 1 ? rows.slice(1) : rows;
    const vals = (k, arr = rows, f = 'c') => arr.map(r => r[k][f]).filter(nn);
    const rainTotal = sum(vals('precip', precipRows));
    const rainPeak = Math.max(0, ...vals('precip', precipRows));
    const rainPeakMax = Math.max(0, ...vals('precip', precipRows, 'max'));
    const probMax = Math.max(0, ...vals('prob'));
    const tv = vals('temp'), fv = vals('feels'), wv = vals('wind'), gv = vals('gust');
    const snowTotal = sum(vals('snow', precipRows));
    const depthMax = Math.max(0, ...vals('depth'));
    const iceMax = Math.max(0, ...rows.map(r => r.ice));
    const iceHours = rows.filter(r => r.ice >= 2).length;
    const dirs = vals('dir');
    const cv = vals('cloud'), vv = vals('vis');
    const visMin = vv.length ? Math.min(...vv) : null;
    const fogHours = rows.filter(r => r.fog || (nn(r.vis.c) && r.vis.c < T.visBad)).length;
    const dv = vals('day');
    const snowPeak = Math.max(0, ...vals('snow', precipRows));
    const codes = rows.map(r => r.code.c).filter(nn);
    const skyCode = codes.length ? mode(codes) : null;
    const byModel = {};
    for (const m of data.modelIds) {
      const p = precipRows.map(r => r.precip.by[m]).filter(nn);
      const t = rows.map(r => r.temp.by[m]).filter(nn);
      const g = rows.map(r => r.gust.by[m]).filter(nn);
      const s = precipRows.map(r => r.snow.by[m]).filter(nn);
      byModel[m] = {
        rain: p.length === precipRows.length && p.length ? sum(p) : null,
        tMin: t.length ? Math.min(...t) : null,
        gust: g.length ? Math.max(...g) : null,
        snow: s.length ? sum(s) : null
      };
    }
    const st = {
      rain: (rainPeak >= T.rainPeakBad || rainTotal >= T.rainTotalBad) ? 2 : (rainTotal >= T.rainTotalWarn || probMax >= T.probWarn) ? 1 : 0,
      temp: fv.length && Math.min(...fv) <= T.feelsBad ? 2 : fv.length && Math.min(...fv) <= T.feelsWarn ? 1 : 0,
      wind: gv.length && Math.max(...gv) >= T.gustBad ? 2 : gv.length && Math.max(...gv) >= T.gustWarn ? 1 : 0,
      snow: snowTotal > 0.05 ? 2 : depthMax > 0 ? 1 : 0,
      ice: iceMax >= 2 ? 2 : iceMax === 1 ? 1 : 0,
      vis: (fogHours > 0 || (visMin !== null && visMin < T.visBad)) ? 2 : (visMin !== null && visMin < T.visWarn) ? 1 : 0
    };
    const level = Math.max(...Object.values(st));
    const reasons = [];
    if (st.rain) reasons.push(rainTotal >= 0.05 ? 'Rain ' + rainTotal.toFixed(1) + ' mm (peak ' + rainPeak.toFixed(1) + ' mm/h)' : 'Rain chance up to ' + Math.round(probMax) + '%');
    if (st.ice) reasons.push(LEVEL_TEXT[iceMax]);
    if (st.snow) reasons.push(snowTotal > 0.05 ? 'Snow ' + snowTotal.toFixed(1) + ' cm' : 'Snow on the ground');
    if (st.wind) reasons.push('Gusts to ' + Math.round(Math.max(...gv)) + ' km/h');
    if (st.vis) reasons.push(st.vis === 2 ? 'Fog / visibility ' + visText(visMin) : 'Reduced visibility ' + visText(visMin));
    if (st.temp) reasons.push('Feels like ' + Math.round(Math.min(...fv)) + '°C');
    return {
      a, b, rows, precipRows, rainTotal, rainPeak, rainPeakMax, probMax,
      tMin: tv.length ? Math.min(...tv) : null, tMax: tv.length ? Math.max(...tv) : null,
      feelsMin: fv.length ? Math.min(...fv) : null, feelsMax: fv.length ? Math.max(...fv) : null,
      windAvg: mean(wv), windMax: wv.length ? Math.max(...wv) : null,
      gustMax: gv.length ? Math.max(...gv) : null, dir: circMean(dirs),
      cloudAvg: mean(cv), daylight: dv.length ? mean(dv) : null, snowPeak, visMin, fogHours, skyCode,
      snowTotal, depthMax, iceMax, iceHours, byModel, st, level, reasons,
      verdict: ['Good to ride', 'Ride with care', 'Poor conditions'][level]
    };
  }

  const WR = {
    THRESHOLDS, MODELS, DEFAULTS, LEVEL_TEXT, FREEZING_CODES,
    fetchForecast, geocode, reverseName, build, analyze, windowIndices, forecastUrl, sunDay, sunCurve, isNight,
    fmt: { vis: visText, hh, hour, dayKey, dayLabel, dayShort, compass, wmo, round, nn, HOUR }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = WR; else root.WR = WR;

  /* ---- Settings (chrome.storage) ---------------------------------------- */
  WR.loadSettings = async function () {
    try {
      const got = (await chrome.storage.local.get('settings')).settings;
      return Object.assign({}, DEFAULTS, got || {}, {
        ride: Object.assign({}, DEFAULTS.ride, (got && got.ride) || {}),
        charts: Object.assign({}, DEFAULTS.charts, (got && got.charts) || {})
      });
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULTS)); }
  };
  WR.saveSettings = async function (s) {
    try { await chrome.storage.local.set({ settings: s }); } catch (e) { /* noop */ }
  };
})(typeof self !== 'undefined' ? self : this);
