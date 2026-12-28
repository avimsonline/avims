// Analytics and consent. Vercel Web Analytics sets no cookies; Google Analytics (optional) waits for consent.
(() => {
  // Certificate IDs and other query values are never sent to analytics
  const clean = () => location.origin + location.pathname;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', e => ({ ...e, url: e.url.split('?')[0] }));
  const load = src => { const s = document.createElement('script'); s.defer = true; s.src = src; document.head.append(s); };
  if (window.AVIMS.vercelAnalytics) load('/_vercel/insights/script.js');

  const id = window.AVIMS.ga;
  if (!id) return;
  const KEY = 'avims_consent';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  let started = false;
  const start = () => {
    window['ga-disable-' + id] = false;
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { page_location: clean(), page_referrer: '', allow_google_signals: false });
    load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id));
  };
  window.askConsent = () => {
    if (document.getElementById('consent')) return;
    const box = document.createElement('div');
    box.id = 'consent';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Cookie consent');
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:100;max-width:560px;margin:auto;background:#fff;color:#0e2d1f;border:1px solid #1d6b3f;border-radius:12px;padding:14px;box-shadow:0 6px 24px #0004;font:15px system-ui';
    box.innerHTML = '<p style="margin:0 0 10px">May we use Google Analytics cookies to see how the site is used? The site works either way. <a href="/privacy" style="color:#1d6b3f">Privacy Notice</a></p>';
    [['Accept', 'yes'], ['Decline', 'no']].forEach(([label, v]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'font:700 15px system-ui;padding:10px 18px;margin-right:8px;border-radius:8px;border:1px solid #1d6b3f;background:#fff;color:#1d6b3f;cursor:pointer';
      b.onclick = () => {
        set(v);
        if (v === 'yes') start(); else window['ga-disable-' + id] = true;
        box.remove();
      };
      box.append(b);
    });
    document.body.append(box);
  };
  addEventListener('DOMContentLoaded', () => { if (get() === 'yes') start(); else if (get() !== 'no') window.askConsent(); });
})();
