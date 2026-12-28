// AVIMS (Aurora Veterinary Information Management System) - Google Apps Script backend
// Run setup() once from the editor to grant permissions, then deploy a NEW VERSION
// of the same deployment (Deploy > Manage deployments > Edit > New version) so QR codes keep working.
// Script Properties: ADMIN_KEY (admin key, default "Admin"), TINYURL_TOKEN (optional).
// Set Project Settings > Time zone to Asia/Manila.
const DEFAULT_KEY = 'Admin';
const REQUEST_HEAD = ['ID', 'Date', 'Menu ID', 'Menu', 'Email', 'Answers', 'Delivery', 'Status', 'Cert ID', 'Verify info', 'Note', 'Approved by', 'O.R. number', 'Expiry date', 'Signatory'];
const GENERATED = ['qrone', 'qrtwo', 'qrthree', 'qrfour', 'qrfive', 'qrcodeid', 'qrcodenumber', 'qrcodeverify', 'date', 'time', 'givendate', 'giventhisdate', 'giventhistime', 'certnumber', 'signatory', 'signatoryposition', 'signatorylicense', 'signaturelink', 'approvedby', 'theadmin', 'signature', 'certificatenumber', 'ornumber', 'receiptnumber', 'expirydate', 'expirytime', 'certid', 'certificateid', 'letterid', 'letternumber', 'fileid', 'verifylink', 'status', 'cancelledby', 'deletedby'];
const DEFAULT_SITE = {
  header: { icon: '', brand: 'AVIMS', tagline: 'Aurora Veterinary Information Management System' },
  home: { welcome: 'Welcome to AVIMS', title: 'Aurora Veterinary Information Management System', description: 'Your partner in animal care', vision: '', mission: '',
    provLogo: '', officeLogo: '', teamPhoto: '', teamCaption: '', buttons: [],
    order: ['logos', 'heading', 'buttons', 'vm', 'team', 'charter', 'org'] },
  org: { title: 'Organizational Chart', people: [] },
  // The first page an admin sees after signing in: camera, search box and search button, and mini cards for the services the admin ticked
  def: { cam: true, target: '', cards: [] },
  footer: { brand: 'AVIMS', links: [
    { label: 'Terms', text: 'Add your terms here.' },
    { label: 'Privacy Policy', text: 'Add your privacy policy here.' }
  ] }
};

function doGet(e) {
  if (e && e.parameter && e.parameter.verify) return verifyPage_(String(e.parameter.verify).slice(0, 40));
  // The website now lives on Vercel. Old QR codes (?verify=) are still answered above.
  const site = String(props_().getProperty('SITE_URL') || '').trim();
  const link = /^https:\/\/[^\s"'<>]+$/.test(site) ? '<p><a target="_top" href="' + site + '">Open AVIMS</a></p>' : '<p>Set the SITE_URL script property.</p>';
  return HtmlService.createHtmlOutput('<div style="font:16px system-ui;text-align:center;padding:12vh 16px"><h1>AVIMS</h1>' + link + '</div>')
    .setTitle('AVIMS | Aurora Veterinary Information Management System')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

const DEFAULT_VERIFY = '<div style="max-width:640px;margin:6vh auto;padding:16px;text-align:center">{{content}}</div>';
// Placeholders: {{content}} (the default result), {{title}}, {{name}}, {{givendate}}, {{certid}}, {{preview}}, {{download}}
const verifyTpl_ = () => { const r = rows_('Forms').find(x => String(x[0]) === 'VERIFY'); return r && r[1] ? String(r[1]) : ''; };

function getVerify(key) {
  guard_(key, 'set:verify');
  const t = verifyTpl_();
  return { html: t || DEFAULT_VERIFY, custom: !!t };
}

function verifyPage_(id) {
  const page = `<body style="margin:0;background:#e8f4e7;color:#0e2d1f;font:16px system-ui">
<style>@keyframes r{to{transform:rotate(360deg)}}</style>
<div id="app" style="text-align:center;padding:12vh 16px"><div style="width:34px;height:34px;margin:0 auto 12px;border:3px solid #1d6b3f;border-right-color:transparent;border-radius:50%;animation:r .7s linear infinite"></div>Checking certificate...</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
<script>
const id = __ID__, TPL = __TPL__;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const app = document.getElementById('app');
google.script.run.withFailureHandler(() => app.textContent = 'Could not check this certificate. Try again.').withSuccessHandler(r => {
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
}).getCertificate(id);
</script>`;
  const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
  return HtmlService.createHtmlOutput(page.replace('__ID__', () => json(id)).replace('__TPL__', () => json(verifyTpl_() || DEFAULT_VERIFY)))
    .setTitle('Verify certificate')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Public: returns only approved certificates, found by their ID
function getCertificate(id) {
  const test = String(id).indexOf('TEST-') === 0 && CacheService.getScriptCache().get(String(id));
  if (test) {
    const t = JSON.parse(test);
    return certView_(String(id), t.name, t.given, t.expires, t.file, '', true);
  }
  const c = findCert_(id);
  if (!c) {
    const gone = findCancelled_(id);
    return gone ? { cancelled: true, id: String(gone.r[8]), label: kindLabel_(gone.menu) } : null;
  }
  const info = c.rec.info;
  return certView_(String(c.rec.r[8]), c.rec.vals.name || info.name || '', info.given || '', c.rec.expires, info.file,
    expired_(c.rec.expires) ? expiredNotice_(c.rec) : '', false);
}

// What the verify page shows. "ends" and "now" drive the countdown.
function certView_(id, name, given, expires, file, notice, test) {
  let pdf = '';
  // An expired certificate can no longer be previewed or downloaded
  try { if (file && !expired_(expires)) pdf = Utilities.base64Encode(DriveApp.getFileById(file).getBlob().getBytes()); } catch (e) {}
  const ends = expires ? Utilities.parseDate(expires.length > 10 ? expires : expires + ' 23:59', tz_(), 'yyyy-MM-dd HH:mm').getTime() : 0;
  return { id: id, name: name, given: given, pdf: pdf, until: expires ? until_(expires) : '', expired: expired_(expires),
    notice: notice, ends: ends, now: Date.now(), test: test };
}
// Date and time from the server clock, for the read-only form fields
function getNow() {
  const d = new Date();
  return { date: Utilities.formatDate(d, tz_(), 'MMMM d, yyyy'), time: Utilities.formatDate(d, tz_(), 'h:mm a'),
    iso: { d: Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'), t: Utilities.formatDate(d, tz_(), 'HH:mm') } };
}

// Makes a certificate with sample answers and emails it, so problems show up with their reason
function testCertificate(key, menuId, email) {
  const me = allow_(key, menuId), menu = menuById_(menuId);
  email = clean_(email, 120);
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw new Error('Enter a valid email address.');
  if (!menu.templateId || !menu.folderId) throw new Error('Fill in the Google Docs, Sheets or Slides template and the Drive folder under Google fields and info, then Save.');
  const vals = {};
  parseMap_(menu.map).forEach(m => vals[m.tag] = m.value || 'Sample ' + m.label);
  const now = stamp_(), certId = 'TEST-' + Date.now();
  const end = new Date(Date.now() + (menu.validDays || 30) * 86400000);
  const until = Utilities.formatDate(end, tz_(), 'MMMM d, yyyy');
  const setup = signerSetup_(menu);
  if (setup.roles.length && !setup.people.length) throw new Error('The slide has signatory tags but the signatory list is empty.');
  const chosen = setup.roles.map((role, i) => ({ role: role, person: setup.people.find(p => p.name === setup.defaults[role.key]) || setup.people[i % setup.people.length] }));
  fillSigners_(vals, chosen);
  Object.assign(vals, { name: get_(vals, 'name') || 'Sample Name', email: email, menu: menu.title, certid: certId, certificateid: certId, status: 'Approved',
    certnumber: hasNumber_(menu) ? peekNumber_(menu) : '', letterid: certId, date: now.date, time: now.time, giventhisdate: now.date, givendate: now.date, giventhistime: now.time,
    approvedby: me.name, theadmin: me.name, ornumber: 'TEST', receiptnumber: 'TEST', expirydate: until, expirytime: Utilities.formatDate(end, tz_(), 'h:mm a'),
    verifylink: siteUrl_() + '?verify=' + certId });
  vals.certificatenumber = vals.letternumber = vals.certnumber;
  alias_(menu, vals);
  const signatures = chosen.map(c => {
    let blob = null;
    try { if (c.person.image) blob = signatureBlob_(c.person.image); } catch (e) {}
    return { key: c.role.key, label: c.role.label, name: c.person.name, blob: blob };
  });
  const made = makePdf_(menu, vals, certId, signatures);
  // The verify link of a test works for 6 hours
  CacheService.getScriptCache().put(certId, JSON.stringify({ name: vals.name, given: now.date, file: made.file.getId(),
    expires: Utilities.formatDate(end, tz_(), 'yyyy-MM-dd HH:mm') }), 21600);
  try {
    MailApp.sendEmail({ to: email, subject: 'TEST: ' + fill_(menu.subject || DEFAULT_APPROVED_SUBJECT, vals), name: 'AVIMS | Aurora Veterinary Information Management System',
      body: 'This is a test certificate with sample answers. It is not a real record.\nTest verify link (works for 6 hours): ' + vals.verifylink + '\n\n' + fill_(menu.message || DEFAULT_APPROVED, vals), attachments: [made.file.getBlob()] });
  } finally { made.file.setTrashed(true); }
  return { sent: email, quota: MailApp.getRemainingDailyQuota(), missing: made.missing };
}

function setup() {
  MailApp.getRemainingDailyQuota();
  DriveApp.getRootFolder();
  UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=50x50&data=test');
  const ss = book_();
  ss.getSheetByName('Requests').getRange(1, 1, 1, REQUEST_HEAD.length).setValues([REQUEST_HEAD]);
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'sendExpiryNotices')) {
    ScriptApp.newTrigger('sendExpiryNotices').timeBased().everyDays(1).atHour(8).create();
  }
  Logger.log(ss.getUrl());
}

const props_ = () => PropertiesService.getScriptProperties();

function book_() {
  const id = props_().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create('AVIMS Requests');
  ss.getSheets()[0].setName('Requests').appendRow(REQUEST_HEAD);
  ss.insertSheet('Forms').appendRow(['Menu ID', 'Form code']);
  props_().setProperty('SHEET_ID', ss.getId());
  return ss;
}

const rows_ = name => book_().getSheetByName(name).getDataRange().getValues().slice(1);
const findRow_ = (name, id) => rows_(name).findIndex(r => String(r[0]) === String(id)) + 2; // 1 = not found

function menus_() {
  const all = props_().getProperties();
  const code = {};
  rows_('Forms').forEach(r => code[String(r[0])] = r[1]);
  const order = JSON.parse(all.MENU_ORDER || '[]');
  const rank = m => order.indexOf(m.id) >= 0 ? order.indexOf(m.id) : 1e9 + Number(m.id);
  // The signatory list is one tab of Settings > Google Sheet tabs, used by every subheader
  const tabs = JSON.parse(getSite_('tabs') || '{}');
  const toolIds = JSON.parse(all.TOOL_MENUS || '[]');
  // Header settings (sheet, Drive folder) are the default of every subheader under it
  const hd = {};
  let cur = null;
  (JSON.parse(all.NAV || '[]') || []).forEach(e => { if (e.t === 'h') cur = e; else if (cur) hd[e.id] = cur; });
  const central = msgs_();
  return Object.keys(all).filter(k => k.indexOf('MENU_') === 0 && k !== 'MENU_ORDER').map(k => {
    const m = JSON.parse(all[k]);
    m.code = code[m.id] || '';
    // The messages are one set for every subheader (Settings > Default messages); once saved there, they replace each subheader's own wording
    if (central.cert) Object.keys(central.cert).forEach(x => { m[x] = central.cert[x]; });
    if (central.reg) m.reg = Object.assign({}, m.reg || {}, central.reg);
    if (tabs.sigTab && tabs.sheet) Object.assign(m, { sigTab: tabs.sigTab, sigSheetId: tabs.sheet, sigMap: tabs.sigMap || '', sigAlt: tabs.sigAlt || '', globalSig: true });
    m.inTools = toolIds.indexOf(m.id) >= 0;
    const h = hd[m.id];
    if (h) {
      if (!m.sheetId && h.sheetId) m.sheetId = h.sheetId;
      if (!m.folderId && h.folderId) m.folderId = h.folderId;
      if (!m.photoFolderId && h.folderId) m.photoFolderId = h.folderId;
    }
    return m;
  }).sort((a, b) => rank(a) - rank(b));
}

// A script property holds about 9 KB, so longer site text is split into pieces
function getSite_(k) {
  const v = props_().getProperty('SITE_' + k);
  if (!v || v.charAt(0) !== '@') return v;
  let out = '';
  for (let i = 0; i < Number(v.slice(1)); i++) out += props_().getProperty('SITE_' + k + '_' + i) || '';
  return out;
}
function setSite_(k, json) {
  const p = props_(), old = p.getProperty('SITE_' + k);
  if (old && old.charAt(0) === '@') for (let i = 0; i < Number(old.slice(1)); i++) p.deleteProperty('SITE_' + k + '_' + i);
  if (json.length <= 2800) return p.setProperty('SITE_' + k, json);
  const n = Math.ceil(json.length / 2800);
  for (let i = 0; i < n; i++) p.setProperty('SITE_' + k + '_' + i, json.substr(i * 2800, 2800));
  p.setProperty('SITE_' + k, '@' + n);
}

const BUTTON_TYPES = ['link', 'out', 'text'];
// A picture link on its own line shows as a picture
const pics_ = v => clean_(v, 30000).split('\n').map(l => {
  if (!/^https?:\/\/\S+$/.test(l.trim())) return l;
  try { return img_(l.trim()); } catch (e) { return l; }
}).join('\n');
const showAs_ = v => v === 'page' || v === 'none' ? v : 'popup';
function homeButton_(b) {
  const type = BUTTON_TYPES.indexOf(b.type) >= 0 ? b.type : 'link';
  return { icon: clean_(b.icon, 8), label: clean_(b.label, 30), type: type, url: type !== 'text' ? url_(b.url) : '', text: type === 'text' ? pics_(b.text) : '' };
}
// Turns the pop-up buttons of the version before into the three sections
function upgradeHome_(home) {
  const buttons = home.buttons || [];
  if (!home.orgShow) home.orgShow = buttons.some(b => b.type === 'org') ? 'popup' : 'page';
  if (home.charter === undefined) {
    home.charter = (buttons.find(b => b.type === 'book') || {}).text || '';
    home.charterShow = 'popup';
  }
  if (!home.vmShow) home.vmShow = 'page';
  home.buttons = buttons.filter(b => b.type !== 'org' && b.type !== 'book');
  home.order = order_(home.order);
}

// Site texts that can live in their own sheet tab: [key, heading written in cell A1]
const CONTENT = [['terms', 'Terms'], ['policy', 'Privacy Policy'], ['vision', 'Vision'], ['mission', 'Mission'], ['charter', "Citizen's Charter"]];
const tabsSet_ = () => Object.assign({ sheet: '', extra: [], sigTab: '', sigMap: '', sigAlt: '' }, JSON.parse(getSite_('tabs') || '{}'));

// Column A of a tab as one text, without the heading row; null when the tab holds nothing
function readText_(ss, tab, head) {
  const sh = tab && ss.getSheetByName(tab);
  if (!sh || !sh.getLastRow()) return null;
  const lines = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(r => unsafe_(r[0]));
  if (lines[0].trim().toLowerCase() === head.toLowerCase()) lines.shift();
  const text = lines.join('\n').replace(/^\s*\n/, '').replace(/\s+$/, '');
  return text || null;
}
function writeText_(sh, head, text) {
  const rows = [head].concat(text ? String(text).split('\n') : []);
  if (sh.getMaxRows() < rows.length) sh.insertRowsAfter(sh.getMaxRows(), rows.length - sh.getMaxRows());
  sh.getRange(1, 1, sh.getMaxRows(), 1).clearContent();
  const range = sh.getRange(1, 1, rows.length, 1);
  range.setNumberFormat('@');
  range.setValues(rows.map(v => [safe_(v)]));
}
// The texts found in the tabs, by key; extra fields under their id
function tabTexts_(set) {
  const out = {};
  const wanted = CONTENT.map(x => [x[0], set[x[0]], x[1]]).concat(set.extra.map(x => [x.id, x.tab, x.title]));
  if (!set.sheet || !wanted.some(x => x[1])) return out;
  try {
    const ss = SpreadsheetApp.openById(set.sheet);
    wanted.forEach(x => {
      const text = readText_(ss, x[1], x[2]);
      if (text !== null) out[x[0]] = text;
    });
  } catch (e) {}
  return out;
}
const linkAt_ = (links, key) => links.findIndex(l => (key === 'terms' ? /term/i : /polic|privacy/i).test(l.label));

function site_() {
  const out = {};
  Object.keys(DEFAULT_SITE).forEach(k => {
    const saved = getSite_(k);
    out[k] = saved ? JSON.parse(saved) : DEFAULT_SITE[k];
  });
  out.org = chart_(out.org);
  out.home = Object.assign({}, out.home);
  upgradeHome_(out.home);
  const copy = JSON.parse(JSON.stringify(out));
  const set = tabsSet_(), texts = tabTexts_(set);
  ['terms', 'policy'].forEach(k => {
    if (texts[k] === undefined) return;
    const links = copy.footer.links, i = linkAt_(links, k);
    if (i < 0) links.push({ label: k === 'terms' ? 'Terms' : 'Privacy Policy', text: texts[k] });
    else links[i].text = texts[k];
  });
  if (texts.vision !== undefined) copy.home.vision = texts.vision;
  if (texts.mission !== undefined) copy.home.mission = texts.mission;
  if (texts.charter !== undefined) copy.home.charter = pics_(texts.charter);
  copy.extra = set.extra.map(x => ({ id: x.id, title: x.title, show: x.show, text: pics_(texts[x.id] !== undefined ? texts[x.id] : x.text) })).filter(x => x.text);
  return copy;
}

// What Settings > Google Sheet tabs shows
function siteSheet_() {
  const set = tabsSet_(), texts = tabTexts_(set);
  const out = { sheet: set.sheet || orgLink_().sheet || tagLink_().sheet || mainSheet_(), orgTab: orgLink_().tab || '', tagTab: tagLink_().tab || '', adminTab: set.adminTab || '', addrSheet: set.addrSheet || '' };
  CONTENT.forEach(x => out[x[0] + 'Tab'] = set[x[0]] || '');
  out.sigTab = set.sigTab || ''; out.sigMap = set.sigMap || DEFAULT_SIGMAP; out.sigAlt = set.sigAlt || '';
  out.extra = set.extra.map(x => Object.assign({}, x, { text: texts[x.id] !== undefined ? texts[x.id] : x.text }));
  return out;
}

// Public data: sheet, template, folder and email settings are never sent to visitors
// Automatic fields (marked ** in the column map) are hidden from visitors
function autoTags_(m) {
  try { return parseMap_(m.map).filter(x => x.auto).map(x => x.tag); } catch (e) { return []; }
}

// Visitor-filled fields marked with * in the column map
function reqTags_(m) {
  try {
    return parseMap_(m.map).filter(x => x.required && !x.readonly && !isGen_(x.tag, m)).map(x => x.tag);
  } catch (e) { return []; }
}

// What the visitor form needs; the admin's Write page uses the same
const formInfo_ = m => ({ required: reqTags_(m), auto: autoTags_(m), hints: hints_(m), pics: picFields_(m).map(p => ({ n: p.tag, label: p.label, req: p.required })),
  fixed: fixed_(m), readonly: locked_fields_(m), widgets: widgets_(m), code: m.code || genForm_(m.map, m) });
function getData() {
  try { migrate17_(); } catch (e) {}
  try { migrate20_(); } catch (e) {}
  const every = menus_(), navAll = nav_(every);
  const menus = every.filter(m => !hiddenFromVisitors_(m, navAll));
  const shown = navAll.filter(e => e.t !== 'h' ? menus.some(m => m.id === e.id) : whoOf_(e) === 'all');
  return {
    site: site_(),
    icons: icons_(),
    nav: shown.map(e => { const o = Object.assign({}, e); delete o.sheetId; delete o.folderId; return o; }),
    top: top_(),
    tools: toolList_().filter(t => t.who === 'all'),
    toolMenus: toolMenus_().filter(id => menus.some(m => m.id === id)),
    dashList: [],
    menus: menus.map(m => ({ id: m.id, icon: m.icon, title: m.writer ? m.visitorTitle || 'Writtee' : m.title, locked: m.delivery === 'locked' || closedToVisitors_(m), writer: !!m.writer, sizes: m.writer ? letterSizes_(m) : undefined,
      regSections: isReg_(m) ? regPublic_(m) : undefined, kind: m.kind || 'Certificate',
      type: typeOf_(m), showTitle: typeOf_(m) === 'web' ? m.showTitle === '1' : m.showTitle !== '0', showSubtitle: typeOf_(m) === 'web' ? m.showSubtitle === '1' : m.showSubtitle !== '0', toolId: typeOf_(m) === 'web' ? compId_(m.id) : undefined,
      url: typeOf_(m) === 'view' || typeOf_(m) === 'link' ? (closedToVisitors_(m) ? '' : m.url || '') : undefined, content: typeOf_(m) === 'popup' && !closedToVisitors_(m) ? m.content || '' : undefined,
      fields: typeOf_(m) === 'web' && !closedToVisitors_(m) ? formFields_(m) : undefined, saveWorks: m.saveWorks !== '0',
      required: reqTags_(m), auto: autoTags_(m), hints: hints_(m), pics: picFields_(m).map(p => ({ n: p.tag, label: p.label, req: p.required })), fixed: fixed_(m), readonly: locked_fields_(m), widgets: widgets_(m), kind: m.kind || 'Certificate', description: m.description, code: typeOf_(m) === 'form' ? m.code || genForm_(m.map, m) : '' }))
  };
}

const mainKey_ = () => props_().getProperty('ADMIN_KEY') || DEFAULT_KEY;
// Other admins live in the ADMINS property and, when Settings > Google Sheet tabs names a tab for them, in that tab too.
// Edits made in the tab are picked up within a minute.
const ADMIN_HEAD = ['Admin ID', 'Name', 'Role', 'Email', 'Key', 'Subheaders (titles)', 'Pages (codes)', 'Hidden subheaders (titles)'];
let admCache_ = null;
const adminLink_ = () => { const t = tabsSet_(); return t.adminTab && t.sheet ? { sheet: t.sheet, tab: t.adminTab } : null; };
function writeAdmins_(sh, list) {
  const every = menus_(), title = id => (every.find(m => m.id === id) || { title: id }).title;
  writeTable_(sh, [ADMIN_HEAD].concat(list.map(a => [a.id, a.name, a.role || '', a.email || '', a.key, (a.menus || []).map(title).join(', '), (a.pages || ['search', 'siglists']).join(', '), (a.skip || []).map(title).join(', ')])));
}
function readAdmins_(sh) {
  const every = menus_(), out = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, ADMIN_HEAD.length).getDisplayValues().forEach((r, i) => {
    const name = clean_(r[1], 60), k = String(r[4]).trim().replace(/^'(?=[=+\-@])/, '');
    if (!name || k.length < 6 || k.length > 64 || k === mainKey_() || out.some(a => a.key === k)) return;
    const email = clean_(r[3], 120), menus = [];
    const ids = text => { const got = []; String(text).split(',').map(x => x.trim()).filter(Boolean).forEach(n => every.filter(m => m.title === n || m.id === n).forEach(m => { if (got.indexOf(m.id) < 0) got.push(m.id); })); return got; };
    menus.push(...ids(r[5]));
    out.push({ id: /^\w{1,20}$/.test(r[0]) ? String(r[0]) : 'a' + Date.now() + i, name: name, role: clean_(r[2], 60), key: k, email: isEmail_(email) ? email : '',
      menus: menus, pages: String(r[6]).split(',').map(x => x.trim()).filter((p, n, all) => PAGE_KEY.test(p) && all.indexOf(p) === n).slice(0, 80), skip: ids(r[7]) });
  });
  return out.slice(0, 30);
}
function admins_() {
  if (admCache_) return admCache_;
  let list = JSON.parse(props_().getProperty('ADMINS') || '[]');
  const link = adminLink_();
  if (link) {
    const cache = CacheService.getScriptCache();
    if (!cache.get('ADM_SYNC')) {
      cache.put('ADM_SYNC', '1', 60);
      try {
        const sh = SpreadsheetApp.openById(link.sheet).getSheetByName(link.tab);
        if (sh && sh.getLastRow() > 1 && String(sh.getRange(1, 1).getValue()) === ADMIN_HEAD[0]) {
          const fromSheet = readAdmins_(sh);
          if (JSON.stringify(fromSheet) !== JSON.stringify(list)) { props_().setProperty('ADMINS', JSON.stringify(fromSheet)); list = fromSheet; }
        }
      } catch (e) {}
    }
  }
  return admCache_ = list;
}

// Pages an admin can be given besides the certificate subheaders. 'h:<id>' is a side-panel header with all its subheaders.
const PAGE_KEY = /^(search|siglists|home|tools|dash|set|(h|tool|dash):\w+|k:\w+:\w+|set:(header|home|search|def|footer|sheet|sig|short|tags|icons|verify|works|prompt|transfer))$/;
// What an added admin was given. Ticking a header also gives the subheaders under it, new ones included.
function rights_(a, list) {
  // Admins saved before pages could be ticked keep what they had
  const pages = a.pages || ['search', 'siglists'];
  const menus = a.menus.slice();
  if (pages.some(p => p.indexOf('h:') === 0)) {
    let head = '';
    (list || nav_()).forEach(e => {
      if (e.t === 'h') head = e.id;
      else if (head && pages.indexOf('h:' + head) >= 0 && menus.indexOf(e.id) < 0 && (a.skip || []).indexOf(e.id) < 0) menus.push(e.id);
    });
  }
  // Items marked "main admin only" are never handed to an added admin
  const lst = list || nav_(), every = menus_();
  const heads = lst.filter(e => e.t === 'h' && whoOf_(e) === 'main').map(e => e.id);
  const hide = id => { const m = every.find(x => x.id === id); return !!m && (whoOf_(m) === 'main' || heads.indexOf((headerOf_(id, lst) || {}).id) >= 0); };
  const okPages = pages.filter(p => !(p.indexOf('h:') === 0 && heads.indexOf(p.slice(2)) >= 0));
  // Child lists ticked without the subheader itself: the lists open, the settings do not
  const kidMenus = [];
  okPages.forEach(p => { const m = /^k:(\w+):(\w+)$/.exec(p); if (m && m[2] !== 'none' && menus.indexOf(m[1]) < 0 && kidMenus.indexOf(m[1]) < 0 && !hide(m[1]) && every.some(x => x.id === m[1])) kidMenus.push(m[1]); });
  return { menus: menus.filter(id => !hide(id)), kidMenus: kidMenus, pages: okPages };
}

// The main key may do everything; an added admin only what was ticked for them
let actor_ = '';
function auth_(key) {
  const me = auth0_(key);
  actor_ = me.name;
  return me;
}
function auth0_(key) {
  if (key === mainKey_()) return { name: props_().getProperty('MAIN_NAME') || 'Main admin', role: '', main: true, menus: null, kidMenus: [], pages: [] };
  const a = admins_().find(x => x.key === key);
  if (!a) {
    Utilities.sleep(1000);
    throw new Error('Wrong key.');
  }
  return Object.assign({ name: a.name, role: a.role, main: false }, rights_(a));
}
function checkKey_(key) {
  const me = auth_(key);
  if (!me.main) throw new Error('Only the main admin can do this.');
  return me;
}
const can_ = (me, menuId) => me.main || me.menus.indexOf(String(menuId)) >= 0;
// May open the request lists of a subheader (its settings need can_)
const canKid_ = (me, menuId) => can_(me, menuId) || (me.kidMenus || []).indexOf(String(menuId)) >= 0;
function allowKid_(key, menuId) {
  const me = auth_(key);
  if (!canKid_(me, menuId)) throw new Error('You do not manage this subheader.');
  return me;
}
function allow_(key, menuId) {
  const me = auth_(key);
  if (!can_(me, menuId)) throw new Error('You do not manage this subheader.');
  return me;
}
// Ticking a whole header ('set', 'tools', 'dash') covers each page in it
const has_ = (me, page) => me.main || me.pages.indexOf(page) >= 0 || (/^(set|tool|dash):/.test(page) && me.pages.indexOf(page.split(':')[0]) >= 0);
function guard_(key, page) {
  const me = auth_(key);
  if (!has_(me, page)) throw new Error('Your admin account does not include this page.');
  return me;
}
function writeAs_(key, page, fn) {
  guard_(key, page);
  fn();
  return getAdmin(key);
}
// An admin who was given only some lists of a subheader may act on those lists; kidGuard_ checks the list
function kidGuard_(key, requestId, kid) {
  const me = auth_(key), menu = menuById_(menuOfRequest_(requestId));
  if (!me.main && !kidOk_(me, menu || {}, kid)) throw new Error('Your admin account does not include the ' + kid + ' list of this subheader.');
}
function writeFor_(key, menuId, fn) {
  allowKid_(key, menuId);
  fn();
  return getAdmin(key);
}
const menuOfRequest_ = requestId => { const r = rows_('Requests').find(x => String(x[0]) === String(requestId)); return r ? String(r[2]) : ''; };

// Address used in QR codes and emails. Set the Script Property SITE_URL to your Vercel address.
function siteUrl_() {
  const own = String(props_().getProperty('SITE_URL') || '').trim().replace(/\/+$/, '');
  return own ? own + '/' : ScriptApp.getService().getUrl();
}

const isEmail_ = v => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v);

// Sign-ins and sign-outs, kept in the "Admin logs" tab of the AVIMS Requests sheet
function log_(me, action) {
  try {
    const ss = book_();
    let sh = ss.getSheetByName('Admin logs');
    if (!sh) {
      sh = ss.insertSheet('Admin logs');
      sh.appendRow(['Date', 'Name', 'Role', 'Action']);
    }
    sh.appendRow([new Date(), safe_(me.name), safe_(me.role || (me.main ? 'Main admin' : '')), action]);
  } catch (e) {}
}
function adminSignIn(key) {
  log_(auth_(key), 'Signed in');
  return getAdmin(key);
}
function adminSignOut(key, why) {
  log_(auth_(key), why === 'inactive' ? 'Signed out (inactive for 30 minutes)' : 'Signed out');
  return true;
}
function getAdminLogs(key) {
  checkKey_(key);
  const sh = book_().getSheetByName('Admin logs');
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1).slice(-500).reverse().map(r => ({
    date: Utilities.formatDate(new Date(r[0]), tz_(), 'yyyy-MM-dd h:mm:ss a'), name: unsafe_(r[1]), role: unsafe_(r[2]), action: String(r[3]) }));
}

// ---- Tools: pages of cards, or the admin's own HTML ----
const TOOL_HEAD = ['ID', 'Title', 'Icon', 'Type', 'Content'];
function tools_() {
  const sh = book_().getSheetByName('Tools');
  if (!sh) return [];
  // Long content is split over several cells, each starting with ~
  return sh.getDataRange().getValues().slice(1).filter(r => r[0]).map(r => ({ id: String(r[0]), title: unsafe_(r[1]), icon: unsafe_(r[2]),
    type: r[3] === 'html' ? 'html' : 'cards', json: r.slice(4).map(x => String(x).slice(1)).join('') }));
}
const toolInfo_ = t => { try { const i = JSON.parse(t.json || '{}'); if (i.menuId && Array.isArray(i.cards)) i.cards.forEach(c => { c.menuId = i.menuId; }); return i; } catch (e) { return {}; } };
const toolList_ = () => tools_().filter(t => !toolInfo_(t).menuId).map(t => ({ id: t.id, title: t.title, icon: t.icon, type: t.type, locked: toolInfo_(t).visitor === '0', who: whoOf_(toolInfo_(t)) }));
function writeTools_(list) {
  const ss = book_();
  const sh = ss.getSheetByName('Tools') || ss.insertSheet('Tools');
  const rows = list.map(t => [t.id, safe_(t.title), safe_(t.icon), t.type].concat((t.json.match(/[\s\S]{1,40000}/g) || ['{}']).map(x => '~' + x)));
  const width = rows.reduce((n, r) => Math.max(n, r.length), TOOL_HEAD.length);
  const pad = r => r.concat(Array(width - r.length).fill(''));
  sh.clearContents();
  if (sh.getMaxColumns() < width) sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
  sh.getRange(1, 1, rows.length + 1, width).setValues([pad(TOOL_HEAD)].concat(rows.map(pad)));
}
// Public: the office logo as a data link, so tools can draw it onto a canvas without the browser blocking it
// For the admin: the Toolkit settings, and each card with its Saved / Deleted counts
function worksInfo_(me, main) {
  const set = worksSet_(), counts = workCounts_();
  const cards = [];
  tools_().filter(t => t.type === 'cards' && mayTool_(me, t)).forEach(t => (toolInfo_(t).cards || []).filter(c => c.type === 'html').forEach(c => {
    const n = counts[t.id + '|' + cardKey_(c)] || [0, 0];
    cards.push({ tool: t.id, id: cardKey_(c), title: c.title, icon: c.icon || '', save: c.save !== '0', saved: n[0], deleted: n[1], menu: c.menuId || '' });
  }));
  return { sheet: set.sheet, days: set.days, cards: cards };
}
function logoData() {
  const url = String(((site_().home || {}).officeLogo) || '');
  if (!url) return '';
  const cache = CacheService.getScriptCache(), k = 'LOGO_' + Utilities.base64Encode(url).slice(0, 60);
  const hit = cache.get(k);
  if (hit) return hit;
  try {
    const m = url.match(/\/d\/([-\w]{20,})/) || url.match(/[?&]id=([-\w]{20,})/);
    const blob = m ? DriveApp.getFileById(m[1]).getBlob() : UrlFetchApp.fetch(url).getBlob();
    const bytes = blob.getBytes();
    if (bytes.length > 400000) return '';
    const out = 'data:' + (blob.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(bytes);
    if (out.length < 95000) cache.put(k, out, 3600);
    return out;
  } catch (e) { return ''; }
}
// Public
// A page made for a web interface subheader follows that subheader: its visitor view, who sees it, and its header
const toolClosed_ = t => { const i = toolInfo_(t); if (i.menuId) { const m = menuById_(i.menuId); return !m || closedToVisitors_(m) || hiddenFromVisitors_(m); } return i.visitor === '0' || whoOf_(i) !== 'all'; };
const mayTool_ = (me, t) => { const i = toolInfo_(t); return i.menuId ? can_(me, i.menuId) : has_(me, 'tool:' + t.id) && (me.main || whoOf_(i) !== 'main'); };
function guardTool_(key, toolId) {
  const t = tools_().find(x => x.id === String(toolId)), me = auth_(key);
  if (!t || !mayTool_(me, t)) throw new Error('Your admin account does not include this page.');
  return t;
}
function getTool(id, key) {
  const t = tools_().find(x => x.id === String(id));
  if (!t) return null;
  if (toolClosed_(t) && !(key && (() => { try { return mayTool_(auth_(key), t); } catch (e) { return false; } })())) return { id: t.id, title: t.title, icon: t.icon, type: t.type, locked: true, cards: [], sounds: [], html: '' };
  const out = Object.assign({ description: '', cards: [], html: '', sounds: [] }, toolInfo_(t), { id: t.id, title: t.title, icon: t.icon, type: t.type });
  // Visitors never get the Drive folder, only whether uploads and saving are on
  const mine = !!(key && (() => { try { return mayTool_(auth_(key), t); } catch (e) { return false; } })());
  out.cards = (out.cards || []).map(c => { const o = Object.assign({}, c, { id: cardKey_(c), up: !!c.folder, save: c.type === 'html' && c.save !== '0' && !!workBook_(c).sheet ? '1' : '0', read: !!((workBook_(c).menu || {}).readFolder), pin: (workBook_(c).menu || {}).workPin === '0' ? '0' : '1' }); if (!mine) { delete o.folder; delete o.readFolder; } return o; });
  return out;
}
function saveTool(key, d) {
  let id = String(d.id || '');
  const me = guard_(key, id ? 'tool:' + id : 'tools');
  locked_(() => {
    const list = tools_(), old = list.find(t => t.id === id);
    if (id && !old) throw new Error('That page was deleted.');
    const title = clean_(d.title, 60);
    if (!title) throw new Error('A title is required.');
    const type = old ? old.type : d.type === 'html' ? 'html' : 'cards';
    const html = String(d.html || '');
    if (html.length > 100000) throw new Error('The HTML is over 100,000 characters.');
    // Every card has the same settings: title, description, icon, what it does, and its link / HTML / CSS / JS
    const usedIds = [];
    const cards = (d.cards || []).slice(0, 40).map(c => {
      const kind = ['link', 'out', 'html', 'text'].indexOf(c.type) >= 0 ? c.type : 'link';
      const web = kind === 'html';
      const code = (v, n, what) => { v = String(v || ''); if (v.length > n) throw new Error('The ' + what + ' of "' + clean_(c.title, 40) + '" is over ' + n + ' characters.'); return v; };
      let cid = clean_(c.id, 30).replace(/[^\w-]/g, '') || slug_(c.title);
      while (usedIds.indexOf(cid) >= 0) cid += 'x';
      usedIds.push(cid);
      return { id: cid, folder: id_(c.folder), save: String(c.save) === '0' ? '0' : '1', ver: Number(c.ver) || 0, title: clean_(c.title, 80), text: clean_(c.text, 600), icon: clean_(c.icon, 8), image: img_(c.image), type: kind,
        url: kind === 'link' || kind === 'out' ? (c.url ? url_(c.url) : '') : '', content: kind === 'text' ? pics_(c.content) : '',
        html: web ? code(c.html, 40000, 'HTML') : '', css: web ? code(c.css, 15000, 'CSS') : '', js: web ? code(c.js, 30000, 'JavaScript') : '' };
    });
    // Sounds for the tools: a title, a Google Drive link and the use it is for
    const sounds = (d.sounds || []).slice(0, 80).map(s => ({ title: clean_(s.title, 60), url: clean_(s.url, 400), group: clean_(s.group, 20) })).filter(s => s.url);
    const tool = { id: id || (id = 't' + Date.now()), title: title, icon: clean_(d.icon, 8), type: type,
      json: JSON.stringify(type === 'html' ? { description: clean_(d.description, 600), html: html } : { description: clean_(d.description, 600), cards: cards, sounds: sounds, visitor: String(d.visitor) === '0' ? '0' : '1',
      who: me.main && ['admin', 'main'].indexOf(d.who) >= 0 ? d.who : me.main ? 'all' : whoOf_(old ? toolInfo_(old) : {}) }) };
    if (tool.json.length > 480000) throw new Error('This page is too large. Shorten some card HTML or JavaScript.');
    if (old) list[list.indexOf(old)] = tool; else list.push(tool);
    writeTools_(list);
  });
  const out = getAdmin(key);
  out.savedTool = id;
  return out;
}
function deleteTool(key, id) {
  return write_(key, () => locked_(() => writeTools_(tools_().filter(t => t.id !== String(id)))));
}
function moveTool(key, id, dir) {
  return writeAs_(key, 'tools', () => locked_(() => {
    const list = tools_(), i = list.findIndex(t => t.id === String(id)), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return;
    const x = list[i]; list[i] = list[j]; list[j] = x;
    writeTools_(list);
  }));
}

function saveAdmins(key, d) {
  return write_(key, () => {
    const ids = menus_().map(m => m.id);
    const list = (d.list || []).slice(0, 30).map((a, i) => {
      const name = clean_(a.name, 60), k = String(a.key || '').trim();
      if (!name) throw new Error('Every admin needs a name.');
      if (k.length < 6 || k.length > 64) throw new Error('The key for ' + name + ' must be 6 to 64 characters.');
      if (k === mainKey_()) throw new Error('The key for ' + name + ' is the main admin key. Use another.');
      const email = clean_(a.email, 120);
      if (email && !isEmail_(email)) throw new Error('The email of ' + name + ' is not valid.');
      return { id: /^\w{1,20}$/.test(a.id) ? a.id : 'a' + Date.now() + i, name: name, role: clean_(a.role, 60), key: k, email: email,
        menus: (a.menus || []).map(String).filter(x => ids.indexOf(x) >= 0),
        pages: a.pages && a.pages.map(String).filter((p, n, all) => PAGE_KEY.test(p) && all.indexOf(p) === n).slice(0, 80),
        skip: (a.skip || []).map(String).filter(x => ids.indexOf(x) >= 0) };
    });
    if (list.some((a, i) => list.findIndex(x => x.key === a.key) !== i)) throw new Error('Two admins have the same key.');
    const json = JSON.stringify(list);
    if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('Too many admins.');
    props_().setProperty('ADMINS', json);
    admCache_ = null;
    props_().setProperty('MAIN_NAME', clean_(d.mainName, 60));
    const mainEmail = clean_(d.mainEmail, 120);
    if (mainEmail && !isEmail_(mainEmail)) throw new Error('Your email is not valid.');
    props_().setProperty('MAIN_EMAIL', mainEmail);
    const link = adminLink_();
    if (link) {
      CacheService.getScriptCache().put('ADM_SYNC', '1', 60);
      try { writeAdmins_(tabSheet_(link.sheet, link.tab, true), list); } catch (e) { throw new Error('The admins were saved, but the sheet tab "' + link.tab + '" could not be updated: ' + e.message); }
    }
  });
}

const icons_ = () => JSON.parse(props_().getProperty('ICONS') || '{}');
function saveIcons(key, icons) {
  return writeAs_(key, 'set:icons', () => {
    const out = {};
    Object.keys(icons || {}).slice(0, 200).forEach(k => out[clean_(k, 60)] = clean_(icons[k], 8));
    const json = JSON.stringify(out);
    if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('Too many icons.');
    props_().setProperty('ICONS', json);
  });
}

function readable_(json) {
  try {
    const o = JSON.parse(json);
    return Object.keys(o).filter(k => !/^_/.test(k)).map(k => k + ': ' + o[k]).join('\n');
  } catch (e) { return String(json); }
}

// Builds a form whose input names match the column map
function genForm_(mapText, menu) {
  let map = [];
  try { map = parseMap_(mapText); } catch (e) { return ''; }
  const esc = x => String(x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const rows = map.filter(m => {
    const t = m.tag.toLowerCase();
    return !m.auto && (isPic_(m) || ['date', 'time'].indexOf(t) >= 0 || !isGen_(t, menu));
  });
  let lastSec = '';
  const html = rows.map(m => {
    const head = m.section && m.section !== lastSec ? '  <h3>' + esc(m.section) + '</h3>\n' : '';
    lastSec = m.section || lastSec;
    return head + one_(m);
  });
  function one_(m) {
    const t = m.tag.toLowerCase(), ro = t === 'date' || t === 'time' || m.readonly;
    if (isPic_(m)) return '  <label>' + esc(m.label) + ' <input type="file" name="' + m.tag + '" accept="image/*"></label>';
    if (m.type === 'list' || m.type === 'body') return '  <div data-widget="' + m.tag + '"></div>';
    if ((m.type === 'radio' || m.type === 'checkbox') && m.options.length) {
      return '  <fieldset><legend>' + esc(m.label) + '</legend>\n' + m.options.map(o =>
        '    <label class="opt"><input type="' + m.type + '" name="' + m.tag + '" value="' + esc(o) + '"> ' + esc(o) + '</label>').join('\n') + '\n  </fieldset>';
    }
    if (m.type === 'select' && m.options.length) {
      return '  <label>' + esc(m.label) + ' <select name="' + m.tag + '"><option value="">Choose...</option>'
        + m.options.map(o => '<option>' + esc(o) + '</option>').join('') + '</select></label>';
    }
    const type = /e-?mail/.test(t) ? 'email' : /date|birth/.test(t) && !ro ? 'date' : 'text';
    const field = /activity|detail|purpose|remark|message|note|reason/.test(t)
      ? '<textarea name="' + m.tag + '" rows="4"></textarea>'
      : '<input name="' + m.tag + '" type="' + (m.readonly ? 'text' : type) + '"' + (m.value ? ' value="' + esc(m.value) + '"' : '') + (ro ? ' readonly' : '') + '>';
    return '  <label>' + esc(m.label) + ' ' + field + '</label>';
  }
  return rows.length ? '<form>\n' + html.join('\n') + '\n  <button>Submit</button>\n</form>' : '';
}

function makeForm(key, mapText, sigMap, tagNames) {
  auth_(key);
  return genForm_(mapText, { sigMap: sigMap, tags: tagNames });
}

function ping(key) {
  auth_(key);
  book_();
  return true;
}

// Online means every item below is found; fix anything missing in the sheet or the slide, then check again
function checkMenu(key, menuId) {
  allow_(key, menuId);
  const menu = menus_().find(m => m.id === String(menuId));
  if (!menu) throw new Error('Menu not found.');
  const out = [];
  const add = (ok, label, detail, soft) => out.push({ ok: ok || !!soft, warn: !ok && !!soft, label: label, detail: detail || '' });
  const attempt = (label, fn) => { try { add(true, label, fn()); return true; } catch (e) { add(false, label, e.message); return false; } };
  const qa = menu.qrAlt || 'qrcode';
  let map = [];
  try { map = parseMap_(menu.map); add(true, 'Column map', map.length + ' fields'); } catch (e) { add(false, 'Column map', e.message); }
  add(map.some(m => /e-?mail/i.test(m.tag)) || !map.length, 'Email field in the column map', 'Needed to send the certificate');

  if (menu.sheetId) {
    attempt('Google Sheet opens', () => SpreadsheetApp.openById(menu.sheetId).getName());
    let sh = null;
    if (attempt('Sheet tab "' + (menu.tab || 'first tab') + '" exists', () => { sh = sheet_(menu); return sh.getName(); })) {
      // Any row above the data row may hold the heading: the label, the tag, or {{Tag}}
      const bad = noHeading_(sh, map).map(m => m.col + ': no "' + m.label + '" or {{' + m.tag + '}} above row ' + m.row);
      add(bad.length === 0, 'Headings above the data row', bad.length
        ? 'Only a note, nothing is blocked (press Save to add headings into empty cells): ' + bad.slice(0, 5).join('; ')
        : 'New requests are inserted at row ' + (map[0] ? map[0].row : '?') + ', newest on top', true);
    }
  } else add(true, 'Google Sheet', 'Not set: answers stay in the Requests list only');

  if (menu.templateId && tplKind_(menu.templateId) !== 'slide') {
    attempt('Template opens', () => tplKind_(menu.templateId) === 'doc' ? DocumentApp.openById(menu.templateId).getName() : SpreadsheetApp.openById(menu.templateId).getName());
  } else if (menu.templateId) {
    attempt('Protected (picture only) PDF', () => {
      slideImage_(menu.templateId, SlidesApp.openById(menu.templateId).getSlides()[0].getObjectId());
      return 'Google Slides API is on';
    });
    let pres = null;
    if (attempt('Slides template opens', () => { pres = SlidesApp.openById(menu.templateId); return pres.getName(); })) {
      const info = slideInfo_(pres);
      const tags = {};
      info.texts.forEach(tx => (tx.match(/\{\{\s*\w+\s*\}\}/g) || []).forEach(t => tags[t.replace(/[{}\s]/g, '')] = 1));
      const qr = info.shapes.some(sh => [qa].concat(QR_BOXES).some(n => isQr_(sh, n)));
      const known = map.map(m => m.tag.toLowerCase()).concat(GENERATED, [qa.toLowerCase()], QR_BOXES);
      const unknown = Object.keys(tags).filter(t => known.indexOf(t.toLowerCase()) < 0 && !isGen_(t, menu) && boxRole_(menu, t) === null);
      add(unknown.length === 0, 'Slide tags have matching fields', unknown.length ? 'No field for: ' + unknown.join(', ') : Object.keys(tags).length + ' tags');
      add(qr, 'QR square found in the slide', qr ? '' : 'Set the square alt text to qrcodeid, qrcodenumber or qrcodeverify, or type the {{tag}} in it');
      // One picture box per picture column of the map
      map.filter(isPic_).forEach(m => {
        const names = picNames_(menu, m.tag), box = (menu.picAlt || {})[m.tag] || m.tag;
        const found = info.shapes.concat(info.images).some(el => isBox_(el, names));
        add(found, 'Picture box "' + box + '" for ' + m.label, found ? 'Found in the slide' : 'Only a note: set the alt text of a shape or picture to ' + box + ', or type {{' + box + '}} in a shape', true);
      });
      const roles = rolesIn_(menu, info);
      if (roles.length) add(true, 'Signatory tags in the slide', roles.map(r => r.label).join(', '));
      if (menu.delivery === 'instant') {
        let waiting = '';
        try { waiting = noDefault_(signerSetup_(menu)); } catch (e) { waiting = e.message; }
        add(!waiting, 'Instant delivery', waiting ? 'Requests wait for approval. ' + waiting : 'Ready', true);
      }
      if (roles.length && !menu.sigTab && !(menu.sigs || []).length) add(false, 'Signatory sheet tab', 'Type the signatory tab name under Settings, Google Sheet tabs');
      if (menu.sigTab || (menu.sigs || []).length) {
        const boxes = info.shapes.map(sh => shapeRole_(menu, sh)).filter(x => x !== null).map(roleKey_);
        (roles.length ? roles : [oneRole_(menu)]).forEach(r => add(boxes.indexOf(r.key) >= 0, 'Signature box for ' + r.label,
          boxes.indexOf(r.key) >= 0 ? '' : 'Set a box alt text to ' + r.box, true));
      }
    }
  }
  if (menu.sigTab) attempt('Signatory tab "' + menu.sigTab + '"', () => {
    const list = signers_(menu);
    if (!list.length) throw new Error('No names under the headings');
    return list.length + ' signatories';
  });
  else (menu.sigs || []).forEach(x => { if (x.png) attempt('Signature image: ' + x.name, () => DriveApp.getFileById(x.png).getName()); });
  if (menu.sheetId && map.length && !isReg_(menu)) {
    const hasId = map.some(m => /^(cert(ificate)?|letter)id$/.test(canon_(menu, m.tag)));
    add(hasId, '"Approved by:" can be written to the sheet', hasId ? '' : 'Add a {{Certid}} column to the column map so the row can be found', true);
  }
  if (hasNumber_(menu)) add(true, 'Certificate numbers', 'The next one is ' + peekNumber_(menu));
  if (menu.folderId) attempt('Drive folder opens', () => DriveApp.getFolderById(menu.folderId).getName());

  if (menu.code && map.length && !isReg_(menu)) {
    const need = map.filter(m => !m.auto && !isPic_(m) && (['date', 'time'].indexOf(m.tag.toLowerCase()) >= 0 || !isGen_(m.tag, menu)));
    const missing = need.filter(m => !new RegExp('name\\s*=\\s*["\']?' + m.tag + '["\']?[\\s>/]', 'i').test(menu.code)).map(m => m.tag);
    add(missing.length === 0, 'Form has an input for every field', missing.length ? 'Missing: ' + missing.join(', ') : '');
  } else add(true, 'Form', 'Built from the column map');

  ['dashTab', 'exportTab'].forEach(k => {
    if (menu[k] && menu.sheetId) attempt('Tab "' + menu[k] + '"', () =>
      SpreadsheetApp.openById(menu.sheetId).getSheetByName(menu[k]) ? 'found' : 'will be created on first update');
  });
  return { online: out.every(c => c.ok), checks: out };
}

function stats_(recs) {
  const out = {};
  recs.forEach(x => {
    const t = out[x.menuId] || (out[x.menuId] = { total: 0, Pending: 0, Approved: 0, Rejected: 0, Deleted: 0, Cancelled: 0, Expired: 0, last: '' });
    const st = bucket_(x.status) === 'Approved' && expired_(x.expires) ? 'Expired' : bucket_(x.status);
    t.total++;
    if (st in t) t[st]++;
    t.last = Utilities.formatDate(x.date, tz_(), 'yyyy-MM-dd HH:mm');
  });
  return out;
}

const reqViewsAll_ = () => {
  const all = props_().getProperties(), out = {};
  Object.keys(all).filter(k => /^RV_\d+$/.test(k)).forEach(k => out[k.slice(3)] = JSON.parse(all[k]));
  return out;
};

// Which columns and how many rows the request table shows for one subheader
function saveReqView(key, menuId, v) {
  allow_(key, menuId);
  return writeFor_(key, menuId, () => {
    const cols = String(v.cols || '').split('|').map(x => clean_(x, 60)).filter(Boolean).slice(0, 30);
    const rows = Math.min(100, Math.max(1, Math.floor(Number(v.rows)) || 10));
    props_().setProperty('RV_' + String(menuId).replace(/\D/g, ''), JSON.stringify({ cols: cols, rows: rows }));
  });
}

// ---- The linked sheet holds the latest data ----

let liveCache_ = {};
const plain_ = v => String(v).toLowerCase().replace(/[^a-z:]/g, '');
const EXTRA_HEADS = { status: 'status', theadmin: 'theadmin', signatory: 'signatory', approvedby: 'approvedby', ornumber: 'ornumber', expirydate: 'expirydate', expirytime: 'expirytime' };

// Every row of a subheader's sheet by certificate ID, so direct edits in the sheet are seen
function live_(menu) {
  if (!menu || !menu.sheetId) return {};
  if (liveCache_[menu.id]) return liveCache_[menu.id];
  const out = liveCache_[menu.id] = {};
  try {
    const map = parseMap_(menu.map);
    if (!map.length) return out;
    const grid = sheet_(menu).getDataRange().getDisplayValues();
    const start = map[0].row - 1;
    const own = map.find(m => isIdTag_(menu, m));
    let idAt = own ? colNum_(own.col) - 1 : -1;
    if (idAt < 0) grid.slice(0, start).forEach(r => r.forEach((v, c) => { if (plain_(v) === 'certificateid' || plain_(v) === 'letterid') idAt = c; }));
    const cols = {};
    grid.slice(0, start).forEach(r => r.forEach((v, c) => { const k = EXTRA_HEADS[plain_(v).replace(/:/g, '')]; if (k) cols[k] = c; }));
    map.forEach(m => { cols[m.tag] = cols[canon_(menu, m.tag)] = colNum_(m.col) - 1; });
    grid.slice(start).forEach((r, i) => {
      const id = String((idAt < 0 ? '' : r[idAt]) || '').trim() || (r.some(v => String(v).trim()) ? '#' + i : '');
      if (!id) return;
      const row = out[id] = {};
      Object.keys(cols).forEach(k => row[k] = String(r[cols[k]] == null ? '' : r[cols[k]]));
    });
  } catch (e) {}
  return out;
}

const STATUSES = ['Pending', 'Approved', 'Rejected', 'Deleted', 'Deleted:Requested', 'Cancelled'];
const normStatus_ = v => /^cancell?ed$/i.test(String(v || '').trim()) ? 'Cancelled' : STATUSES.find(s => plain_(s) === plain_(v || '')) || '';
const bucket_ = s => s === 'Deleted:Requested' ? 'Approved' : s;

// One request as it stands now: the stored answers, overridden by its row in the sheet
// Records from earlier versions kept the signatories under "approvedby" and the admin under "theadmin"
function records_(extra) {
  const x = lower_(extra);
  if (!x.recordv && 'approvedby' in x) {
    x.signatory = x.signatory || x.approvedby;
    x.approvedby = x.theadmin || '';
  }
  delete x.theadmin;
  delete x.signedby;
  delete x.recordv;
  return x;
}

function rec_(r, menus) {
  const menu = menus.find(m => m.id === String(r[2]));
  const info = parse_(r[9]), vals = lower_(parse_(r[5]));
  Object.keys(vals).forEach(k => { if (/^_/.test(k)) delete vals[k]; });
  if (info.extra) info.extra = records_(info.extra);
  const row = menu && r[8] ? live_(menu)[String(r[8])] : null;
  let status = stat_(r);
  if (row) {
    Object.keys(row).forEach(k => { if (['status', 'certid', 'certificateid'].indexOf(k) < 0) vals[k] = row[k]; });
    const s = normStatus_(row.status);
    // Typing "Approved" in the sheet cannot issue a certificate that was never made
    if (s && !(bucket_(s) === 'Approved' && !info.link && bucket_(status) !== 'Approved')) status = s;
  }
  if (!vals.name && vals.petowner) vals.name = vals.petowner;
  return { r: r, menu: menu, menuId: String(r[2]), date: new Date(r[1]), info: info, vals: vals, status: status,
    email: (row && row.email) || String(r[4]).replace(/^'/, ''), expires: expiry_(info.expires, row) };
}

const expired_ = iso => !!iso && Utilities.formatDate(new Date(), tz_(), iso.length > 10 ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd') > iso;
// "2:05 PM" as "14:05"
function time24_(v) {
  const m = String(v || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp])?/);
  if (!m) return '';
  const h = m[3] ? Number(m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0) : Number(m[1]);
  return ('0' + h).slice(-2) + ':' + m[2];
}
// The expiry kept at approval, unless the sheet was edited
function expiry_(saved, row) {
  const day = row && row.expirydate && day_(row.expirydate);
  if (!day) return saved || '';
  const time = time24_(row.expirytime);
  if (time) return day + ' ' + time;
  return saved && saved.slice(0, 10) === day ? saved : day;
}
// "December 16, 2026 2:05 PM"
function until_(iso) {
  if (iso.length <= 10) return fmtDate_(iso);
  const h = Number(iso.slice(11, 13));
  return fmtDate_(iso.slice(0, 10)) + ' ' + (h % 12 || 12) + iso.slice(13) + (h < 12 ? ' AM' : ' PM');
}


// An active certificate with this ID, or null
function findCert_(id) {
  const wanted = String(id || '').trim().slice(0, 60).toLowerCase();
  if (!wanted) return null;
  const all = rows_('Requests');
  const i = all.findIndex(r => String(r[8]).toLowerCase() === wanted);
  if (i < 0) return null;
  const rec = rec_(all[i], menus_());
  return bucket_(rec.status) === 'Approved' ? { row: i + 2, rec: rec } : null;
}

// A certificate the admin cancelled: kept on record, never valid again
function findCancelled_(id) {
  const wanted = String(id || '').trim().slice(0, 60).toLowerCase();
  if (!wanted) return null;
  const r = rows_('Requests').find(x => String(x[8]).toLowerCase() === wanted);
  if (!r) return null;
  const rec = rec_(r, menus_());
  return rec.status === 'Cancelled' ? rec : null;
}
// CERT for a certificate, LETTER for a letter, or the mark in capitals
// A registry form is any form whose map holds the family tags or the family sections; older ones keep their "Registration" mark
const regMarked_ = map => /\{\{\s*(securitykey|familyuniqueidandqr|qrphoto)\s*\}\}/i.test(String(map || '')) || /^\s*#.*\|\s*(members?|animals?)\s*$/im.test(String(map || ''));
// A form with a template ({{tags}} filled into a document) makes certificates; fields that go only to the sheet make a registry
const isReg_ = m => !!m && typeOf_(m) === 'form' && !String(m.templateId || '').trim() && (m.kind === 'Registration' || regMarked_(m.map));
const kindLabel_ = menu => { const k = String((menu && menu.kind) || 'Certificate'); return k === 'Certificate' ? 'CERT' : k.toUpperCase(); };

function markStatus_(menu, certId, status, by) {
  if (!menu || !menu.sheetId) return;
  const map = parseMap_(menu.map);
  if (!map.length) return;
  const sh = sheet_(menu), idAt = idColumn_(sh, map, menu, false);
  if (!idAt) return;
  const i = rowOf_(sh, idAt, certId);
  if (i < 0) return;
  const col = map.find(m => canon_(menu, m.tag) === 'status');
  if (col) sh.getRange(i + 1, colNum_(col.col)).setValue(status);
  else addColumn_(sh, map, menu, { row: map[0].row }, i, { status: status }, 'status', 'Status');
  if (by) {
    const tag = status === 'Deleted' ? 'deletedby' : 'cancelledby';
    const who = map.find(m => canon_(menu, m.tag) === tag);
    if (who) sh.getRange(i + 1, colNum_(who.col)).setValue(safe_(by));
    else addColumn_(sh, map, menu, { row: map[0].row }, i, { [tag]: by }, tag, status === 'Deleted' ? 'Deleted by:' : 'Cancelled by:');
  }
  liveCache_ = {};
}

function setStatus_(reqRow, menu, certId, status, by) {
  const rs = book_().getSheetByName('Requests');
  rs.getRange(reqRow, 8).setValue(status);
  try { markStatus_(menu, certId, status, by); } catch (e) { rs.getRange(reqRow, 11).setValue('Sheet: ' + e.message); }
}

// ---- Emails about status ----

const MAIL_DEFAULTS = {
  deleteSubject: 'DELETED | {{menu}}', deleteMessage: 'Hello,\n\nPlease note that your request for {{menu}} with {{certificateid}} | {{certificatenumber}} has been deleted from our system.\n\nBest regards,',
  expSubject: 'EXPIRED | {{menu}}', expMessage: 'Hello,\n\nThis is a notice that your certificate with {{certificateid}} | {{certificatenumber}} has reached its expiration date and is no longer valid.\nIf you still require this document or need to renew it, feel free submit a new request.\n\nBest regards,',
  cancelSubject: 'CANCELLED | {{menu}}', cancelMessage: 'Hello,\n\nPlease be advised that your {{menu}} with {{certificateid}} | {{certificatenumber}} has been cancelled.\nReason: {{reason}}\nThis document is no longer valid. If you have any questions or need further assistance, feel free to  contact our office.\n\nBest regards,' };
// The subheader's own wording; anything it has not set falls back to the earlier site-wide wording, then the default
function statusMail_(menu) {
  const out = Object.assign({}, MAIL_DEFAULTS, JSON.parse(props_().getProperty('STATUS_MAIL') || '{}'));
  Object.keys(MAIL_DEFAULTS).forEach(k => { if (menu && menu[k] != null) out[k] = menu[k] || MAIL_DEFAULTS[k]; });
  return out;
}

function send_(to, subject, body, vals) {
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) return;
  MailApp.sendEmail({ to: to, subject: fill_(subject, vals), body: fill_(body, vals), name: 'AVIMS | Aurora Veterinary Information Management System' });
}

const mailVals_ = rec => Object.assign({}, rec.vals, { certificatenumber: rec.vals.certificatenumber || rec.vals.certnumber || '', letternumber: rec.vals.letternumber || rec.vals.certnumber || '', certid: String(rec.r[8]), certificateid: String(rec.r[8]), letterid: String(rec.r[8]), email: rec.email,
  menu: String(rec.r[3]).replace(/^'/, ''), expirydate: rec.expires ? until_(rec.expires) : '' });
const expiredNotice_ = rec => fill_(statusMail_(rec.menu).expMessage, mailVals_(rec));

// Runs daily (setup() creates the timer): emails each holder once after the certificate expires
// Once a day: the holder gets the expired message, and the admins get one list per subheader
function sendExpiryNotices() {
  const menus = menus_(), rs = book_().getSheetByName('Requests');
  const lists = {};
  rows_('Requests').forEach((r, i) => {
    const rec = rec_(r, menus), mail = statusMail_(rec.menu);
    if (rec.status !== 'Approved' || !expired_(rec.expires)) return;
    let changed = false;
    if (rec.info.told !== rec.expires) {
      (lists[rec.menuId] = lists[rec.menuId] || []).push((rec.vals.name || rec.email) + ' - ' + r[8] + ' - expired ' + rec.expires);
      rec.info.told = rec.expires;
      changed = true;
    }
    if (mail.expMessage && (!rec.menu || rec.menu.expNotify !== '0') && rec.info.notified !== rec.expires && MailApp.getRemainingDailyQuota() >= 5) {
      try {
        send_(rec.email, mail.expSubject, mail.expMessage, mailVals_(rec));
        rec.info.notified = rec.expires;
        changed = true;
      } catch (e) { rs.getRange(i + 2, 11).setValue('Expiry email failed: ' + e.message); }
    }
    if (changed) {
      const info = parse_(r[9]);
      info.told = rec.info.told;
      info.notified = rec.info.notified;
      rs.getRange(i + 2, 10).setValue(JSON.stringify(info));
    }
  });
  Object.keys(lists).forEach(id => {
    const menu = menus.find(m => m.id === id);
    if (menu) notify_('Expired certificates: ' + menu.title, lists[id].join('\n'), menu);
  });
}

// ---- Deleting certificates ----

const unsafe_ = v => String(v == null ? '' : v).replace(/^'/, '');

// Public: exact certificate ID only, and never the holder's name
const certLink_ = rec => rec.info.link || siteUrl_() + '?verify=' + encodeURIComponent(rec.r[8]);

function findCertificate(id) {
  const c = findCert_(id);
  if (!c) {
    const gone = findCancelled_(id);
    if (!gone) return { found: false };
    const label = kindLabel_(gone.menu), cid = String(gone.r[8]);
    return { found: true, id: cid, title: unsafe_(gone.r[3]), given: gone.info.given || '', until: '', link: '', status: 'Cancelled', pending: false,
      notice: label + ' ID ' + cid + ' was cancelled by the admin and this is no longer valid.' };
  }
  const rec = c.rec, expired = expired_(rec.expires);
  return { found: true, id: String(rec.r[8]), title: unsafe_(rec.r[3]), given: rec.info.given || '',
    until: rec.expires ? until_(rec.expires) : '', link: expired ? '' : certLink_(rec), status: expired ? 'Expired' : 'Valid', pending: false,
    notice: expired ? expiredNotice_(rec) : '' };
}

// The record is kept and marked Deleted: it no longer verifies and its PDF goes to the Drive trash
function cancel_(reqRow) {
  const r = rows_('Requests')[reqRow - 2];
  const menu = menus_().find(m => m.id === String(r[2])), info = parse_(r[9]), cert = String(r[8]);
  try { if (info.file) DriveApp.getFileById(info.file).setTrashed(true); } catch (e) {}
  info.file = '';
  book_().getSheetByName('Requests').getRange(reqRow, 10).setValue(JSON.stringify(info));
  setStatus_(reqRow, menu, cert, 'Deleted', actor_);
  try {
    const rec = rec_(r, menus_());
    if (!menu || menu.deleteNotify !== '0') {
      const mail = statusMail_(menu);
      send_(rec.email, mail.deleteSubject, mail.deleteMessage, Object.assign(mailVals_(rec), { status: 'Deleted' }));
    }
  } catch (e) {}
}

// The admin cancels the validity of an issued certificate or letter. It stays on record and the verify page says so.
function cancelCertificate(key, requestId, reason) {
  reason = clean_(reason, 500);
  if (!reason) throw new Error('Enter the reason for cancelling.');
  kidGuard_(key, requestId, 'Cancelled');
  return writeFor_(key, menuOfRequest_(requestId), () => locked_(() => {
    const me = auth_(key);
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    const r = rows_('Requests')[row - 2], rec = rec_(r, menus_()), cert = String(r[8]);
    if (bucket_(rec.status) !== 'Approved') throw new Error('Only an approved certificate or letter can be cancelled.');
    const info = parse_(r[9]);
    info.cancel = { by: me.name, at: Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm'), reason: reason };
    book_().getSheetByName('Requests').getRange(row, 10).setValue(JSON.stringify(info));
    setStatus_(row, rec.menu, cert, 'Cancelled', me.name);
    log_(me, 'Cancelled ' + cert + ': ' + reason);
    if (!rec.menu || rec.menu.cancelNotify !== '0') try {
      const mail = statusMail_(rec.menu);
      send_(rec.email, mail.cancelSubject, mail.cancelMessage, Object.assign(mailVals_(rec), { reason: reason, status: 'Cancelled' }));
    } catch (e) {}
    notify_('Cancelled: ' + unsafe_(r[3]), cert + ' was cancelled by ' + me.name + '.\nReason: ' + reason, rec.menu);
  }));
}

function deleteRequest(key, requestId) {
  kidGuard_(key, requestId, 'Deleted');
  return writeFor_(key, menuOfRequest_(requestId), () => locked_(() => {
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    cancel_(row);
  }));
}

// ---- Admin search ----

const searchSources_ = () => JSON.parse(props_().getProperty('SEARCH') || '[]');

function saveSources(key, list) {
  return write_(key, () => {
    const out = (list || []).slice(0, 15).map((x, i) => {
      const name = clean_(x.name, 60), sheetId = sheetRef_(x.sheetId) || mainSheet_();
      if (!name || !sheetId) throw new Error('Each sheet needs a header title and a Google Sheet link or name.');
      const head = Math.floor(Number(x.head));
      return { id: /^\w{1,20}$/.test(x.id) ? x.id : 's' + Date.now() + i, name: name, sheetId: sheetId, tab: clean_(x.tab, 60),
        head: head > 0 ? Math.min(1000, head) : '' };
    });
    props_().setProperty('SEARCH', JSON.stringify(out));
  });
}

const andReturn_ = (key, fn) => { fn(); return getAdmin(key); };

function saveRows(key, table, n) {
  auth_(key);
  return andReturn_(key, () => {
    const t = JSON.parse(props_().getProperty('TABLES') || '{}');
    t[String(table).replace(/\W/g, '').slice(0, 20)] = Math.min(100, Math.max(1, Math.floor(Number(n)) || 10));
    props_().setProperty('TABLES', JSON.stringify(t));
  });
}

const day_ = v => {
  const d = v instanceof Date ? v : new Date(String(v));
  return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
};

function sourceSheet_(src) {
  const ss = SpreadsheetApp.openById(src.sheetId);
  const sh = src.tab ? ss.getSheetByName(src.tab) : ss.getSheets()[0];
  if (!sh) throw new Error('Tab "' + src.tab + '" was not found.');
  return sh;
}

const HEAD_WORDS = { id: [/cert.*(id|number|no\b)/i, /^\{?\{?id\}?\}?$/i, /\bid\b|number|\bno\./i], name: [/^\{?\{?(full ?)?name\}?\}?$/i, /name|recipient|participant|holder/i],
  email: [/e-?mail/i], date: [/^\{?\{?date\}?\}?$/i, /date/i], status: [/status/i] };

// Finds the heading row and the columns, so results are not blank when headings are not in row 1
function columns_(grid, src, menus) {
  const known = v => Object.keys(HEAD_WORDS).some(k => HEAD_WORDS[k].slice(0, 2).some(re => re.test(String(v).trim())));
  let head = Number(src.head) - 1, last = head;
  if (!(head >= 0)) {
    const score = grid.slice(0, 10).map(r => r.filter(v => v && known(v)).length);
    head = score.indexOf(Math.max.apply(null, score.concat(0)));
    if (head < 0 || !score[head]) head = 0;
    last = head;
    while (grid[last + 1] && grid[last + 1].some(v => /^\{\{\s*\w+\s*\}\}$/.test(v))) last++;
  }
  const heads = (grid[head] || []).map(h => String(h).trim());
  const tagRow = (grid[last] || []).map(h => String(h).trim());
  const cols = {};
  Object.keys(HEAD_WORDS).forEach(k => {
    cols[k] = -1;
    HEAD_WORDS[k].some(re => { cols[k] = heads.findIndex((h, i) => re.test(h) || re.test(tagRow[i] || '')); return cols[k] >= 0; });
  });
  // A subheader's own sheet: its column map says exactly where everything is
  const menu = menus.find(m => m.sheetId === src.sheetId && (m.tab || '') === (src.tab || ''));
  const map = menu ? mapOf_(menu) : [];
  if (map.length) {
    const at = tags => { const m = map.find(x => tags.indexOf(canon_(menu, x.tag)) >= 0); return m ? colNum_(m.col) - 1 : -1; };
    const exact = { id: at(['certid', 'certificateid']), name: at(['name']), email: at(['email']), date: at(['date', 'givendate', 'giventhisdate']), status: at(['status']) };
    Object.keys(exact).forEach(k => { if (exact[k] >= 0) cols[k] = exact[k]; });
    map.forEach(m => heads[colNum_(m.col) - 1] = m.label);
    last = map[0].row - 2;
  }
  return { cols: cols, heads: heads, head: head, start: last + 1 };
}

// tables: ['r:<menuId>', 's:<sheet source id>']. Matches the text anywhere in a record, and the date range if given.
function searchAll(key, query) {
  const me = guard_(key, 'search');
  const q = clean_(query.q, 100).toLowerCase(), from = clean_(query.from, 10), to = clean_(query.to, 10);
  const tables = (query.tables || []).map(String).filter(t => me.main || (t.indexOf('r:') === 0 && can_(me, t.slice(2))));
  if (!q && !from && !to) throw new Error('Type something to search, or pick a date.');
  const rows = [], errors = [], menus = menus_();
  let total = 0;
  const hit = (text, date) => (!q || text.toLowerCase().indexOf(q) >= 0) && (!from || (date && date >= from)) && (!to || (date && date <= to));
  const push = row => { total++; if (rows.length < 200) rows.push(row); };

  rows_('Requests').slice().reverse().forEach(r => {
    if (tables.indexOf('r:' + r[2]) < 0) return;
    const rec = rec_(r, menus);
    if (rec.menu && rec.menu.writer && rec.status === 'Deleted') return; // deleted letters are not searchable
    const all = Object.assign({}, lower_(rec.info.extra || {}), rec.vals);
    const details = Object.keys(all).filter(k => all[k] !== '' && k !== 'status' && !/^_/.test(k)).map(k => [k, String(all[k])]);
    const date = day_(r[1]), shown = date ? Utilities.formatDate(rec.date, tz_(), 'yyyy-MM-dd HH:mm') : '';
    if (!hit([r[8], rec.email, shown, rec.status].concat(details.map(d => d[1])).join('\n'), date)) return;
    push({ table: unsafe_(r[3]), status: rec.status, expired: bucket_(rec.status) === 'Approved' && expired_(rec.expires), id: String(r[8]), name: rec.vals.name || '', email: rec.email, date: shown,
      details: [['Status', rec.status]].concat(details), ref: { r: String(r[0]) }, link: bucket_(rec.status) === 'Approved' ? certLink_(rec) : '' });
  });

  searchSources_().forEach(src => {
    if (tables.indexOf('s:' + src.id) < 0) return;
    try {
      const grid = sourceSheet_(src).getDataRange().getDisplayValues();
      const c = columns_(grid, src, menus);
      grid.slice(c.start).forEach((r, n) => {
        if (!r.some(v => v !== '')) return;
        const at = k => c.cols[k] < 0 ? '' : r[c.cols[k]];
        const date = day_(at('date'));
        if (!hit(r.join('\n'), date)) return;
        push({ table: src.name, status: at('status'), id: at('id'), name: at('name'), email: at('email'), date: at('date'),
          details: r.map((v, i) => v === '' ? null : [c.heads[i] || 'Column ' + (i + 1), v]).filter(Boolean),
          ref: { s: src.id, row: c.start + n + 1, id: at('id') },
          link: r.find((v, i) => /verify/i.test(c.heads[i] || '') && /^https?:\/\/\S+$/.test(v)) || '' });
      });
    } catch (e) { errors.push(src.name + ': ' + e.message); }
  });
  return { rows: rows, total: total, errors: errors };
}

// Delete from a search result. A certificate of this system is cancelled; any other sheet row is marked Deleted.
function deleteFound(key, ref) {
  const me = auth_(key);
  locked_(() => {
    const req = ref.r ? findRow_('Requests', ref.r) : ref.id ? rows_('Requests').findIndex(r => String(r[8]) === String(ref.id)) + 2 : 1;
    if (req >= 2) {
      if (!canKid_(me, rows_('Requests')[req - 2][2])) throw new Error('You do not manage this subheader.');
      return cancel_(req);
    }
    if (!me.main) throw new Error('Only the main admin can delete rows of other sheets.');
    const src = searchSources_().find(s => s.id === ref.s);
    if (!src) throw new Error('That sheet is no longer in the search list.');
    const sh = sourceSheet_(src), grid = sh.getDataRange().getDisplayValues(), c = columns_(grid, src, menus_());
    const row = Number(ref.row);
    if (!(row > c.start && row <= grid.length) || (c.cols.id >= 0 && grid[row - 1][c.cols.id] !== ref.id)) throw new Error('The sheet changed. Search again.');
    let col = c.cols.status;
    if (col < 0) {
      col = sh.getLastColumn();
      if (col >= sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
      sh.getRange(c.head + 1, col + 1).setValue('Status');
    }
    sh.getRange(row, col + 1).setValue('Deleted');
  });
  return true;
}

// ---- Tags, organizational chart and settings kept in sheet tabs ----

function tabSheet_(ref, tab, create) {
  if (!ref || !tab) throw new Error('Set the Google Sheet and the tab name first.');
  const ss = SpreadsheetApp.openById(ref);
  let sh = ss.getSheetByName(tab);
  if (!sh && create) sh = ss.insertSheet(tab);
  if (!sh) throw new Error('Tab "' + tab + '" was not found.');
  return sh;
}

// Writes a table as plain text, replacing what the tab held
function writeTable_(sh, rows) {
  sh.clearContents();
  if (sh.getMaxRows() < rows.length) sh.insertRowsAfter(sh.getMaxRows(), rows.length - sh.getMaxRows());
  const range = sh.getRange(1, 1, rows.length, rows[0].length);
  range.setNumberFormat('@');
  range.setValues(rows.map(r => r.map(v => safe_(String(v)))));
}

const mainSheet_ = () => (menus_().find(m => m.sheetId) || {}).sheetId || '';

const ORG_HEAD = ['Name', 'Position', 'Reports to', 'Photo'];
const orgLink_ = () => Object.assign({ sheet: '', tab: '', error: '' }, JSON.parse(props_().getProperty('ORG_SHEET') || '{}'));

function readOrg_(sh) {
  const grid = sh.getDataRange().getDisplayValues().slice(1).filter(r => String(r[0]).trim());
  const names = grid.map(r => String(r[0]).trim());
  return grid.slice(0, 40).map(r => {
    let photo = '';
    try { photo = img_(r[3]); } catch (e) {}
    const boss = String(r[2] || '').trim();
    return { id: String(r[0]).trim().slice(0, 60), name: String(r[0]).trim(), position: String(r[1] || '').trim(),
      parent: names.indexOf(boss) >= 0 && boss !== String(r[0]).trim() ? boss.slice(0, 60) : '', photo: photo };
  });
}

function writeOrg_(sh, org) {
  writeTable_(sh, [ORG_HEAD].concat(org.people.map(p => [p.name, p.position, (org.people.find(x => x.id === p.parent) || {}).name || '', p.photo])));
}

// The chart from the linked tab, so edits made in the sheet show at once
function chart_(saved) {
  const link = orgLink_();
  if (!link.sheet || !link.tab) return saved;
  try {
    const sh = tabSheet_(link.sheet, link.tab);
    // A tab that is still empty does not clear the chart
    if (sh.getLastRow() < 2) return saved;
    return { title: saved.title, people: org_({ people: readOrg_(sh) }).people };
  }
  catch (e) { return saved; }
}

function saveOrg(key, org) {
  return writeAs_(key, 'home', () => locked_(() => {
    const out = org_(org || {}), link = orgLink_();
    if (out.people.some((p, i) => out.people.findIndex(x => x.name === p.name) !== i)) throw new Error('Two people in the chart have the same name.');
    if (link.sheet && link.tab) writeOrg_(tabSheet_(link.sheet, link.tab, true), out);
    const json = JSON.stringify(out);
    if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('The chart is too large. Shorten the photo links or names.');
    props_().setProperty('SITE_org', json);
  }));
}


function getAdmin(key) {
  const me = auth_(key);
  if (me.main) { try { migrate16_(); } catch (e) {} }
  try { purgeSoon_(); } catch (e) {}
  const all = rows_('Requests');
  const everyMenu = menus_();
  const menus = everyMenu.filter(m => canKid_(me, m.id));
  const recs = all.map(r => rec_(r, everyMenu)).filter(x => canKid_(me, x.menuId))
    .filter(x => kidOk_(me, everyMenu.find(m => m.id === x.menuId) || {}, bucket_(x.status)));
  const main = me.main;
  const certs = {};
  recs.forEach(x => certs[String(x.r[8])] = 1);
  return {
    me: { name: me.name, role: me.role, main: main, pages: me.pages },
    icons: icons_(),
    stats: stats_(recs),
    reqViews: reqViewsAll_(),
    tables: JSON.parse(props_().getProperty('TABLES') || '{}'),
    dashes: dashAll_().filter(d => can_(me, d.menuId)),
    site: site_(),
    menus: menus.map(m => Object.assign(m, { kidOnly: !can_(me, m.id), locked: m.delivery === 'locked' || m.visitor === '0', visitor: m.delivery === 'locked' ? '0' : m.visitor || '1', nextNo: hasNumber_(m) ? peekNumber_(m) : '',
      writeForm: m.writer ? formInfo_(m) : undefined,
      sizes: m.writer ? letterSizes_(m) : undefined,
      tagList: menuTags_(m), mail: statusMail_(m), adminEmails: m.adminEmails != null ? m.adminEmails : props_().getProperty('ADMIN_EMAILS') || '' })),
    top: top_(),
    kinds: kinds_(),
    toolMenus: toolMenus_().filter(id => can_(me, id)),
    // Other admins see only their own subheaders, and the headers above them
    nav: nav_(everyMenu).filter(e => e.t === 'h' || canKid_(me, e.id)).filter((e, i, a) => main || e.t !== 'h' || has_(me, 'h:' + e.id) || (a[i + 1] && a[i + 1].t !== 'h')),
    sources: main ? searchSources_() : [],
    deletions: [],
    systemTags: allTags_(),
    baseTags: SYSTEM_TAGS,
    mailDefaults: statusMail_(null),
    msgs: msgsOut_(),
    admins: main ? admins_().map(a => Object.assign(a, { pages: rights_(a, []).pages })) : [],
    mainName: main ? props_().getProperty('MAIN_NAME') || '' : '',
    mainEmail: main ? props_().getProperty('MAIN_EMAIL') || '' : '',
    tagSet: tagSet_(),
    tagLink: has_(me, 'set:tags') ? tagLink_() : {},
    linked: (set => !!set.sheet && CONTENT.some(x => set[x[0]]))(tabsSet_()),
    tools: toolList_().filter(t => has_(me, 'tool:' + t.id) && (main || t.who !== 'main')),
    works: worksInfo_(me, main),
    siteSheet: has_(me, 'set:sheet') ? siteSheet_() : {},
    requests: recs.slice(-500).reverse().map(x => ({
      id: String(x.r[0]), menuId: x.menuId, name: x.vals.name || '', vals: x.vals, extra: x.info.extra || {}, date: Utilities.formatDate(x.date, tz_(), 'yyyy-MM-dd HH:mm'),
      link: bucket_(x.status) === 'Approved' ? certLink_(x) : '', menu: x.r[3], email: x.email, status: x.status, expired: bucket_(x.status) === 'Approved' && expired_(x.expires),
      cert: x.r[8], note: x.r[10] || '', answers: readable_(x.r[5]), doc: (d => d ? docUrl_(d[1]) : '')(String(x.r[5]).match(/"_draft":"([^"]+)"/)) })),
    settings: !has_(me, 'set:short') ? { adv: {}, emails: '' } : { site: shortSite_(), hasKey: hasShortKey_(), token: props_().getProperty('SHORT_KEY') || props_().getProperty('TINYURL_TOKEN') || '',
      known: !!SHORTENERS[host_(shortSite_())], mode: shortMode_(),
      more: [0, 1].map(i => { const s = shortMore_()[i] || {}; return { site: s.site || '', hasKey: !!s.key, token: s.key || '', known: !!SHORTENERS[host_(s.site)] }; }), adv: JSON.parse(props_().getProperty('SHORT_ADV') || '{}'), emails: props_().getProperty('ADMIN_EMAILS') || '' },
    sheetUrl: main ? book_().getUrl() : ''
  };
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function write_(key, fn) {
  checkKey_(key);
  fn();
  return getAdmin(key);
}

const clean_ = (v, max) => String(v || '').trim().slice(0, max);
// Stops visitor text from running as a spreadsheet formula
const safe_ = v => /^[=+\-@]/.test(v) ? "'" + v : v;
const id_ = v => (String(v || '').match(/[-\w]{25,}/) || [''])[0];
const colNum_ = letters => letters.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const get_ = (obj, tag) => {
  const k = Object.keys(obj).find(x => x.toLowerCase() === String(tag).toLowerCase());
  return k ? String(obj[k]) : '';
};

function url_(v, httpsOnly) {
  v = clean_(v, 500);
  if (v && !(httpsOnly ? /^https:\/\//i : /^https?:\/\//i).test(v)) {
    throw new Error('Links must start with https://');
  }
  return v;
}

// Google Drive share links become direct image links
function img_(v) {
  v = clean_(v, 500);
  const d = v.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([-\w]{20,})/);
  return d ? 'https://lh3.googleusercontent.com/d/' + d[1] : url_(v, true);
}

const HOME_BLOCKS = ['logos', 'heading', 'buttons', 'vm', 'team', 'charter', 'org'];
function order_(o) {
  const l = (Array.isArray(o) ? o : []).map(b => b === 'vision' || b === 'mission' ? 'vm' : b).filter((b, i, a) => HOME_BLOCKS.indexOf(b) >= 0 && a.indexOf(b) === i);
  HOME_BLOCKS.forEach(b => { if (l.indexOf(b) < 0) l.push(b); });
  return l;
}

// Each line: A3, Date, {{date}}  (column + data row, label, tag), then any of:
//   ,required  ,readonly (shown but locked)  ,hidden (never shown)  ,value=Text (prefilled)
//   ,placeholder (ex. Your <label>)  ,placeholder=Text  ,ex=Text      * and ** still mean required and hidden
function parseMap_(text) {
  let section = '';
  const lines = [];
  String(text || '').split('\n').map(l => l.trim()).forEach(l => {
    if (!l) return;
    // "# Section 1 | Owners Information": a new group of fields for the form
    if (l[0] === '#') { const t = l.replace(/^#+\s*/, '').replace(/^section\s*\d*\s*[|,:\-]?\s*/i, '').split('|')[0].trim(); section = t || l.replace(/^#+\s*/, '').trim(); return; }
    lines.push({ l: l, sec: section });
  });
  return lines.map(({ l, sec: sectionNow }) => {
    const m = l.match(/^([A-Za-z]+)(\d+)\s*,\s*(?:(.*?)\s*,\s*)?\{\{\s*(\w+)\s*\}\}[\s,;]*(.*)$/);
    if (!m) throw new Error('Column map line not understood: ' + l);
    const o = { col: m[1].toUpperCase(), row: Number(m[2]), label: m[3] || m[4], tag: m[4].toLowerCase(), required: false, auto: false, readonly: false,
      type: '', options: [], hint: '', value: '', section: sectionNow, content: '' };
    let text = ''; // the option whose text may contain commas
    o.style = 'bullet';
    const flag = /^(\*\*?|hidden|required|read-?only)$/i;
    m[5].split(',').map(x => x.trim()).filter(Boolean).reduce((all, x) => {
      // "hidden required" or "hidden." still count
      const parts = x.replace(/[.;]+$/, '').split(/[\s;]+/);
      return all.concat(parts.every(p => flag.test(p)) ? parts : [x]);
    }, []).forEach(tok => {
      const c = tok.match(/^(radio|checkbox|select)\s*=\s*(.+)$/i);
      const h = tok.match(/^(?:ex|placeholder)\s*=\s*(.*)$/i) || tok.match(/^ex\.\s*(.*)$/i);
      const v = tok.match(/^value\s*=\s*(.*)$/i);
      const ct = tok.match(/^content\s*=\s*(.*)$/i);
      if (ct) { o.content = ct[1]; text = 'content'; return; }
      const li = tok.match(/^list\s*=\s*(.+)$/i), st = tok.match(/^style\s*=\s*(\w+)$/i);
      if (li) { o.type = 'list'; o.options = li[1].split('|').map(x => x.trim()).filter(Boolean); return; }
      if (st) { const w = st[1].toLowerCase().replace(/^numbers?$/, 'number').replace(/^letters?$/, 'letter').replace(/^bullets?$/, 'bullet'); if (LIST_STYLES.indexOf(w) < 0) throw new Error('Column map: style= takes bullet, letter, number or none, on line: ' + l); o.style = w; text = ''; return; }
      if (h) { o.hint = h[1]; text = 'hint'; return; }
      if (v) { o.value = v[1]; text = 'value'; return; }
      if (tok === '*' || /^required$/i.test(tok)) o.required = true;
      else if (tok === '**' || /^hidden$/i.test(tok)) o.auto = true;
      else if (/^read-?only$/i.test(tok)) o.readonly = true;
      else if (/^placeholder$/i.test(tok)) o.hint = 'Your ' + o.label;
      else if (/^photo$/i.test(tok)) o.type = 'photo';
      else if (c) { o.type = c[1].toLowerCase() === 'radio' ? 'select' : c[1].toLowerCase(); o.options = c[2].split('|').map(x => x.trim()).filter(Boolean); }
      else if (text) { o[text] += ', ' + tok; return; }
      else throw new Error('Column map: "' + tok + '" is not understood on line: ' + l);
      text = '';
    });
    // A tag with "sex" in it is Male or Female, "list" is a checklist, "body" is a letter body
    if (!o.type && !isPic_(o)) {
      if (/sex/.test(o.tag)) { o.type = 'select'; o.options = ['Male', 'Female']; o.implied = true; }
      else if (!o.auto && /list/.test(o.tag)) { o.type = 'list'; o.implied = true; }
      else if (!o.auto && /body/.test(o.tag)) { o.type = 'body'; o.implied = true; }
    }
    return o;
  });
}

const LIST_STYLES = ['bullet', 'letter', 'number', 'none'];
// One requirement per line, shown as bullets, letters or numbers in the certificate
function formatList_(raw, style) {
  const lines = String(raw || '').split(/\r?\n/).map(x => x.replace(/^\s*(?:[\u2022\-*\u00b7]|\d+[.)])\s*/, '').trim()).filter(Boolean).slice(0, 40);
  return lines.map((x, i) => (style === 'number' ? (i + 1) + '. ' : style === 'letter' ? String.fromCharCode(97 + i % 26) + '. ' : style === 'none' ? '' : '\u2022 ') + x).join('\n');
}

// A letter written in the form: only bold, italic, underline, line breaks and lists are kept
function richParse_(html) {
  const src = String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').slice(0, 40000);
  const dec = x => x.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const enc = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let text = '', out = '', b = 0, i = 0, u = 0;
  const runs = [], lists = [], open = [];
  const nl = () => { if (text && !/\n$/.test(text)) { text += '\n'; out += '<br>'; } };
  src.split(/(<[^>]*>)/).forEach(part => {
    const tag = part.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)/);
    if (!tag) {
      if (!part) return;
      const t = dec(part).replace(/[\r\n]+/g, ' ');
      if (!t) return;
      if (b || i || u) runs.push({ s: text.length, e: text.length + t.length, b: !!b, i: !!i, u: !!u });
      text += t; out += enc(t);
      return;
    }
    const close = !!tag[1], name = tag[2].toLowerCase();
    const flag = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u' }[name];
    if (flag) {
      const d = close ? -1 : 1;
      if (flag === 'b') b = Math.max(0, b + d); else if (flag === 'i') i = Math.max(0, i + d); else u = Math.max(0, u + d);
      const keep = { b: 'b', i: 'i', u: 'u' }[flag];
      if (!close) { open.push(keep); out += '<' + keep + '>'; }
      else { const at = open.lastIndexOf(keep); if (at >= 0) { open.splice(at, 1); out += '</' + keep + '>'; } }
    } else if (name === 'br') { text += '\n'; out += '<br>'; }
    else if (name === 'p' || name === 'div') nl();
    else if (name === 'ul' || name === 'ol') { if (close) { lists.pop(); nl(); } else { nl(); lists.push({ t: name, n: 0 }); } }
    else if (name === 'li' && !close) {
      nl();
      const l = lists[lists.length - 1] || { t: 'ul', n: 0 };
      l.n++;
      const mark = l.t === 'ol' ? l.n + '. ' : '\u2022 ';
      text += mark; out += enc(mark);
    } else if (name === 'li') nl();
  });
  while (open.length) out += '</' + open.pop() + '>';
  const lead = text.length - text.replace(/^\s+/, '').length;
  const trimmed = text.replace(/\s+$/, '');
  return { text: trimmed.slice(lead).slice(0, 15000), html: out.slice(0, 20000),
    runs: runs.filter(r => r.e > lead && r.s < 15000 + lead).map(r => ({ s: Math.max(0, r.s - lead), e: Math.min(trimmed.length, r.e) - lead, b: r.b, i: r.i, u: r.u })).filter(r => r.e > r.s) };
}

const mapOf_ = m => { try { return parseMap_(m.map); } catch (e) { return []; } };
// Placeholder text per field, always starting with "ex."
// Fields the form shows with a special widget: radios for sex, checklists and the letter body
function widgets_(m) {
  return mapOf_(m).filter(x => !x.auto && !isPic_(x) && (x.type === 'list' || x.type === 'body'))
    .map(x => ({ n: x.tag, kind: x.type, label: x.label, options: x.options, style: x.style, req: x.required }));
}
function hints_(m) {
  const out = {};
  mapOf_(m).forEach(x => { if (x.hint) out[x.tag] = 'ex. ' + x.hint.replace(/^ex\.\s*/i, ''); });
  return out;
}
function fixed_(m) {
  const out = {};
  mapOf_(m).forEach(x => { if (x.value) out[x.tag] = x.value; });
  return out;
}
const locked_fields_ = m => mapOf_(m).filter(x => x.readonly).map(x => x.tag);

// Organizational chart: each person reports to another person, or to nobody (top of the chart)
function org_(o) {
  const people = (o.people || []).slice(0, 40).map((p, i) => {
    const name = clean_(p.name, 60);
    if (!name) throw new Error('Every person in the chart needs a name.');
    return { id: clean_(p.id, 60) || 'o' + Date.now() + i, name: name, position: clean_(p.position, 80),
      parent: String(p.parent || ''), photo: img_(p.photo) };
  });
  people.forEach(p => {
    const seen = [p.id];
    for (let up = p.parent; up; up = (people.find(x => x.id === up) || {}).parent) {
      if (seen.indexOf(up) >= 0 || !people.some(x => x.id === up)) { p.parent = ''; break; }
      seen.push(up);
    }
  });
  return { title: clean_(o.title, 80), people: people };
}

// Site default page: what the admin sees first (camera, search box, search button, and the ticked mini cards)
function saveDefault(key, d) {
  guard_(key, 'set:def');
  d = d || {};
  const out = { cam: d.cam !== false && d.cam !== '0', target: /^m?\d+$/.test(String(d.target || '')) ? String(d.target) : '',
    cards: (Array.isArray(d.cards) ? d.cards : []).map(String).filter((x, i, all) => /^(h|m|k):[\w:-]+$/.test(x) && all.indexOf(x) === i).slice(0, 80) };
  return locked_(() => { setSite_('def', JSON.stringify(out)); return getAdmin(key); });
}
function saveSite(key, site) {
  const me = auth_(key);
  if (!['set:header', 'set:footer', 'home'].some(p => has_(me, p))) throw new Error('Your admin account does not include this page.');
  const was = site_();
  // The parts this admin was not given stay as they are
  const h = has_(me, 'set:header') ? site.header : was.header, f = has_(me, 'set:footer') ? site.footer : was.footer;
  const m = has_(me, 'home') ? site.home : was.home;
  return locked_(() => {
    const out = {
      header: { icon: clean_(h.icon, 8), logo: img_(h.logo), brand: clean_(h.brand, 30), tagline: clean_(h.tagline, 80) },
      home: {
        welcome: clean_(m.welcome, 80), title: clean_(m.title, 100), description: clean_(m.description, 600),
        vision: clean_(m.vision, 1500), mission: clean_(m.mission, 1500), vmShow: showAs_(m.vmShow),
        charter: pics_(m.charter), charterShow: showAs_(m.charterShow), orgShow: showAs_(m.orgShow),
        provLogo: img_(m.provLogo), officeLogo: img_(m.officeLogo),
        teamPhoto: img_(m.teamPhoto), teamCaption: clean_(m.teamCaption, 120), order: order_(m.order),
        buttons: (m.buttons || []).slice(0, 10).map(homeButton_)
      },
      footer: {
        brand: clean_(f.brand, 40),
        links: f.links.slice(0, 8).map(l => ({ label: clean_(l.label, 30), text: clean_(l.text, 30000) }))
      }
    };
    Object.keys(out).forEach(k => {
      const json = JSON.stringify(out[k]);
      if (json.length > 60000) throw new Error('The ' + k + ' text is too long.');
      setSite_(k, json);
    });
    writeContent_(was, out);
    return getAdmin(key);
  });
}

// Puts a text changed in the app into its linked tab
function writeContent_(was, now) {
  const set = tabsSet_();
  if (!set.sheet) return;
  const pick = (site, k) => {
    if (k !== 'terms' && k !== 'policy') return site.home[k] || '';
    const i = linkAt_(site.footer.links, k);
    return i < 0 ? '' : site.footer.links[i].text;
  };
  CONTENT.forEach(x => {
    const tab = set[x[0]];
    if (tab && pick(now, x[0]).trim() !== pick(was, x[0]).trim()) writeText_(tabSheet_(set.sheet, tab, true), x[1], pick(now, x[0]));
  });
}

// Only the main admin chooses which files and tabs a subheader uses
const TYPES = ['form', 'web', 'view', 'link', 'popup', 'dash'];
const typeOf_ = m => TYPES.indexOf(m.type) >= 0 ? m.type : 'form';
const compId_ = id => 'm' + id;
const MAIN_ONLY = ['webSheet', 'webTab', 'readFolder', 'workPin', 'workDays', 'type', 'html', 'css', 'js', 'upFolder', 'saveWorks', 'url', 'content', 'showTitle', 'showSubtitle', 'who', 'kids', 'templateA4', 'templateLetter', 'templateFolio', 'pageSize', 'defaults', 'photoFolderId', 'sheetId', 'tab', 'sigSheetId', 'sigTab', 'sigMap', 'sigAlt', 'templateId', 'folderId'];
const MAIL_FLAGS = ['okNotify', 'rejNotify', 'deleteNotify', 'expNotify', 'cancelNotify'];

// Makes the signatory tab if needed and adds a heading for any field that has no column yet
function sigColumns_(menu) {
  const ss = SpreadsheetApp.openById(sigBookId_(menu));
  let sh = ss.getSheetByName(menu.sigTab);
  if (!sh) sh = ss.insertSheet(menu.sigTab);
  const fields = sigFields_(menu);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 2, fields.length).setValues([fields.map(f => f.head), fields.map(f => '{{' + f.tag + '}}')]);
    return;
  }
  const grid = sh.getDataRange().getDisplayValues().slice(0, 5);
  const norm = v => String(v).toLowerCase().replace(/[{}\s]/g, '');
  const seen = [];
  grid.forEach(r => r.forEach(c => seen.push(norm(c))));
  const tagRow = grid.length > 1 && /^\{\{/.test(String(grid[1][0] || '').trim());
  let col = sh.getLastColumn();
  fields.forEach((f, k) => {
    if (k === 0 || seen.indexOf(norm(f.head)) >= 0 || seen.indexOf(norm(f.tag)) >= 0 || (f.image && (seen.indexOf('signature') >= 0 || seen.indexOf('signaturelink') >= 0))) return;
    col++;
    sh.getRange(1, col).setValue(f.head);
    if (tagRow) sh.getRange(2, col).setValue('{{' + f.tag + '}}');
  });
}

function moveTyped_(sigMenu, typed) {
  try {
    const t = sigTable_(sigMenu, true);
    let row = Math.max(t.sh.getLastRow(), t.start);
    typedSigners_({ sigs: typed }).forEach(p => {
      if (!t.people.some(x => x.name === p.name)) writeSigner_(t, ++row, Object.assign({}, p.values, { [t.fields[0].tag]: p.name }));
    });
    return [];
  } catch (e) { return typed; }
}

// Settings > Signatories: where one subheader's signatory list is
function saveSigSetup(key, menuId, d) {
  const me = guard_(key, 'set:sig');
  if (!can_(me, menuId)) throw new Error('You do not manage this subheader.');
  locked_(() => {
    const menu = menuById_(menuId);
    const sigMap = clean_(d.sigMap, 600), sigTab = clean_(d.sigTab, 60);
    sigFields_({ sigMap: sigMap }, true);
    if (sigTab && [menu.tab, orgLink_().tab, tagLink_().tab].indexOf(sigTab) >= 0) throw new Error('Tab "' + sigTab + '" is used for something else. Use another name.');
    if (sigTab && !sigBookId_(menu)) throw new Error('Link the Google Sheet of this subheader first (Google fields and info).');
    updateMenu_(menu.id, m => Object.assign(m, { sigTab: sigTab, sigMap: sigMap, sigAlt: clean_(d.sigAlt, 60).split(',')[0].replace(/[^\w\-]/g, '').slice(0, 30) }));
    if (sigTab) {
      const next = menuById_(menuId);
      const left = moveTyped_(next, next.sigs || []);
      updateMenu_(menu.id, m => m.sigs = left);
    }
  });
  return getAdmin(key);
}

// Settings > Google Sheet tabs: the tabs shared by the whole site. A tab left blank is not used.
// ---- Saved works of the Toolkit cards: one tab per card in ONE Google Sheet, each work protected by the visitor's 4-digit PIN
const WORK_HEAD = ['Created', 'Name', 'PIN', 'Status', 'Updated', 'Files', 'Deleted by', 'Deleted on', 'Data 1', 'Data 2', 'Data 3', 'Data 4', 'Votes', 'Shared'];
const WORK_CELL = 45000, WORK_FIRST = 8;
const worksSet_ = () => Object.assign({ sheet: '', days: 7 }, (() => { try { return JSON.parse(getSite_('works') || '{}'); } catch (e) { return {}; } })());
const slug_ = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'card';
const cardKey_ = c => String(c.id || slug_(c.title));
const nowText_ = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
const workName_ = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 40);
const workTab_ = card => ('Saved - ' + String(card.title || 'Card').replace(/[\[\]*\/\\?:]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 90);
function workCard_(toolId, cardId, visitor, anySave) {
  const t = tools_().find(x => x.id === String(toolId));
  if (!t || t.type !== 'cards') throw new Error('That page was not found.');
  const info = toolInfo_(t);
  if (visitor && toolClosed_(t)) throw new Error('This page is not open to visitors.');
  const card = (info.cards || []).find(c => cardKey_(c) === String(cardId));
  if (!card) throw new Error('That card was not found.');
  if (card.save === '0' && !anySave) throw new Error('Saving is switched off for this card.');
  return { tool: t, card: card };
}
// The Google Sheet and tab of a card's saved works: set in its web interface subheader (its own sheet, else the subheader's or header's sheet)
function workBook_(card) {
  const m = card && card.menuId ? menus_().find(x => x.id === String(card.menuId)) : null;
  return { sheet: (m && m.webSheet) || worksSet_().sheet || (m && m.sheetId) || '', tab: (m && m.webTab) || workTab_(card), menu: m };
}
function workSheet_(card, create) {
  const bk = workBook_(card);
  if (!bk.sheet) throw new Error('Saving is not set up yet. Ask the admin to add the Google Sheet link in the subheader settings (Web interface).');
  let sh;
  try { sh = tabSheet_(bk.sheet, bk.tab, create); } catch (e) { if (create) throw e; return null; }
  if (!sh.getLastRow()) {
    sh.getRange(1, 1, sh.getMaxRows(), WORK_HEAD.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, WORK_HEAD.length).setValues([WORK_HEAD]);
    try { sh.getRange(1, 1, 1, WORK_HEAD.length).setFontWeight('bold'); } catch (e) {}
  } else if (sh.getLastColumn() < WORK_HEAD.length && String(sh.getRange(1, 1).getValue()) === WORK_HEAD[0]) {
    sh.getRange(1, 13, 1, 2).setValues([['Votes', 'Shared']]);
  } else if (String(sh.getRange(1, 1).getValue()) !== WORK_HEAD[0]) throw new Error('Tab "' + bk.tab + '" holds other data. Use another tab name.');
  return sh;
}
const workRows_ = sh => !sh || sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, WORK_HEAD.length).getDisplayValues();
const filesOf_ = r => { try { const f = JSON.parse(r[5] || '[]'); return Array.isArray(f) ? f : []; } catch (e) { return []; } };
// Wrong PINs: 5 tries, then a 10 minute wait
function workTry_(key, ok) {
  const cache = CacheService.getScriptCache(), k = 'WK_' + Utilities.base64Encode(key.toLowerCase()).slice(0, 80);
  const n = Number(cache.get(k) || 0);
  if (n >= 5) throw new Error('Too many wrong PINs. Try again in 10 minutes.');
  if (ok) cache.remove(k); else cache.put(k, String(n + 1), 600);
}
function recount_(toolId, card, sh) {
  const rows = workRows_(sh), p = props_();
  let all = {};
  try { all = JSON.parse(p.getProperty('WORKCOUNT') || '{}'); } catch (e) {}
  all[toolId + '|' + cardKey_(card)] = [rows.filter(r => r[3] === 'Saved').length, rows.filter(r => r[3] === 'Deleted').length];
  p.setProperty('WORKCOUNT', JSON.stringify(all));
}
function workCounts_() { try { return JSON.parse(props_().getProperty('WORKCOUNT') || '{}'); } catch (e) { return {}; } }
// A work moves to the Deleted list: its data and uploaded files are removed, its row stays as a record
function markDeleted_(sh, rowNo, by) {
  const r = sh.getRange(rowNo, 1, 1, WORK_HEAD.length).getDisplayValues()[0];
  filesOf_(r).forEach(f => { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) {} });
  sh.getRange(rowNo, 4).setValue('Deleted');
  sh.getRange(rowNo, 6).setValue('');
  sh.getRange(rowNo, 7, 1, 2).setValues([[by, nowText_()]]);
  sh.getRange(rowNo, WORK_FIRST + 1, 1, 6).setValues([['', '', '', '', '', '']]);
}
function findWork_(rows, name) {
  const i = rows.findIndex(r => r[3] === 'Saved' && r[1].toLowerCase() === name.toLowerCase());
  return i;
}
function saveWork(toolId, cardId, name, pin, data) {
  name = workName_(name);
  if (!name) throw new Error('Type a name for your work.');
  if (!/^\d{4}$/.test(String(pin))) throw new Error('The PIN is 4 digits.');
  const text = typeof data === 'string' ? data : JSON.stringify(data == null ? '' : data);
  if (!text) throw new Error('There is nothing to save yet.');
  if (text.length > WORK_CELL * 4) throw new Error('This work is too large to save. Use picture links instead of uploaded pictures.');
  const w = workCard_(toolId, cardId, true);
  const out = locked_(() => {
    const sh = workSheet_(w.card, true), rows = workRows_(sh), at = findWork_(rows, name);
    const parts = [0, 1, 2, 3].map(i => text.slice(i * WORK_CELL, (i + 1) * WORK_CELL));
    if (at >= 0) {
      workTry_(cardId + name, rows[at][2] === String(pin));
      if (rows[at][2] !== String(pin)) throw new Error('A work with this name already exists. Use its PIN to replace it, or choose another name.');
      sh.getRange(at + 2, 5).setValue(nowText_());
      sh.getRange(at + 2, WORK_FIRST + 1, 1, 4).setValues([parts]);
    } else {
      if (rows.filter(r => r[3] === 'Saved').length >= 500) throw new Error('The list of saved works is full. Ask the admin to delete old ones.');
      const now = nowText_();
      sh.getRange(sh.getLastRow() + 1, 1, 1, WORK_HEAD.length).setValues([[now, name, String(pin), 'Saved', now, '', '', ''].concat(parts, ['', ''])]);
    }
    recount_(w.tool.id, w.card, sh);
    return { name: name, replaced: at >= 0 };
  });
  purgeSoon_();
  return out;
}
// Visitors: the names of the saved works (never the PINs), shown under the page
function listWorkNames(toolId, cardId) {
  const w = workCard_(toolId, cardId, true), sh = workSheet_(w.card, false);
  return workRows_(sh).filter(r => r[3] === 'Saved').map(r => ({ name: r[1], updated: r[4] })).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 200);
}
// Visitors: the files the admin put in the subheader's read folder (mp3, mp4, pdf, pictures). The folder link is never shown.
function folderFiles(toolId, cardId, start) {
  const w = workCard_(toolId, cardId, true, true), fid = id_((workBook_(w.card).menu || {}).readFolder);
  if (!fid) throw new Error('This page has no folder of files to read.');
  const cache = CacheService.getScriptCache(), k = 'RF_' + fid + '_' + (Number(start) || 0);
  const hit = cache.get(k);
  if (hit) return JSON.parse(hit);
  const it = DriveApp.getFolderById(fid).getFiles(), out = [];
  let i = 0, more = false;
  start = Math.max(0, Number(start) || 0);
  while (it.hasNext()) {
    const f = it.next(), mime = f.getMimeType();
    if (!/^(audio|video|image)\/|^application\/pdf$/.test(mime)) continue;
    if (i++ < start) continue;
    if (out.length >= 50) { more = true; break; }
    try { if (f.getSharingAccess() === DriveApp.Access.PRIVATE) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    const id = f.getId();
    out.push({ id: id, name: f.getName(), type: mime, size: f.getSize(), src: 'https://drive.google.com/uc?export=download&id=' + id, view: 'https://drive.google.com/file/d/' + id + '/preview' });
  }
  const res = { files: out, more: more };
  try { cache.put(k, JSON.stringify(res), 300); } catch (e) {}
  return res;
}
function loadWork(toolId, cardId, name, pin) {
  name = workName_(name);
  const w = workCard_(toolId, cardId, true);
  return locked_(() => {
    const sh = workSheet_(w.card, false), rows = workRows_(sh), at = findWork_(rows, name);
    if (at < 0) throw new Error('No saved work has that name.');
    workTry_(cardId + name, rows[at][2] === String(pin));
    if (rows[at][2] !== String(pin)) throw new Error('Wrong PIN.');
    sh.getRange(at + 2, 5).setValue(nowText_());
    return { name: rows[at][1], data: rows[at].slice(WORK_FIRST).join(''), files: filesOf_(rows[at]).map(f => ({ name: f.n, url: f.url })) };
  });
}
function deleteWork(toolId, cardId, name, pin) {
  name = workName_(name);
  const w = workCard_(toolId, cardId, true);
  return locked_(() => {
    const sh = workSheet_(w.card, false), rows = workRows_(sh), at = findWork_(rows, name);
    if (at < 0) throw new Error('No saved work has that name.');
    workTry_(cardId + name, rows[at][2] === String(pin));
    if (rows[at][2] !== String(pin)) throw new Error('Wrong PIN.');
    markDeleted_(sh, at + 2, 'visitor');
    recount_(w.tool.id, w.card, sh);
    return { name: name };
  });
}
// A visitor's upload goes to the Drive folder of the card and is listed on the work
function uploadWork(toolId, cardId, name, pin, fileName, mime, b64) {
  name = workName_(name);
  if (!name) throw new Error('Type a name for your work first.');
  if (!/^\d{4}$/.test(String(pin))) throw new Error('The PIN is 4 digits.');
  const w = workCard_(toolId, cardId, true);
  const folderId = id_(w.card.folder);
  if (!folderId) throw new Error('This card has no upload folder.');
  b64 = String(b64 || '');
  if (!b64 || b64.length > 4000000) throw new Error('Choose a file up to about 3 MB.');
  fileName = String(fileName || 'file').replace(/[\\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'file';
  if (/\.(exe|bat|cmd|msi|vbs|ps1|sh|jar|apk|scr|com|js|html?|svg)$/i.test(fileName)) throw new Error('That kind of file is not allowed.');
  return locked_(() => {
    const sh = workSheet_(w.card, true), rows = workRows_(sh);
    let at = findWork_(rows, name);
    if (at >= 0) {
      workTry_(cardId + name, rows[at][2] === String(pin));
      if (rows[at][2] !== String(pin)) throw new Error('A work with this name already exists. Use its PIN, or choose another name.');
    } else {
      const now = nowText_();
      sh.getRange(sh.getLastRow() + 1, 1, 1, WORK_HEAD.length).setValues([[now, name, String(pin), 'Saved', now, '', '', '', '', '', '', '', '', '']]);
      at = rows.length; rows.push([now, name, String(pin), 'Saved', now, '', '', '', '', '', '', '', '', '']);
    }
    const files = filesOf_(rows[at]);
    if (files.length >= 10) throw new Error('A work can hold up to 10 files.');
    const blob = Utilities.newBlob(Utilities.base64Decode(b64), String(mime || 'application/octet-stream').slice(0, 100), name + ' - ' + fileName);
    const f = DriveApp.getFolderById(folderId).createFile(blob);
    files.push({ n: fileName, id: f.getId(), url: f.getUrl() });
    sh.getRange(at + 2, 5).setValue(nowText_());
    sh.getRange(at + 2, 6).setValue(JSON.stringify(files));
    recount_(w.tool.id, w.card, sh);
    return { name: name, files: files.map(x => ({ name: x.n, url: x.url })) };
  });
}

// ---- Shared works (polls): a saved work can be shared by its name; anyone can read it and vote once, from one browser
function shareWork(toolId, cardId, name, pin, data) {
  name = workName_(name);
  if (!name) throw new Error('Type a name for the poll.');
  if (!/^\d{4}$/.test(String(pin))) throw new Error('The PIN is 4 digits.');
  const text = typeof data === 'string' ? data : JSON.stringify(data == null ? '' : data);
  if (!text || text.length > WORK_CELL) throw new Error('This poll is too large to share.');
  const w = workCard_(toolId, cardId, true);
  return locked_(() => {
    const sh = workSheet_(w.card, true), rows = workRows_(sh), at = findWork_(rows, name);
    if (at >= 0) {
      workTry_(cardId + name, rows[at][2] === String(pin));
      if (rows[at][2] !== String(pin)) throw new Error('A work with this name already exists. Use its PIN, or choose another name.');
      sh.getRange(at + 2, 5).setValue(nowText_());
      sh.getRange(at + 2, WORK_FIRST + 1, 1, 4).setValues([[text, '', '', '']]);
      sh.getRange(at + 2, 14).setValue('1');
    } else {
      if (rows.filter(r => r[3] === 'Saved').length >= 500) throw new Error('The list of saved works is full. Ask the admin to delete old ones.');
      const now = nowText_();
      sh.getRange(sh.getLastRow() + 1, 1, 1, WORK_HEAD.length).setValues([[now, name, String(pin), 'Saved', now, '', '', '', text, '', '', '', '', '1']]);
    }
    recount_(w.tool.id, w.card, sh);
    return { name: name };
  });
}
function sharedRow_(toolId, cardId, name) {
  name = workName_(name);
  const w = workCard_(toolId, cardId, true);
  const sh = workSheet_(w.card, false), rows = workRows_(sh), at = findWork_(rows, name);
  if (at < 0 || rows[at][13] !== '1') throw new Error('No shared poll has that name.');
  return { sh: sh, at: at, r: rows[at] };
}
function votesOf_(r) { try { const v = JSON.parse(r[12] || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
function tally_(votes) {
  const counts = {};
  Object.keys(votes).forEach(k => [].concat(votes[k]).forEach(i => { counts[i] = (counts[i] || 0) + 1; }));
  return { counts: counts, voters: Object.keys(votes).length };
}
function peekWork(toolId, cardId, name, voter) {
  const s = sharedRow_(toolId, cardId, name);
  const v = votesOf_(s.r), t = tally_(v);
  return { name: s.r[1], data: s.r[8], counts: t.counts, voters: t.voters, voted: !!voter && v[String(voter)] != null };
}
function voteWork(toolId, cardId, name, voter, choices) {
  voter = String(voter || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!voter) throw new Error('Your vote could not be counted. Reload and try again.');
  choices = [].concat(choices || []).map(Number).filter(n => n >= 0 && n < 30 && n === Math.floor(n)).slice(0, 10);
  if (!choices.length) throw new Error('Pick an option first.');
  return locked_(() => {
    const s = sharedRow_(toolId, cardId, name), v = votesOf_(s.r);
    if (v[voter] != null) throw new Error('You already voted in this poll.');
    if (Object.keys(v).length >= 1500) throw new Error('This poll has reached its vote limit.');
    v[voter] = choices;
    s.sh.getRange(s.at + 2, 13).setValue(JSON.stringify(v));
    const t = tally_(v);
    return { counts: t.counts, voters: t.voters, voted: true };
  });
}

// ---- A card's own Drive folder (the admin sets it): list photos, read one, save a result into its Framed folder
function cardFolder_(toolId, cardId) {
  const w = workCard_(toolId, cardId, true, true);
  const fid = id_(w.card.folder);
  if (!fid) throw new Error('This card has no Google Drive folder. Ask the admin to add one in the card settings.');
  return DriveApp.getFolderById(fid);
}
function folderImages(toolId, cardId, start) {
  const folder = cardFolder_(toolId, cardId), it = folder.getFiles(), out = [];
  let i = 0, more = false;
  start = Math.max(0, Number(start) || 0);
  while (it.hasNext()) {
    const f = it.next();
    if (!/^image\/(jpeg|png|webp)$/.test(f.getMimeType())) continue;
    if (i++ < start) continue;
    if (out.length >= 30) { more = true; break; }
    out.push({ id: f.getId(), name: f.getName() });
  }
  return { files: out, more: more };
}
function folderImage(toolId, cardId, fileId) {
  const folder = cardFolder_(toolId, cardId);
  const file = DriveApp.getFileById(String(fileId));
  let inside = false;
  const ps = file.getParents();
  while (ps.hasNext()) {
    const p = ps.next();
    if (p.getId() === folder.getId()) inside = true;
    else { const up = p.getParents(); while (up.hasNext()) if (up.next().getId() === folder.getId()) inside = true; }
  }
  if (!inside) throw new Error('That photo is not in the card folder.');
  const blob = file.getBlob(), bytes = blob.getBytes();
  if (bytes.length > 6000000) throw new Error('"' + file.getName() + '" is over 6 MB.');
  return { name: file.getName(), data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(bytes) };
}
function folderSave(toolId, cardId, name, b64, sub, mime) {
  const folder = cardFolder_(toolId, cardId);
  b64 = String(b64 || '');
  if (!b64 || b64.length > 9000000) throw new Error('That picture is too large to save.');
  name = String(name || 'framed').replace(/[\\\/:*?"<>|\r\n]+/g, ' ').replace(/\.(png|jpe?g|webp)$/i, '').trim().slice(0, 80) || 'framed';
  // A page may keep its pictures in its own sub-folder (a page can name its own sub-folder); the default is "Framed"
  const subName = String(sub || 'Framed').replace(/[^\w .-]/g, '').trim().slice(0, 40) || 'Framed';
  const type = /^image\/(jpeg|png|webp)$/.test(String(mime || '')) ? String(mime) : 'image/png';
  const subs = folder.getFoldersByName(subName);
  const dest = subs.hasNext() ? subs.next() : folder.createFolder(subName);
  const f = dest.createFile(Utilities.newBlob(Utilities.base64Decode(b64), type, name + (type === 'image/jpeg' ? '.jpg' : type === 'image/webp' ? '.webp' : '.png')));
  return { id: f.getId(), url: f.getUrl() };
}

// Inactive works are deleted after the number of days set in the Toolkit settings (0 = never)
function purgeWorks_() {
  let n = 0;
  tools_().filter(t => t.type === 'cards').forEach(t => (toolInfo_(t).cards || []).forEach(card => {
    const bk = workBook_(card), days = bk.menu && bk.menu.workDays != null && bk.menu.workDays !== '' ? Number(bk.menu.workDays) : Number(worksSet_().days) || 0;
    if (!bk.sheet || !(days > 0)) return;
    const limit = Date.now() - days * 86400000;
    const sh = workSheet_(card, false);
    if (!sh) return;
    workRows_(sh).forEach((r, i) => {
      const m = r[3] === 'Saved' && String(r[4]).match(/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/);
      if (m && new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() < limit) { markDeleted_(sh, i + 2, 'auto'); n++; }
    });
    recount_(t.id, card, sh);
  }));
  return n;
}
function purgeSoon_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('WK_PURGE')) return;
  cache.put('WK_PURGE', '1', 21600);
  try { purgeWorks_(); } catch (e) {}
}
// Admin: settings, the lists, delete
function saveWorkSettings(key, d) {
  guard_(key, 'set:works');
  const sheet = d.sheet ? sheetRef_(d.sheet) : '';
  if (sheet) { try { SpreadsheetApp.openById(sheet).getName(); } catch (e) { throw new Error('That Google Sheet could not be opened. Check the link and its sharing.'); } }
  const days = Math.max(0, Math.min(365, Math.floor(Number(d.days))));
  setSite_('works', JSON.stringify({ sheet: sheet, days: isNaN(days) ? 7 : days }));
  if (sheet) { try { tools_().filter(t => t.type === 'cards').forEach(t => (toolInfo_(t).cards || []).filter(c => c.type === 'html' && c.save !== '0').forEach(c => { const sh = workSheet_(c, true); recount_(t.id, c, sh); })); } catch (e) { throw new Error('Saved, but a tab could not be made: ' + e.message); } }
  return getAdmin(key);
}
function listWorks(key, toolId, cardId, status) {
  guardTool_(key, toolId);
  if (/^m\d+$/.test(String(toolId)) && !kidOk_(auth_(key), menuById_(String(toolId).slice(1)) || {}, status === 'Deleted' ? 'WDeleted' : 'WSaved')) throw new Error('Your admin account does not include this list of the subheader.');
  const t = tools_().find(x => x.id === String(toolId)), card = t && (toolInfo_(t).cards || []).find(c => cardKey_(c) === String(cardId));
  if (!card) throw new Error('That card was not found.');
  const sh = workBook_(card).sheet ? workSheet_(card, false) : null;
  return { ready: !!workBook_(card).sheet, rows: workRows_(sh).map((r, i) => ({ row: i + 2, name: r[1], pin: r[2], status: r[3], created: r[0], updated: r[4],
    files: filesOf_(r).map(f => ({ name: f.n, url: f.url })), by: r[6], on: r[7] })).filter(x => x.status === status) };
}
function adminDeleteWork(key, toolId, cardId, row, name) {
  guardTool_(key, toolId);
  const t = tools_().find(x => x.id === String(toolId)), card = t && (toolInfo_(t).cards || []).find(c => cardKey_(c) === String(cardId));
  if (!card) throw new Error('That card was not found.');
  locked_(() => {
    const sh = workSheet_(card, false), at = Number(row);
    if (!sh || at < 2 || at > sh.getLastRow() || String(sh.getRange(at, 2).getValue()) !== String(name)) throw new Error('That work changed. Refresh the list.');
    if (String(sh.getRange(at, 4).getValue()) === 'Saved') markDeleted_(sh, at, 'admin'); else sh.deleteRow(at);
    recount_(t.id, card, sh);
  });
  return getAdmin(key);
}
function purgeNow(key) {
  auth_(key);
  locked_(() => purgeWorks_());
  return getAdmin(key);
}
// The signature box word of the shared signatory list lives in Settings > Signatories
function saveSigWord(key, word) {
  return writeAs_(key, 'set:sig', () => locked_(() => {
    const set = tabsSet_();
    set.sigAlt = clean_(word, 60).split(',')[0].replace(/[^\w\-]/g, '').slice(0, 30);
    setSite_('tabs', JSON.stringify(set));
  }));
}
function saveSiteSheet(key, d) {
  return writeAs_(key, 'set:sheet', () => locked_(() => {
    const sheetId = sheetRef_(d.sheet), orgTab = clean_(d.orgTab, 60), tagTab = clean_(d.tagTab, 60), adminTab = clean_(d.adminTab, 60);
    const addrSheet = d.addrSheet != null ? (String(d.addrSheet).trim() ? sheetRef_(d.addrSheet) : '') : tabsSet_().addrSheet || '';
    const before = tabsSet_(), shown = tabTexts_(before);
    const extra = (d.extra || []).slice(0, 30).map((x, i) => {
      const title = clean_(x.title, 40);
      if (!title) throw new Error('Every added field needs a title.');
      return { id: /^x\w{1,20}$/.test(x.id) ? x.id : 'x' + Date.now() + i, title: title, tab: clean_(x.tab, 60),
        text: clean_(x.text, 20000), show: x.show === 'home' ? 'home' : 'footer' };
    });
    const sigTab = clean_(d.sigTab, 60), sigMapIn = clean_(d.sigMap, 600).trim();
    const sigMap = sigMapIn.replace(/\r/g, '') === DEFAULT_SIGMAP ? '' : sigMapIn;
    sigFields_({ sigMap: sigMap }, true);
    const sigAlt = d.sigAlt != null ? clean_(d.sigAlt, 60).split(',')[0].replace(/[^\w\-]/g, '').slice(0, 30) : before.sigAlt || '';
    const set = { sheet: sheetId, extra: extra, sigTab: sigTab, sigMap: sigMap, sigAlt: sigAlt, adminTab: adminTab, addrSheet: addrSheet };
    CONTENT.forEach(x => set[x[0]] = clean_(d[x[0] + 'Tab'], 60));
    const names = [orgTab, tagTab, sigTab, adminTab].concat(CONTENT.map(x => set[x[0]]), extra.map(x => x.tab)).filter(Boolean).map(x => x.toLowerCase());
    if (names.length && !sheetId) throw new Error('Fill in the Google Sheet first.');
    if (names.some((x, i) => names.indexOf(x) !== i)) throw new Error('Use a different tab name for each.');
    const used = menus_().filter(m => m.sheetId === sheetId).reduce((all, m) => all.concat(m.tab), []).filter(Boolean).map(x => String(x).toLowerCase());
    const clash = names.find(x => used.indexOf(x) >= 0);
    if (clash) throw new Error('Tab "' + clash + '" is used by a subheader. Use another name.');
    const ss = sheetId ? SpreadsheetApp.openById(sheetId) : null;
    // True when the tab already has its data, which is then read and not overwritten
    const filled = (tab, head) => {
      if (!tab) return false;
      const sh = ss.getSheetByName(tab);
      if (sh && sh.getLastRow() && String(sh.getRange(1, 1).getValue()) !== head) throw new Error('Tab "' + tab + '" holds other data. Use an empty tab.');
      return !!sh && sh.getLastRow() >= 2;
    };
    const orgFilled = filled(orgTab, ORG_HEAD[0]), tagFilled = filled(tagTab, 'System tag');
    const site = site_(), chart = site.org, tags = tagSet_();
    props_().setProperty('ORG_SHEET', JSON.stringify({ sheet: orgTab ? sheetId : '', tab: orgTab }));
    props_().setProperty('TAGS_SHEET', JSON.stringify({ sheet: tagTab ? sheetId : '', tab: tagTab }));
    storeTags_(tags);
    if (orgTab && !orgFilled) writeOrg_(tabSheet_(sheetId, orgTab, true), chart);
    if (tagTab && !tagFilled) writeTags_(tabSheet_(sheetId, tagTab, true), tags);
    setSite_('tabs', JSON.stringify(set));
    if (adminTab) {
      // A tab that already lists admins is read by the app; an empty one is filled from the saved admins
      const sh = tabSheet_(sheetId, adminTab, true);
      if (sh.getLastRow() >= 2 && String(sh.getRange(1, 1).getValue()) === ADMIN_HEAD[0]) { admCache_ = null; CacheService.getScriptCache().remove('ADM_SYNC'); admins_(); }
      else { if (sh.getLastRow()) throw new Error('Tab "' + adminTab + '" holds other data. Use an empty tab.'); writeAdmins_(sh, JSON.parse(props_().getProperty('ADMINS') || '[]')); }
    }
    CacheService.getScriptCache().remove('ADDR');
    if (sigTab) {
      // The signatory tab is made with its headings; a field added later gets its own column
      const probe = { sigTab: sigTab, sigSheetId: sheetId, sigMap: sigMap, sigAlt: sigAlt };
      sigColumns_(probe);
      menus_().forEach(m => { if ((m.sigs || []).length) { const left = moveTyped_(m, m.sigs); updateMenu_(m.id, x => x.sigs = left); } });
    }
    // An empty tab is made and filled from the app; a filled one is left alone
    const link = i => (i < 0 ? '' : site.footer.links[i].text);
    CONTENT.forEach(x => {
      const tab = set[x[0]];
      if (!tab || readText_(ss, tab, x[1]) !== null) return;
      const k = x[0], text = k === 'terms' || k === 'policy' ? link(linkAt_(site.footer.links, k)) : site.home[k] || '';
      writeText_(tabSheet_(sheetId, tab, true), x[1], text);
    });
    extra.forEach(x => {
      if (!x.tab) return;
      const old = before.extra.find(o => o.id === x.id);
      const linked = old && old.tab === x.tab && before.sheet === sheetId;
      const inTab = readText_(ss, x.tab, x.title);
      // Text typed here replaces the tab only when it was changed on this screen
      const edited = linked && x.text && x.text !== clean_(shown[x.id] !== undefined ? shown[x.id] : old.text, 20000);
      if (inTab === null || edited) writeText_(tabSheet_(sheetId, x.tab, true), x.title, x.text);
    });
  }));
}

// Settings of the child lists: who can see each, and (Writtee) its visitor view; only changes from the default are kept
function kids_(input) {
  const out = {};
  KID_KEYS.forEach(k => {
    const v = (input || {})[k] || {};
    const who = k === 'Writtee' ? ['all', 'admin', 'main'].indexOf(v.who) >= 0 ? v.who : 'all' : v.who === 'main' ? 'main' : 'admin';
    const one = {};
    if (who !== (k === 'Writtee' ? 'all' : 'admin')) one.who = who;
    if (k === 'Writtee' && String(v.visitor) === '0') one.visitor = '0';
    if (Object.keys(one).length) out[k] = one;
  });
  return out;
}
function saveMenu(key, menu) {
  const isNew = !/^\d+$/.test(menu.id);
  // An admin given a header may add subheaders under it
  const me = isNew ? (menu.at === 'tools' ? guard_(key, 'tools') : menu.at ? guard_(key, 'h:' + menu.at) : checkKey_(key)) : allow_(key, menu.id);
  let fresh = Date.now();
  while (isNew && props_().getProperty('MENU_' + fresh)) fresh++;
  const id = isNew ? String(fresh) : String(menu.id);
  const before = JSON.parse(props_().getProperty('MENU_' + id) || '{}');
  if (!me.main) MAIN_ONLY.forEach(k => menu[k] = before[k]);
  const title = clean_(menu.title, 60);
  const code = String(menu.code || '').trim();
  const map = String(menu.map || '').trim().slice(0, 4000);
  if (!title) throw new Error('Menu title is required.');
  if (code.length > 49000) throw new Error('Form code is over 49,000 characters.');
  parseMap_(map);
  // The signatory fields are edited under Settings, so they are kept when not sent
  const keep = (k, max) => menu[k] != null ? clean_(menu[k], max) : before[k] || '';
  const sigMap = keep('sigMap', 600), sigTab = keep('sigTab', 60), sigAlt = keep('sigAlt', 60);
  sigFields_({ sigMap: sigMap }, true);
  const sheetId = sheetRef_(menu.sheetId);
  const sigSheetId = menu.sigSheetId != null ? sheetRef_(menu.sigSheetId) : before.sigSheetId || '';
  // The admin names the request tab. Each subheader has its own, so its history stays its own.
  const tab = menu.tab != null ? clean_(menu.tab, 60) : before.tab || '';
  if (me.main && sheetId && map && !tab) throw new Error('Type the tab name for requests (Google fields and info).');
  if (tab && sheetId && (tab !== before.tab || sheetId !== before.sheetId)) {
    const low = tab.toLowerCase(), same = x => String(x || '').toLowerCase() === low;
    const other = menus_().find(m => m.id !== id && m.sheetId === sheetId && (same(m.tab) || same(m.sigTab)));
    const tabs = tabsSet_();
    const siteTabs = tabs.sheet === sheetId ? CONTENT.map(x => tabs[x[0]]).concat((tabs.extra || []).map(x => x.tab), tabs.sigTab) : [];
    if (other) throw new Error('Tab "' + tab + '" already belongs to "' + other.title + '". Use another tab for this subheader.');
    if (same(sigTab) || siteTabs.concat(orgLink_().tab, tagLink_().tab).some(same)) throw new Error('Tab "' + tab + '" is used for something else. Use another tab.');
  }
  // The slide box of each picture field: its alt text or tag name
  const picAlt = {};
  const boxes = menu.picAlt || before.picAlt || {};
  Object.keys(boxes).slice(0, 20).forEach(t => {
    const v = clean_(boxes[t], 60).replace(/[{}]/g, '');
    if (v && /^\w+$/.test(t)) picAlt[t] = v;
  });
  // Only hidden columns that the app does not fill by itself
  const type = TYPES.indexOf(menu.type) >= 0 ? menu.type : typeOf_(before);
  const kind0 = kinds_().indexOf(menu.kind) >= 0 ? menu.kind : before.kind || 'Certificate';
  // One kind of form: a map with the family tags is a registry, anything else is a certificate or letter form
  const hasTpl = !!id_(menu.templateId != null ? menu.templateId : before.templateId);
  const kind = type === 'form' && !hasTpl && (regMarked_(map) || kind0 === 'Registration') ? 'Registration' : kind0 === 'Registration' ? 'Certificate' : kind0;
  const fillOff = (Array.isArray(menu.fillOff) ? menu.fillOff : before.fillOff || []).map(String).filter(t => /^\w{1,40}$/.test(t)).slice(0, 60);
  let regFill = null;
  if (kind === 'Registration') {
    try { regFill = (regParse_(map).owner || { fields: [] }).fields.filter(f => f.auto && !f.builtin && f.tag !== 'familyid').map(f => f.tag); } catch (e) { regFill = []; }
  }
  const fillable = regFill || parseMap_(map).filter(m => m.auto && (!isGen_(m.tag, menu) || /^(ornumber|receiptnumber)$/.test(m.tag))).map(m => m.tag);
  const adminFill = fillable.filter(t => fillOff.indexOf(t) < 0);
  const flag = (k, d) => menu[k] != null ? (String(menu[k]) === '0' ? '0' : '1') : before[k] || d;
  // Visitor view: available, or locked. An older "locked" delivery counts as locked.
  const visitor = menu.visitor != null ? (String(menu.visitor) === '0' || menu.delivery === 'locked' ? '0' : '1') : (before.delivery === 'locked' || before.visitor === '0' ? '0' : '1');

  const mail = {};
  Object.keys(MAIL_DEFAULTS).forEach(k => mail[k] = menu[k] != null ? clean_(menu[k], /Subject$/.test(k) ? 120 : 1500) : before[k]);
  // Which emails go to the person who asked: "0" = do not send
  MAIL_FLAGS.forEach(k => mail[k] = (menu[k] != null ? menu[k] : before[k]) === '0' ? '0' : '1');
  let adminEmails = before.adminEmails;
  if (menu.adminEmails != null) {
    const list = String(menu.adminEmails).split(/[\s,;]+/).filter(Boolean);
    if (list.length > 10 || list.some(e => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new Error('Admin emails: enter up to 10 valid addresses.');
    adminEmails = list.join(', ');
  }

  // Make the signatory tab, and move a list typed in an earlier version into it
  let typed = before.sigs || [];
  const sigMenu = { sigTab: sigTab, sigSheetId: sigSheetId, sheetId: sheetId, sigMap: sigMap };
  if (sigTab && sigBookId_(sigMenu)) typed = moveTyped_(sigMenu, typed);
  const wait = String(menu.waitSec == null ? '' : menu.waitSec).trim();
  const sheet = book_().getSheetByName('Forms');
  const row = findRow_('Forms', id);
  sheet.getRange(row > 1 ? row : sheet.getLastRow() + 1, 1, 1, 2).setValues([[id, safe_(code)]]);
  const saved = Object.assign({
    id: id,
    icon: clean_(menu.icon, 8),
    title: title,
    description: clean_(menu.description, 2000),
    delivery: menu.delivery === 'instant' && menu.payment !== '1' && !adminFill.length ? 'instant' : 'approval',
    visitor: visitor,
    who: ['admin', 'main'].indexOf(menu.who) >= 0 ? menu.who : 'all',
    kids: kids_(menu.kids),
    visitorTitle: before.writer ? clean_(menu.visitorTitle, 40) || 'Writtee' : undefined,
    writer: before.writer ? true : undefined,
    pageSize: before.writer ? (PAGE_SIZES[menu.pageSize] ? menu.pageSize : before.pageSize || 'A4') : undefined,
    defaults: before.writer ? clean_(menu.defaults, 700) : undefined,
    type: type,
    showTitle: flag('showTitle', type === 'web' ? '0' : '1'),
    showSubtitle: flag('showSubtitle', type === 'web' ? '0' : '1'),
    url: type === 'view' || type === 'link' ? (menu.url != null ? (menu.url ? url_(menu.url) : '') : before.url || '') : '',
    content: type === 'popup' ? (menu.content != null ? pics_(String(menu.content).slice(0, 2500)) : before.content || '') : '',
    saveWorks: type === 'web' ? flag('saveWorks', '1') : undefined,
    webSheet: type === 'web' ? (menu.webSheet != null ? (menu.webSheet ? sheetRef_(menu.webSheet) : '') : before.webSheet || '') : undefined,
    webTab: type === 'web' ? (menu.webTab != null ? clean_(menu.webTab, 60) : before.webTab || '') : undefined,
    readFolder: type === 'web' ? (menu.readFolder != null ? id_(menu.readFolder) : before.readFolder || '') : undefined,
    workPin: type === 'web' ? flag('workPin', '1') : undefined,
    workDays: type === 'web' ? (menu.workDays != null && String(menu.workDays).trim() !== '' ? Math.max(0, Math.min(365, Math.floor(Number(menu.workDays)) || 0)) : before.workDays != null ? before.workDays : 7) : undefined,
    reg: kind === 'Registration' && type === 'form' ? regClean_(menu, before) : undefined,
    qrAlt: clean_(menu.qrAlt, 60) || 'qrcode',
    subject: clean_(menu.subject, 120),
    message: clean_(menu.message, 1500),
    rejSubject: clean_(menu.rejSubject, 120),
    rejMessage: clean_(menu.rejMessage, 1500),
    numPrefix: clean_(menu.numPrefix, 30).replace(/[^\w\-\/.#: {}]/g, ''),
    sigSheetId: sigSheetId,
    tags: before.tags,
    adminFill: adminFill,
    fillOff: fillOff,
    kind: kind,
    photoFolderId: id_(menu.photoFolderId),
    adminEmails: adminEmails,
    sigTab: sigTab,
    sigMap: sigMap,
    sigAlt: sigAlt.split(',')[0].replace(/[^\w\-]/g, '').slice(0, 30),
    sigDefaults: before.sigDefaults || {},
    payment: menu.payment === '1' ? '1' : '0',
    validDays: Math.min(36500, Math.max(0, Math.floor(Number(menu.validDays)) || 0)),
    waitSec: wait === '' ? 60 : Math.min(21600, Math.max(0, Math.floor(Number(wait)) || 0)),
    sigs: typed,
    prefix: clean_(menu.prefix, 30).replace(/[^\w{}\-]/g, ''),
    sheetId: sheetId,
    tab: tab,
    picAlt: picAlt,
    templateId: id_(menu.templateId) || (before.writer ? id_(menu.templateA4) || id_(menu.templateLetter) || id_(menu.templateFolio) : ''),
    templateA4: before.writer ? id_(menu.templateA4) : undefined,
    templateLetter: before.writer ? id_(menu.templateLetter) : undefined,
    templateFolio: before.writer ? id_(menu.templateFolio) : undefined,
    folderId: id_(menu.folderId),
    map: map
  }, mail);
  const json = JSON.stringify(saved);
  if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('This subheader holds too much text. Shorten the messages or the column map.');
  props_().setProperty('MENU_' + id, json);
  if (type === 'web') saveCode_(id, saved, menu, me.main);
  else if (tools_().some(t => t.id === compId_(id))) locked_(() => writeTools_(tools_().filter(t => t.id !== compId_(id))));
  if (isNew && menu.at === 'tools') props_().setProperty('TOOL_MENUS', JSON.stringify(toolMenus_().concat(id)));
  else if (isNew && menu.at) placeMenu_(id, String(menu.at));
  const nn = Math.floor(Number(menu.numNext));
  if (nn > 0) props_().setProperty(numKey_(id, yearOf_(new Date())), String(nn - 1));

  // The request tab is made when it does not exist, and missing headings go into empty cells
  if (tab && sheetId && map && !(kind === 'Registration' && type === 'form')) addHeadings_(SpreadsheetApp.openById(sheetId), tab, parseMap_(map));
  return getAdmin(key);
}

// The HTML, CSS and JavaScript of a web interface subheader (and its upload folder) live in their own row of the Tools sheet,
// because they are too long for the subheader's own settings. The row's id is "m" + the subheader id.
function codeOf_(menuId) {
  const t = tools_().find(x => x.id === compId_(menuId));
  return t ? ((toolInfo_(t).cards || [])[0] || {}) : {};
}
function saveCode_(id, m, d, main) {
  const old = codeOf_(id);
  const lim = (v, n, what) => { v = String(v == null ? '' : v); if (v.length > n) throw new Error('The ' + what + ' is over ' + n.toLocaleString('en-US') + ' characters.'); return v; };
  const pick = (k, n, what) => main && d[k] != null ? lim(d[k], n, what) : old[k] || '';
  const card = { id: 'main', type: 'html', title: m.title, text: '', icon: m.icon, ver: (old.ver || 0) + 1,
    html: pick('html', 40000, 'HTML'), css: pick('css', 15000, 'CSS'), js: pick('js', 30000, 'JavaScript'),
    folder: main && d.upFolder != null ? id_(d.upFolder) : old.folder || '', save: m.saveWorks === '0' ? '0' : '1' };
  const info = { description: m.description || '', cards: [card], sounds: [], visitor: m.visitor, who: m.who, menuId: id };
  locked_(() => {
    const list = tools_().filter(t => t.id !== compId_(id));
    list.push({ id: compId_(id), title: m.title, icon: m.icon, type: 'cards', json: JSON.stringify(info) });
    writeTools_(list);
  });
}
function getMenuCode(key, menuId) {
  checkKey_(key);
  const c = codeOf_(menuId);
  return { html: c.html || '', css: c.css || '', js: c.js || '', folder: c.folder || '' };
}
// What a web interface page may ask for: the fields of its form, with their tags
function formFields_(menu) {
  return mapOf_(menu).filter(m => !m.auto && (isPic_(m) || ['date', 'time'].indexOf(m.tag) >= 0 || !isGen_(m.tag, menu))).map(m => ({
    tag: m.tag, label: m.label, type: isPic_(m) ? 'photo' : m.type || 'text', options: m.options, required: !!m.required, readonly: !!m.readonly, hint: m.hint, value: m.value }));
}

const headWord_ = v => String(v).toLowerCase().replace(/[{}\s]/g, '');
// The mapped columns with no heading above their data row: the label, the tag or {{Tag}}
function noHeading_(sh, map) {
  const top = Math.max.apply(null, map.map(m => m.row).concat(1)) - 1;
  const above = top >= 1 ? sh.getRange(1, 1, top, Math.max(1, sh.getLastColumn())).getValues() : [];
  return map.filter(m => {
    const col = colNum_(m.col) - 1;
    return !above.slice(0, m.row - 1).some(r => [headWord_(m.label), headWord_(m.tag)].indexOf(headWord_(r[col] == null ? '' : r[col])) >= 0);
  });
}
function addHeadings_(book, tab, map) {
  if (!map.length) return;
  const sh = book.getSheetByName(tab) || book.insertSheet(tab);
  noHeading_(sh, map).forEach(m => {
    if (m.row < 2) return;
    const cell = sh.getRange(m.row - 1, colNum_(m.col));
    if (cell.getValue() === '') cell.setValue(m.label);
  });
}

// ---- Categories and settings ----

const hasShortKey_ = () => !!(props_().getProperty('SHORT_KEY') || props_().getProperty('TINYURL_TOKEN'));
const shortOn_ = () => {
  if (shortMore_().length && shortMode_() === 'auto') return true;
  const p = props_();
  return !!(p.getProperty('SHORT_SITE') || p.getProperty('SHORT_ADV') || p.getProperty('SHORT_PROVIDER'));
};

// Side-panel order: headers (t:'h') and menus (t:'m') in one list; a menu belongs to the header above it
function nav_(menus) {
  menus = menus || menus_();
  let list = JSON.parse(props_().getProperty('NAV') || 'null');
  if (!list) {
    const cats = JSON.parse(props_().getProperty('CATS') || '[]');
    list = menus.filter(m => !cats.some(c => c.id === m.category)).map(m => ({ t: 'm', id: m.id }));
    cats.forEach(c => {
      list.push({ t: 'h', id: c.id, name: c.name });
      menus.filter(m => m.category === c.id).forEach(m => list.push({ t: 'm', id: m.id }));
    });
  }
  const inTools = toolMenus_();
  const ids = menus.map(m => m.id).filter(id => inTools.indexOf(id) < 0);
  list = list.filter(e => e.t === 'h' || ids.indexOf(e.id) >= 0);
  ids.filter(id => !list.some(e => e.t === 'm' && e.id === id)).forEach(id => {
    const at = list.findIndex(e => e.t === 'h');
    list.splice(at < 0 ? list.length : at, 0, { t: 'm', id: id });
  });
  return list;
}

const setNav_ = list => props_().setProperty('NAV', JSON.stringify(list));

// Marks for a subheader: Certificate, Letter, Other, and any the admin adds
const kinds_ = () => { const k = JSON.parse(props_().getProperty('KINDS') || 'null') || ['Certificate', 'Letter', 'Registration']; return k.indexOf('Registration') < 0 ? k.concat('Registration') : k; };
function saveKind(key, name) {
  auth_(key);
  name = clean_(name, 20).replace(/[<>&"]/g, '');
  if (!name) throw new Error('Type the name of the mark.');
  const list = kinds_();
  if (list.some(k => k.toLowerCase() === name.toLowerCase())) throw new Error('That mark already exists.');
  if (list.length >= 12) throw new Error('Up to 12 marks.');
  props_().setProperty('KINDS', JSON.stringify(list.concat(name)));
  return getAdmin(key);
}

// Subheaders that live under Tools instead of a header
const toolMenus_ = () => JSON.parse(props_().getProperty('TOOL_MENUS') || '[]');
function moveToolMenu(key, id, dir) {
  guard_(key, 'tools');
  const list = toolMenus_(), i = list.indexOf(String(id)), j = i + (dir < 0 ? -1 : 1);
  if (i >= 0 && j >= 0 && j < list.length) {
    list.splice(j, 0, list.splice(i, 1)[0]);
    props_().setProperty('TOOL_MENUS', JSON.stringify(list));
  }
  return getAdmin(key);
}

function saveHeader(key, h) {
  if (h.id) guard_(key, 'h:' + h.id); else checkKey_(key);
  return writeAs_(key, h.id ? 'h:' + h.id : 'home', () => locked_(() => {
    const list = nav_(), name = clean_(h.name, 40);
    if (!name) throw new Error('Header name is required.');
    const e = list.find(x => x.t === 'h' && x.id === h.id);
    const visitor = String(h.visitor) === '0' ? '0' : '1';
    const me = auth_(key), who = me.main ? (['admin', 'main'].indexOf(h.who) >= 0 ? h.who : 'all') : whoOf_(e);
    // An emoji, or a picture link (https or Google Drive) for the logo
    const icon = clean_(h.icon, 300);
    const own = me.main ? { sheetId: sheetRef_(h.sheetId), folderId: id_(h.folderId) } : { sheetId: (e || {}).sheetId || '', folderId: (e || {}).folderId || '' };
    if (e) { e.name = name; e.visitor = visitor; e.icon = icon; e.who = who; Object.assign(e, own); } else list.push(Object.assign({ t: 'h', id: String(Date.now()), name: name, visitor: visitor, icon: icon, who: who }, own));
    setNav_(list);
  }));
}

// Search, Tools, Dashboard, Settings and the headers can all be moved and renamed
const TOP_FIXED = ['search', 'set'];
function topOrder_(list) {
  const heads = (list || nav_()).filter(e => e.t === 'h').map(e => e.id);
  // Tools and Dashboard are no longer built in: they are ordinary headers the admin adds
  const saved = (JSON.parse(props_().getProperty('NAV_TOP') || 'null') || ['search'].concat(heads, ['set'])).filter(k => k !== 'tools' && k !== 'dash');
  const out = [];
  let next = 0;
  saved.forEach(k => { if (TOP_FIXED.indexOf(k) >= 0) out.push(k); else if (next < heads.length) out.push(heads[next++]); });
  TOP_FIXED.forEach(k => { if (out.indexOf(k) < 0) out.push(k); });
  while (next < heads.length) {
    const at = out.findIndex(k => k === 'set');
    out.splice(at < 0 ? out.length : at, 0, heads[next++]);
  }
  return out;
}
const top_ = () => ({ order: topOrder_(), names: JSON.parse(props_().getProperty('NAV_NAMES') || '{}') });

function moveTop(key, id, dir) {
  return write_(key, () => locked_(() => {
    const list = nav_(), order = topOrder_(list);
    const i = order.indexOf(id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= order.length) return;
    order[i] = order[j];
    order[j] = id;
    // The subheaders travel with their header
    const loose = [], blocks = {};
    let at = loose;
    list.forEach(e => { if (e.t === 'h') at = blocks[e.id] = [e]; else at.push(e); });
    setNav_(order.reduce((all, k) => all.concat(blocks[k] || []), loose));
    props_().setProperty('NAV_TOP', JSON.stringify(order));
  }));
}
function renameTop(key, id, name) {
  if (id === 'search') checkKey_(key);
  return writeAs_(key, id, () => {
    if (TOP_FIXED.indexOf(id) < 0) throw new Error('Unknown header.');
    const names = top_().names;
    names[id] = clean_(name, 40);
    props_().setProperty('NAV_NAMES', JSON.stringify(names));
  });
}

function deleteHeader(key, id) {
  return write_(key, () => locked_(() => setNav_(nav_().filter(e => !(e.t === 'h' && e.id === id)))));
}

// A menu moves one place (so it can leave or enter a header); a header moves with its menus
function moveNav(key, t, id, dir) {
  return write_(key, () => locked_(() => {
    const list = nav_();
    const i = list.findIndex(e => e.t === t && e.id === id);
    if (i < 0) return;
    if (t === 'm') {
      const j = i + (dir < 0 ? -1 : 1);
      if (j < 0 || j >= list.length) return;
      const x = list[i]; list[i] = list[j]; list[j] = x;
    } else {
      const end = k => { let n = k + 1; while (n < list.length && list[n].t === 'm') n++; return n; };
      if (dir < 0) {
        let p = i - 1;
        while (p >= 0 && list[p].t !== 'h') p--;
        if (p < 0) return;
        list.splice(p, 0, ...list.splice(i, end(i) - i));
      } else {
        const e = end(i);
        if (e >= list.length) return;
        const e2 = end(e);
        list.splice(i + (e2 - e), 0, ...list.splice(i, e - i));
      }
    }
    setNav_(list);
  }));
}

function saveSettings(key, part, d) {
  const PAGE = { shortener: 'set:short', clearShortener: 'set:short', verify: 'set:verify', resetVerify: 'set:verify' };
  if (PAGE[part]) guard_(key, PAGE[part]); else checkKey_(key);
  const p = props_();
  if (part === 'shortener') {
    p.setProperty('SHORT_SITE', clean_(d.site, 120));
    p.deleteProperty('SHORT_PROVIDER');
    p.setProperty('SHORT_MODE', ['off', 'on', 'auto'].indexOf(d.mode) >= 0 ? d.mode : 'on');
    p.deleteProperty('SHORT_FALLBACK');
    const old = shortMore_();
    const more = (d.more || []).slice(0, 2).map((s, i) => {
      const site = clean_(s && s.site, 120);
      return { site: host_(site), key: clean_(s && s.token, 300) || (old[i] && host_(old[i].site) === host_(site) ? old[i].key : '') };
    });
    p.setProperty('SHORT_MORE', JSON.stringify(more));
    if (clean_(d.token, 300)) p.setProperty('SHORT_KEY', clean_(d.token, 300));
    p.setProperty('SHORT_ADV', JSON.stringify({ endpoint: clean_(d.endpoint, 400), method: d.method === 'get' ? 'get' : 'post',
      headers: clean_(d.headers, 600), body: clean_(d.body, 600), path: clean_(d.path, 100) }));
  } else if (part === 'clearShortener') {
    ['SHORT_SITE', 'SHORT_PROVIDER', 'SHORT_ADV', 'SHORT_KEY', 'TINYURL_TOKEN', 'SHORT_MORE', 'SHORT_MODE', 'SHORT_FALLBACK'].forEach(k => p.deleteProperty(k));
  } else if (part === 'verify') {
    const html = String(d.html || '').trim();
    if (html.length > 45000) throw new Error('The verify page is over 45,000 characters.');
    const sheet = book_().getSheetByName('Forms'), row = findRow_('Forms', 'VERIFY');
    if (!html || html === DEFAULT_VERIFY) { if (row > 1) sheet.deleteRow(row); }
    else sheet.getRange(row > 1 ? row : sheet.getLastRow() + 1, 1, 1, 2).setValues([['VERIFY', html]]);
  } else if (part === 'resetVerify') {
    const row = findRow_('Forms', 'VERIFY');
    if (row > 1) book_().getSheetByName('Forms').deleteRow(row);
  } else if (part === 'emails') {
    const list = String(d.emails || '').split(/[\s,;]+/).filter(Boolean);
    if (list.length > 10 || list.some(e => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new Error('Enter up to 10 valid email addresses.');
    p.setProperty('ADMIN_EMAILS', list.join(','));
  } else if (part === 'adminKey') {
    const nk = String(d.newKey || '');
    if (nk.length < 6 || nk.length > 64) throw new Error('Use 6 to 64 characters.');
    if (admins_().some(a => a.key === nk)) throw new Error('Another admin already uses that key.');
    p.setProperty('ADMIN_KEY', nk);
    return getAdmin(nk);
  }
  return getAdmin(key);
}

function moveMenu(key, id, dir) {
  return write_(key, () => locked_(() => {
    const ids = menus_().map(m => m.id);
    const i = ids.indexOf(String(id)), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= ids.length) return;
    ids[i] = ids[j];
    ids[j] = String(id);
    props_().setProperty('MENU_ORDER', JSON.stringify(ids));
  }));
}

function placeMenu_(id, headerId) {
  const list = nav_().filter(e => !(e.t === 'm' && e.id === id));
  const h = list.findIndex(e => e.t === 'h' && e.id === headerId);
  if (h < 0) return;
  let end = h + 1;
  while (end < list.length && list[end].t === 'm') end++;
  list.splice(end, 0, { t: 'm', id: id });
  setNav_(list);
}

function deleteMenu(key, id) {
  return write_(key, () => dropMenu_(id));
}

// ---- Registration (form group "Registration"): owners register their family and animals ----
// The map has sections: "# Title | owner", "# Title | members", "# Title | animals". Fields use the same map lines as any form.
// The Index tab of the subheader's sheet is the database; every family is also written, one row per animal, into the tab of its purok
// inside the Google Sheet of its barangay (from the List of Address), sorted by Family ID from row 3.
const REG_WORDS = ('jump house river sunny green tiger cloud happy maple stone eagle lemon mango coral tulip panda zebra daisy ocean brave clear dream earth flame frost grape honey ivory jolly kite lucky moon north olive peach quick rain sand star tree vivid water young zesty amber bloom cedar dove fern gold hill jade kind leaf mint nest pearl quiet reef sky tide unity vale wind yarn beach bird boat cake duck farm fish frog goat hawk lake lark nut pond rose seed sun tent wave wolf bay bee cat cow dog fox hen owl pig ram sea').split(' ');
const REG_LETTERS = 'abcdefghjkmnpqrstuvwxyz'.split('');
const REG_CATS = [{ name: 'Pets', eg: 'dogs, cats' }, { name: 'Livestock', eg: 'cattle, carabao, swine' }, { name: 'Small ruminants', eg: 'goats, sheep' }];
const REG_SERVICES = 'Vaccination\nDeworming\nVitamins';
const REG_MAIL = { subject: 'RECORDED | {{menu}}', message: 'This is to notify you that {{admin}} updates your data.\n\nBest regards, ' };
// The other emails to the owner. Each can be turned on or off in Emails to the visitor
const REG_MAILS = {
  mailReg: { on: '1', subject: 'REGISTERED | {{menu}}', message: 'Hello,\n\nGood news! Your family is registered.\nFamily ID: {{familyid}} \nKeep your Family ID and your 4-digit family security key. Anyone in your family can use them to update your information and your animals. \n\nBest regards, ' },
  mailUpd: { on: '1', subject: 'UPDATED : {{menu}}', message: 'Hello,\n\nThe information of Family ID: {{familyid}} was updated on {{date}}.\n\nBest regards, ' },
  mailIna: { on: '0', subject: 'INACTIVE | {{menu}}', message: 'Hello,\n\nYour account Family ID: {{familyid}} are now Inactive because they were not updated in a long time.\n\nPlease open your account and update them.\n\nBest regards,' }
};
// ---- Default messages: every email the system sends, in one place (Settings)
function msgs_() { try { return JSON.parse(getSite_('msgs') || '{}') || {}; } catch (e) { return {}; } }
// The approved and rejected emails, which have their own built-in wording
const MSG_EXTRA_ = () => ({ subject: DEFAULT_APPROVED_SUBJECT, message: DEFAULT_APPROVED, rejSubject: DEFAULT_REJECTED_SUBJECT, rejMessage: DEFAULT_REJECTED });
function msgsOut_() {
  const ms = msgs_(), c = Object.assign({}, MSG_EXTRA_(), statusMail_(null), ms.cert || {}), r = ms.reg || {};
  MAIL_FLAGS.forEach(k => { c[k] = (ms.cert || {})[k] === '0' ? '0' : '1'; });
  const reg = { subject: r.subject || REG_MAIL.subject, message: r.message || REG_MAIL.message, notify: r.notify === '0' ? '0' : '1' };
  Object.keys(REG_MAILS).forEach(k => {
    reg[k + 'On'] = r[k + 'On'] == null ? REG_MAILS[k].on : r[k + 'On'] === '0' ? '0' : '1';
    reg[k + 'Subject'] = r[k + 'Subject'] || REG_MAILS[k].subject; reg[k + 'Message'] = r[k + 'Message'] || REG_MAILS[k].message;
  });
  return { cert: c, reg: reg };
}
function saveMsgs(key, d) {
  guard_(key, 'set:msgs');
  d = d || {};
  const cert = {}, reg = {};
  const dflt = Object.assign({}, MSG_EXTRA_(), MAIL_DEFAULTS);
  Object.keys(dflt).forEach(k => { cert[k] = clean_(d[k] != null ? d[k] : dflt[k], /Subject$/i.test(k) ? 120 : 1500) || dflt[k]; });
  MAIL_FLAGS.forEach(k => { cert[k] = String(d[k]) === '0' ? '0' : '1'; });
  reg.subject = clean_(d.regSubject, 120) || REG_MAIL.subject; reg.message = clean_(d.regMessage, 1200) || REG_MAIL.message; reg.notify = d.regNotify ? '1' : '0';
  Object.keys(REG_MAILS).forEach(k => {
    reg[k + 'On'] = d[k + 'On'] ? '1' : '0';
    reg[k + 'Subject'] = clean_(d[k + 'Subject'], 120) || REG_MAILS[k].subject; reg[k + 'Message'] = clean_(d[k + 'Message'], 1200) || REG_MAILS[k].message;
  });
  setSite_('msgs', JSON.stringify({ cert: cert, reg: reg }));
  return getAdmin(key);
}
const REG_MAP = [
  '# Section 1 | Owners Information',
  'A3, Owner, {{owner}}, required',
  'B3, Email, {{email}}, required',
  'C3, Contact, {{contact}}, required',
  'D3, PhilSys ID, {{philsysid}}, required',
  'E3, Purok, {{purok}}, required',
  'F3, Barangay, {{barangay}}, required',
  'G3, Municipality, {{municipality}}, required',
  'H3, Age, {{age}}, required',
  '# Section 2 | Family Members',
  'I3, Member, {{member}}, required',
  'J3, Email, {{memberemail}}',
  'K3, Contact, {{membercontact}}',
  'L3, PhilSys ID, {{memberphilsysid}}, required',
  'M3, Age, {{memberage}}, required',
  '# Section 3 | Animals',
  'N3, Animal category, {{category}}, required',
  'O3, Animal name, {{animalname}}, required',
  'P3, Sex, {{animalsex}}, required, select=Male|Female',
  'Q3, Breed, {{breed}}',
  'R3, Microchip, {{microchip}}',
  'S3, Age, {{animalage}}, required',
  'T3, Identification marking, {{marking}}',
  'U3, Photo, {{animalphoto}}, photo',
  'V3, Date registered, {{dateregistered}}, hidden',
  'W3, Status, {{animalstatus}}, select=Active|Inactive',
  'X3, Last service, {{lastservice}}, hidden',
  'Y3, Family ID, {{familyid}}, hidden'].join('\n');
const REG_LOG = ['Date', 'Family ID', 'Animal ID', 'Animal', 'Service', 'Admin'];
const REG_INDEX = ['Family ID', 'Key (hashed)', 'Owner PhilSys ID', 'Member PhilSys IDs', 'Owner', 'Email', 'Municipality', 'Barangay', 'Purok', 'Registered', 'Updated', 'Data (do not edit)'];
const REG_ROLES = ['owner', 'members', 'animals'];
// Tags that show the family ID with its QR code, and the 4-digit key: placed by the admin in the map, never saved as columns
const REG_SYS = /^(familyuniqueidandqr|securitykey|qrphoto)$/;

function regCfg_(menu) {
  const r = menu.reg || {};
  const cats = (Array.isArray(r.cats) && r.cats.length ? r.cats : REG_CATS).map(c => ({ name: String(c.name || '').trim(), eg: String(c.eg || '').trim() })).filter(c => c.name);
  return { months: Math.max(1, Math.floor(Number(r.months)) || 12), services: String(r.services == null ? REG_SERVICES : r.services).split('\n').map(x => x.trim()).filter(Boolean),
    cats: cats, subject: r.subject || REG_MAIL.subject, message: r.message || REG_MAIL.message, notify: r.notify === '0' ? '0' : '1',
    mails: Object.fromEntries(Object.keys(REG_MAILS).map(k => [k, { on: r[k + 'On'] == null ? REG_MAILS[k].on : r[k + 'On'] === '0' ? '0' : '1', subject: r[k + 'Subject'] || REG_MAILS[k].subject, message: r[k + 'Message'] || REG_MAILS[k].message }])) };
}
// A tick box sends '1' when ticked and '' when not; a missing value keeps what was saved
const onOf = (v, was, dflt) => v != null ? (String(v) === '1' ? '1' : '0') : was != null ? (String(was) === '0' ? '0' : '1') : dflt;
function regClean_(d, before) {
  const old = (before || {}).reg || {};
  let cats = d.regCats != null ? d.regCats : old.cats;
  if (typeof cats === 'string') { try { cats = JSON.parse(cats); } catch (e) { cats = null; } }
  cats = (Array.isArray(cats) ? cats : REG_CATS).slice(0, 20).map(c => ({ name: clean_(c.name, 40), eg: clean_(c.eg, 80) })).filter(c => c.name);
  if (!cats.length) throw new Error('Keep at least one animal category.');
  if (cats.some((c, i) => cats.findIndex(x => x.name.toLowerCase() === c.name.toLowerCase()) !== i)) throw new Error('Two categories have the same name.');
  return { months: Math.min(120, Math.max(1, Math.floor(Number(d.regMonths != null ? d.regMonths : old.months)) || 12)), cats: cats,
    services: clean_(d.regServices != null ? d.regServices : old.services == null ? REG_SERVICES : old.services, 1200).replace(/\r/g, ''),
    subject: clean_(d.regSubject != null ? d.regSubject : old.subject || '', 120), message: clean_(d.regMessage != null ? d.regMessage : old.message || '', 1200),
    notify: onOf(d.regNotify, old.notify, '1'),
    ...Object.fromEntries([].concat(...Object.keys(REG_MAILS).map(k => [[k + 'On', onOf(d[k + 'On'], old[k + 'On'], REG_MAILS[k].on)],
      [k + 'Subject', clean_(d[k + 'Subject'] != null ? d[k + 'Subject'] : old[k + 'Subject'] || '', 120)], [k + 'Message', clean_(d[k + 'Message'] != null ? d[k + 'Message'] : old[k + 'Message'] || '', 1200)]]))) };
}
function regParse_(text) {
  const secs = [];
  let cur = null;
  String(text || '').split('\n').forEach(l => {
    l = l.trim();
    if (!l) return;
    if (l[0] === '#') {
      // "# Section 1 | Owners Information" (or "#Section1, Owners Information"): 1 is the owner, 2 the family members, 3 the animals, 4 and up more owner steps.
      // The old "# Title | owner" still works, and "# Section 4 | Title | animals" names the role.
      const sec = l.match(/^#\s*section\s*(\d+)\s*[|,]\s*(.*)$/i);
      let title, role;
      if (sec) {
        const q = sec[2].split('|').map(x => x.trim()), n = Number(sec[1]);
        title = q[0]; role = (q[1] || '').toLowerCase() || (n === 2 ? 'members' : n === 3 ? 'animals' : 'owner');
      } else { const p = l.slice(1).split('|'); title = p[0].trim(); role = (p[1] || '').trim().toLowerCase(); }
      role = role === 'member' ? 'members' : role === 'animal' ? 'animals' : role;
      cur = { title: title, role: role, lines: [] };
      secs.push(cur);
      return;
    }
    if (!cur) { cur = { title: 'Owner information', role: 'owner', lines: [] }; secs.push(cur); }
    cur.lines.push(l);
  });
  const out = {};
  secs.forEach((s, i) => {
    if (REG_ROLES.indexOf(s.role) < 0) s.role = REG_ROLES[i] || '';
    if (!s.role) throw new Error('Registration map: a section starts with a line like "# Section 1 | Owners Information" (1 owner, 2 family members, 3 animals).');
    const fields = parseMap_(s.lines.join('\n'));
    fields.forEach(f => { if (REG_SYS.test(f.tag)) { f.builtin = f.tag !== 'qrphoto'; f.sys = true; f.auto = false; } });
    // More owner sections are more steps (like Google Forms sections); their answers belong to the owner
    if (out[s.role] && s.role === 'owner') { fields.forEach(f => { f.sec = out.owner.secs.length; }); out.owner.secs.push(s.title || 'More information'); out.owner.fields.push(...fields); return; }
    if (out[s.role]) throw new Error('Registration map: two sections have the role ' + s.role + '.');
    fields.forEach(f => { f.sec = 0; });
    out[s.role] = { title: s.title || s.role, fields: fields, secs: [s.title || s.role] };
  });
  return out;
}
function regSections_(menu) {
  if (!String(menu.map || '').trim()) throw new Error('The registration form is empty. The admin adds it in the subheader settings, Map and form, with lines like: # Section 1 | Owners Information, then A3, Owner, {{owner}}, required');
  const mine = regParse_(menu.map), titles = { owner: 'Owner information', members: 'Family members', animals: 'Animals' };
  REG_ROLES.forEach(r => { if (!mine[r]) mine[r] = { title: titles[r], fields: [], secs: [titles[r]] }; });
  if (!mine.owner.fields.some(f => /philsys/.test(f.tag))) throw new Error('Registration map: the owner section needs a PhilSys ID field, like {{philsysid}}.');
  if (!mine.animals.fields.some(f => f.tag === 'category')) mine.animals.fields.unshift({ col: 'ZZ', row: 3, label: 'Animal category', tag: 'category', required: true, auto: false, readonly: false, type: 'select', options: [], hint: '', value: '', builtin: true });
  return mine;
}
const regLight_ = f => ({ tag: f.tag, label: f.label, type: f.type || '', options: f.options || [], required: !!f.required, hint: f.hint || '', value: f.value || '', hidden: !!f.auto, readonly: !!f.readonly, photo: isPic_(f), sec: f.sec || 0, sys: !!f.sys });
function regPublic_(menu) {
  let secs;
  try { secs = regSections_(menu); } catch (e) { return { error: e.message }; }
  const out = { cats: regCfg_(menu).cats, code: String(menu.code || '').slice(0, 49000) };
  REG_ROLES.forEach(r => { out[r] = { title: secs[r].title, secs: secs[r].secs || [secs[r].title], fields: secs[r].fields.map(regLight_) }; });
  return out;
}
const regYear_ = () => Number(Utilities.formatDate(new Date(), tz_(), 'yyyy'));
const regNow_ = () => Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm');
// An age goes up by 1 on every January 1
const regAge_ = (age, year) => age === '' || age == null || isNaN(Number(age)) ? '' : Math.max(0, Number(age) + Math.max(0, regYear_() - Number(year || regYear_())));
const regFid_ = v => String(v || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
const regHash_ = (fid, secret) => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, fid + '|' + secret + '|AVIMS').map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
const regPhil_ = v => String(v || '').replace(/[\s-]/g, '');
const regKey_ = k => { k = String(k || ''); if (!/^\d{4}$/.test(k)) throw new Error('The security key is 4 digits.'); return k; };
function regMenu_(menuId) {
  const menu = menus_().find(m => m.id === String(menuId));
  if (!isReg_(menu)) throw new Error('Registration not found.');
  if (!menu.sheetId) throw new Error('The registration is not set up yet: the admin must add its Google Sheet.');
  return menu;
}
function regNewId_(taken) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  for (let t = 0; t < 500; t++) {
    const a = pick(REG_WORDS), b = pick(REG_WORDS);
    if (a === b) continue;
    const id = a + '-' + b + '-' + [0, 1, 2, 3].map(() => pick(REG_LETTERS)).join('');
    if (!taken[id]) return id;
  }
  throw new Error('Could not make a Family ID. Try again.');
}

// ---- the List of Address: one Google Sheet, one tab per municipality, barangays in column A, the barangay's own Google Sheet link in column B
function regAddrBook_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('ADDR');
  if (hit) return JSON.parse(hit);
  const set = tabsSet_(), out = { m: [], b: {}, link: {} };
  if (!set.addrSheet) return out;
  let ss;
  try { ss = SpreadsheetApp.openById(set.addrSheet); } catch (e) { return out; }
  ss.getSheets().forEach(sh => {
    const muni = String(sh.getName()).trim();
    if (!muni || /^(template|instructions?|readme)$/i.test(muni)) return;
    const n = sh.getLastRow();
    const rows = n ? sh.getRange(1, 1, n, 2).getDisplayValues() : [];
    const list = [];
    rows.forEach((r, i) => {
      const b = String(r[0]).trim();
      if (!b || (i === 0 && /^barangays?$/i.test(b))) return;
      if (list.indexOf(b) < 0) list.push(b);
      const l = String(r[1] || '').trim();
      if (l) { try { out.link[muni + '|' + b] = sheetRef_(l); } catch (e) {} }
    });
    if (list.length) { out.m.push(muni); out.b[muni] = list.sort(); }
  });
  out.m.sort();
  try { cache.put('ADDR', JSON.stringify(out), 300); } catch (e) {}
  return out;
}
// Visitors get the names only; the sheet links stay on the server
function getRegAddresses() { const a = regAddrBook_(); return { m: a.m, b: a.b }; }
function regCheckAddr_(muni, brgy, purok) {
  const a = regAddrBook_();
  if (a.m.length) {
    if (a.m.indexOf(muni) < 0) throw new Error('Choose the municipality from the list.');
    if ((a.b[muni] || []).indexOf(brgy) < 0) throw new Error('Choose the barangay from the list.');
  }
  if (!/^\d{1,3}$/.test(String(purok)) || Number(purok) < 1) throw new Error('Type the purok as a number only.');
}

// ---- the Index: one row per family
function regIndex_(menu) {
  const sh = tabSheet_(menu.sheetId, menu.tab || 'Registry index', true);
  if (!sh.getLastRow()) {
    sh.getRange(1, 1, sh.getMaxRows(), REG_INDEX.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, REG_INDEX.length).setValues([REG_INDEX]);
    try { sh.getRange(1, 1, 1, REG_INDEX.length).setFontWeight('bold'); sh.setFrozenRows(1); } catch (e) {}
  } else if (String(sh.getRange(1, 1).getValue()) !== REG_INDEX[0]) throw new Error('Tab "' + (menu.tab || 'Registry index') + '" holds other data. Use another tab name for this subheader.');
  return sh;
}
function regFams_(menu) {
  const sh = regIndex_(menu), n = sh.getLastRow();
  const rows = n < 2 ? [] : sh.getRange(2, 1, n - 1, REG_INDEX.length).getDisplayValues();
  const list = rows.map((r, i) => {
    let data;
    try { data = JSON.parse(r[11]); } catch (e) { data = { o: { v: {}, ay: 0 }, m: [], a: [] }; }
    // A family past its expiry date counts as Inactive
    if (data.exp && String(data.exp) < Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')) (data.a || []).forEach(a => { if (a.st !== 'Deleted') a.st = 'Inactive'; });
    return { at: i + 2, id: r[0], hash: r[1], op: r[2], mp: r[3], muni: r[6], brgy: r[7], purok: r[8], registered: r[9], data: data };
  }).filter(f => f.id);
  return { sh: sh, list: list };
}
const regTagOf_ = (fields, re) => (fields.find(f => re.test(f.tag)) || {}).tag;
function regSave_(menu, db, fam, secs) {
  const o = fam.data.o.v, ot = (re, fb) => o[regTagOf_(secs.owner.fields, re)] || fb || '';
  const mt = regTagOf_(secs.members.fields, /philsys/);
  fam.op = regPhil_(ot(/philsys/));
  fam.mp = mt ? fam.data.m.map(m => regPhil_(m.v[mt])).filter(Boolean).join(';') : '';
  fam.muni = ot(/^municipality$/); fam.brgy = ot(/^barangay$/); fam.purok = ot(/^purok$/);
  const json = JSON.stringify(fam.data);
  if (json.length > 45000) throw new Error('This family has too many records for one cell. Remove old animals first.');
  const now = regNow_();
  const row = [fam.id, fam.hash, fam.op, fam.mp, o[regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/)] || '', o[regTagOf_(secs.owner.fields, /^email$/)] || '', fam.muni, fam.brgy, fam.purok, fam.registered || now, now, json].map(String);
  fam.registered = row[9];
  if (fam.at) db.sh.getRange(fam.at, 1, 1, row.length).setValues([row]);
  else { db.sh.getRange(db.sh.getLastRow() + 1, 1, 1, row.length).setValues([row]); fam.at = db.sh.getLastRow(); }
}

// ---- the barangay sheet: a tab per purok, copied from the tab "Template" when it is missing
function regTabOf_(menu, loc, secs, create) {
  const link = regAddrBook_().link[loc.muni + '|' + loc.brgy], shared = !link;
  const ss = SpreadsheetApp.openById(link || menu.sheetId);
  const name = shared ? loc.brgy + ' - Purok ' + loc.purok : 'Purok ' + loc.purok;
  let sh = ss.getSheetByName(name);
  if (sh || !create) return sh;
  const tpl = ss.getSheetByName('Template');
  if (tpl) { sh = tpl.copyTo(ss); sh.setName(name); return sh; }
  sh = ss.insertSheet(name);
  const fields = REG_ROLES.reduce((all, r) => all.concat(secs[r].fields.filter(f => !f.builtin)), []);
  fields.push({ col: colNum_('A') > 0 ? regFidCol_(secs).letter : 'A', label: 'Family ID', tag: 'familyid' });
  sh.getRange(1, 1).setValue(menu.title + ': ' + loc.brgy + ', ' + loc.muni + ' (Purok ' + loc.purok + ')');
  fields.forEach(f => sh.getRange(2, colNum_(f.col)).setValue(f.label));
  try { sh.getRange(2, 1, 1, 40).setFontWeight('bold'); } catch (e) {}
  return sh;
}
function regAllFields_(secs) { return REG_ROLES.reduce((all, r) => all.concat(secs[r].fields.filter(f => !f.builtin)), []); }
function regFidCol_(secs) {
  const all = regAllFields_(secs), f = all.find(x => x.tag === 'familyid');
  const width = Math.max(1, ...all.map(x => colNum_(x.col)));
  const n = f ? colNum_(f.col) : width + 1;
  return { n: n, width: Math.max(width, n), letter: String.fromCharCode(64 + n) };
}
const regDisplay_ = (menu, a, cfg) => {
  let s = a.st === 'Inactive' || a.st === 'Deleted' ? a.st : 'Active';
  if (s === 'Active' && a.upd) {
    const d = new Date(String(a.upd).slice(0, 10) + 'T12:00:00'), lim = new Date();
    lim.setMonth(lim.getMonth() - cfg.months);
    if (!isNaN(d) && d < lim) s = 'Inactive';
  }
  return s;
};
function regRowsOf_(menu, secs, fam, cfg) {
  const fc = regFidCol_(secs), o = fam.data.o, base = new Array(fc.width).fill('');
  const ageVal = (f, v, ay) => /age$/.test(f.tag) ? regAge_(v, ay) : v;
  secs.owner.fields.forEach(f => { if (!f.builtin) base[colNum_(f.col) - 1] = f.tag === 'familyid' || f.tag === 'qrphoto' ? fam.id : String(ageVal(f, o.v[f.tag], o.ay) == null ? '' : ageVal(f, o.v[f.tag], o.ay)); });
  secs.members.fields.forEach(f => { base[colNum_(f.col) - 1] = f.tag === 'familyid' ? fam.id : fam.data.m.map(m => String(ageVal(f, m.v[f.tag], m.ay) == null ? '' : ageVal(f, m.v[f.tag], m.ay))).filter(Boolean).join('; '); });
  base[fc.n - 1] = fam.id;
  const live = fam.data.a.filter(a => a.st !== 'Deleted');
  if (!live.length) return [base];
  return live.map(a => {
    const row = base.slice();
    secs.animals.fields.forEach(f => {
      if (f.builtin) return;
      const c = colNum_(f.col) - 1;
      let v = a.v[f.tag];
      if (f.tag === 'category') v = a.cat;
      else if (f.tag === 'familyid' || f.tag === 'qrphoto') v = fam.id;
      else if (/status$/.test(f.tag)) v = regDisplay_(menu, a, cfg);
      else if (/registered$/.test(f.tag)) v = String(a.reg || '').slice(0, 10);
      else if (f.tag === 'lastservice') v = a.sv || '';
      else if (isPic_(f)) v = a.photo ? 'https://drive.google.com/file/d/' + a.photo + '/view' : '';
      else if (/age$/.test(f.tag)) v = regAge_(v, a.ay);
      row[c] = v == null ? '' : String(v);
    });
    return row;
  });
}
// Replaces every row of this family in a purok tab, keeping the rows sorted by Family ID from row 3
function regWriteTab_(sh, fc, fid, rows) {
  const first = 3, last = sh.getLastRow();
  let cur = last >= first ? sh.getRange(first, 1, last - first + 1, fc.width).getDisplayValues() : [];
  cur = cur.filter(r => String(r[fc.n - 1]) !== fid && r.some(x => x !== ''));
  const all = cur.concat(rows.map(r => { const x = r.slice(); while (x.length < fc.width) x.push(''); return x; }));
  all.sort((a, b) => String(a[fc.n - 1]) < String(b[fc.n - 1]) ? -1 : String(a[fc.n - 1]) > String(b[fc.n - 1]) ? 1 : 0);
  if (last >= first) sh.getRange(first, 1, last - first + 1, fc.width).clearContent();
  if (!all.length) return;
  if (sh.getMaxRows() < first + all.length) sh.insertRowsAfter(sh.getMaxRows(), first + all.length - sh.getMaxRows());
  const rng = sh.getRange(first, 1, all.length, fc.width);
  try { rng.setNumberFormat('@'); } catch (e) {}
  rng.setValues(all);
}
function regMirror_(menu, secs, fam, from) {
  const cfg = regCfg_(menu), fc = regFidCol_(secs), ov = fam.data.o.v;
  // the address may have just changed: take it from the owner's answers, not from the saved row
  const at = re => ov[regTagOf_(secs.owner.fields, re)] || '';
  fam.muni = at(/^municipality$/) || fam.muni; fam.brgy = at(/^barangay$/) || fam.brgy; fam.purok = at(/^purok$/) || fam.purok;
  const here = { muni: fam.muni, brgy: fam.brgy, purok: fam.purok };
  if (from && (from.muni !== here.muni || from.brgy !== here.brgy || String(from.purok) !== String(here.purok))) {
    try { const old = regTabOf_(menu, from, secs, false); if (old) regWriteTab_(old, fc, fam.id, []); } catch (e) {}
  }
  if (fam.deleted || fam.data.ap) { const t = regTabOf_(menu, here, secs, false); if (t) regWriteTab_(t, fc, fam.id, []); return; }
  let sh;
  try { sh = regTabOf_(menu, here, secs, true); } catch (e) { throw new Error('Could not open the sheet of barangay ' + here.brgy + ': ' + e.message); }
  regWriteTab_(sh, fc, fam.id, regRowsOf_(menu, secs, fam, cfg));
}
function regCommit_(menu, secs, db, fam, from) {
  regMirror_(menu, secs, fam, from);
  regSave_(menu, db, fam, secs);
}

// ---- reading and checking what the visitor typed
function regVals_(fields, input, who) {
  const out = {};
  input = input || {};
  fields.forEach(f => {
    if (f.auto || f.builtin || f.sys || isPic_(f) || f.tag === 'familyid' || f.tag === 'category') return;
    let v = clean_(input[f.tag] == null ? '' : input[f.tag], 300);
    if (!v && f.value) v = f.value;
    if (!v) { if (f.required) throw new Error('Type the ' + f.label.toLowerCase() + (who ? ' of the ' + who : '') + '.'); out[f.tag] = ''; return; }
    if (f.type === 'select' && f.options.length && f.options.indexOf(v) < 0) throw new Error('Choose the ' + f.label.toLowerCase() + ' from the list.');
    if (/philsys/.test(f.tag)) { v = regPhil_(v); if (!/^\d{12,16}$/.test(v)) throw new Error('The PhilSys ID is 12 to 16 digits.'); }
    else if (/email$/.test(f.tag) && !isEmail_(v)) throw new Error('Type a valid email.');
    else if (/(contact|phone|mobile)/.test(f.tag) && !/^[+\d][\d\s-]{6,}$/.test(v)) throw new Error('Type a valid contact number.');
    else if (/age$/.test(f.tag)) { const n = Math.floor(Number(v)); if (!(n >= 0 && n <= 120)) throw new Error('Type the age as a number.'); v = String(n); }
    else if (f.tag === 'purok') { if (!/^\d{1,3}$/.test(v) || Number(v) < 1) throw new Error('Type the purok as a number only.'); v = String(Number(v)); }
    out[f.tag] = v;
  });
  return out;
}
// No PhilSys ID may be registered twice, in this family or in another
function regDup_(db, phils, exceptFid) {
  const seen = {};
  phils.filter(Boolean).forEach(p => { if (seen[p]) throw new Error('The PhilSys ID ' + p + ' is typed twice for this family.'); seen[p] = 1; });
  db.list.forEach(f => {
    if (f.id === exceptFid) return;
    phils.filter(Boolean).forEach(p => {
      if (f.op === p || f.mp.split(';').indexOf(p) >= 0) throw new Error('The PhilSys ID ' + p + ' is already registered. Use "Find my account" with this PhilSys ID and the security key.');
    });
  });
}
const regPhils_ = (secs, o, members) => [regPhil_(o[regTagOf_(secs.owner.fields, /philsys/)])].concat(members.map(m => regPhil_(m[regTagOf_(secs.members.fields, /philsys/)] || '')));
// Called before moving on: the IDs of the owner and the members are not used by another family
function checkRegIds(menuId, ownerPhil, memberPhils, fid) {
  const menu = regMenu_(menuId), db = regFams_(menu);
  const p = [regPhil_(ownerPhil)].concat((memberPhils || []).map(regPhil_)).filter(Boolean);
  p.forEach(x => { if (!/^\d{12,16}$/.test(x)) throw new Error('The PhilSys ID is 12 to 16 digits.'); });
  regDup_(db, p, regFid_(fid));
  return true;
}
function regNewFamilyId(menuId) {
  const menu = regMenu_(menuId), taken = {};
  regFams_(menu).list.forEach(f => taken[f.id] = 1);
  return regNewId_(taken);
}

// ---- what comes back to the visitor
const regMemOut_ = m => ({ id: m.id, vals: m.v });
function regAniOut_(a, cfg, menu) { return { id: a.id, cat: a.cat, vals: a.v, photo: a.photo || '', registered: a.reg, updated: a.upd, status: regDisplay_(menu, a, cfg), set: a.st || 'Active', served: a.sv || '', servedBy: a.sb || '' }; }
function regPack_(menu, secs, fam) {
  const cfg = regCfg_(menu), o = fam.data.o, v = {};
  secs.owner.fields.forEach(f => { v[f.tag] = /age$/.test(f.tag) ? String(regAge_(o.v[f.tag], o.ay)) : o.v[f.tag]; });
  const ageFix = (fields, m) => { const x = Object.assign({}, m.v); fields.forEach(f => { if (/age$/.test(f.tag) && x[f.tag] != null) x[f.tag] = String(regAge_(x[f.tag], m.ay)); }); return x; };
  return { id: fam.id, status: fam.data.ap || 'Active', expires: fam.data.exp || '', lastBy: fam.data.lb || null, owner: v,
    members: fam.data.m.map(m => ({ id: m.id, vals: ageFix(secs.members.fields, m) })),
    animals: fam.data.a.filter(a => a.st !== 'Deleted').map(a => { const r = regAniOut_(a, cfg, menu); r.vals = ageFix(secs.animals.fields, a); return r; }), cats: cfg.cats };
}
// An admin who manages this subheader edits a family with the admin marker instead of the family's key
const REG_ADM_ = '\u0001adm:';
function regAuth_(menu, db, fid, secret) {
  const f = regFid_(fid), fam = db.list.find(x => x.id === f);
  if (String(secret || '').indexOf(REG_ADM_) === 0) {
    allowKid_(String(secret).slice(REG_ADM_.length), menu.id);
    if (!fam) throw new Error('Family not found.');
    return fam;
  }
  if (!fam || fam.hash !== regHash_(f, String(secret || ''))) { Utilities.sleep(500); throw new Error('Wrong Family ID or security key.'); }
  return fam;
}
// Admin: open a family for editing without its security key
function regAdminOpen(key, menuId, fid) { return getRegFamily(menuId, fid, REG_ADM_ + key); }
function getRegFamily(menuId, fid, secret) {
  const menu = regMenu_(menuId), db = regFams_(menu);
  return regPack_(menu, regSections_(menu), regAuth_(menu, db, fid, secret));
}
// Visitors: look for a family by Family ID or PhilSys ID. Only a short, partly hidden summary comes back
function findRegFamily(menuId, q) {
  const menu = regMenu_(menuId), db = regFams_(menu), f = regFid_(q), p = regPhil_(q);
  const fam = db.list.find(x => x.id === f) || (/^\d{12,16}$/.test(p) ? db.list.find(x => x.op === p || x.mp.split(';').indexOf(p) >= 0) : null);
  if (!fam) return [];
  const secs = regSections_(menu), name = fam.data.o.v[regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/)] || '';
  const mask = s => String(s).split(' ').map(w => w.charAt(0) + '*'.repeat(Math.max(0, Math.min(w.length - 1, 6)))).join(' ');
  return [{ id: fam.id, owner: mask(name), brgy: fam.brgy, muni: fam.muni, animals: fam.data.a.filter(a => a.st !== 'Deleted').length }];
}
const regPending_ = menu => menu.delivery !== 'instant' || menu.payment === '1' || (menu.adminFill || []).length > 0;
const regPlus_ = days => { const d = new Date(); d.setDate(d.getDate() + days); return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); };
function regRegister(menuId, d) {
  const menu = regMenu_(menuId), secs = regSections_(menu);
  d = d || {};
  const key = regKey_(d.key), o = regVals_(secs.owner.fields, d.owner, 'owner');
  const members = (d.members || []).slice(0, 12).map(m => regVals_(secs.members.fields, m, 'family member'));
  regCheckAddr_(o.municipality, o.barangay, o.purok);
  // Seconds before the same visitor can send again
  const wk = 'REGW_' + menu.id + '_' + regPhil_(o[regTagOf_(secs.owner.fields, /philsys/)]), wcache = CacheService.getScriptCache();
  if (Number(menu.waitSec) > 0 && wcache.get(wk)) throw new Error('Please wait ' + menu.waitSec + ' seconds before sending again.');
  let fam;
  locked_(() => {
    const db = regFams_(menu), taken = {};
    db.list.forEach(f => taken[f.id] = 1);
    regDup_(db, regPhils_(secs, o, members), '');
    let fid = regFid_(d.familyId);
    if (!/^[a-z]{3,6}-[a-z]{3,6}-[a-z]{4}$/.test(fid) || taken[fid] || /[ilo]/.test(fid.slice(-4))) fid = regNewId_(taken);
    fam = { at: 0, id: fid, hash: regHash_(fid, key), data: { o: { v: o, ay: regYear_() }, m: members.map((v, i) => ({ id: 'M' + Date.now().toString(36) + i, v: v, ay: regYear_() })), a: [] } };
    fam.muni = o.municipality; fam.brgy = o.barangay; fam.purok = o.purok;
    // Approval or payment needed: the family waits in Pending. Otherwise it is Active at once.
    if (regPending_(menu)) fam.data.ap = 'Pending';
    else if (Number(menu.validDays) > 0) fam.data.exp = regPlus_(Number(menu.validDays));
    regCommit_(menu, secs, db, fam, null);
  });
  if (Number(menu.waitSec) > 0) { try { wcache.put(wk, '1', Math.min(21600, Math.max(1, Number(menu.waitSec)))); } catch (e) {} }
  if (!fam.data.ap) regMail_(menu, secs, fam, 'mailReg');
  regSweep_(menu);
  return regPack_(menu, secs, fam);
}
// One of the owner's emails (registered, updated, inactive) when it is turned on
function regMail_(menu, secs, fam, kind, vals) {
  try {
    const cfg = regCfg_(menu), m = cfg.mails[kind], o = fam.data.o.v, to = o[regTagOf_(secs.owner.fields, /^email$/)];
    if (!m || m.on === '0' || !to) return;
    send_(to, m.subject, m.message, Object.assign({ menu: menu.title, familyid: fam.id, owner: o[regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/)] || '', date: Utilities.formatDate(new Date(), tz_(), 'MMMM d, yyyy'), email: to, months: cfg.months, change: '', animals: '', service: '', admin: '' }, vals || {}));
  } catch (e) {}
}
// Once a day (when the registration is used): owners are told which animals became Inactive
function regSweep_(menu) {
  try {
    const cfg = regCfg_(menu);
    if (cfg.mails.mailIna.on === '0') return;
    const p = props_(), k = 'REGSW_' + menu.id, today = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
    if (p.getProperty(k) === today) return;
    p.setProperty(k, today);
    const secs = regSections_(menu), nt = regTagOf_(secs.animals.fields, /name$/);
    locked_(() => {
      const db = regFams_(menu);
      db.list.forEach(fam => {
        const due = fam.data.a.filter(a => a.st !== 'Deleted' && !a.nt && regDisplay_(menu, a, cfg) === 'Inactive');
        if (!due.length) return;
        regMail_(menu, secs, fam, 'mailIna', { animals: due.map(a => a.v[nt] || a.cat).join(', ') });
        due.forEach(a => { a.nt = 1; });
        regSave_(menu, db, fam, secs);
      });
    });
  } catch (e) {}
}
function regEdit_(menuId, fid, secret, fn, change) {
  const menu = regMenu_(menuId), secs = regSections_(menu);
  let fam;
  locked_(() => {
    const db = regFams_(menu);
    fam = regAuth_(menu, db, fid, secret);
    const from = { muni: fam.muni, brgy: fam.brgy, purok: fam.purok };
    fn(menu, secs, db, fam);
    // For security the last admin who saved a family's information is recorded with the date
    if (String(secret || '').indexOf(REG_ADM_) === 0) fam.data.lb = { n: allowKid_(String(secret).slice(REG_ADM_.length), menu.id).name, at: regNow_() };
    regCommit_(menu, secs, db, fam, from);
  });
  if (change) regMail_(regMenu_(menuId), regSections_(regMenu_(menuId)), fam, 'mailUpd', { change: change });
  return fam;
}
function regSaveOwner(menuId, fid, secret, owner) {
  const fam = regEdit_(menuId, fid, secret, (menu, secs, db, fam) => {
    const o = regVals_(secs.owner.fields, owner, 'owner');
    regCheckAddr_(o.municipality, o.barangay, o.purok);
    regDup_(db, regPhils_(secs, o, fam.data.m.map(m => m.v)), fam.id);
    fam.data.o = { v: o, ay: regYear_() };
  }, 'Owner information');
  return getRegFamily(menuId, fid, secret);
}
function regSaveMember(menuId, fid, secret, d) {
  regEdit_(menuId, fid, secret, (menu, secs, db, fam) => {
    const v = regVals_(secs.members.fields, d.vals, 'family member');
    if (d.id && !fam.data.m.some(m => m.id === d.id)) throw new Error('Member not found.');
    if (!d.id && fam.data.m.length >= 12) throw new Error('A family can have up to 12 members.');
    const others = fam.data.m.filter(m => m.id !== d.id).map(m => m.v);
    regDup_(db, regPhils_(secs, fam.data.o.v, others.concat([v])), fam.id);
    if (d.id) fam.data.m = fam.data.m.map(m => m.id === d.id ? { id: m.id, v: v, ay: regYear_() } : m);
    else fam.data.m.push({ id: 'M' + Date.now().toString(36) + fam.data.m.length, v: v, ay: regYear_() });
  }, d.id ? 'Family member edited' : 'Family member added');
  return getRegFamily(menuId, fid, secret);
}
function regDeleteMember(menuId, fid, secret, memberId) {
  regEdit_(menuId, fid, secret, (menu, secs, db, fam) => {
    if (!fam.data.m.some(m => m.id === memberId)) throw new Error('Member not found.');
    fam.data.m = fam.data.m.filter(m => m.id !== memberId);
  }, 'Family member removed');
  return getRegFamily(menuId, fid, secret);
}
function regChangeKey(menuId, fid, secret, newKey) {
  const menu = regMenu_(menuId), secs = regSections_(menu);
  const k = regKey_(newKey);
  locked_(() => {
    const db = regFams_(menu), fam = regAuth_(menu, db, fid, secret);
    fam.hash = regHash_(fam.id, k);
    regSave_(menu, db, fam, secs);
  });
  return getRegFamily(menuId, fid, String(secret || '').indexOf(REG_ADM_) === 0 ? secret : k);
}
function regPhoto_(menu, fid, aid, data, oldId) {
  const m = String(data || '').match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+\/=]+)$/);
  if (!m) throw new Error('The photo must be a JPEG or PNG picture.');
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], fid + '-' + aid + (m[1] === 'png' ? '.png' : '.jpg'));
  if (blob.getBytes().length > 2500000) throw new Error('The photo is too large.');
  const folder = menu.photoFolderId || menu.folderId;
  if (!folder) throw new Error('The registration has no Drive folder for photos yet.');
  const file = DriveApp.getFolderById(folder).createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  if (oldId) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (e) {} }
  return file.getId();
}
function regSaveAnimal(menuId, fid, secret, d) {
  regEdit_(menuId, fid, secret, (menu, secs, db, fam) => {
    const cfg = regCfg_(menu), cat = String(d.cat || '');
    if (!cfg.cats.some(c => c.name === cat)) throw new Error('Choose the animal category.');
    const v = regVals_(secs.animals.fields, d.vals, 'animal'), now = regNow_();
    const old = d.id ? fam.data.a.find(a => a.id === d.id) : null;
    if (d.id && !old) throw new Error('Animal not found.');
    const aid = old ? old.id : 'A' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    let photo = old ? old.photo : '';
    if (d.photo) photo = regPhoto_(menu, fam.id, aid, d.photo, photo);
    const stTag = regTagOf_(secs.animals.fields, /status$/);
    const rec = { id: aid, cat: cat, v: v, ay: regYear_(), photo: photo, reg: old ? old.reg : now, upd: now, st: stTag && v[stTag] === 'Inactive' ? 'Inactive' : 'Active', sv: old ? old.sv : '' };
    if (old) fam.data.a = fam.data.a.map(a => a.id === aid ? rec : a); else fam.data.a.push(rec);
  }, d.id ? 'Animal edited: ' + (d.cat || '') : 'Animal added: ' + (d.cat || ''));
  return getRegFamily(menuId, fid, secret);
}
function regDeleteAnimal(menuId, fid, secret, animalId) {
  regEdit_(menuId, fid, secret, (menu, secs, db, fam) => {
    const a = fam.data.a.find(x => x.id === animalId);
    if (!a) throw new Error('Animal not found.');
    if (a.photo) { try { DriveApp.getFileById(a.photo).setTrashed(true); } catch (e) {} }
    a.photo = ''; a.st = 'Deleted'; a.upd = regNow_();
  }, 'Animal removed');
  return getRegFamily(menuId, fid, secret);
}

// ---- admins: find the family by QR text, Family ID or PhilSys ID, tick the animals served, choose the service
function regFind_(db, q) {
  const f = regFid_(q), p = regPhil_(q);
  return db.list.find(x => x.id === f) || (/^\d{12,16}$/.test(p) ? db.list.find(x => x.op === p || x.mp.split(';').indexOf(p) >= 0) : null);
}
function getRegAdmin(key, menuId, q) {
  allowKid_(key, menuId);
  const menu = regMenu_(menuId), secs = regSections_(menu), fam = regFind_(regFams_(menu), q), cfg = regCfg_(menu);
  if (!fam) throw new Error('No family found for that Family ID or PhilSys ID.');
  const pack = regPack_(menu, secs, fam), mt = regTagOf_(secs.members.fields, /^(member|membername|name)$/) || (secs.members.fields[0] || {}).tag;
  const ot = regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/);
  return { familyId: fam.id, lastBy: fam.data.lb || null, owner: fam.data.o.v[ot] || '', memberNames: fam.data.m.map(m => m.v[mt]).filter(Boolean), status: fam.data.ap || 'Active', members: [fam.data.o.v[ot]].concat(fam.data.m.map(m => m.v[mt])).filter(Boolean), cats: cfg.cats, services: cfg.services, fields: secs.animals.fields.filter(f => !f.auto && !f.builtin && f.tag !== 'category' && !isPic_(f)).map(regLight_), animals: pack.animals };
}
function regServe(key, menuId, famId, animalIds, service) {
  const me = allowKid_(key, menuId), menu = regMenu_(menuId), cfg = regCfg_(menu);
  if (cfg.services.indexOf(service) < 0) throw new Error('Choose the service.');
  const ids = (animalIds || []).map(String);
  if (!ids.length) throw new Error('Tick the animals that were served.');
  const served = [], secs = regSections_(menu);
  let fam;
  locked_(() => {
    const db = regFams_(menu);
    fam = db.list.find(f => f.id === regFid_(famId));
    if (!fam) throw new Error('Family not found.');
    if (fam.data.ap) throw new Error('This family is ' + fam.data.ap + ', so no service can be recorded.');
    const now = regNow_(), nameTag = regTagOf_(secs.animals.fields, /name$/);
    fam.data.a.forEach(a => {
      if (ids.indexOf(a.id) < 0 || a.st === 'Deleted') return;
      a.upd = now; a.sv = now.slice(0, 10) + ' ' + service; a.sb = me.name; if (a.st === 'Inactive') a.st = 'Active';
      served.push(a.v[nameTag] || a.id);
    });
    if (!served.length) throw new Error('None of the ticked animals were found.');
    const log = tabSheet_(menu.sheetId, (menu.tab ? menu.tab + ' - ' : '') + 'Service log', true);
    if (!log.getLastRow()) log.getRange(1, 1, 1, REG_LOG.length).setValues([REG_LOG]);
    served.forEach((n, i) => log.getRange(log.getLastRow() + 1, 1, 1, REG_LOG.length).setValues([[now, fam.id, '', n, service, me.name]]));
    fam.data.lb = { n: me.name, at: now };
    regCommit_(menu, secs, db, fam, { muni: fam.muni, brgy: fam.brgy, purok: fam.purok });
  });
  const email = fam.data.o.v[regTagOf_(secs.owner.fields, /^email$/)];
  if (cfg.notify !== '0' && email) {
    try { send_(email, cfg.subject, cfg.message, { menu: menu.title, admin: me.name, familyid: fam.id, owner: fam.data.o.v[regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/)] || '', animals: served.join(', '), service: service, date: Utilities.formatDate(new Date(), tz_(), 'MMMM d, yyyy'), email: email }); } catch (e) {}
  }
  return getRegAdmin(key, menuId, fam.id);
}
function listRegAnimals(key, menuId, status) {
  const me = allowKid_(key, menuId);
  if (!kidOk_(me, menuById_(menuId) || {}, ['Active', 'Inactive', 'Deleted'].indexOf(status) >= 0 ? status : 'Active')) throw new Error('Your admin account does not include this list of the subheader.');
  regSweep_(regMenu_(menuId));
  const menu = regMenu_(menuId), secs = regSections_(menu), cfg = regCfg_(menu), db = regFams_(menu);
  const want = ['Active', 'Inactive', 'Deleted'].indexOf(status) >= 0 ? status : 'Active';
  const on = regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/), nt = regTagOf_(secs.animals.fields, /name$/), bt = regTagOf_(secs.animals.fields, /^breed$/), st = regTagOf_(secs.animals.fields, /sex$/), at = regTagOf_(secs.animals.fields, /age$/);
  const out = [];
  db.list.forEach(f => f.data.a.forEach(a => {
    if (out.length < 2000 && regDisplay_(menu, a, cfg) === want) out.push({ fid: f.id, owner: f.data.o.v[on] || '', brgy: f.brgy, muni: f.muni, purok: f.purok, cat: a.cat, name: a.v[nt] || '', sex: a.v[st] || '', breed: a.v[bt] || '', age: at ? regAge_(a.v[at], a.ay) : '', updated: a.upd, served: a.sv || '' });
  }));
  return out;
}
// Pending, Rejected and Cancelled lists of the registry: one row per family
function listRegFamilies(key, menuId, status) {
  const me = allowKid_(key, menuId);
  if (['Pending', 'Rejected', 'Cancelled'].indexOf(status) < 0) throw new Error('Choose a list.');
  if (!kidOk_(me, menuById_(menuId) || {}, status)) throw new Error('Your admin account does not include this list of the subheader.');
  const menu = regMenu_(menuId), secs = regSections_(menu), db = regFams_(menu);
  const on = regTagOf_(secs.owner.fields, /^(owner|name|ownername)$/), et = regTagOf_(secs.owner.fields, /^email$/);
  const need = secs.owner.fields.filter(f => (menu.adminFill || []).indexOf(f.tag) >= 0).map(f => ({ tag: f.tag, label: f.label, value: f.value || '', hint: f.hint || '' }));
  const rows = db.list.filter(f => f.data.ap === status).slice(0, 2000).map(f => ({ fid: f.id, owner: f.data.o.v[on] || '', email: f.data.o.v[et] || '', brgy: f.brgy, muni: f.muni, purok: f.purok,
    animals: f.data.a.filter(a => a.st !== 'Deleted').length, registered: f.registered, orNo: f.data.or || '', by: f.data.by || '' }));
  return { rows: rows, need: need, pay: menu.payment === '1' };
}
// Admin: approve or reject a waiting family, or cancel a registered one
function regDecide(key, menuId, fid, action, orNo, filled) {
  const me = allowKid_(key, menuId);
  if (['approve', 'reject', 'cancel'].indexOf(action) < 0) throw new Error('Choose approve, reject or cancel.');
  if (!kidOk_(me, menuById_(menuId) || {}, action === 'cancel' ? 'Cancelled' : 'Pending')) throw new Error('Your admin account does not include this list of the subheader.');
  const menu = regMenu_(menuId), secs = regSections_(menu);
  let fam, was;
  locked_(() => {
    const db = regFams_(menu);
    fam = db.list.find(x => x.id === regFid_(fid));
    if (!fam) throw new Error('Family not found.');
    was = fam.data.ap || '';
    const from = { muni: fam.muni, brgy: fam.brgy, purok: fam.purok };
    if (action === 'approve') {
      if (was !== 'Pending') throw new Error('This family is not waiting for approval.');
      if (menu.payment === '1' && !clean_(orNo, 40)) throw new Error('Type the O.R. number first.');
      const o = fam.data.o.v;
      secs.owner.fields.filter(f => (menu.adminFill || []).indexOf(f.tag) >= 0).forEach(f => {
        const v = clean_((filled || {})[f.tag], 300);
        if (!v) throw new Error('Fill in ' + f.label + ' before approving.');
        o[f.tag] = v;
      });
      delete fam.data.ap;
      if (menu.payment === '1') fam.data.or = clean_(orNo, 40);
      if (Number(menu.validDays) > 0) fam.data.exp = regPlus_(Number(menu.validDays));
    } else if (action === 'reject') {
      if (was !== 'Pending') throw new Error('This family is not waiting for approval.');
      fam.data.ap = 'Rejected';
    } else {
      if (was === 'Cancelled') throw new Error('Already cancelled.');
      fam.data.ap = 'Cancelled';
    }
    fam.data.by = me.name;
    regCommit_(menu, secs, db, fam, from);
  });
  if (action === 'approve') regMail_(menu, secs, fam, 'mailReg');
  return { ok: true, status: fam.data.ap || 'Active' };
}
function resetRegistry_(menu) {
  if (!isReg_(menu) || !menu.sheetId) return;
  try {
    const secs = regSections_(menu), db = regFams_(menu), fc = regFidCol_(secs), done = {};
    db.list.forEach(f => {
      f.data.a.forEach(a => { if (a.photo) { try { DriveApp.getFileById(a.photo).setTrashed(true); } catch (e) {} } });
      try { const t = regTabOf_(menu, f, secs, false); if (t && !done[f.muni + f.brgy + f.purok]) { done[f.muni + f.brgy + f.purok] = 1; if (t.getLastRow() >= 3) t.getRange(3, 1, t.getLastRow() - 2, fc.width).clearContent(); } } catch (e) {}
    });
    if (db.sh.getLastRow() > 1) db.sh.deleteRows(2, db.sh.getLastRow() - 1);
    const log = tabSheet_(menu.sheetId, (menu.tab ? menu.tab + ' - ' : '') + 'Service log', false);
    if (log && log.getLastRow() > 1) log.deleteRows(2, log.getLastRow() - 1);
  } catch (e) {}
}

// ---- Export / import of the whole settings ----
// The main key is never exported. Records, files and counters are not settings and stay out.
const XPARTS = {
  structure: k => /^(NAV|NAV_TOP|NAV_NAMES|MENU_\d+|MENU_ORDER|TOOL_MENUS|DBLIST|DB_\d+|KINDS|ICONS)$/.test(k),
  site: k => (/^SITE_/.test(k) && !/^SITE_(tabs|works)(_|$)/.test(k)) || ['SEARCH', 'TAGS', 'TAG_SET', 'STATUS_MAIL'].indexOf(k) >= 0,
  sheets: k => /^SITE_(tabs|works)(_|$)/.test(k) || ['ORG_SHEET', 'TAGS_SHEET'].indexOf(k) >= 0,
  short: k => /^SHORT_/.test(k) || k === 'TINYURL_TOKEN',
  admins: k => ['ADMINS', 'MAIN_NAME', 'MAIN_EMAIL', 'ADMIN_EMAILS'].indexOf(k) >= 0,
  verify: () => false
};
const XNAMES = Object.keys(XPARTS).concat('adminkeys');
function exportSettings(key, parts) {
  checkKey_(key);
  const want = (parts || []).filter(p => XNAMES.indexOf(p) >= 0);
  if (!want.length) throw new Error('Tick at least one part to export.');
  const all = props_().getProperties(), out = { app: 'AVIMS-settings', version: 1, made: nowText_(), parts: {} };
  want.forEach(p => {
    if (p === 'adminkeys') return;
    const part = out.parts[p] = { props: {} };
    Object.keys(all).filter(k => XPARTS[p](k)).forEach(k => { part.props[k] = all[k]; });
    if (p === 'admins') {
      const list = (() => { try { return JSON.parse(all.ADMINS || '[]'); } catch (e) { return []; } })();
      part.props.ADMINS = JSON.stringify(list.map(a => want.indexOf('adminkeys') >= 0 ? a : Object.assign({}, a, { key: '' })));
      part.keys = want.indexOf('adminkeys') >= 0;
    }
    if (p === 'structure') {
      part.forms = rows_('Forms').filter(r => String(r[0]) !== 'VERIFY').map(r => [String(r[0]), String(r[1])]);
      part.tools = tools_();
    }
    if (p === 'verify') part.forms = rows_('Forms').filter(r => String(r[0]) === 'VERIFY').map(r => [String(r[0]), String(r[1])]);
  });
  return JSON.stringify(out);
}
function importSettings(key, text, parts) {
  checkKey_(key);
  let file;
  try { file = JSON.parse(text); } catch (e) { throw new Error('That is not a settings file.'); }
  if (!file || file.app !== 'AVIMS-settings' || !file.parts) throw new Error('That is not an AVIMS settings file.');
  const want = (parts || []).filter(p => file.parts[p]);
  if (!want.length) throw new Error('Nothing to import. Tick a part that is in the file.');
  const p = props_(), newKeys = [], done = [];
  locked_(() => {
    want.forEach(name => {
      const part = file.parts[name], cur = p.getProperties();
      if (XPARTS[name]) Object.keys(cur).filter(k => XPARTS[name](k)).forEach(k => p.deleteProperty(k));
      Object.keys(part.props || {}).forEach(k => {
        if (!XPARTS[name](k) || k === 'MAIN_KEY' || k === 'ADMIN_KEY') return;
        p.setProperty(k, String(part.props[k]));
      });
      if (name === 'admins') {
        const list = (() => { try { return JSON.parse(p.getProperty('ADMINS') || '[]'); } catch (e) { return []; } })();
        const used = {};
        list.forEach(a => { if (a.key) used[a.key] = 1; });
        list.forEach(a => {
          if (a.key && a.key !== mainKey_()) return;
          let k;
          do { k = Utilities.getUuid().replace(/-/g, '').slice(0, 10); } while (used[k]);
          used[k] = 1; a.key = k; newKeys.push({ name: a.name, key: k });
        });
        p.setProperty('ADMINS', JSON.stringify(list));
        admCache_ = null;
        const link = adminLink_();
        if (link) { CacheService.getScriptCache().put('ADM_SYNC', '1', 60); try { writeAdmins_(tabSheet_(link.sheet, link.tab, true), list); } catch (e) {} }
      }
      if (name === 'structure' || name === 'verify') {
        const ss = book_(), sh = ss.getSheetByName('Forms') || ss.insertSheet('Forms');
        const keepVerify = name === 'structure';
        const keep = rows_('Forms').filter(r => (String(r[0]) === 'VERIFY') === keepVerify).map(r => [String(r[0]), String(r[1])]);
        const rows = [['Menu ID', 'Form code']].concat(keep, (part.forms || []).map(r => [String(r[0]), String(r[1])]));
        sh.clearContents();
        if (sh.getMaxColumns() < 2) sh.insertColumnsAfter(sh.getMaxColumns(), 2 - sh.getMaxColumns());
        sh.getRange(1, 1, rows.length, 2).setValues(rows);
      }
      if (name === 'structure') {
        writeTools_((part.tools || []).filter(t => t && t.id).map(t => ({ id: String(t.id), title: t.title || '', icon: t.icon || '', type: t.type === 'html' ? 'html' : 'cards', json: t.json || '{}' })));
      }
      done.push(name);
    });
    liveCache_ = {};
    CacheService.getScriptCache().remove('ADM_SYNC');
  });
  const out = getAdmin(key);
  out.imported = done; out.newKeys = newKeys;
  return out;
}

// Reset: the collected data of one subheader is removed (requests, sheet rows, files, saved works, counters). Its settings stay.
function resetMenu(key, id, word) {
  checkKey_(key);
  if (String(word || '').trim().toUpperCase() !== 'RESET') throw new Error('Type RESET to confirm.');
  const menu = menus_().find(m => m.id === String(id));
  if (!menu) throw new Error('Subheader not found.');
  locked_(() => {
    const rs = book_().getSheetByName('Requests');
    const all = rs.getLastRow() > 1 ? rs.getRange(2, 1, rs.getLastRow() - 1, REQUEST_HEAD.length).getValues() : [];
    for (let i = all.length - 1; i >= 0; i--) {
      if (String(all[i][2]) !== String(id)) continue;
      const info = parse_(all[i][9]);
      if (info.file) { try { DriveApp.getFileById(info.file).setTrashed(true); } catch (e) {} }
      rs.deleteRow(i + 2);
    }
    // The rows this subheader wrote to its own Google Sheet tab (the heading rows stay)
    if (menu.sheetId) {
      try {
        const map = parseMap_(menu.map), sh = sheet_(menu);
        if (map.length) {
          const first = map[0].row, last = sh.getLastRow();
          if (last >= first) {
            sh.getRange(first, 1, last - first + 1, Math.max(1, sh.getLastColumn())).clearContent();
            if (last > first && sh.getMaxRows() > last - first + 1) { try { sh.deleteRows(first + 1, last - first); } catch (e) {} }
          }
        }
      } catch (e) {}
    }
    // Letter drafts
    try {
      const ds = draftsSheet_(), dr = draftRows_();
      for (let i = dr.length - 1; i >= 0; i--) if (String(dr[i][3]) === String(id)) {
        try { DriveApp.getFileById(dr[i][0]).setTrashed(true); } catch (e) {}
        ds.deleteRow(i + 2);
      }
    } catch (e) {}
    // Saved works of web interface cards
    const tool = tools_().find(t => t.id === compId_(id));
    if (tool) (toolInfo_(tool).cards || []).forEach(c => {
      try {
        const sh = workSheet_(c, false);
        if (sh) {
          workRows_(sh).forEach(r => filesOf_(r).forEach(f => { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) {} }));
          if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
          recount_(tool.id, c, sh);
        }
      } catch (e) {}
    });
    // Number counters back to 0
    const p = props_(), all2 = p.getProperties();
    Object.keys(all2).forEach(k => { if (k.indexOf('CN_' + id + '_') === 0) p.deleteProperty(k); });
    resetRegistry_(menu);
    liveCache_ = {};
  });
  return getAdmin(key);
}
// The site wording moves from the old BON name to AVIMS once, unless the admin already changed it
// The first Animal Registration subheaders (type 'registry') become ordinary forms in the Registration group
function migrate20_() {
  const p = props_();
  if (p.getProperty('V20')) return;
  p.setProperty('V20', '1');
  menus_().forEach(m => {
    if (m.type !== 'registry') return;
    m.type = 'form'; m.kind = 'Registration'; m.map = '';
    p.setProperty('MENU_' + m.id, JSON.stringify(m));
  });
}
function migrate17_() {
  const p = props_();
  if (p.getProperty('V17')) return;
  p.setProperty('V17', '1');
  const NAME = 'Aurora Veterinary Information Management System';
  const fix = (k, change) => { const v = getSite_(k); if (!v) return; const o = JSON.parse(v); if (change(o)) setSite_(k, JSON.stringify(o)); };
  fix('header', o => { let c = false; if (!o.brand || o.brand === 'BON') { o.brand = 'AVIMS'; c = true; } if (!o.tagline || /banawag/i.test(o.tagline)) { o.tagline = NAME; c = true; } return c; });
  fix('home', o => { let c = false; if (!o.welcome || /^welcome to our website$/i.test(o.welcome)) { o.welcome = 'Welcome to AVIMS'; c = true; } if (!o.title || /banawag/i.test(o.title)) { o.title = NAME; c = true; } if (!o.description) { o.description = 'Your partner in animal care'; c = true; } return c; });
  fix('footer', o => { if (o.brand === 'BON') { o.brand = 'AVIMS'; return true; } return false; });
  try { migrate16_(); } catch (e) {}
  // Tools and Dashboard stop being built-in headers: their pages move into ordinary headers of the same name
  const toolIds = toolMenus_();
  const newHead = (name, icon) => { const list = nav_(), id = String(Date.now() + list.length); list.push({ t: 'h', id: id, name: name, visitor: '1', icon: icon, who: 'all' }); setNav_(list); return id; };
  if (toolIds.length) {
    const hid = newHead('Tools', '🧰'), list = nav_();
    toolIds.forEach(id => list.push({ t: 'm', id: id }));
    setNav_(list);
    p.setProperty('TOOL_MENUS', '[]');
  }
  const dashes = dashAll_().filter(d => menus_().some(m => m.id === d.menuId));
  const moved = [];
  if (dashes.length) {
    const hid = newHead('Dashboard', '📊');
    dashes.forEach(d => {
      try {
        const title = menuTitle_(d.menuId);
        const hasPub = d.cards.some(c => c.pub);
        saveMenu(mainKey_(), { id: '', at: hid, type: 'dash', kind: 'Other', delivery: 'approval', map: '', waitSec: '0', title: title, visitor: hasPub ? '1' : '0' });
        const made = menus_().filter(m => m.title === title && typeOf_(m) === 'dash').pop();
        if (!made) return;
        const cfg = Object.assign({}, d, { id: made.id, menuId: made.id });
        p.setProperty('DB_' + made.id, JSON.stringify(cfg));
        p.setProperty('DBLIST', JSON.stringify(dashList_().filter(x => x !== d.id).concat(made.id)));
        p.deleteProperty('DB_' + d.id);
        moved.push([d.id, d.menuId, made.id]);
      } catch (e) {}
    });
    // Admins who had a dashboard page now manage its new subheader
    const all = admins_();
    if (all.length) {
      all.forEach(a => moved.forEach(([oldId, , newId]) => {
        if ((a.pages || []).indexOf('dash:' + oldId) >= 0 || (a.pages || []).indexOf('dash') >= 0) a.menus = (a.menus || []).concat(newId);
      }));
      p.setProperty('ADMINS', JSON.stringify(all));
    }
  }
}

function migrate16_() {
  const p = props_();
  if (p.getProperty('V16')) return;
  p.setProperty('V16', '1');
  menus_().filter(m => m.writer).forEach(m => dropMenu_(m.id));
  const convert = [], keep = [];
  tools_().forEach(t => {
    const i = toolInfo_(t);
    if (i.menuId) { keep.push(t); return; }
    if (t.type === 'html') convert.push({ type: 'web', title: t.title, icon: t.icon, description: i.description, html: i.html });
    else (i.cards || []).forEach(c => convert.push({
      type: { link: 'view', out: 'link', text: 'popup', html: 'web' }[c.type] || 'view', title: c.title, icon: c.icon || t.icon, description: c.text, url: c.url, content: c.content,
      html: c.html, css: c.css, js: c.js, upFolder: c.folder, saveWorks: c.save }));
  });
  locked_(() => writeTools_(keep));
  convert.forEach(c => { try { saveMenu(mainKey_(), Object.assign({ id: '', at: 'tools', kind: 'Other', delivery: 'approval', map: '', waitSec: '0' }, c)); } catch (e) {} });
}
function dropMenu_(id) {
  {
    admins_().length && props_().setProperty('ADMINS', JSON.stringify(admins_().map(a => Object.assign(a, { menus: a.menus.filter(x => x !== String(id)) }))));
    props_().deleteProperty('MENU_' + id);
    props_().setProperty('TOOL_MENUS', JSON.stringify(toolMenus_().filter(x => x !== String(id))));
    const row = findRow_('Forms', id);
    if (row > 1) book_().getSheetByName('Forms').deleteRow(row);
    if (tools_().some(t => t.id === compId_(id))) locked_(() => writeTools_(tools_().filter(t => t.id !== compId_(id))));
    dropDash_(id);
  }
}

// ---- Signatories ----

const DEFAULT_SIGMAP = 'Signatory, {{signatory}}\nSignatory Position, {{signatoryposition}}\nSignatory License, {{signatorylicense}}\nSignature, {{signature}}, image';
// The default of the previous version, still saved in some subheaders
const OLD_SIGMAP = DEFAULT_SIGMAP.replace('Signature, {{signature}}', 'Signature link, {{signaturelink}}');

// Each line: heading in the signatory tab, {{Tag}}. The first line is the name; end a line with ,image for the signature.
function sigFields_(menu, strict) {
  const out = [];
  let text = String(menu.sigMap || DEFAULT_SIGMAP).trim();
  if (text.toLowerCase() === OLD_SIGMAP.toLowerCase()) text = DEFAULT_SIGMAP;
  text.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
    const m = l.match(/^(.*?)\s*,\s*\{\{\s*(\w*[A-Za-z_])\s*\}\}\s*(,\s*image)?$/i);
    if (m) out.push({ head: m[1], tag: m[2].toLowerCase(), image: !!m[3] || /^signature(link)?$/i.test(m[2]) });
    else if (strict) throw new Error('Signatory field line not understood (a tag cannot end in a number): ' + l);
  });
  return out;
}

const SYSTEM_TAGS = [['date', 'Date submitted'], ['time', 'Time submitted'], ['giventhisdate', 'Date approved'], ['giventhistime', 'Time approved'],
  ['certificateid', 'Certificate ID'], ['certificatenumber', 'Certificate number'], ['letterid', 'Letter ID (same as the certificate ID)'], ['letternumber', 'Letter number (same as the certificate number)'], ['verifylink', 'Verify link'], ['fileid', 'PDF file ID'], ['status', 'Status'],
  ['approvedby', 'Admin who approved'], ['signatory', 'Signatory picked by the admin'], ['ornumber', 'Official Receipt number'],
  ['expirydate', 'Expiry date'], ['expirytime', 'Expiry time'], ['picturefront', 'Photo from the visitor'],
  ['petowner', 'Pet owner'], ['address', 'Address'], ['cpnumber', 'Cellphone number'], ['email', 'Email'], ['destination', 'Destination'],
  ['petname', 'Pet name'], ['species', 'Species'], ['breed', 'Breed'], ['color', 'Color'], ['sex', 'Sex'], ['age', 'Age'], ['birthday', 'Birthday'],
  ['weight', 'Weight'], ['microchip', 'Microchip'], ['flu', 'Treated for (rabies, bacteria, virus)'], ['vaccine', 'Vaccine brand'],
  ['vaccineserial', 'Vaccine serial'], ['dateofvaccination', 'Date of vaccination']]
  .concat(['one', 'two', 'three', 'four', 'five'].reduce((all, w, i) => all.concat([['qr' + w, 'QR code box ' + (i + 1) + ' (what it holds is set in the map with content=)'], ['signatory' + w, 'Signatory ' + (i + 1) + ' name'],
    ['position' + w, 'Signatory ' + (i + 1) + ' position'], ['signatorylicense' + w, 'Signatory ' + (i + 1) + ' license'], ['signature' + w, 'Signatory ' + (i + 1) + ' signature (picture box)']]), []))
  .concat([['familyuniqueidandqr', 'Registry: the Family ID with its QR code (shown in the form)'], ['qrphoto', 'Registry: the family QR picture in the form; the Family ID is saved in its sheet column'], ['securitykey', 'Registry: where the family types its 4-digit key']]);
// Older names that still work in a slide or column map but are no longer listed
const HIDDEN_TAGS = ['certid', 'certnumber', 'letterid', 'letternumber', 'givendate', 'receiptnumber', 'theadmin', 'nameofpet', 'vaccinebrand'];
const SAME_TAGS = [['petname', 'nameofpet'], ['vaccine', 'vaccinebrand'], ['ornumber', 'receiptnumber']];

let tagCache_ = null; // read once per request
// {names: {system tag: your tag}, custom: [[tag, meaning]]}
function tagRows_(sh) {
  const out = { names: {}, custom: [] };
  sh.getDataRange().getDisplayValues().slice(1).forEach(r => {
    const std = String(r[0]).replace(/[{}\s]/g, '').toLowerCase(), mine = String(r[2] || '').replace(/[{}\s=]/g, '').toLowerCase();
    if (!/^\w+$/.test(std)) return;
    if (/^\w+$/.test(mine)) out.names[std] = mine;
    if (!SYSTEM_TAGS.some(t => t[0] === std) && HIDDEN_TAGS.indexOf(std) < 0 && !out.custom.some(t => t[0] === std)) out.custom.push([std, clean_(r[1], 80)]);
  });
  return out;
}
// The one list of earlier versions
const oldTags_ = () => JSON.parse(props_().getProperty('TAGS') || '{}').names || {};
// Saved in the app; the first time, gathered from what the subheaders had
function tagSaved_() {
  const saved = props_().getProperty('TAG_SET');
  if (saved) return JSON.parse(saved);
  const names = Object.assign({}, oldTags_()), all = props_().getProperties();
  Object.keys(all).filter(k => /^MENU_\d+$/.test(k)).forEach(k => Object.assign(names, JSON.parse(all[k]).tags || {}));
  return { names: names, custom: [] };
}
// The sheet tab that mirrors the tags
function tagLink_() {
  const saved = props_().getProperty('TAGS_SHEET');
  if (saved) return JSON.parse(saved);
  const all = props_().getProperties();
  const m = Object.keys(all).filter(k => /^MENU_\d+$/.test(k)).map(k => JSON.parse(all[k])).find(x => x.tagTab && x.sheetId);
  return m ? { sheet: m.sheetId, tab: m.tagTab } : {};
}
// Read from the tab when there is one, so edits made in the sheet are used
function tagSet_() {
  if (tagCache_) return tagCache_;
  let set = tagSaved_();
  const link = tagLink_();
  if (link.sheet && link.tab) {
    try {
      const sh = SpreadsheetApp.openById(link.sheet).getSheetByName(link.tab);
      if (sh && sh.getLastRow() > 1 && String(sh.getRange(1, 1).getValue()) === 'System tag') set = tagRows_(sh);
    } catch (e) {}
  }
  return tagCache_ = set;
}
const menuTags_ = menu => menu ? tagSet_().names : {};
const allTags_ = () => SYSTEM_TAGS.concat(tagSet_().custom);
function writeTags_(sh, set) {
  writeTable_(sh, [['System tag', 'Meaning', 'Your tag']].concat(SYSTEM_TAGS.concat(set.custom).map(t => ['{{' + t[0] + '}}', t[1], set.names[t[0]] ? '{{' + set.names[t[0]] + '}}' : ''])));
}
function storeTags_(set) {
  const json = JSON.stringify(set);
  if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('Too many tags.');
  props_().setProperty('TAG_SET', json);
  tagCache_ = null;
}
// Settings > Tags
function saveTagSet(key, d) {
  return writeAs_(key, 'set:tags', () => {
    const names = {}, custom = [];
    const tag = v => String(v || '').replace(/[{}\s=]/g, '').toLowerCase().slice(0, 40);
    (d.custom || []).slice(0, 80).forEach(c => {
      const t = tag(c.tag);
      if (!/^\w+$/.test(t)) throw new Error('A tag can use letters, numbers and _ only.');
      if (SYSTEM_TAGS.some(x => x[0] === t) || HIDDEN_TAGS.indexOf(t) >= 0 || custom.some(x => x[0] === t)) throw new Error('The tag {{' + t + '}} is already there.');
      custom.push([t, clean_(c.meaning, 80) || t]);
    });
    const was = tagSet_().names;
    HIDDEN_TAGS.forEach(t => { if (was[t]) names[t] = was[t]; });
    SYSTEM_TAGS.concat(custom).forEach(t => {
      const v = tag((d.names || {})[t[0]]);
      if (v && !/^\w+$/.test(v)) throw new Error('A tag can use letters, numbers and _ only.');
      if (v) names[t[0]] = v;
    });
    const set = { names: names, custom: custom }, link = tagLink_();
    storeTags_(set);
    if (link.sheet && link.tab) writeTags_(tabSheet_(link.sheet, link.tab, true), set);
  });
}

// Pairs of [your tag, system tag]
function tagPairs_(menu) {
  const names = menuTags_(menu);
  return Object.keys(names).filter(std => names[std]).map(std => [names[std], std]);
}

// A Google Sheet given as a link, an ID or its file name
function sheetRef_(v) {
  v = clean_(v, 500);
  if (!v) return '';
  if (v.indexOf('/') >= 0 || /^[-\w]{25,}$/.test(v)) return id_(v);
  const files = DriveApp.getFilesByName(v);
  while (files.hasNext()) {
    const f = files.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return f.getId();
  }
  throw new Error('No Google Sheet named "' + v + '" was found in your Drive.');
}

const canon_ = (menu, tag) => {
  const t = String(tag).toLowerCase();
  const p = menu ? tagPairs_(menu).find(x => x[0].toLowerCase() === t) : null;
  return p ? p[1].toLowerCase() : t;
};
// {{SignatoryPresident}} is the signatory name field for the role "President"; {{Signatory}} has no role
function sigTag_(menu, tag) {
  let t = String(tag);
  // Easy names: signatureone to five, signatoryone to five, positionone to five, signatorylicenseone to five (one = a, two = b ...)
  const W = { one: 'a', two: 'b', three: 'c', four: 'd', five: 'e' };
  if (/^(signatory|signature)/i.test(t) || /^position(one|two|three|four|five)$/i.test(t)) {
    t = t.replace(/^position(?=(one|two|three|four|five)$)/i, 'signatoryposition').replace(/(one|two|three|four|five)$/i, w => W[w.toLowerCase()]);
  }
  // {{signatorynamea}} is the name of signatory A, like {{signatorya}}; position, license and signature already end in the letter
  if (/^signatoryname/i.test(t) && !sigFields_(menu).some(f => /^signatoryname/i.test(f.tag))) t = 'signatory' + t.slice(13);
  const f = sigFields_(menu).sort((a, b) => b.tag.length - a.tag.length).find(x => t.toLowerCase().indexOf(x.tag.toLowerCase()) === 0);
  return f ? { field: f, role: t.slice(f.tag.length) } : null;
}
const isSigTag_ = (menu, tag) => !!sigTag_(menu, tag);
const isGen_ = (tag, menu) => {
  const t = canon_(menu, tag);
  return GENERATED.indexOf(t) >= 0 || isSigTag_(menu || {}, t);
};
const alias_ = (menu, vals) => {
  SAME_TAGS.forEach(p => {
    const a = get_(vals, p[0]), b = get_(vals, p[1]);
    if (a && !b) vals[p[1]] = a;
    if (b && !a) vals[p[0]] = b;
  });
  // A form with only a pet owner still has a name to greet and to match
  if (!get_(vals, 'name') && get_(vals, 'petowner')) vals.name = get_(vals, 'petowner');
  tagPairs_(menu).forEach(p => vals[p[0]] = get_(vals, p[1]));
  return vals;
};

// Columns whose tag starts with picture or photo take a photo from the visitor
const isPic_ = m => m.type === 'photo' || /^(picture|photo)/.test(m.tag);
const picFields_ = menu => mapOf_(menu).filter(m => isPic_(m) && !m.auto);
// Hidden columns the admin ticked: filled in before approving
// Every hidden column that the app does not fill by itself is filled in by the admin before approving
const adminFields_ = menu => mapOf_(menu).filter(m => m.auto && !isPic_(m) && (!isGen_(m.tag, menu) || /^(ornumber|receiptnumber)$/.test(m.tag)));

const boxWord_ = menu => (String(menu.sigAlt || '').split(',')[0].trim() || 'signature').toLowerCase();
const roleKey_ = role => role === '' || role === '1' ? '_' : String(role).toLowerCase();

// The role a signature box belongs to (SIGNATUREPRESIDENT gives "PRESIDENT"), or null when it is not a signature box
function boxRole_(menu, name) {
  const v = String(name || '').replace(/[{}]/g, '').trim();
  if (!v) return null;
  const tag = sigTag_(menu, v);
  if (tag) return tag.field.image && /^\w{0,30}$/.test(tag.role) ? tag.role : null;
  const word = boxWord_(menu);
  if (v.toLowerCase().indexOf(word.toLowerCase()) !== 0) return null;
  const rest = v.slice(word.length).replace(/^[ _\-]/, '');
  return /^\w{0,30}$/.test(rest) ? rest : null;
}

function shapeRole_(menu, sh) {
  const tx = sh.getText().asString().trim();
  const names = [sh.getDescription(), sh.getTitle(), /^\{\{\s*\w+\s*\}\}$/.test(tx) ? tx : ''];
  for (let i = 0; i < names.length; i++) {
    const role = boxRole_(menu, names[i]);
    if (role !== null) return role;
  }
  return null;
}

// All shapes and all text of a presentation, including grouped shapes and table cells
function slideInfo_(pres) {
  const shapes = [], texts = [], images = [];
  const walk = e => {
    const type = String(e.getPageElementType());
    if (type === 'SHAPE') {
      const s = e.asShape();
      shapes.push(s);
      texts.push(s.getText().asString());
    } else if (type === 'IMAGE') images.push(e.asImage());
    else if (type === 'GROUP') e.asGroup().getChildren().forEach(walk);
    else if (type === 'TABLE') {
      const t = e.asTable();
      for (let r = 0; r < t.getNumRows(); r++) {
        for (let c = 0; c < t.getNumColumns(); c++) {
          try { texts.push(t.getCell(r, c).getText().asString()); } catch (x) {}
        }
      }
    }
  };
  pres.getSlides().forEach(s => s.getPageElements().forEach(walk));
  return { shapes: shapes, texts: texts, images: images };
}

// The signatory roles used in the slide, from its {{tags}} first and then its signature boxes
function rolesIn_(menu, info) {
  const out = [], main = sigFields_(menu)[0].tag;
  const add = role => {
    const key = roleKey_(role);
    const name = key === '_' ? '' : key;
    if (!out.some(r => r.key === key)) out.push({ key: key, name: name, label: '{{' + main + name + '}}', box: boxWord_(menu) + name });
  };
  info.texts.forEach(tx => (tx.match(/\{\{\s*\w+\s*\}\}/g) || []).forEach(t => {
    const p = sigTag_(menu, t.replace(/[{}\s]/g, ''));
    if (p) add(p.role);
  }));
  info.shapes.forEach(sh => { const role = shapeRole_(menu, sh); if (role !== null) add(role); });
  return out.slice(0, 8);
}

// The text of a Google Docs template, shaped like the slide info so the same tag search works
function docInfo_(doc) {
  const texts = [doc.getBody().getText()];
  [doc.getHeader(), doc.getFooter()].forEach(s => { if (s) texts.push(s.getText()); });
  return { shapes: [], texts: texts, images: [] };
}
// A Writer signatory tag that has a typed default (signatory=Name in the Writer settings) needs no signatory to be chosen
const typedDefault_ = (menu, tag) => String(menu.defaults || '').split('\n').some(l => l.indexOf('=') > 0 && l.slice(0, l.indexOf('=')).trim().toLowerCase() === tag && l.slice(l.indexOf('=') + 1).trim());
// What a template is: a Google Doc, a Google Sheet or Google Slides
function tplKind_(id) {
  try {
    const t = DriveApp.getFileById(id).getMimeType();
    return /document$/.test(t) ? 'doc' : /spreadsheet$/.test(t) ? 'sheet' : 'slide';
  } catch (e) { return 'slide'; }
}
function sheetInfo_(book) {
  const texts = [];
  book.getSheets().forEach(sh => { const r = sh.getDataRange(); if (r) r.getDisplayValues().forEach(row => row.forEach(v => { if (v) texts.push(String(v)); })); });
  return { shapes: [], texts: texts, images: [] };
}
const templateRoles_ = menu => !menu.templateId ? [] : tplKind_(menu.templateId) === 'sheet' ? rolesIn_(menu, sheetInfo_(SpreadsheetApp.openById(menu.templateId))).filter(r => !typedDefault_(menu, r.label.replace(/[{}]/g, '').toLowerCase())) : tplKind_(menu.templateId) === 'doc' ? rolesIn_(menu, docInfo_(DocumentApp.openById(menu.templateId))).filter(r => !typedDefault_(menu, r.label.replace(/[{}]/g, '').toLowerCase())) : rolesIn_(menu, slideInfo_(SlidesApp.openById(menu.templateId)));

const sigBookId_ = menu => menu.sigSheetId || menu.sheetId;

// The signatory tab: where each field's column is, and one person per row. With create, a missing tab is made.
function sigTable_(menu, create) {
  if (!menu.sigTab) throw new Error('Type the signatory tab name under Settings, Google Sheet tabs, then Save.');
  const bookId = sigBookId_(menu);
  if (!bookId) throw new Error('Set the Google Sheet that holds the signatory tab, then Save.');
  const ss = SpreadsheetApp.openById(bookId);
  const fields = sigFields_(menu);
  let sh = ss.getSheetByName(menu.sigTab);
  if (!sh && !create) throw new Error('Signatory tab "' + menu.sigTab + '" was not found. Press Save under Settings, Google Sheet tabs to create it.');
  if (!sh) sh = ss.insertSheet(menu.sigTab);
  if (create && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 2, fields.length).setValues([fields.map(f => f.head), fields.map(f => '{{' + f.tag + '}}')]);
  }
  const range = sh.getDataRange(), grid = range.getDisplayValues();
  const clean = v => String(v).toLowerCase().replace(/[{}\s]/g, '');
  const cols = fields.map(() => -1);
  let start = 0;
  // Headings or {{Tags}} may sit in any of the first 5 rows; the data starts below them
  grid.slice(0, 5).forEach((r, i) => {
    const found = [];
    r.forEach((cell, c) => {
      const k = fields.findIndex(f => [clean(f.head), clean(f.tag)].concat(f.image ? ['signature', 'signaturelink'] : []).indexOf(clean(cell)) >= 0);
      if (k >= 0) found.push([k, c]);
    });
    if (found.length >= Math.min(2, fields.length)) { found.forEach(x => cols[x[0]] = x[1]); start = i + 1; }
  });
  const missing = fields.filter((f, k) => cols[k] < 0).map(f => f.head);
  if (missing.length) throw new Error('Signatory tab: no heading for ' + missing.join(', '));
  const rich = range.getRichTextValues();
  const people = [];
  grid.slice(start).forEach((r, i) => {
    const p = { row: start + i + 1, name: String(r[cols[0]]).trim(), position: cols.length > 1 ? String(r[cols[1]]).trim() : '', image: '', values: {} };
    if (!p.name || people.some(x => x.name === p.name)) return;
    fields.forEach((f, k) => {
      let v = String(r[cols[k]]).trim();
      if (f.image) {
        const cell = rich[start + i][cols[k]];
        v = (cell && cell.getLinkUrl()) || v;
        p.image = v;
      }
      p.values[f.tag] = v;
    });
    people.push(p);
  });
  return { sh: sh, fields: fields, cols: cols, start: start, people: people };
}

function writeSigner_(table, row, values) {
  const sh = table.sh;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
  table.fields.forEach((f, k) => sh.getRange(row, table.cols[k] + 1).setValue(safe_(clean_(values[f.tag], 500))));
}

// The list typed in Admin by an earlier version; used until a signatory tab is set
const typedSigners_ = menu => (menu.sigs || []).map(x => ({ name: x.name, position: x.position || '', image: x.png || '',
  values: { signatory: x.name, signatoryposition: x.position || '', signatorylicense: x.license || '', signature: x.png || '', signaturelink: x.png || '' } }));

const signers_ = menu => menu.sigTab ? sigTable_(menu, false).people : typedSigners_(menu);

// Default signatory per role
function savedDefaults_(menu) {
  const d = menu.sigDefaults || {};
  if (!Array.isArray(d)) return d;
  const out = {};
  d.forEach((name, i) => out[i ? String(i + 1) : '_'] = name);
  return out;
}

function defaults_(menu, people, roles) {
  const saved = savedDefaults_(menu);
  const out = {};
  roles.forEach(r => {
    let name = people.some(p => p.name === saved[r.key]) ? saved[r.key] : '';
    if (!name && roles.length === 1 && people.length && (!menu.sigTab || people.length === 1)) name = people[0].name;
    out[r.key] = name;
  });
  return out;
}

// With no signatory tag in the slide, one signatory is still recorded when a list exists
const oneRole_ = menu => ({ key: '_', name: '', label: '{{' + sigFields_(menu)[0].tag + '}}', box: boxWord_(menu) });

function signerSetup_(menu) {
  const configured = !!(menu.sigTab || (menu.sigs || []).length);
  const people = configured ? signers_(menu) : [];
  const roles = templateRoles_(menu);
  if (!roles.length && people.length && !(menu.writer && typedDefault_(menu, sigFields_(menu)[0].tag))) roles.push(oneRole_(menu));
  return { configured: configured, people: people, roles: roles, defaults: defaults_(menu, people, roles) };
}

// Why a request cannot be issued on its own, or '' when every signatory tag has a default
function noDefault_(setup) {
  if (setup.roles.length && !setup.configured) return 'Type the signatory sheet tab name.';
  const missing = setup.roles.filter(r => !setup.defaults[r.key]).map(r => r.label);
  return missing.length ? 'Set a default signatory for ' + missing.join(', ') + '.' : '';
}

const menuById_ = id => {
  const menu = menus_().find(m => m.id === String(id));
  if (!menu) throw new Error('Menu not found.');
  return menu;
};

// Admin only: used by the Approve pop-up and the Signatories tab
function getSigners(key, menuId) {
  allowKid_(key, menuId);
  const menu = menuById_(menuId);
  const out = { configured: !!(menu.sigTab || (menu.sigs || []).length), tab: menu.sigTab || '', fields: sigFields_(menu),
    people: [], roles: [], saved: savedDefaults_(menu), defaults: {}, listError: '', slideError: '' };
  let people = [];
  try { if (out.configured) people = signers_(menu); } catch (e) { out.listError = e.message; }
  try { out.roles = templateRoles_(menu); } catch (e) { out.slideError = 'Template: ' + e.message + (/permission/i.test(e.message) ? ' Add the scopes from the appsscript.json file that came with this update (Project Settings > Show "appsscript.json"), save, then run any function once and click Allow.' : ''); }
  if (!out.roles.length && people.length && !(menu.writer && typedDefault_(menu, sigFields_(menu)[0].tag))) out.roles.push(oneRole_(menu));
  out.defaults = defaults_(menu, people, out.roles);
  out.people = people.map(p => ({ name: p.name, position: p.position, values: p.values }));
  return out;
}

function updateMenu_(id, change) {
  const m = JSON.parse(props_().getProperty('MENU_' + id));
  change(m);
  props_().setProperty('MENU_' + id, JSON.stringify(m));
}

// Adds a signatory to the tab, or edits the one named oldName
function saveSigner(key, menuId, oldName, values) {
  allow_(key, menuId);
  locked_(() => {
    const menu = menuById_(menuId);
    const t = sigTable_(menu, true);
    const name = clean_(values[t.fields[0].tag], 80);
    if (!name) throw new Error('The signatory needs a name.');
    if (name !== oldName && t.people.some(p => p.name === name)) throw new Error('That name is already in the list.');
    const old = oldName ? t.people.find(p => p.name === oldName) : null;
    if (oldName && !old) throw new Error('That signatory is no longer in the sheet.');
    writeSigner_(t, old ? old.row : Math.max(t.sh.getLastRow(), t.start) + 1, values);
    if (old && name !== oldName) {
      menus_().filter(m => m.sigTab === menu.sigTab && sigBookId_(m) === sigBookId_(menu)).forEach(m => updateMenu_(m.id, x => {
        const d = savedDefaults_(x);
        Object.keys(d).forEach(k => { if (d[k] === oldName) d[k] = name; });
        x.sigDefaults = d;
      }));
    }
  });
  return getSigners(key, menuId);
}

function deleteSigner(key, menuId, name) {
  allow_(key, menuId);
  locked_(() => {
    const t = sigTable_(menuById_(menuId), false);
    const p = t.people.find(x => x.name === name);
    if (p) t.sh.deleteRow(p.row);
  });
  return getSigners(key, menuId);
}

// Saved at once, one name per role
function setDefaults(key, menuId, defaults) {
  allow_(key, menuId);
  const out = {};
  Object.keys(defaults || {}).slice(0, 8).forEach(k => {
    const name = clean_(defaults[k], 80);
    if (!name) return;
    if (Object.keys(out).some(x => out[x] === name)) throw new Error('One person cannot be the default for two tags.');
    out[String(k).replace(/\W/g, '').toLowerCase().slice(0, 30)] = name;
  });
  locked_(() => updateMenu_(menuById_(menuId).id, m => m.sigDefaults = out));
  return getSigners(key, menuId);
}

function signatureBlob_(ref) {
  if (/(drive|docs)\.google\.com/i.test(ref)) return DriveApp.getFileById(id_(ref)).getBlob();
  if (/^https:\/\//i.test(ref)) return UrlFetchApp.fetch(ref).getBlob();
  return DriveApp.getFileById(ref).getBlob();
}

// ---- Certificates ----

const tz_ = () => Session.getScriptTimeZone();
const fmtDate_ = s => /^\d{4}-\d{2}-\d{2}$/.test(s)
  ? Utilities.formatDate(new Date(s + 'T12:00:00'), tz_(), 'MMMM d, yyyy') : s;

function sheet_(menu) {
  const ss = SpreadsheetApp.openById(menu.sheetId);
  const sh = menu.tab ? ss.getSheetByName(menu.tab) : ss.getSheets()[0];
  if (!sh) throw new Error('Sheet tab "' + menu.tab + '" was not found.');
  return sh;
}

// Services the script already knows by website. Any other service uses the advanced boxes in Settings.
const SHORTENERS = {
  'tinyurl.com': { u: 'https://api.tinyurl.com/create', m: 'post', h: 'Authorization: Bearer {key}', b: '{"url":"{url}"}', p: 'data.tiny_url' },
  'bitly.com': { u: 'https://api-ssl.bitly.com/v4/shorten', m: 'post', h: 'Authorization: Bearer {key}', b: '{"long_url":"{url}"}', p: 'link' },
  'bit.ly': { u: 'https://api-ssl.bitly.com/v4/shorten', m: 'post', h: 'Authorization: Bearer {key}', b: '{"long_url":"{url}"}', p: 'link' },
  'cutt.ly': { u: 'https://cutt.ly/api/api.php?key={key}&short={url}', m: 'get', p: 'url.shortLink' },
  'rebrandly.com': { u: 'https://api.rebrandly.com/v1/links', m: 'post', h: 'apikey: {key}', b: '{"destination":"{url}"}', p: 'shortUrl' },
  'rebrand.ly': { u: 'https://api.rebrandly.com/v1/links', m: 'post', h: 'apikey: {key}', b: '{"destination":"{url}"}', p: 'shortUrl' },
  't.ly': { u: 'https://t.ly/api/v1/link/shorten', m: 'post', h: 'Authorization: Bearer {key}', b: '{"long_url":"{url}"}', p: 'short_url' },
  'is.gd': { u: 'https://is.gd/create.php?format=simple&url={url}', m: 'get', h: 'User-Agent: Mozilla/5.0 (compatible; AVIMS)', p: '' },
  'v.gd': { u: 'https://v.gd/create.php?format=simple&url={url}', m: 'get', h: 'User-Agent: Mozilla/5.0 (compatible; AVIMS)', p: '' },
  'da.gd': { u: 'https://da.gd/s?url={url}', m: 'get', p: '' },
  'clck.ru': { u: 'https://clck.ru/--?url={url}', m: 'get', p: '' }
};
// Free services that need no key, tried one after another when yours fails
const FREE_CHAIN = [['is.gd', SHORTENERS['is.gd']], ['v.gd', SHORTENERS['v.gd']], ['tinyurl.com', { u: 'https://tinyurl.com/api-create.php?url={url}', m: 'get', p: '' }], ['da.gd', SHORTENERS['da.gd']], ['clck.ru', SHORTENERS['clck.ru']]];
let shortErr_ = '';
const host_ = site => String(site || '').toLowerCase().replace(/^\[([^\]]*)\].*$/, '$1').replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/\s?#]/)[0];
const shortSite_ = () => props_().getProperty('SHORT_SITE')
  || { tinyurl: 'tinyurl.com', bitly: 'bitly.com', cuttly: 'cutt.ly' }[props_().getProperty('SHORT_PROVIDER')] || '';

function shortSpec_() {
  const known = SHORTENERS[host_(shortSite_())];
  if (known) return known;
  const adv = JSON.parse(props_().getProperty('SHORT_ADV') || 'null');
  return adv && adv.endpoint ? { u: adv.endpoint, m: adv.method === 'get' ? 'get' : 'post', h: adv.headers, b: adv.body, p: adv.path } : null;
}

// Returns the short link, or the full link if anything fails
let shortVia_ = '';
// Your shortener first; when it fails (for example its free limit is reached) the free is.gd service is tried
// Fall-back mode: off (only shortener 1), on (shortener 1, then is.gd), auto (shorteners 1, 2, 3, then is.gd)
function shortMode_() {
  const m = props_().getProperty('SHORT_MODE');
  return m === 'off' || m === 'on' || m === 'auto' ? m : props_().getProperty('SHORT_FALLBACK') === 'off' ? 'off' : 'on';
}
// Shorteners 2 and 3 (known providers only), as [{site, key}]
const shortMore_ = () => { try { return JSON.parse(props_().getProperty('SHORT_MORE') || '[]'); } catch (e) { return []; } };
function shorten_(url) {
  shortVia_ = ''; shortErr_ = '';
  const spec = shortSpec_();
  const mode = shortMode_();
  if (!spec && mode !== 'auto') return url;
  if (spec) {
    const own = shortWith_(spec, url);
    if (own !== url) { shortVia_ = host_(shortSite_()) || 'your shortener'; return own; }
  }
  if (mode === 'off') return url;
  if (mode === 'auto') {
    const more = shortMore_();
    for (let i = 0; i < more.length; i++) {
      const s = SHORTENERS[host_(more[i].site)];
      if (!s) continue;
      const got = shortWith_(s, url, more[i].key);
      if (got !== url) { shortVia_ = host_(more[i].site); return got; }
    }
  }
  for (let i = 0; i < FREE_CHAIN.length; i++) {
    const got = shortWith_(FREE_CHAIN[i][1], url);
    if (got !== url) { shortVia_ = FREE_CHAIN[i][0]; return got; }
  }
  return url;
}
function shortWith_(spec, url, slotKey) {
  const key = slotKey != null ? slotKey : props_().getProperty('SHORT_KEY') || props_().getProperty('TINYURL_TOKEN') || '';
  try {
    const fill = (text, mode) => String(text || '')
      .replace(/\{key\}/g, () => mode === 'url' ? encodeURIComponent(key) : mode === 'json' ? JSON.stringify(key).slice(1, -1) : key)
      .replace(/\{url\}/g, () => mode === 'json' ? JSON.stringify(url).slice(1, -1) : encodeURIComponent(url));
    const headers = {};
    fill(spec.h, 'raw').split('\n').forEach(l => {
      const i = l.indexOf(':');
      if (i > 0) headers[l.slice(0, i).trim()] = l.slice(i + 1).trim();
    });
    const opt = { method: spec.m, headers: headers, muteHttpExceptions: true };
    if (spec.m === 'post') { opt.contentType = 'application/json'; opt.payload = fill(spec.b, 'json'); }
    const resp = UrlFetchApp.fetch(fill(spec.u, 'url'), opt);
    const text = resp.getContentText();
    let link = text.trim();
    if (resp.getResponseCode() >= 400 || !/^https?:\/\/\S+$/i.test(link.replace(/^\s+/, '')) && !spec.p) shortErr_ = (shortErr_ ? shortErr_ + ' | ' : '') + host_(spec.u) + ': ' + resp.getResponseCode() + ' ' + link.slice(0, 80);
    if (spec.p) {
      link = JSON.parse(text);
      spec.p.split('.').forEach(k => { link = link == null ? link : link[k]; });
    }
    link = String(link || '').trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    return /^https?:\/\/\S+$/.test(link) ? link : url;
  } catch (e) { shortErr_ = (shortErr_ ? shortErr_ + ' | ' : '') + host_(spec.u) + ': ' + e.message.slice(0, 80); return url; }
}

// A picture of one slide, drawn by Google Slides
function slideImage_(presId, pageId) {
  const res = UrlFetchApp.fetch('https://slides.googleapis.com/v1/presentations/' + presId + '/pages/' + pageId
    + '/thumbnail?thumbnailProperties.thumbnailSize=LARGE', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    throw new Error('Could not protect the PDF. In the Apps Script editor add Services (+) > Google Slides API. (error ' + res.getResponseCode() + ')');
  }
  return UrlFetchApp.fetch(JSON.parse(res.getContentText()).contentUrl).getBlob();
}

// Replaces everything on each slide with one picture, so the PDF has no editable text and no separate signature image
function flatten_(presId) {
  const pres = SlidesApp.openById(presId);
  const w = pres.getPageWidth(), h = pres.getPageHeight();
  pres.getSlides().forEach(slide => {
    const picture = slideImage_(presId, slide.getObjectId());
    slide.getPageElements().forEach(e => e.remove());
    slide.insertImage(picture, 0, 0, w, h);
  });
  pres.saveAndClose();
}

// QR boxes: {{qrcodeid}} holds the certificate or letter ID, {{qrcodenumber}} its number, {{qrcodeverify}} the verify link ({{qrcode}} also holds the verify link)
const QR_BOXES = ['qrcodeid', 'qrcodenumber', 'qrcodeverify', 'qrone', 'qrtwo', 'qrthree', 'qrfour', 'qrfive'];
function qrKinds_(menu, vals, certId) {
  const qa = String(menu.qrAlt || 'qrcode').toLowerCase(), no = String(vals.certnumber || vals.certificatenumber || vals.letternumber || certId || '');
  const list = [['qrcodeid', String(certId || vals.certid || '')], ['qrcodenumber', no], ['qrcodeverify', String(vals.verifylink || '')]];
  // qrone to qrfive: what each holds is set in the map with content= (verify, id, number, family, a tag name, or text:your words with {{tags}})
  const spec = {};
  mapOf_(menu).forEach(f => { if (/^qr(one|two|three|four|five)$/.test(f.tag) && f.content) spec[f.tag] = String(f.content).trim(); });
  ['qrone', 'qrtwo', 'qrthree', 'qrfour', 'qrfive'].forEach(b => {
    const c = spec[b] || 'verify', k = c.toLowerCase();
    const data = k === 'verify' ? String(vals.verifylink || '') : k === 'id' ? String(certId || vals.certid || '') : k === 'number' ? no
      : k === 'family' ? String(get_(vals, 'familyid') || '') : /^text:/i.test(c) ? c.slice(5).replace(/\{\{\s*(\w+)\s*\}\}/g, (x, t) => String(get_(vals, t) || '')).trim() : String(get_(vals, k) || '');
    list.push([b, data]);
  });
  if (QR_BOXES.indexOf(qa) < 0) list.push([qa, String(vals.verifylink || '')]);
  return list.filter(x => x[1]);
}
const qrBlob_ = (data, size) => UrlFetchApp.fetch('https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&margin=0&data=' + encodeURIComponent(data)).getBlob().setName('qr.png');
const isQr_ = (sh, qa) => [sh.getDescription(), sh.getTitle(), sh.getText().asString().trim().replace(/^\{\{\s*|\s*\}\}$/g, '')]
  .some(v => String(v || '').trim().toLowerCase() === qa.toLowerCase());

// The names a picture box in the slide may carry: the one typed for the field, or the tag itself
const picNames_ = (menu, tag) => [(menu.picAlt || {})[tag], tag].filter(Boolean).map(v => String(v).replace(/[{}\s]/g, '').toLowerCase());
const isBox_ = (el, wanted) => [el.getDescription(), el.getTitle(), el.getText ? el.getText().asString() : '']
  .some(v => wanted.indexOf(String(v || '').replace(/[{}\s]/g, '').toLowerCase()) >= 0);

// Paper sizes of the Writer, in points
const PAGE_SIZES = { A4: [595.28, 841.89], Letter: [612, 792], Folio: [612, 936] };
const dollar_ = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\$/g, '\\$');

// Writer: copies the Google Docs template, fills its tags (body, header and footer), and returns the PDF
function makeLetter_(menu, vals, certId, signatures) {
  const folder = DriveApp.getFolderById(menu.folderId);
  const copy = DriveApp.getFileById(menu.templateId).makeCopy(certId, folder);
  try {
    const doc = DocumentApp.openById(copy.getId());
    const body = doc.getBody();
    if (menu.writer) {
      const size = PAGE_SIZES[menu.pageSize] || PAGE_SIZES.A4;
      body.setPageWidth(size[0]);
      body.setPageHeight(size[1]);
    }
    // Default values of the tags, set by the main admin, for anything the writer left empty
    String(menu.defaults || '').split('\n').forEach(l => {
      const i = l.indexOf('=');
      if (i > 0 && !get_(vals, l.slice(0, i).trim())) vals[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim();
    });
    vals.letterid = vals.letterid || certId;
    vals.certid = vals.certid || certId;
    const parts = [body, doc.getHeader(), doc.getFooter()].filter(Boolean);
    const find = (part, tag) => part.findText('\\{\\{\\s*' + tag + '\\s*\\}\\}');
    // The letter body keeps bold, italic, underline and lists
    mapOf_(menu).filter(m => m.type === 'body' && vals['_rich_' + m.tag]).forEach(m => {
      const rich = richParse_(vals['_rich_' + m.tag]);
      parts.forEach(part => {
        const hit = find(part, m.tag);
        if (!hit) return;
        try {
          const t = hit.getElement().asText(), s = hit.getStartOffset();
          t.deleteText(s, hit.getEndOffsetInclusive());
          t.insertText(s, rich.text);
          rich.runs.forEach(r => {
            if (r.b) t.setBold(s + r.s, s + r.e - 1, true);
            if (r.i) t.setItalic(s + r.s, s + r.e - 1, true);
            if (r.u) t.setUnderline(s + r.s, s + r.e - 1, true);
          });
        } catch (e) {}
      });
    });
    // Pictures: the QR code and each signature go where their tag is typed
    const put = (tag, blob, w) => parts.forEach(part => {
      const hit = find(part, tag);
      if (!hit) return;
      try {
        const t = hit.getElement().asText();
        t.deleteText(hit.getStartOffset(), hit.getEndOffsetInclusive());
        const img = t.getParent().insertInlineImage(0, blob);
        if (w) img.setWidth(w).setHeight(img.getHeight() * w / (img.getWidth() || w));
      } catch (e) {}
    });
    const placed = {};
    qrKinds_(menu, vals, certId).forEach(q => { try { put(q[0], qrBlob_(q[1], 500), 90); } catch (e) {} });
    signatures.forEach(s => {
      if (!s.blob) return;
      put(boxWord_(menu) + (s.key === '_' ? '' : s.key), s.blob, 140);
      placed[s.key] = true;
    });
    // Optional lines (thru, attention, subject) disappear when empty
    OPTIONAL_TAGS.filter(t => !String(get_(vals, t) || '').trim()).forEach(t => parts.forEach(part => {
      try {
        part.getParagraphs().filter(p => new RegExp('\\{\\{\\s*' + t + '\\s*\\}\\}').test(p.getText())).forEach(p => {
          try { p.removeFromParent(); } catch (e) { p.clear(); }
        });
      } catch (e) {}
    }));
    // Every other tag is replaced with its value
    const found = {};
    parts.forEach(part => (part.getText().match(/\{\{\s*\w+\s*\}\}/g) || []).forEach(t => found[t] = 1));
    Object.keys(found).forEach(t => {
      const n = t.replace(/[{}\s]/g, '');
      parts.forEach(part => part.replaceText('\\{\\{\\s*' + n + '\\s*\\}\\}', dollar_(get_(vals, n))));
    });
    doc.saveAndClose();
    return { file: folder.createFile(copy.getAs('application/pdf').setName(certId + '.pdf')), missing: [] };
  } finally {
    copy.setTrashed(true);
  }
}

// Optional lines: when these tags are empty, the whole line is removed from the letter
const OPTIONAL_TAGS = ['thru', 'thruposition', 'attention', 'attentionposition', 'subject'];
// A Google Sheet template: tags in cells are replaced, the QR code and signatures are placed on the cell with their tag, and the book is saved as PDF
function makeSheet_(menu, vals, certId, signatures) {
  const folder = DriveApp.getFolderById(menu.folderId);
  const copy = DriveApp.getFileById(menu.templateId).makeCopy(certId, folder);
  try {
    const book = SpreadsheetApp.openById(copy.getId());
    String(menu.defaults || '').split('\n').forEach(l => {
      const i = l.indexOf('=');
      if (i > 0 && !get_(vals, l.slice(0, i).trim())) vals[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim();
    });
    vals.certid = vals.certid || certId;
    const sheets = book.getSheets();
    const re = tag => '\\{\\{\\s*' + tag + '\\s*\\}\\}';
    const put = (tag, blob) => sheets.forEach(sh => {
      sh.createTextFinder(re(tag)).useRegularExpression(true).findAll().forEach(r => {
        try { r.clearContent(); sh.insertImage(blob, r.getColumn(), r.getRow()); } catch (e) {}
      });
    });
    qrKinds_(menu, vals, certId).forEach(q => { try { put(q[0], qrBlob_(q[1], 300)); } catch (e) {} });
    signatures.forEach(s => { if (s.blob) put(boxWord_(menu) + (s.key === '_' ? '' : s.key), s.blob); });
    const found = {};
    sheetInfo_(book).texts.forEach(tx => (tx.match(/\{\{\s*\w+\s*\}\}/g) || []).forEach(t => found[t.replace(/[{}\s]/g, '')] = 1));
    Object.keys(found).forEach(n => sheets.forEach(sh => sh.createTextFinder(re(n)).useRegularExpression(true).replaceAllWith(String(get_(vals, n) == null ? '' : get_(vals, n)))));
    SpreadsheetApp.flush();
    return { file: folder.createFile(copy.getAs('application/pdf').setName(certId + '.pdf')), missing: [] };
  } finally {
    copy.setTrashed(true);
  }
}

// {{letterid}} and {{letternumber}} are the same as {{certid}} / {{certificateid}} and {{certnumber}} / {{certificatenumber}}
function aliases_(vals, certId) {
  vals.certid = vals.certificateid = vals.letterid = vals.documentid = vals.docid = certId || vals.certid || vals.certificateid || vals.letterid || vals.documentid || vals.docid || '';
  const no = vals.certnumber || vals.certificatenumber || vals.letternumber || vals.documentnumber || vals.filenumber;
  if (no) vals.certnumber = vals.certificatenumber = vals.letternumber = vals.documentnumber = vals.filenumber = no;
  return vals;
}
function makePdf_(menu, vals, certId, signatures) {
  aliases_(vals, certId);
  // A letter written in Google Docs: the writer's document is the template
  if (menu.writer && get_(vals, '_draft')) menu = Object.assign({}, menu, { templateId: get_(vals, '_draft') });
  else if (menu.writer) {
    // The writer picks the paper size; each size has its own template
    const size = PAGE_SIZES[get_(vals, 'pagesize')] ? get_(vals, 'pagesize') : PAGE_SIZES[menu.pageSize] ? menu.pageSize : 'A4';
    menu = Object.assign({}, menu, { pageSize: size, templateId: menu['template' + size] || menu.templateId });
  }
  const kind = tplKind_(menu.templateId);
  if (kind === 'doc') return makeLetter_(menu, vals, certId, signatures);
  if (kind === 'sheet') return makeSheet_(menu, vals, certId, signatures);
  const folder = DriveApp.getFolderById(menu.folderId);
  const copy = DriveApp.getFileById(menu.templateId).makeCopy(certId, folder);
  try {
    const pres = SlidesApp.openById(copy.getId());
    const from = get_(vals, 'Fromthisdate');
    if (from && from === get_(vals, 'Tothisdate')) pres.replaceAllText('{{fromthisdate}} - {{tothisdate}}', from, false);

    const qa = menu.qrAlt || 'qrcode';
    const info = slideInfo_(pres);
    const boxes = info.shapes.map(sh => ({ sh: sh, role: shapeRole_(menu, sh) })).filter(b => b.role !== null);
    // Each photo goes into the shape named after its tag (alt text, or the {{tag}} typed in it)
    // A replaced element no longer exists, so it is skipped before anything is read from it
    const used = [];
    mapOf_(menu).filter(isPic_).forEach(m => {
      const wanted = picNames_(menu, m.tag);
      info.shapes.concat(info.images).forEach(el => {
        if (used.indexOf(el) >= 0) return;
        try {
          if (!isBox_(el, wanted)) return;
          const blob = DriveApp.getFileById(id_(get_(vals, m.tag))).getBlob();
          if (el.getText) el.replaceWithImage(blob, true);
          else el.replace(blob, true);
          used.push(el);
        } catch (e) {}
      });
    });
    info.shapes = info.shapes.filter(sh => used.indexOf(sh) < 0);
    for (let i = boxes.length - 1; i >= 0; i--) if (used.indexOf(boxes[i].sh) >= 0) boxes.splice(i, 1);
    const pictureTags = mapOf_(menu).filter(isPic_).map(m => m.tag);
    // Letter bodies: the text goes in first, then each bold, italic or underlined stretch is styled
    mapOf_(menu).filter(m => m.type === 'body' && vals['_rich_' + m.tag]).forEach(m => {
      const rich = richParse_(vals['_rich_' + m.tag]);
      if (!rich.runs.length) return;
      info.shapes.forEach(sh => {
        try {
          if (!sh.getText) return;
          const rng = sh.getText().find('\\{\\{\\s*' + m.tag + '\\s*\\}\\}')[0];
          if (!rng) return;
          const start = rng.getStartIndex();
          rng.setText(rich.text);
          rich.runs.forEach(r => {
            const st = sh.getText().getRange(start + r.s, start + r.e).getTextStyle();
            if (r.b) st.setBold(true);
            if (r.i) st.setItalic(true);
            if (r.u) st.setUnderline(true);
          });
        } catch (e) {}
      });
    });
    const tags = {};
    info.texts.forEach(tx => (tx.match(/\{\{\s*\w+\s*\}\}/g) || []).forEach(t => tags[t] = 1));
    Object.keys(tags).forEach(t => {
      const n = t.replace(/[{}\s]/g, '');
      if (n.toLowerCase() !== qa.toLowerCase() && QR_BOXES.indexOf(n.toLowerCase()) < 0 && boxRole_(menu, n) === null) pres.replaceAllText(t, pictureTags.indexOf(n.toLowerCase()) >= 0 ? '' : get_(vals, n));
    });

    // The square whose alt text is qrcode becomes the QR image
    qrKinds_(menu, vals, certId).forEach(q => {
      try {
        const qr = qrBlob_(q[1], 500);
        info.shapes.filter(sh => isQr_(sh, q[0])).forEach(sh => sh.replaceWithImage(qr).setDescription('QR code of ' + q[0].replace('qrcode', '') + ' ' + certId));
      } catch (e) {}
    });

    // Each signature box gets the PNG of the person picked for that position
    const placed = {};
    boxes.forEach(b => {
      const key = roleKey_(b.role);
      const s = signatures.find(x => x.key === key);
      try {
        if (s && s.blob) {
          b.sh.replaceWithImage(s.blob).setDescription('Signature of ' + s.name);
          placed[key] = true;
        } else if (/^\{\{\s*\w+\s*\}\}$/.test(b.sh.getText().asString().trim())) b.sh.getText().setText('');
      } catch (e) {}
    });
    const missing = signatures.filter(s => s.blob && !placed[s.key]).map(s => s.label);
    pres.saveAndClose();
    flatten_(copy.getId());
    return { file: folder.createFile(copy.getAs('application/pdf').setName(certId + '.pdf')), missing: missing };
  } finally {
    copy.setTrashed(true);
  }
}

// Approves one request: makes the PDF, fills the sheet row, emails the visitor
const DEFAULT_APPROVED = 'Hello,\n\nGood news! Your certificate request with {{certificateid}} | {{certificatenumber}} has been reviewed and approved. Please find your official certificate attached to this email.\nIf you have any questions or notice any details that need updating, feel free to contact our office.\n\nBest regards,';
const DEFAULT_REJECTED = 'Hello,\n\nThank you for submitting your request. After review, your {{menu}} could not be approved at this time.\nIf you have any questions or need details on how to resubmit, feel free to contact our office.\n\nBest regards,';
const DEFAULT_APPROVED_SUBJECT = 'APPROVED | {{menu}}', DEFAULT_REJECTED_SUBJECT = 'REJECTED | {{menu}}';
const fill_ = (text, vals) => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => get_(vals, k));
const stamp_ = () => {
  const d = new Date();
  return { date: Utilities.formatDate(d, tz_(), 'MMMM d, yyyy'), time: Utilities.formatDate(d, tz_(), 'h:mm a') };
};

const pick_ = (o, keys) => { const out = {}; keys.forEach(k => { if (o[k] != null && o[k] !== '') out[k] = o[k]; }); return out; };

// Writes the automatic columns (status, given date, file, link...) back to the sheet row of this certificate
// A new row at the top of the data, formatted like the one under it
function insertRow_(sh, map) {
  const row = map[0].row;
  if (sh.getMaxRows() < row) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
  else sh.insertRowBefore(row);
  if (sh.getMaxRows() > row) {
    sh.getRange(row + 1, 1, 1, sh.getMaxColumns())
      .copyTo(sh.getRange(row, 1, 1, sh.getMaxColumns()), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  }
  return row;
}
const isIdTag_ = (menu, m) => /^(cert(ificate)?|letter)id$/.test(canon_(menu, m.tag));
// Column number of the certificate ID: from the column map, else the heading "Certificate ID"
function idColumn_(sh, map, menu, create) {
  const own = map.find(m => isIdTag_(menu, m));
  if (own) return colNum_(own.col);
  const head = map.length ? map[0].row - 1 : 0;
  if (head < 1) return 0;
  const last = Math.max(1, sh.getLastColumn());
  let col = 0;
  sh.getRange(1, 1, head, last).getDisplayValues().forEach(r => r.forEach((v, c) => { if (plain_(v) === 'certificateid' || plain_(v) === 'letterid') col = c + 1; }));
  if (!col && create) {
    col = Math.max.apply(null, [last].concat(map.map(m => colNum_(m.col)))) + 1;
    if (col > sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
    sh.getRange(head, col).setValue('Certificate ID');
  }
  return col;
}
const rowOf_ = (sh, col, certId) => sh.getLastRow() ? sh.getRange(1, col, sh.getLastRow(), 1).getValues().map(x => String(x[0]).trim()).lastIndexOf(certId) : -1;

// Writes what a decision produced to the sheet row of this certificate
function syncRow_(menu, certId, vals) {
  const map = parseMap_(menu.map);
  if (!menu.sheetId || !map.length) return;
  const sh = sheet_(menu);
  const idAt = idColumn_(sh, map, menu, true);
  if (!idAt) throw new Error('Keep a heading row above the first data row of the column map.');
  let i = rowOf_(sh, idAt, certId);
  if (i < 0) {
    // The row was removed or never written: write it again
    const row = insertRow_(sh, map);
    map.forEach(m => sh.getRange(row, colNum_(m.col)).setValue(safe_(get_(vals, m.tag))));
    sh.getRange(row, idAt).setValue(certId);
    i = row - 1;
  }
  const own = adminFields_(menu).map(m => m.tag);
  map.forEach(m => {
    if (isGen_(m.tag, menu) && !isIdTag_(menu, m)) sh.getRange(i + 1, colNum_(m.col)).setValue(safe_(get_(vals, m.tag)));
    else if ((own.indexOf(m.tag) >= 0 || isPic_(m)) && get_(vals, m.tag)) sh.getRange(i + 1, colNum_(m.col)).setValue(safe_(get_(vals, m.tag)));
  });
  const at = { row: map[0].row };
  addColumn_(sh, map, menu, at, i, vals, 'status', 'Status');
  addColumn_(sh, map, menu, at, i, vals, 'approvedby', 'Approved by:');
  addColumn_(sh, map, menu, at, i, vals, 'ornumber', 'O.R. Number');
  addColumn_(sh, map, menu, at, i, vals, 'expirydate', 'Expiry date');
  addColumn_(sh, map, menu, at, i, vals, 'expirytime', 'Expiry time');
  // One combined Signatory column when the column map has no signatory column of its own
  if (!map.some(m => isSigTag_(menu, m.tag))) addColumn_(sh, map, menu, at, i, Object.assign({}, vals, { signatory: vals.signedby }), 'signatory', 'Signatory');
}
function addColumn_(sh, map, menu, idCol, i, vals, tag, heading) {
  const value = get_(vals, tag), head = idCol.row - 1;
  const same = tag === 'ornumber' ? ['ornumber', 'receiptnumber'] : [tag];
  if (!value || head < 1 || map.some(m => same.indexOf(canon_(menu, m.tag)) >= 0)) return;
  const clean = v => String(v).toLowerCase().replace(/[^a-z]/g, '');
  const last = Math.max(1, sh.getLastColumn());
  let col = 0;
  sh.getRange(1, 1, head, last).getDisplayValues().forEach(r => r.forEach((v, c) => {
    if (clean(v) === clean(heading)) col = c + 1;
  }));
  if (!col) {
    col = Math.max.apply(null, [last].concat(map.map(m => colNum_(m.col)))) + 1;
    if (col > sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
    sh.getRange(head, col).setValue(heading);
  }
  sh.getRange(i + 1, col).setValue(safe_(value));
}

const lower_ = o => Object.keys(o).reduce((a, k) => { const l = k.toLowerCase(); if (!a[l]) a[l] = o[k]; return a; }, {});

function decisionVals_(r, menu, status) {
  const vals = lower_(JSON.parse(r[5])), now = stamp_();
  const row = live_(menu)[String(r[8])] || {};
  Object.keys(row).forEach(k => { if (k !== 'status' && !isGen_(k, menu)) vals[k] = row[k]; });
  // A letter body edited in the sheet is plain text again
  Object.keys(vals).forEach(k => { if (/^_rich_/.test(k) && richParse_(vals[k]).text !== String(vals[k.slice(6)] || '')) delete vals[k]; });
  aliases_(vals, String(r[8]));
  vals.menu = menu.title;
  vals.email = row.email || String(r[4]).replace(/^'/, '');
  vals.status = status;
  const done = status === 'Approved' || status === 'Rejected';
  vals.givendate = vals.giventhisdate = done ? now.date : '';
  vals.giventhistime = done ? now.time : '';
  vals.approvedby = vals.theadmin = vals.ornumber = vals.receiptnumber = vals.expirydate = vals.expirytime = '';
  return alias_(menu, vals);
}

// Puts the picked people into the signatory tags and returns the tags filled
function fillSigners_(vals, chosen) {
  const keys = [];
  chosen.forEach(c => Object.keys(c.person.values).forEach(tag => {
    (c.role.name ? [tag + c.role.name] : [tag, tag + '1']).forEach(k => { vals[k.toLowerCase()] = c.person.values[tag]; keys.push(k.toLowerCase()); });
  }));
  const title = n => n ? n.charAt(0).toUpperCase() + n.slice(1) : 'Signatory';
  vals.signedby = chosen.map(c => c.person.name + (chosen.length > 1 ? ' (' + title(c.role.name) + ')' : '')).join(', ');
  if (!vals.signatory) vals.signatory = vals.signedby;
  return keys.concat(['signatory', 'signedby']);
}

function process_(reqRow, picks, orNo, adminName, filled, preview) {
  const rs = book_().getSheetByName('Requests');
  const r = rs.getRange(reqRow, 1, 1, REQUEST_HEAD.length).getValues()[0];
  const menu = menus_().find(m => m.id === String(r[2]));
  if (!menu) throw new Error('This menu was deleted.');
  const certId = String(r[8]);
  const vals = decisionVals_(r, menu, 'Approved');
  const fill = adminFields_(menu), given = lower_(filled || {});
  const isOr = t => /^(ornumber|receiptnumber)$/.test(t);
  const receipt = clean_(given.ornumber || given.receiptnumber || orNo, 40);
  const askOr = menu.payment === '1' || fill.some(m => isOr(m.tag));
  if (askOr && !receipt && !preview) throw new Error((menu.payment === '1' ? 'This certificate needs payment. ' : '') + 'Enter the O.R. number before approving.');
  vals.ornumber = vals.receiptnumber = askOr ? receipt : '';
  fill.forEach(m => {
    if (isOr(m.tag)) return;
    const v = clean_(given[m.tag], 500);
    if (!v.trim() && !preview) throw new Error('Enter ' + m.label + ' before approving.');
    vals[m.tag] = fmtDate_(v);
  });
  let expires = '';
  if (menu.validDays > 0) {
    const until = new Date(Date.now() + menu.validDays * 86400000);
    expires = Utilities.formatDate(until, tz_(), 'yyyy-MM-dd HH:mm');
    vals.expirydate = Utilities.formatDate(until, tz_(), 'MMMM d, yyyy');
    vals.expirytime = Utilities.formatDate(until, tz_(), 'h:mm a');
  }
  const setup = signerSetup_(menu);
  const chosen = [];
  if (setup.roles.length) {
    if (!setup.configured) throw new Error('The slide has signatory tags. Type the signatory tab name under Settings, Signatories.');
    if (!setup.people.length) throw new Error('No signatories were found in the list.');
    const names = picks || Object.assign({}, setup.defaults, writerPicks_(vals));
    setup.roles.forEach(role => {
      const p = setup.people.find(x => x.name === names[role.key]);
      if (!p && preview) return;
      if (!p) throw new Error(picks ? 'Pick a signatory for ' + role.label + '.' : 'Set a default signatory for ' + role.label + ', or approve this request by hand.');
      if (chosen.some(c => c.person === p)) throw new Error('Pick a different person for each tag.');
      chosen.push({ role: role, person: p });
    });
  }
  // Visitor input must never fill a signatory tag
  Object.keys(vals).forEach(k => { if (isSigTag_(menu, k) || k.toLowerCase() === 'approvedby') delete vals[k]; });
  const sigKeys = fillSigners_(vals, chosen);
  vals.approvedby = vals.theadmin = adminName || 'Automatic';
  vals.recordv = '2';
  const longLink = siteUrl_() + '?verify=' + encodeURIComponent(certId);
  vals.verifylink = preview ? longLink : shorten_(longLink);
  let note = vals.verifylink === longLink && shortOn_() ? 'Link shortener failed, so the full link was used.' + (shortErr_ ? ' (' + shortErr_.slice(0, 200) + ')' : '') : shortVia_ && shortOn_() && ['is.gd', 'v.gd', 'tinyurl.com', 'da.gd', 'clck.ru'].indexOf(shortVia_) >= 0 && shortVia_ !== host_(shortSite_()) ? 'Your link shortener failed (limit reached?), so ' + shortVia_ + ' made the short link.' : '';
  const addNote = text => note = (note ? note + ' ' : '') + text;
  const signatures = chosen.map(c => {
    let blob = null;
    if (c.person.image) {
      try { blob = signatureBlob_(c.person.image); }
      catch (e) { addNote('Signature image for ' + c.role.label + ' not found: ' + e.message); }
    }
    return { key: c.role.key, label: c.role.label, name: c.person.name, blob: blob };
  });
  alias_(menu, vals);
  let pdf = null;
  if (menu.templateId && menu.folderId) {
    const made = makePdf_(menu, vals, certId, signatures);
    pdf = made.file;
    if (preview) {
      const bytes = pdf.getBlob().getBytes();
      try { pdf.setTrashed(true); } catch (e) {}
      return Utilities.base64Encode(bytes);
    }
    vals.fileid = pdf.getId();
    if (made.missing.length) addNote('No signature box in the slide for ' + made.missing.join(', ') + '.');
    alias_(menu, vals);
  }
  if (preview) throw new Error('Add the template and the Drive folder for this subheader first, then Save.');

  if (menu.sheetId || !menu.writer) try { syncRow_(menu, certId, vals); } catch (e) { addNote('Sheet not updated: ' + e.message); }
  liveCache_ = {};
  rs.getRange(reqRow, 8).setValue('Approved');
  rs.getRange(reqRow, 10).setValue(JSON.stringify({ name: get_(vals, 'Name'), given: vals.givendate, file: vals.fileid || '', link: vals.verifylink, expires: expires,
    extra: pick_(vals, ['givendate', 'giventhisdate', 'giventhistime', 'fileid', 'verifylink', 'ornumber', 'receiptnumber', 'expirydate', 'expirytime', 'approvedby'].concat(fill.map(m => m.tag), picFields_(menu).map(m => m.tag), sigKeys).concat(['recordv'])) }));
  rs.getRange(reqRow, 11).setValue(note);
  rs.getRange(1, 12).setValue('Approved by');
  rs.getRange(reqRow, 12).setValue(safe_(vals.approvedby));
  rs.getRange(1, 13, 1, 2).setValues([['O.R. number', 'Expiry date']]);
  rs.getRange(reqRow, 13, 1, 2).setValues([[safe_(vals.ornumber), vals.expirydate]]);
  rs.getRange(1, 15).setValue('Signatory');
  rs.getRange(reqRow, 15).setValue(safe_(vals.signedby));
  const raw = menu.message || DEFAULT_APPROVED;
  let body = fill_(raw, vals);
  if (!/\{\{\s*Verifylink/i.test(raw)) body += '\n\nVerify: ' + vals.verifylink;
  if (menu.okNotify === '0') return;
  try {
    MailApp.sendEmail({
      to: vals.email, subject: fill_(menu.subject || DEFAULT_APPROVED_SUBJECT, vals), body: body,
      attachments: pdf ? [pdf.getBlob()] : [], name: 'AVIMS | Aurora Veterinary Information Management System'
    });
  } catch (e) {
    rs.getRange(reqRow, 11).setValue('Email failed: ' + e.message);
    throw new Error('Approved, but the email failed: ' + e.message);
  }
}

function reject_(reqRow) {
  const rs = book_().getSheetByName('Requests');
  const r = rs.getRange(reqRow, 1, 1, REQUEST_HEAD.length).getValues()[0];
  const menu = menus_().find(m => m.id === String(r[2]));
  rs.getRange(reqRow, 8).setValue('Rejected');
  if (!menu) return;
  const vals = decisionVals_(r, menu, 'Rejected');
  rs.getRange(reqRow, 10).setValue(JSON.stringify({ name: get_(vals, 'Name'), given: vals.givendate,
    extra: pick_(vals, ['givendate', 'giventhisdate', 'giventhistime']) }));
  try { syncRow_(menu, String(r[8]), vals); } catch (e) { rs.getRange(reqRow, 11).setValue('Sheet: ' + e.message); }
  if (menu.rejNotify === '0') return;
  try {
    MailApp.sendEmail({ to: vals.email, subject: fill_(menu.rejSubject || DEFAULT_REJECTED_SUBJECT, vals),
      body: fill_(menu.rejMessage || DEFAULT_REJECTED, vals), name: 'AVIMS | Aurora Veterinary Information Management System' });
  } catch (e) { rs.getRange(reqRow, 11).setValue('Rejection email failed: ' + e.message); }
}

const numKey_ = (menuId, year) => 'CN_' + menuId + '_' + year;
const hasNumber_ = menu => { try { return !!menu.numPrefix || parseMap_(menu.map).some(m => /^(cert(ificate)?|letter)number$/.test(canon_(menu, m.tag))); } catch (e) { return !!menu.numPrefix; } };
const yearOf_ = d => Utilities.formatDate(d, tz_(), 'yyyy');
// Prefix CA- gives CA-2026-0001. A prefix with {YYYY} places the year itself: AVIMS/{YYYY}/ gives AVIMS/2026/0001.
const fmtNumber_ = (menu, year, n) => {
  const p = String(menu.numPrefix || '');
  const head = p.indexOf('{YYYY}') >= 0 ? p.split('{YYYY}').join(year) : p + year + '-';
  return head + String(n).padStart(4, '0');
};
const peekNumber_ = menu => { const y = yearOf_(new Date()); return fmtNumber_(menu, y, Number(props_().getProperty(numKey_(menu.id, y)) || 0) + 1); };
function nextNumber_(menu, now) {
  const y = yearOf_(now), k = numKey_(menu.id, y);
  const n = Number(props_().getProperty(k) || 0) + 1;
  props_().setProperty(k, String(n));
  return fmtNumber_(menu, y, n);
}

// 8 random letters (no I, L or O) after the prefix, checked against issued IDs
function newCertId_(prefix) {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const used = rows_('Requests').map(r => String(r[8]));
  for (let t = 0; t < 20; t++) {
    const hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    let code = '';
    for (let i = 0; i < 8; i++) code += letters.charAt(parseInt(hex.substr(i * 2, 2), 16) % letters.length);
    if (used.indexOf(prefix + code) < 0) return prefix + code;
  }
  throw new Error('Could not make a unique ID. Try again.');
}

// ---- Review ----

const norm_ = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const parse_ = j => { try { return JSON.parse(j) || {}; } catch (e) { return {}; } };
const put_ = (sh, r, c, vals) => sh.getRange(r, c, vals.length, vals[0].length).setValues(vals);
const stat_ = r => r[7] === 'Sent' ? 'Approved' : r[7];

// One request with the person's data and any earlier requests from the same email or name
function getReview(key, requestId) {
  const all = rows_('Requests');
  const cur = all.find(r => String(r[0]) === String(requestId));
  if (!cur) throw new Error('Request not found.');
  const me = allowKid_(key, cur[2]);
  const menus = menus_(), here = rec_(cur, menus);
  const email = norm_(here.email), name = norm_(here.vals.name);
  const from = here.vals.fromthisdate, to = here.vals.tothisdate;
  const history = [];
  let duplicate = false;
  // Only this subheader's requests and the rows of its own sheet tab
  const own = all.filter(r => String(r[2]) === String(cur[2]));
  own.forEach(r => {
    const x = r === cur ? here : rec_(r, menus);
    const sameEmail = norm_(x.email) === email, sameName = !!name && norm_(x.vals.name) === name;
    if (r !== cur && !sameEmail && !sameName) return;
    const sameDates = !!from && x.vals.fromthisdate === from && x.vals.tothisdate === to;
    if (r !== cur && sameDates && x.status !== 'Rejected' && x.status !== 'Deleted') duplicate = true;
    const data = Object.assign({}, x.vals);
    Object.keys(lower_(x.info.extra || {})).forEach(k => { if (!data[k]) data[k] = lower_(x.info.extra)[k]; });
    ['certid', 'certificateid', 'status', 'name', 'email', 'theadmin', 'signedby'].forEach(k => delete data[k]);
    history.push(Object.assign({}, data, {
      Link: bucket_(x.status) === 'Approved' ? certLink_(x) : '',
      Submitted: Utilities.formatDate(x.date, tz_(), 'yyyy-MM-dd HH:mm'), Certificate: unsafe_(r[3]), 'Certificate ID': String(r[8]),
      Status: bucket_(x.status) === 'Approved' && expired_(x.expires) ? 'Expired' : x.status, Name: x.vals.name || '', Email: x.email,
      Match: r === cur ? 'this request' : [sameEmail ? 'same email' : '', sameName ? 'same name' : '', sameDates ? 'same dates' : ''].filter(Boolean).join(', ')
    }));
  });
  history.reverse();
  const known = own.map(r => String(r[8]));
  const rows = here.menu ? live_(here.menu) : {};
  Object.keys(rows).forEach(id => {
    if (known.indexOf(id) >= 0) return;
    const row = rows[id], who = row.name || row.petowner || '';
    const sameEmail = !!email && norm_(row.email) === email, sameName = !!name && norm_(who) === name;
    if (!sameEmail && !sameName) return;
    const data = Object.assign({}, row);
    ['certid', 'certificateid', 'status', 'name', 'email', 'theadmin', 'signedby'].forEach(k => delete data[k]);
    history.push(Object.assign(data, { Link: '', Submitted: row.date || '', Certificate: here.menu.title, 'Certificate ID': id.charAt(0) === '#' ? '' : id,
      Status: row.status || 'In the sheet', Name: who, Email: row.email || '', Match: [sameEmail ? 'same email' : '', sameName ? 'same name' : ''].filter(Boolean).join(', ') }));
  });
  return { history: history.slice(0, 50), duplicate: duplicate };
}

// ---- Dashboards: the admin adds each one; nothing is created for you ----

const DASH_TYPES = ['pie', 'donut', 'bar', 'column', 'line', 'progress', 'number'];
const dashList_ = () => JSON.parse(props_().getProperty('DBLIST') || '[]');
const dash_ = id => { const j = props_().getProperty('DB_' + id); return j ? JSON.parse(j) : null; };
const dashAll_ = () => dashList_().map(dash_).filter(Boolean);
const menuTitle_ = id => { const j = props_().getProperty('MENU_' + id); return j ? JSON.parse(j).title : ''; };

function dashFolder_(name) {
  if (!name) throw new Error('Fill in the Drive folder, then Save.');
  if (/drive\.google\.com|^[-\w]{25,}$/.test(name)) return DriveApp.getFolderById(id_(name));
  const it = DriveApp.getFoldersByName(name);
  if (!it.hasNext()) throw new Error('Folder "' + name + '" was not found.');
  return it.next();
}

function dashBook_(cfg) {
  const own = JSON.parse(props_().getProperty('MENU_' + cfg.menuId) || '{}');
  if (!cfg.sheet) {
    if (!own.sheetId) throw new Error('Set the Google Sheet in the subheader, under Google fields and info.');
    const home = cfg.folder ? dashFolder_(cfg.folder) : own.folderId ? DriveApp.getFolderById(own.folderId) : null;
    return { ss: SpreadsheetApp.openById(own.sheetId), folder: home };
  }
  const folder = dashFolder_(cfg.folder);
  const files = folder.getFilesByName(cfg.sheet);
  while (files.hasNext()) {
    const f = files.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return { ss: SpreadsheetApp.openById(f.getId()), folder: folder };
  }
  throw new Error('Sheet "' + cfg.sheet + '" was not found in folder "' + folder.getName() + '".');
}

function readCard_(sh, c) {
  const last = sh.getLastRow();
  const from = Math.max(1, Number(c.from) || 1), to = Math.min(last, Number(c.to) || last);
  const n = to - from + 1;
  const col = x => colNum_(String(x).toUpperCase());
  let items = [];
  if (n > 0 && c.countBy) {
    const seen = {};
    sh.getRange(from, col(c.countBy), n, 1).getValues().forEach(r => {
      const v = String(r[0]).trim();
      if (v) (seen[v.toLowerCase()] = seen[v.toLowerCase()] || { label: v, value: 0 }).value++;
    });
    items = Object.keys(seen).map(k => seen[k]).sort((a, b) => b.value - a.value);
  } else if (n > 0 && c.values) {
    const vals = sh.getRange(from, col(c.values), n, 1).getValues();
    const labs = c.labels ? sh.getRange(from, col(c.labels), n, 1).getValues() : null;
    vals.forEach((r, i) => {
      const v = Number(String(r[0]).replace(/,/g, ''));
      if (r[0] !== '' && !isNaN(v)) items.push({ label: labs ? String(labs[i][0]).trim() : '', value: v });
    });
  }
  if (c.type === 'progress' || c.type === 'number') items = [{ label: c.title, value: items.reduce((a, b) => a + b.value, 0) }];
  return { id: c.id, title: c.title, type: c.type, target: Number(c.target) || 0, items: items.slice(0, 30), pub: !!c.pub };
}

function computeDash_(cfg, onlyPub) {
  const cards = cfg.cards.filter(c => !onlyPub || c.pub);
  const blank = (c, error) => ({ id: c.id, group: c.group || '', title: c.title, type: c.type, target: 0, items: [], pub: !!c.pub, error: error || '' });
  if (!cards.length) return { cards: [], error: '' };
  try {
    const ss = dashBook_(cfg).ss;
    return { cards: cards.map(c => {
      try {
        const sh = ss.getSheetByName(c.tab);
        if (!sh) throw new Error('Tab "' + c.tab + '" was not found.');
        return Object.assign(readCard_(sh, c), { group: c.group || '' });
      } catch (e) { return blank(c, e.message); }
    }), error: '' };
  } catch (e) {
    return { cards: cards.map(c => blank(c)), error: e.message };
  }
}

function getDashData(key, dashId) {
  allow_(key, dashId);
  const cfg = dash_(dashId);
  return Object.assign(cfg ? computeDash_(cfg, false) : { cards: [], error: '' }, { age: 0 });
}

// Visitors only get cards switched to public, only chart numbers, and never the folder, sheet or tab names
function getPublicDash(dashId) {
  dashId = String(dashId).replace(/\D/g, '').slice(0, 20);
  const menu = menus_().find(m => m.id === dashId);
  if (!menu || typeOf_(menu) !== 'dash' || closedToVisitors_(menu)) return { title: '', cards: [], error: '' };
  const cache = CacheService.getScriptCache(), ck = 'db_' + dashId;
  const hit = cache.get(ck);
  if (hit) { const o = JSON.parse(hit); o.age = Date.now() - o.at; return o; }
  const cfg = dash_(dashId);
  if (!cfg) return { title: menu.title, cards: [], error: '' };
  const r = computeDash_(cfg, true);
  const out = { title: menu.title, cards: r.cards.map(c => { delete c.error; return c; }), error: r.error ? 'Not available right now.' : '', at: Date.now(), age: 0 };
  cache.put(ck, JSON.stringify(out), 300);
  return out;
}

// The dashboard of a dashboard-type subheader: its id is the subheader's id
function saveDash(key, d) {
  const id = String(d.menuId || d.id || '');
  const menu = menus_().find(m => m.id === id);
  if (!menu || typeOf_(menu) !== 'dash') throw new Error('Make a subheader of type Dashboard first.');
  const me = allow_(key, id);
  const old = dash_(id);
  if (!me.main) d = Object.assign({}, d, { folder: old ? old.folder : '', sheet: old ? old.sheet : '', exportTab: old ? old.exportTab : '' });
  return writeFor_(key, id, () => locked_(() => {
    const colv = v => {
      v = clean_(v, 3).toUpperCase();
      if (v && !/^[A-Z]{1,3}$/.test(v)) throw new Error('Columns are letters, like A or B.');
      return v;
    };
    const num = v => { v = Math.floor(Number(v)); return v > 0 ? v : ''; };
    const out = {
      id: id, menuId: id, folder: clean_(d.folder, 200), sheet: clean_(d.sheet, 120), exportTab: clean_(d.exportTab, 60),
      cards: (d.cards || []).slice(0, 12).map((c, i) => {
        const title = clean_(c.title, 60), tab = clean_(c.tab, 60);
        if (!title || !tab) throw new Error('Every card needs a title and a sheet tab.');
        return {
          id: /^\w{1,30}$/.test(c.id) ? c.id : 'c' + Date.now() + i, title: title, tab: tab,
          type: DASH_TYPES.indexOf(c.type) >= 0 ? c.type : 'bar',
          labels: colv(c.labels), values: colv(c.values), countBy: colv(c.countBy),
          from: num(c.from), to: num(c.to), target: Number(c.target) > 0 ? Number(c.target) : '',
          group: clean_(c.group, 40), pub: c.pub === true || c.pub === '1'
        };
      })
    };
    const json = JSON.stringify(out);
    if (Utilities.newBlob(json).getBytes().length > 9000) throw new Error('Too much text in this dashboard. Remove a card.');
    props_().setProperty('DB_' + id, json);
    const list = dashList_();
    if (list.indexOf(id) < 0) { list.push(id); props_().setProperty('DBLIST', JSON.stringify(list)); }
    CacheService.getScriptCache().remove('db_' + id);
  }));
}

function dropDash_(id) {
  props_().deleteProperty('DB_' + id);
  props_().setProperty('DBLIST', JSON.stringify(dashList_().filter(x => x !== String(id))));
  CacheService.getScriptCache().remove('db_' + id);
}

function toggleCard(key, dashId, cardId) {
  return writeFor_(key, dashId, () => locked_(() => {
    const cfg = dash_(dashId), c = cfg && cfg.cards.find(x => x.id === cardId);
    if (!c) throw new Error('Card not found.');
    c.pub = !c.pub;
    props_().setProperty('DB_' + dashId, JSON.stringify(cfg));
    CacheService.getScriptCache().remove('db_' + dashId);
  }));
}

// Exports the one sheet tab the admin named, as a PDF
function exportDashTab(key, dashId) {
  allow_(key, dashId);
  const cfg = dash_(dashId);
  if (!cfg || !cfg.exportTab) throw new Error('Set the export sheet tab first.');
  const book = dashBook_(cfg);
  const sh = book.ss.getSheetByName(cfg.exportTab);
  if (!sh) throw new Error('Tab "' + cfg.exportTab + '" was not found.');
  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + book.ss.getId() + '/export?format=pdf&gid=' + sh.getSheetId()
    + '&portrait=true&size=A4&fitw=true&gridlines=false&printtitle=false&sheetnames=false&pagenumbers=false',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Could not export the tab (error ' + res.getResponseCode() + ').');
  const name = (menuTitle_(cfg.menuId) + ' - ' + cfg.exportTab).replace(/[\\/:*?"<>|]/g, '') + '.pdf';
  const pdf = res.getBlob().setName(name);
  try { book.folder.createFile(pdf.copyBlob().setName(name)); } catch (e) {}
  return { name: name, pdf: Utilities.base64Encode(pdf.getBytes()) };
}

function setNote_(row, text) {
  book_().getSheetByName('Requests').getRange(row, 11).setValue(String(text).slice(0, 300));
}

function approve_(row, picks, orNo, adminName, filled) {
  try { process_(row, picks, orNo, adminName, filled); } catch (e) { setNote_(row, e.message); throw e; }
}

// Who hears about a subheader: its admins, the main admin and its extra addresses, never another subheader's admin
function recipients_(menu) {
  const split = v => String(v || '').split(/[\s,;]+/).filter(Boolean);
  const admins = admins_(), list = nav_(), mine = a => !!menu && rights_(a, list).menus.indexOf(menu.id) >= 0;
  const own = admins.filter(mine).map(a => a.email).concat(props_().getProperty('MAIN_EMAIL') || '').filter(Boolean);
  const extra = menu && menu.adminEmails != null ? menu.adminEmails : props_().getProperty('ADMIN_EMAILS');
  const others = admins.filter(a => !mine(a) && a.email).map(a => a.email.toLowerCase());
  const out = [];
  own.concat(split(extra)).forEach(e => {
    const l = e.toLowerCase();
    if (out.some(x => x.toLowerCase() === l)) return;
    if (others.indexOf(l) >= 0 && !own.some(x => x.toLowerCase() === l)) return;
    out.push(e);
  });
  return out;
}

function notify_(subject, body, menu) {
  const to = recipients_(menu).join(',');
  if (!to) return;
  try {
    MailApp.sendEmail({ to: to, subject: subject, name: 'AVIMS | Aurora Veterinary Information Management System',
      body: body + '\n\nOpen the site and sign in to review: ' + siteUrl_() });
  } catch (e) {}
}

// Who can see a header, subheader or child: everyone ('all'), admins only, or the main admin only
const whoOf_ = x => x && (x.who === 'admin' || x.who === 'main') ? x.who : 'all';
const KID_KEYS = ['Writtee', 'Pending', 'Approved', 'Rejected', 'Deleted', 'Cancelled', 'Expired'];
const kidSet_ = (menu, k) => Object.assign({ who: k === 'Writtee' ? 'all' : 'admin', visitor: '1' }, (menu.kids || {})[k] || {});
// The header a subheader sits under
function headerOf_(menuId, list) {
  let head = null, found = null;
  (list || nav_()).forEach(e => { if (e.t === 'h') head = e; else if (e.id === menuId) found = head; });
  return found;
}
// Hidden from visitors: the subheader, its header, or (for the Writter) its Writtee child is for admins only
function hiddenFromVisitors_(menu, list) {
  const head = headerOf_(menu.id, list);
  return whoOf_(menu) !== 'all' || (head && whoOf_(head) !== 'all') || (menu.writer && kidSet_(menu, 'Writtee').who !== 'all');
}
// A header or subheader (or the Writtee child) locked for visitors
function closedToVisitors_(menu) {
  if (menu.visitor === '0' || (menu.writer && kidSet_(menu, 'Writtee').visitor === '0')) return true;
  const head = headerOf_(menu.id);
  return !!head && head.visitor === '0';
}
// A child list (Pending, Sent Files, ...) an admin may open
function kidOk_(me, menu, kid) {
  if (me.main) return true;
  if (kidSet_(menu, kid).who === 'main') return false;
  const mine = me.pages.filter(p => p.indexOf('k:' + menu.id + ':') === 0);
  if ((me.kidMenus || []).indexOf(String(menu.id)) >= 0) return mine.indexOf('k:' + menu.id + ':' + kid) >= 0;
  return !mine.length || mine.indexOf('k:' + menu.id + ':' + kid) >= 0;
}
const adminCan_ = (key, menuId) => { try { return !!key && can_(auth_(key), menuId); } catch (e) { return false; } };

function submitForm(menuId, values, adminKey) { return submitCore_(menuId, values, adminKey); }
// extra is only set by the server (the Google Docs letter flow), never by the page
function submitCore_(menuId, values, adminKey, extra) {
  const menu = menus_().find(m => m.id === menuId);
  if (!menu) throw new Error('This menu is no longer available.');
  if ((menu.delivery === 'locked' || closedToVisitors_(menu) || hiddenFromVisitors_(menu)) && !adminCan_(adminKey, menu.id)) throw new Error('This is not available right now.');
  const pics = picFields_(menu);
  const keys = Object.keys(values || {}).filter(k => !pics.some(m => m.tag === k.toLowerCase())).slice(0, 60);
  const emailKey = keys.find(k => /e-?mail/i.test(k));
  const email = clean_(values && values[emailKey], 120);
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw new Error('Enter a valid email address.');

  // One request per email and menu within the wait time set for that menu
  const cache = CacheService.getScriptCache();
  const stamp = menuId + ':' + email.toLowerCase();
  const wait = menu.waitSec == null ? 60 : Number(menu.waitSec);
  const vals = {};
  const longOnes = mapOf_(menu).filter(m => !m.auto && (m.type === 'list' || m.type === 'body'));
  keys.forEach(k => {
    const low = clean_(k, 60).toLowerCase(), lg = longOnes.find(m => m.tag === low);
    vals[low] = lg ? clean_(values[k], 40000) : fmtDate_(clean_(values[k], 2000));
  });
  const own = adminFields_(menu).map(m => m.tag);
  Object.keys(vals).forEach(k => { if (isSigTag_(menu, k) || k.toLowerCase() === 'approvedby' || own.indexOf(k) >= 0 || /^_/.test(k)) delete vals[k]; });
  longOnes.forEach(m => {
    if (vals[m.tag] == null) return;
    if (m.type === 'list') vals[m.tag] = formatList_(vals[m.tag], m.style);
    else { const r = richParse_(vals[m.tag]); vals[m.tag] = r.text; if (r.html) vals['_rich_' + m.tag] = r.html; }
  });
  const photos = [];
  pics.forEach(m => {
    const k = Object.keys(values || {}).find(x => x.toLowerCase() === m.tag);
    const found = String(k ? values[k] : '').match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+\/]+=*)$/);
    if (!found) {
      if (m.required) throw new Error(m.label + ' is required.');
      return;
    }
    if (found[2].length > 4000000) throw new Error(m.label + ': the photo is too large.');
    photos.push({ tag: m.tag, type: 'image/' + found[1], data: found[2] });
  });
  const photoFolder = menu.photoFolderId || menu.folderId;
  if (photos.length && !photoFolder) throw new Error('Photos cannot be received yet. Please tell the office.');
  parseMap_(menu.map).forEach(m => {
    // Locked fields always carry the value set in the column map
    if ((m.readonly || m.value) && ['date', 'time'].indexOf(m.tag) < 0 && !isGen_(m.tag, menu) && (m.readonly || !get_(vals, m.tag))) vals[m.tag] = m.value;
    if (!extra && m.required && !m.readonly && !m.auto && !isPic_(m) && !isGen_(m.tag, menu) && !get_(vals, m.tag).trim()) {
      throw new Error(m.label + ' is required.');
    }
  });
  const now = new Date();

  const reqRow = locked_(() => {
    const left = Math.ceil(wait - (Date.now() - Number(cache.get(stamp) || 0)) / 1000);
    if (left > 0) throw new Error('Please wait ' + left + ' seconds before sending again.');
    // Prefix such as AVIMS-{YYYY}- or EVENT-2026-; each prefix counts on its own
    const prefix = (menu.prefix || 'AVIMS-{YYYY}-').replace('{YYYY}', Utilities.formatDate(now, tz_(), 'yyyy'));
    const certId = newCertId_(prefix);
    const all = Object.assign({}, vals, {
      date: Utilities.formatDate(now, tz_(), 'MMMM d, yyyy'),
      time: Utilities.formatDate(now, tz_(), 'h:mm a'),
      certid: certId, certificateid: certId, status: 'Pending'
    });
    if (hasNumber_(menu)) all.certnumber = all.certificatenumber = all.letternumber = nextNumber_(menu, now);
    photos.forEach(p => all[p.tag] = DriveApp.getFolderById(photoFolder)
      .createFile(Utilities.newBlob(Utilities.base64Decode(p.data), p.type, certId + '-' + p.tag + (p.type === 'image/png' ? '.png' : '.jpg'))).getUrl());
    alias_(menu, all);
    Object.assign(all, extra || {});
    let note = '';
    try {
      const map = parseMap_(menu.map);
      if (menu.sheetId && map.length) {
        const sh = sheet_(menu);
        const row = insertRow_(sh, map);
        map.forEach(m => sh.getRange(row, colNum_(m.col)).setValue(safe_(get_(all, m.tag))));
        // The row is found again by its certificate ID, so it always has a column
        const idAt = idColumn_(sh, map, menu, true);
        if (idAt) sh.getRange(row, idAt).setValue(certId);
      }
    } catch (e) { note = 'Sheet: ' + e.message; }
    const rs = book_().getSheetByName('Requests');
    rs.appendRow([Utilities.getUuid(), now, menuId, safe_(menu.title), safe_(email),
      JSON.stringify(all), menu.delivery, 'Pending', certId, '', note]);
    if (wait > 0) cache.put(stamp, String(Date.now()), wait);
    return rs.getLastRow();
  });

  const rs = book_().getSheetByName('Requests');
  const made_ = { requestId: String(rs.getRange(reqRow, 1).getValue()), certId: String(rs.getRange(reqRow, 9).getValue()), number: String(get_(lower_(JSON.parse(rs.getRange(reqRow, 6).getValue())), 'certnumber')) };
  const who = get_(vals, 'Name') + ' - ' + menu.title + ' - ' + rs.getRange(reqRow, 9).getValue();
  let waiting = '';
  if (menu.delivery === 'instant') {
    try { waiting = menu.payment === '1' ? 'Payment: an O.R. number is needed.' : adminFields_(menu).length ? 'The admin has fields to fill in.' : noDefault_(signerSetup_(menu)); } catch (e) { waiting = e.message; }
    if (waiting) setNote_(reqRow, 'Waiting for approval. ' + waiting);
  }
  if (menu.delivery !== 'instant' || waiting) {
    notify_('Request needs approval: ' + menu.title, who, menu);
    return { status: 'Pending', wait: wait, requestId: made_.requestId, certId: made_.certId, number: made_.number };
  }
  try { approve_(reqRow); } catch (e) {}
  const status = rs.getRange(reqRow, 8).getValue();
  notify_((status === 'Approved' ? 'Issued automatically: ' : 'Instant request failed: ') + menu.title,
    who + (status === 'Approved' ? '' : '\n' + rs.getRange(reqRow, 11).getValue()), menu);
  return { status: status, wait: wait, requestId: made_.requestId, certId: made_.certId, number: made_.number };
}

// What the approval box asks for: signatories, the admin's own fields and the visitor's photos
function approvalInfo(key, requestId, light) {
  const menuId = menuOfRequest_(requestId);
  allowKid_(key, menuId);
  const menu = menuById_(menuId);
  const r = rows_('Requests').find(x => String(x[0]) === String(requestId));
  const vals = decisionVals_(r, menu, 'Approved');
  const out = getSigners(key, menuId);
  const wp = writerPicks_(vals);
  Object.keys(wp).forEach(k => { if (out.roles.some(r => r.key === k) && out.people.some(p => p.name === wp[k])) out.defaults[k] = wp[k]; });
  out.doc = get_(vals, '_draft') ? docUrl_(get_(vals, '_draft')) : '';
  // Each hidden field shows what is already known, or its placeholder
  out.fill = adminFields_(menu).map(m => {
    const date = !m.options.length && /date|birth/.test(m.tag);
    let value = String(get_(vals, m.tag) || m.value || '');
    if (date && value && !/^\d{4}-\d\d-\d\d$/.test(value)) value = day_(value) || value;
    return { tag: m.tag, label: m.label, options: m.options, value: value,
      type: m.options.length ? m.type : date && (!value || /^\d{4}-\d\d-\d\d$/.test(value)) ? 'date' : 'text',
      placeholder: m.hint ? 'ex. ' + m.hint.replace(/^ex\.\s*/i, '') : '' };
  });
  // Approving several at once does not load the pictures
  out.photos = light ? [] : picFields_(menu).filter(m => get_(vals, m.tag)).map(m => {
    const photo = { label: m.label, url: get_(vals, m.tag), data: '' };
    try {
      const blob = DriveApp.getFileById(id_(photo.url)).getBlob();
      photo.data = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    } catch (e) {}
    return photo;
  });
  return out;
}

function decide(key, requestId, approve, picks, orNo, filled) {
  const me = allowKid_(key, menuOfRequest_(requestId));
  if (!kidOk_(me, menuById_(menuOfRequest_(requestId)) || {}, 'Pending')) throw new Error('Your admin account does not include the Pending list of this subheader.');
  let note = '';
  const out = writeFor_(key, menuOfRequest_(requestId), () => {
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    if (rec_(rows_('Requests')[row - 2], menus_()).status !== 'Pending') throw new Error('Already handled.');
    if (approve) approve_(row, picks, orNo, me.name, filled); else reject_(row);
    note = String(rows_('Requests')[row - 2][10] || '');
    const r = rows_('Requests')[row - 2], rec = rec_(r, menus_());
    notify_((approve ? 'Approved: ' : 'Rejected: ') + unsafe_(r[3]), (rec.vals.name || rec.email) + ' - ' + r[8] + '\n' + (approve ? 'Approved' : 'Rejected') + ' by ' + me.name, rec.menu);
  });
  if (note) out.notice = (approve ? 'Approved. ' : 'Rejected. ') + note;
  return out;
}

function writerPicks_(vals) { try { return JSON.parse(get_(vals, '_picks') || '{}') || {}; } catch (e) { return {}; } }
// The admin sees the letter as it will print before approving it: a PDF made like the real one, then removed from Drive
function previewRequest(key, requestId, picks, filled) {
  const menuId = menuOfRequest_(requestId);
  const me = allowKid_(key, menuId);
  if (!kidOk_(me, menuById_(menuId) || {}, 'Pending')) throw new Error('Your admin account does not include the Pending list of this subheader.');
  return locked_(() => {
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    if (rec_(rows_('Requests')[row - 2], menus_()).status !== 'Pending') throw new Error('Only pending requests can be previewed.');
    return { pdf: process_(row, picks, '', me.name, filled, true), name: requestId + ' (preview).pdf' };
  });
}

// ---- Writtee in Google Docs: the writer gets a copy of the template (fixed header and footer), writes in Google Docs,
// picks the signatories and sends it. The admin previews, may edit the same document, and approves. The ID, number, QR and signatures are added then.
const DRAFT_HEAD = ['Doc ID', 'Email', 'Name', 'Menu ID', 'Created', 'Request ID', 'Size'];
const docUrl_ = id => 'https://docs.google.com/document/d/' + id + '/edit';
function draftsSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName('Drafts');
  if (!sh) { sh = ss.insertSheet('Drafts'); sh.getRange(1, 1, 1, DRAFT_HEAD.length).setValues([DRAFT_HEAD]); }
  return sh;
}
const draftRows_ = () => { const sh = draftsSheet_(); return sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, DRAFT_HEAD.length).getDisplayValues(); };
const emailOk_ = e => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e);
function letterMenu_(menuId, asAdminKey) {
  const menu = menus_().find(m => m.id === String(menuId));
  if (!menu || !menu.writer) throw new Error('This page is not available.');
  if ((closedToVisitors_(menu) || hiddenFromVisitors_(menu)) && !adminCan_(asAdminKey, menu.id)) throw new Error('This is not available right now.');
  return menu;
}
const sizeTemplate_ = (menu, size) => menu['template' + size] || menu.templateId || '';
// Paper sizes that have a Google Docs template
function letterSizes_(menu) {
  const out = Object.keys(PAGE_SIZES).filter(s => menu['template' + s]);
  return out.length ? out : menu.templateId ? [PAGE_SIZES[menu.pageSize] ? menu.pageSize : 'A4'] : [];
}
// Step 1: a copy of the template for the writer, shared with their Google account
function startLetter(menuId, name, email, size, adminKey) {
  const menu = letterMenu_(menuId, adminKey);
  name = clean_(name, 80); email = clean_(email, 120).toLowerCase();
  if (!name) throw new Error('Type your name.');
  if (!emailOk_(email)) throw new Error('Enter a valid email address. It must be a Google account to edit the document.');
  const sizes = letterSizes_(menu);
  size = sizes.indexOf(size) >= 0 ? size : sizes[0];
  const tpl = sizeTemplate_(menu, size);
  if (!tpl || !menu.folderId) throw new Error('The Google Docs template and the Drive folder are not set up yet. Please tell the office.');
  if (tplKind_(tpl) !== 'doc') throw new Error('The template for this paper size must be a Google Docs file.');
  const cache = CacheService.getScriptCache(), k = 'LT_' + email;
  const n = Number(cache.get(k) || 0);
  if (n >= 8) throw new Error('Too many new letters from this email. Try again in an hour.');
  cache.put(k, String(n + 1), 3600);
  const stamp = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm');
  const copy = DriveApp.getFileById(tpl).makeCopy('DRAFT - ' + name + ' - ' + stamp, DriveApp.getFolderById(menu.folderId));
  let shared = 'email';
  try { copy.addEditor(email); }
  catch (e) {
    shared = 'link';
    try { copy.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.EDIT); } catch (e2) { throw new Error('The document could not be shared with ' + email + '. Use a Google account email.'); }
  }
  try { recipients_(menu).forEach(a => { try { copy.addEditor(a); } catch (e) {} }); } catch (e) {}
  const sh = draftsSheet_();
  sh.getRange(sh.getLastRow() + 1, 1, 1, DRAFT_HEAD.length).setValues([[copy.getId(), safe_(email), safe_(name), menu.id, stamp, '', size]]);
  return { id: copy.getId(), url: docUrl_(copy.getId()), shared: shared, size: size };
}
// The names a writer can pick, without any signature link
function letterSigners(menuId, adminKey) {
  const menu = letterMenu_(menuId, adminKey);
  const s = signerSetup_(menu);
  return { configured: s.configured, roles: s.roles.map(r => ({ key: r.key, label: r.label })), people: s.people.map(p => ({ name: p.name, position: p.position || '' })) };
}
const draftOf_ = (docId, email) => draftRows_().map((r, i) => ({ r: r, row: i + 2 })).find(x => x.r[0] === String(docId) && x.r[1].toLowerCase() === String(email).toLowerCase());
// Step 3: the writer sends the finished document to the admin. The letter ID and number are given here.
function submitLetter(menuId, docId, email, picks, adminKey) {
  const menu = letterMenu_(menuId, adminKey);
  email = clean_(email, 120).toLowerCase();
  const d = draftOf_(docId, email);
  if (!d || d.r[3] !== menu.id) throw new Error('This document was not found for that email.');
  if (d.r[5]) throw new Error('This letter was already sent. Use "My letters" to see where it is.');
  const setup = signerSetup_(menu), chosen = {};
  setup.roles.forEach(role => {
    const p = setup.people.find(x => x.name === (picks || {})[role.key]);
    if (!p) throw new Error('Pick a signatory for ' + role.label + '.');
    chosen[role.key] = p.name;
  });
  if (new Set(Object.keys(chosen).map(k => chosen[k])).size < Object.keys(chosen).length) throw new Error('Pick a different person for each tag.');
  const res = submitCore_(menu.id, { name: d.r[2], email: email, pagesize: d.r[6] }, adminKey, { _draft: String(docId), _picks: JSON.stringify(chosen) });
  draftsSheet_().getRange(d.row, 6).setValue(res.requestId);
  return { status: res.status, certId: res.certId, number: res.number };
}
// The writer's own letters: drafts, sent, and returned
function myLetters(menuId, email, adminKey) {
  const menu = letterMenu_(menuId, adminKey);
  email = clean_(email, 120).toLowerCase();
  if (!emailOk_(email)) throw new Error('Enter a valid email address.');
  const reqs = rows_('Requests');
  return draftRows_().filter(r => r[3] === menu.id && r[1].toLowerCase() === email).slice(-20).reverse().map(r => {
    const q = r[5] && reqs.find(x => String(x[0]) === r[5]);
    return { id: r[0], url: docUrl_(r[0]), name: r[2], created: r[4], status: q ? String(q[7]) : 'Draft', certId: q ? String(q[8]) : '', note: q ? String(q[10] || '') : '' };
  });
}
// A letter sent back for changes: the writer edits the same document and sends it again
function resubmitLetter(menuId, docId, email, adminKey) {
  const menu = letterMenu_(menuId, adminKey);
  const d = draftOf_(docId, clean_(email, 120));
  if (!d || d.r[3] !== menu.id || !d.r[5]) throw new Error('This letter was not found.');
  locked_(() => {
    const row = findRow_('Requests', d.r[5]);
    if (row < 2) throw new Error('This letter was not found.');
    const rs = book_().getSheetByName('Requests');
    if (rs.getRange(row, 8).getValue() !== 'Rejected') throw new Error('Only a letter that was sent back can be sent again.');
    rs.getRange(row, 8).setValue('Pending');
    rs.getRange(row, 11).setValue('');
    notify_('Letter sent again: ' + menu.title, d.r[2] + ' - ' + rs.getRange(row, 9).getValue(), menu);
  });
  return { status: 'Pending' };
}
// Admin: send a pending letter back to the writer with a note. The writer edits the same document and sends it again.
function sendBack(key, requestId, note) {
  const menuId = menuOfRequest_(requestId);
  const me = allowKid_(key, menuId);
  if (!kidOk_(me, menuById_(menuId) || {}, 'Pending')) throw new Error('Your admin account does not include the Pending list of this subheader.');
  note = clean_(note, 500);
  if (!note) throw new Error('Type what needs to change.');
  return writeFor_(key, menuId, () => {
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    const rs = book_().getSheetByName('Requests');
    const r = rs.getRange(row, 1, 1, REQUEST_HEAD.length).getValues()[0];
    if (r[7] !== 'Pending') throw new Error('Already handled.');
    const vals = lower_(JSON.parse(r[5]));
    if (!vals._draft) throw new Error('Only letters written in Google Docs can be sent back.');
    rs.getRange(row, 8).setValue('Rejected');
    rs.getRange(row, 11).setValue('Sent back: ' + note);
    try {
      MailApp.sendEmail({ to: String(r[4]), subject: 'AVIMS: please revise your letter ' + r[8], name: 'AVIMS | Aurora Veterinary Information Management System',
        body: 'Hello ' + (vals.name || '') + ',\n\nYour letter ' + r[8] + ' was sent back by ' + me.name + '.\n\nWhat to change: ' + note + '\n\nEdit the same Google Doc: ' + docUrl_(vals._draft) +
          '\n\nWhen you are done, open the Writtee page, choose "My letters", and press "Send again".\n' + siteUrl_() });
    } catch (e) { rs.getRange(row, 11).setValue('Sent back: ' + note + ' (email failed: ' + e.message + ')'); }
  });
}

// A rejected request can go back to Pending for another review
function reopen(key, requestId) {
  kidGuard_(key, requestId, 'Rejected');
  return writeFor_(key, menuOfRequest_(requestId), () => {
    const row = findRow_('Requests', requestId);
    if (row < 2) throw new Error('Request not found.');
    const rs = book_().getSheetByName('Requests');
    if (rs.getRange(row, 8).getValue() !== 'Rejected') throw new Error('Only rejected requests can move back to Pending.');
    const r = rs.getRange(row, 1, 1, REQUEST_HEAD.length).getValues()[0];
    rs.getRange(row, 8).setValue('Pending');
    rs.getRange(row, 10).setValue('');
    rs.getRange(row, 11).setValue('');
    const menu = menus_().find(m => m.id === String(r[2]));
    if (menu) { try { syncRow_(menu, String(r[8]), decisionVals_(r, menu, 'Pending')); } catch (e) {} }
  });
}