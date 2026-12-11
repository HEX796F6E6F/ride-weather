# Ride Weather

A weather dashboard built for riding: rain, accumulation, temperature and feels-like, wind and gusts, snow and ice risk, cloud cover and fog, from **four forecast models side by side**, on one screen that works on a phone.

**Live:** https://hex796f6e6f.github.io/ride-weather/

> Static HTML/CSS/JS. No build step, no backend, no API key.

## Features

- **Ride window**: pick the next 2, 4 or 8 hours, or any day with a from/to time. You get a verdict (*good to ride*, *ride with care*, *poor conditions*) and a tile for each of rain, temperature, wind, snow, ice risk, and sky & visibility (cloud cover, fog).
- **Four models, not one**: AROME (Météo-France), ECMWF IFS, ICON-EU and GFS. Each model's own numbers for your window are shown, and the charts overlay them with a consensus line so you can see how much they disagree.
- **Charts**: rain per hour with accumulation from now, temperature and feels-like, wind and gusts, a cloud and visibility chart with a sky strip, and a snow/ice strip. Show or hide each chart, and the per-model lines. Hover or touch for values.
- **Hourly table**: every variable, colour-flagged, with an option to show each model's row and to export CSV.
- **Guide popup**: tap **Guide** to see what the numbers mean on a bike, for rain intensity (mm/h), rain accumulation (mm) and wind (km/h), with your current window highlighted.
- **Locate me**: use your device position, optionally on every visit. Or search any place; recent places are saved as chips.
- **Phone friendly**: add it to your Home Screen for a full-screen app feel. Dark, light or automatic theme.

## Use it on your phone

1. Open the live link in **Safari**.
2. Tap **Share → Add to Home Screen**.

## Run it locally

No install needed. Serve the folder with any static server, for example:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

`localhost` counts as a secure context, so **Locate me** works. Opening `index.html` straight from disk (`file://`) isn't reliable, since some browsers block geolocation there, so use a local server.

## Deploy your own copy

Any static host works (GitHub Pages, Netlify, Cloudflare Pages). On GitHub Pages:

1. Fork or copy this repo (it must be **public** for free Pages).
2. Go to **Settings → Pages**, set Source to **Deploy from a branch**, choose `main` and `/ (root)`, then save.
3. After about a minute it is live at `https://<your-username>.github.io/<repo-name>/`.

HTTPS is required for geolocation; all of the hosts above provide it.

## Where the data comes from

- Forecasts and place search: [Open-Meteo](https://open-meteo.com/) (free, no key; licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), free for non-commercial use with rate limits).
- City name for **Locate me**: [BigDataCloud](https://www.bigdatacloud.com/) client-side reverse geocoding.

The models are the same families that apps like Windy display, so numbers will be close but not identical. This project is not affiliated with Windy, Open-Meteo or any model provider.

| Model | Provider | Horizon here |
| --- | --- | --- |
| AROME HD | Météo-France | about 2 days |
| IFS | ECMWF | 7 days |
| ICON-EU | DWD | up to 5 days |
| GFS | NOAA | 7 days |

The charts show the next 7 days; beyond a model's range its line simply stops, and the consensus uses the models that still have data.

## Privacy

There is no server and no account. Your saved places, theme and chart choices are stored **only in your browser** (`localStorage`). Your coordinates are sent to Open-Meteo to get the forecast, and to BigDataCloud only when you use **Locate me** (to get a city name).

## Tuning the verdicts

The thresholds behind the verdict (rain, gusts, cold, ice, fog) are constants at the top of [`shared.js`](shared.js) under `THRESHOLDS`. Edit them to match how you ride. The wording of the Guide popup lives in [`ui.js`](ui.js).

## Project structure

| File | Role |
| --- | --- |
| `index.html` | Page layout |
| `style.css`, `dialog.css` | Theme, layout, animations, Guide popup |
| `shared.js` | Fetching, model merging, ice-risk estimate, ride-window analysis, thresholds |
| `ui.js` | Icons, tiles, impact scales and Guide content |
| `dashboard.js` | Charts, table, controls, geolocation |
| `dialog.js` | Guide popup behaviour |
| `webshim.js` | Saves settings in `localStorage` |
| `manifest.webmanifest`, `icon*.png` | Home Screen install |

## Safety note

This is an informational tool, not a safety system. **Ice risk is an estimate** from air and ground temperature, recent moisture, snowfall and freezing-rain codes. Road surface temperature is not forecast, so bridges, shade and early mornings can be icy when the numbers look fine. The "on the bike" advice is general guidance written for a motorcycle. Always judge conditions yourself.

## Icons

`icons.js` and `icons.css` hold the animated tile icons (rain, wind, temperature, sky, snow, ice) and their states. The Guide lists every state.

## Sun

Sunrise and sunset come from Open-Meteo's daily data (astronomical, so the same for every model). They drive the Sun tile (next sunrise or sunset, the day's sun path, a note when your ride window runs after dark), the night shading on every chart, and the Sun lane under the charts.
