// The verify page. Same checks and layout as the Apps Script version.
const app = document.getElementById('app'), find = document.getElementById('find'), input = document.getElementById('id'), err = document.getElementById('err');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function show(r, id, TPL) {
  const gone = !!r && !!r.cancelled, ok = !!r && !gone;
  const title = gone ? 'Cancelled' : !ok ? 'Not found' : r.expired ? 'Expired certificate' : 'Valid certificate';
  const pv = '<span id="pv"></span>', dl = '<span id="dl"></span>';
  const cd = ok && r.ends ? '<p class="cd" style="font-size:22px;font-weight:700;color:#1d6b3f"></p>' : '';
  const def = ok ? '<h1>' + esc(title) + '</h1>' + (r.test ? '<p style="border:2px solid #a3261a;color:#a3261a;border-radius:8px;padding:8px;font-weight:700">TEST ONLY. This is not a real certificate.</p>' : '') + cd + '<p><b>' + esc(r.name) + '</b></p><p>Given ' + esc(r.given) + '</p>' + (r.until ? '<p><b>' + (r.expired ? 'Expired on ' : 'Valid until ') + esc(r.until) + '</b></p>' : '') + (r.notice ? '<p style="white-space:pre-line">' + esc(r.notice) + '</p>' : '') + '<small>' + esc(r.id) + '</small><p>' + pv + '<br>' + dl + '</p>'
    : gone ? '<h1 style="color:#a3261a">Cancelled</h1><p><b>' + esc(r.label) + ' ID ' + esc(r.id) + '</b> was cancelled by the admin and this is no longer valid.</p>'
    : '<h1>Not found</h1><p>No approved certificate has this ID.</p>';
  const vals = { content: def, title: esc(title), status: esc(title), name: ok ? esc(r.name) : '', givendate: ok ? esc(r.given) : '',
    expirydate: ok ? esc(r.until) : '', countdown: cd, certid: esc(id), preview: ok ? pv : '', download: ok ? dl : '' };
  app.innerHTML = TPL.replace(/{{([A-Za-z0-9_]+)}}/g, (m, k) => k.toLowerCase() in vals ? vals[k.toLowerCase()] : m);
  if (ok && r.ends) {
    const skew = r.now - Date.now();
    const two = n => (n < 10 ? '0' : '') + n;
    const tick = () => {
      let s = Math.floor((r.ends - Date.now() - skew) / 1000);
      const over = s <= 0, days = Math.floor(s / 86400);
      const text = over ? 'This certificate has expired.' : 'Expires in ' + (days ? days + (days > 1 ? ' days ' : ' day ') : '')
        + two(Math.floor(s % 86400 / 3600)) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
      document.querySelectorAll('.cd').forEach(e => { e.textContent = text; if (over) e.style.color = '#a3261a'; });
      if (over) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
  }
  if (!ok || !r.pdf) return;
  const bytes = Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0));
  const pvEl = document.getElementById('pv'), dlEl = document.getElementById('dl');
  if (dlEl) {
    const a = document.createElement('a');
    a.textContent = 'Download certificate';
    a.download = r.id + '.pdf';
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    a.style.cssText = 'display:inline-block;padding:10px 18px;border-radius:8px;background:#1d6b3f;color:#fff;text-decoration:none;font-weight:700';
    dlEl.append(a);
  }
  if (pvEl) {
    const c = document.createElement('canvas');
    c.style.cssText = 'width:100%;border:1px solid #b5d6b8;border-radius:8px;margin:12px 0';
    pvEl.append(c);
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      pdfjsLib.getDocument({ data: bytes }).promise.then(d => d.getPage(1)).then(pg => {
        const vp = pg.getViewport({ scale: 1.6 });
        c.width = vp.width; c.height = vp.height;
        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      }).catch(() => c.remove());
    } catch (e) { c.remove(); }
  }
}

const call = (fn, ...args) => new Promise((ok, fail) => google.script.run.withSuccessHandler(ok).withFailureHandler(fail)[fn](...args));
async function check(id) {
  app.innerHTML = '<p><span class="spin"></span><br>Checking certificate...</p>';
  try {
    const [r, tpl] = await Promise.all([call('getCertificate', id), call('getVerifyPage')]);
    document.querySelector('h1').hidden = true;
    find.hidden = true;
    show(r, id, tpl);
    const again = document.createElement('p');
    again.innerHTML = '<a class="btn ghost" href="/verify">Check another ID</a>';
    app.append(again);
  } catch (e) {
    app.textContent = 'Could not check this certificate. ';
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = 'Try again';
    b.onclick = () => check(id);
    app.append(b);
  }
}
find.onsubmit = e => {
  e.preventDefault();
  const id = input.value.trim(), bad = !/^[\w-]{3,40}$/.test(id);
  input.setAttribute('aria-invalid', String(bad));
  err.textContent = bad ? 'Enter the certificate ID exactly as printed (letters, numbers and dashes).' : '';
  if (bad) return input.focus();
  history.pushState(null, '', '/verify?id=' + encodeURIComponent(id));
  check(id);
};
addEventListener('popstate', () => location.reload());
const q = new URLSearchParams(location.search), start = (q.get('id') || q.get('verify') || '').slice(0, 40);
if (start) { input.value = start; check(start); }
