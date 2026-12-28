// Builds web/ into dist/: fills in addresses, meta tags, contact details, robots.txt and sitemap.xml.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const env = process.env;
const config = JSON.parse(readFileSync('site.config.json', 'utf8'));
const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL;
const site = (env.SITE_URL || (vercelHost ? 'https://' + vercelHost : 'http://localhost:3000')).replace(/\/+$/, '');
const api = (env.APPS_SCRIPT_URL || '').trim();
const ga = (env.GA_ID || '').trim();
const preview = env.VERCEL_ENV === 'preview';

if (api && !/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(api) && !env.ALLOW_ANY_API)
  throw new Error('APPS_SCRIPT_URL must be the web app address ending in /exec');
if (ga && !/^G-[A-Z0-9]+$/.test(ga)) throw new Error('GA_ID must look like G-XXXXXXXXXX');
if (!api) console.warn('WARNING: APPS_SCRIPT_URL is not set. The site will load but cannot reach Google.');
for (const k of ['address', 'phone', 'email', 'dpoEmail'])
  if (!config[k]) console.warn('WARNING: site.config.json "' + k + '" is empty. Fill it in before launch.');

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const NAME = 'Aurora Veterinary Information Management System';
const PAGES = {
  home: { file: 'index.html', path: '/', title: 'AVIMS | ' + NAME, desc: 'Request veterinary certificates, register your family and animals, and verify certificates online with AVIMS, Aurora.' },
  verify: { file: 'verify.html', path: '/verify', title: 'Verify a Certificate | AVIMS', desc: 'Check whether an AVIMS veterinary certificate is genuine and still valid by entering its ID or scanning its QR code.' },
  thanks: { file: 'thank-you.html', path: '/thank-you', title: 'Request Received | AVIMS', desc: 'Your AVIMS request was received. See what happens next.', noindex: true },
  privacy: { file: 'privacy.html', path: '/privacy', title: 'Privacy Notice | AVIMS', desc: 'How AVIMS collects, uses, stores and protects personal information, and your rights under the Data Privacy Act.' },
  terms: { file: 'terms.html', path: '/terms', title: 'Terms of Use | AVIMS', desc: 'The rules for using AVIMS online requests, registration and certificate verification.' },
  notfound: { file: '404.html', path: '/404', title: 'Page Not Found | AVIMS', desc: 'This AVIMS page does not exist. Go back home or verify a certificate.', noindex: true }
};
const meta = p => [
  `<title>${esc(p.title)}</title>`,
  `<meta name="description" content="${esc(p.desc)}">`,
  p.noindex || preview ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${site}${p.path}">`,
  `<meta property="og:type" content="website">`,
  `<meta property="og:site_name" content="AVIMS">`,
  `<meta property="og:title" content="${esc(p.title)}">`,
  `<meta property="og:description" content="${esc(p.desc)}">`,
  `<meta property="og:url" content="${site}${p.path}">`,
  `<meta property="og:image" content="${site}/img/og-image.png">`,
  `<meta property="og:image:width" content="1200">`,
  `<meta property="og:image:height" content="630">`,
  `<meta property="og:image:alt" content="AVIMS, ${NAME}">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  '<link rel="icon" href="/favicon.ico" sizes="48x48">',
  '<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">',
  '<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">',
  '<meta name="theme-color" content="#1d6b3f">'
].join('\n');

const mail = m => `<a href="mailto:${esc(m)}">${esc(m)}</a>`;
const lines = [
  config.office && esc(config.office),
  config.address && esc(config.address),
  config.phone && `Phone: <a href="tel:${esc(config.phone.replace(/[^\d+]/g, ''))}">${esc(config.phone)}</a>`,
  config.email && 'Email: ' + mail(config.email),
  config.hours && 'Office hours: ' + esc(config.hours),
  config.dpoEmail && 'Data Protection Officer: ' + mail(config.dpoEmail)
].filter(Boolean);
const contact = lines.length > 1 ? `<p>${lines.join('<br>')}</p>` : '<p>Please visit or contact the veterinary office that issued your record.</p>';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('web', 'dist', { recursive: true });
for (const [key, p] of Object.entries(PAGES)) {
  const file = 'dist/' + p.file;
  let html = readFileSync(file, 'utf8');
  if (!html.includes('<!--META:' + key + '-->')) throw new Error('Missing meta marker in ' + p.file);
  html = html.replace('<!--META:' + key + '-->', () => meta(p)).replaceAll('<!--CONTACT-->', () => contact)
    .replaceAll('<!--UPDATED-->', () => esc(config.policyDate));
  writeFileSync(file, html);
}
writeFileSync('dist/assets/config.js', 'window.AVIMS=' + JSON.stringify({ api, ga, vercelAnalytics: !!env.VERCEL }) + ';\n');
writeFileSync('dist/robots.txt', preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
writeFileSync('dist/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + Object.values(PAGES).filter(p => !p.noindex).map(p => `  <url><loc>${site}${p.path}</loc></url>`).join('\n') + '\n</urlset>\n');
console.log('Built dist/ for ' + site);
