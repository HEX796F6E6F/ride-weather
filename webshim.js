/* Lets the dashboard run as a normal web page: emulates chrome.storage.local with localStorage. */
(function () {
  if (window.chrome && chrome.storage && chrome.storage.local) return;
  const P = 'rw:';
  const local = {
    async get(k) {
      const out = {};
      const keys = typeof k === 'string' ? [k] : Array.isArray(k) ? k : Object.keys(localStorage).filter(x => x.startsWith(P)).map(x => x.slice(P.length));
      for (const key of keys) { try { const v = localStorage.getItem(P + key); if (v !== null) out[key] = JSON.parse(v); } catch (e) { /* skip */ } }
      return out;
    },
    async set(o) {
      for (const [key, v] of Object.entries(o)) {
        try { localStorage.setItem(P + key, JSON.stringify(v)); }
        catch (e) { // quota: drop old forecast caches and retry once
          Object.keys(localStorage).filter(x => x.startsWith(P + 'fc:')).forEach(x => localStorage.removeItem(x));
          try { localStorage.setItem(P + key, JSON.stringify(v)); } catch (e2) { /* give up */ }
        }
      }
    }
  };
  window.chrome = { storage: { local } };
})();
