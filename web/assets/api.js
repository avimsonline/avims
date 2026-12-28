// Stands in for Apps Script's google.script.run, so the app code works unchanged on Vercel.
(() => {
  const url = (window.AVIMS && window.AVIMS.api) || '';

  async function call(fn, args) {
    if (!url) throw new Error('The site is not connected yet.');
    let res;
    try {
      // text/plain keeps this a "simple" request; Apps Script cannot answer a CORS preflight
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args }), redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (e) {
      throw new Error('Failed to fetch. Check your internet connection.');
    }
    let out;
    try { out = await res.json(); } catch (e) { throw new Error('Server error. Please try again.'); }
    if (!out.ok) throw new Error(out.error || 'Server error. Please try again.');
    return out.data;
  }

  const runner = (ok, fail) => new Proxy({}, {
    get: (_, name) => {
      if (name === 'withSuccessHandler') return f => runner(f, fail);
      if (name === 'withFailureHandler') return f => runner(ok, f);
      return (...args) => { call(name, args).then(r => ok && ok(r), e => (fail ? fail(e) : console.error(e))); };
    }
  });

  window.google = { script: { get run() { return runner(); } } };
})();
