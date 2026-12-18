#!/usr/bin/env node
// Static site generator for ahmednabiltoba.github.io
// Zero dependencies: needs only Node.js 18+.  Usage:  node build.mjs
// Reads content/*.json and src/assets, writes the finished site to docs/.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'docs');
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const shared = readJSON('content/shared.json');
const LANGS = { en: readJSON('content/en.json'), ar: readJSON('content/ar.json') };
const LANG_PREFIX = { en: '', ar: 'ar/' };
const PAGES = {
  home: '',
  nileforge: 'projects/nileforge/',
  autopentest: 'projects/autopentest/',
  soc: 'projects/soc-lab/',
};
const PROJECT_ORDER = shared.projects.map((p) => p.slug);
const site = shared.site;
const warnings = [];

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const exists = (rel) => fs.existsSync(path.join(SRC, rel));
const cvExists = exists(site.cvFile);
const photo = site.photoCandidates.find(exists) || null;
if (!cvExists) warnings.push(`No CV found at src/${site.cvFile}. CV buttons link to the contact section until you add the PDF.`);
if (!photo) warnings.push('No photo found (src/assets/img/photo.webp|jpg|png). A monogram is shown instead.');

function pagePath(lang, page) { return LANG_PREFIX[lang] + PAGES[page]; }
function depthOf(p) { return p.split('/').filter(Boolean).length; }
function makeCtx(lang, page) {
  const here = pagePath(lang, page);
  const up = '../'.repeat(depthOf(here));
  return {
    lang, page, L: LANGS[lang], here, up,
    to(targetLang, targetPage, hash = '') { const p = up + pagePath(targetLang, targetPage); return (p || './') + hash; },
    asset(p) { return up + p; },
    abs(targetLang = lang, targetPage = page) { return site.url.replace(/\/$/, '') + site.basePath + pagePath(targetLang, targetPage); },
    repo: null,
  };
}

// Inline formatting: `code`, **bold**, [text](target). Targets: @page, @page#id, #id, repo, https://...
function fmt(str, ctx) {
  const codes = [];
  let s = String(str ?? '').replace(/`([^`]+)`/g, (_, c) => { codes.push(`<code>${esc(c)}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, target) => link(text, target, ctx, true));
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}
function resolveHref(target, ctx) {
  if (target === 'repo') return ctx.repo;
  if (target.startsWith('repo:')) return ctx.repo ? ctx.repo + target.slice(5) : null;
  if (target.startsWith('@')) {
    const [pg, hash] = target.slice(1).split('#');
    return ctx.to(ctx.lang, pg, hash ? '#' + hash : '');
  }
  return target;
}
function link(text, target, ctx, preEscaped = false) {
  const href = resolveHref(target, ctx);
  const t = preEscaped ? text : esc(text);
  if (!href) return t;
  if (/^https?:\/\//.test(href)) {
    return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${t}<span class="visually-hidden"> (${esc(ctx.L.ui.externalHint)})</span></a>`;
  }
  return `<a href="${esc(href)}">${t}</a>`;
}
const extLink = (href, inner, ctx, cls = '') =>
  `<a${cls ? ` class="${cls}"` : ''} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}<span class="visually-hidden"> (${esc(ctx.L.ui.externalHint)})</span></a>`;

const icon = {
  sun: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  menu: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  arrow: '<svg class="i-arrow" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  ext: '<svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  down: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M6 11l6 6 6-6M5 20h14"/></svg>',
  mail: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  linkedin: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z"/></svg>',
  github: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>',
  chat: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.5A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  copy: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  zoom: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></svg>',
};

// ---------- theme bootstrap (inline, hashed for CSP) ----------
const THEME_SCRIPT = "(function(){var d=document.documentElement,t='dark';try{var s=localStorage.getItem('theme');if(s==='light'||s==='dark')t=s;}catch(e){}d.setAttribute('data-theme',t);d.classList.add('js');})();";
const THEME_HASH = 'sha256-' + crypto.createHash('sha256').update(THEME_SCRIPT).digest('base64');
const CSP = `default-src 'self'; script-src 'self' '${THEME_HASH}'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'`;

// ---------- shared page parts ----------
function cvLink(ctx, label, cls) {
  if (cvExists) return `<a class="${cls}" href="${ctx.asset(site.cvFile)}" target="_blank" rel="noopener" type="application/pdf">${icon.down}<span>${esc(label)}</span></a>`;
  // No CV file yet: send people to the contact section (a mailto: link does nothing on machines without a mail app).
  return `<a class="${cls}" href="${ctx.to(ctx.lang, 'home', '#contact')}">${icon.mail}<span>${esc(ctx.L.ui.requestCv)}</span></a>`;
}

function head(ctx, meta, { noindex = false, absAssets = false } = {}) {
  const { L, lang } = ctx;
  const a = (p) => (absAssets ? site.basePath + p : ctx.asset(p));
  const alt = Object.keys(LANGS).map((lg) => `<link rel="alternate" hreflang="${lg}" href="${ctx.abs(lg)}">`).join('\n  ');
  const og = site.url.replace(/\/$/, '') + site.basePath + site.ogImage;
  const ldPerson = ctx.page === 'home' ? `\n  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Person', name: site.name, url: ctx.abs(lang, 'home'),
    jobTitle: lang === 'en' ? 'Junior Network Security & SOC Analyst' : 'محلل أمن شبكات وSOC',
    address: { '@type': 'PostalAddress', addressLocality: 'Cairo', addressCountry: 'EG' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'Arab Open University' },
    sameAs: [site.linkedin, site.github],
  }).replace(/</g, '\\u003c')}</script>` : '';
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${esc(meta.title)}</title>
  ${meta.description ? `<meta name="description" content="${esc(meta.description)}">` : ''}
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${ctx.abs()}">\n  ${alt}\n  <link rel="alternate" hreflang="x-default" href="${ctx.abs('en')}">`}
  <meta name="theme-color" content="${site.themeColor}">
  <meta name="color-scheme" content="dark light">
  <meta property="og:type" content="${ctx.page === 'home' ? 'profile' : 'article'}">
  <meta property="og:site_name" content="${esc(site.name)}">
  <meta property="og:title" content="${esc(meta.title)}">
  <meta property="og:description" content="${esc(meta.description || L.meta.ogDescription)}">
  ${noindex ? '' : `<meta property="og:url" content="${ctx.abs()}">`}
  <meta property="og:image" content="${og}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="${L.locale}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${a('assets/img/favicon.svg')}" type="image/svg+xml">
  <link rel="preload" href="${a(lang === 'ar' ? 'assets/fonts/plex-arabic-400.woff2' : 'assets/fonts/inter-latin-var.woff2')}" as="font" type="font/woff2" crossorigin>${lang === 'ar' ? `\n  <link rel="preload" href="${a('assets/fonts/plex-arabic-700.woff2')}" as="font" type="font/woff2" crossorigin>` : ''}
  <link rel="stylesheet" href="${a('assets/css/main.css')}">
  <script>${THEME_SCRIPT}</script>
  <script src="${a('assets/js/main.js')}" defer></script>${ldPerson}
</head>`;
}

function header(ctx) {
  const { L, lang, page } = ctx;
  const other = lang === 'en' ? 'ar' : 'en';
  const navItems = ['about', 'projects', 'evidence', 'experience', 'credentials', 'contact']
    .map((id) => `<li><a href="${page === 'home' ? '#' + id : ctx.to(lang, 'home', '#' + id)}">${esc(L.ui.nav[id])}</a></li>`).join('');
  return `<a class="skip-link" href="#main">${esc(L.ui.skip)}</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="${ctx.to(lang, 'home')}" aria-label="${esc(L.ui.brandLabel)}"><span class="mono">ahmed<span class="c-blue">.</span>nabil<span class="c-red">_</span>toba</span></a>
    <nav class="site-nav" id="site-nav" aria-label="${esc(L.ui.navLabel)}">
      <ul>${navItems}</ul>
    </nav>
    <div class="header-actions">
      <a class="icon-btn lang-btn" href="${ctx.to(other, page)}" hreflang="${other}" lang="${other}" aria-label="${esc(L.ui.switchLangLabel)}">${esc(L.ui.switchLang)}</a>
      <button class="icon-btn theme-btn" type="button" data-label-light="${esc(L.ui.themeToLight)}" data-label-dark="${esc(L.ui.themeToDark)}" aria-label="${esc(L.ui.themeToLight)}">${icon.sun}${icon.moon}</button>
      ${cvLink(ctx, L.ui.downloadCv, 'btn btn-primary btn-sm header-cv')}
      <button class="icon-btn menu-btn" type="button" aria-controls="site-nav" aria-expanded="false" data-label-open="${esc(L.ui.openMenu)}" data-label-close="${esc(L.ui.closeMenu)}" aria-label="${esc(L.ui.openMenu)}">${icon.menu}${icon.close}</button>
    </div>
  </div>
</header>`;
}

function footer(ctx) {
  const { L } = ctx;
  return `<footer class="site-footer">
  <div class="container footer-inner">
    <div>
      <p class="mono">${esc(L.footer.line1)} · ${esc(L.footer.updated)}</p>
      <p class="muted">${esc(L.footer.line2)}</p>
    </div>
    <ul class="footer-links">
      <li>${extLink(site.linkedin, esc(L.ui.linkedin), ctx)}</li>
      <li>${extLink(site.github, esc(L.ui.github), ctx)}</li>
      <li><a href="mailto:${site.email}">${esc(L.ui.email)}</a></li>
    </ul>
  </div>
  <a class="to-top" href="#top" aria-label="${esc(L.ui.backToTop)}"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></a>
</footer>
<dialog class="lightbox" aria-label="${esc(L.ui.viewCertificate)}">
  <div class="lightbox-bar"><p class="lightbox-caption"></p><button class="icon-btn lightbox-close" type="button" aria-label="${esc(L.ui.close)}">${icon.close}</button></div>
  <div class="lightbox-body"></div>
</dialog>`;
}

function layout(ctx, meta, body, opts = {}) {
  const { L } = ctx;
  return `<!DOCTYPE html>
<html lang="${L.lang}" dir="${L.dir}" data-theme="dark">
${head(ctx, meta, opts)}
<body id="top">
${header(ctx)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(ctx)}
</body>
</html>
`;
}

// ---------- picture helper ----------
function picture(src, alt, { sizes = '(min-width: 900px) 33vw, 100vw', cls = '', lazy = true, w = 1600, h = 832 } = {}) {
  return `<img class="${cls}" src="${src}-sm.webp" srcset="${src}-sm.webp 640w, ${src}.webp ${w}w" sizes="${sizes}" alt="${esc(alt)}" width="${w}" height="${h}"${lazy ? ' loading="lazy" decoding="async"' : ''}>`;
}
const imgSize = (rel) => {
  // read width/height from WebP header (VP8/VP8L/VP8X)
  const b = fs.readFileSync(path.join(SRC, rel + '.webp'));
  const fourcc = b.toString('ascii', 12, 16);
  if (fourcc === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (fourcc === 'VP8L') { const bits = b.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};

// ---------- status / matrix ----------
const STATUS_KEYS = ['pass', 'fail', 'inconclusive', 'notTested', 'unsupported'];
const STATUS_SYMBOL = { pass: '✓', fail: '✕', inconclusive: '?', notTested: '○', unsupported: '–', inDevelopment: '◐', active: '◐' };
function statusPill(key, L) { return `<span class="pill st-${key}"><span aria-hidden="true">${STATUS_SYMBOL[key]}</span> ${esc(L.ui.status[key])}</span>`; }
function barSVG(counts, total, { h = 10, label = '' } = {}) {
  let x = 0; const w = 200; const gap = 1.5; const segs = [];
  for (const k of STATUS_KEYS) {
    const v = counts[k] || 0; if (!v) continue;
    const sw = (v / total) * w;
    segs.push(`<rect class="seg-${k}" x="${(x + gap / 2).toFixed(2)}" y="0" width="${Math.max(sw - gap, 1).toFixed(2)}" height="${h}" rx="2"/>`);
    x += sw;
  }
  return `<svg class="bar" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${segs.join('')}</svg>`;
}
function matrixTable(ctx) {
  const { L } = ctx; const M = shared.nileforgeMatrix; const c = L.ui.matrixCols;
  const row = (label, r, isTotal = false) => {
    const cell = (k) => `<td class="num st-text-${k}${(r[k] || 0) === 0 ? ' zero' : ''}">${r[k]}</td>`;
    const tag = isTotal ? 'th' : 'th';
    return `<tr${isTotal ? ' class="total"' : ''}><${tag} scope="row">${esc(label)}</${tag}><td class="num">${r.tests}</td>${STATUS_KEYS.map(cell).join('')}</tr>`;
  };
  return `<div class="table-wrap"><table class="data-table matrix">
  <caption>${esc(L.ui.matrixCaption)}</caption>
  <thead><tr><th scope="col">${esc(c[0])}</th><th scope="col" class="num">${esc(c[1])}</th>${STATUS_KEYS.map((k, i) => `<th scope="col" class="num st-text-${k}"><span aria-hidden="true">${STATUS_SYMBOL[k]} </span>${esc(c[i + 2])}</th>`).join('')}</tr></thead>
  <tbody>${M.rows.map((r) => row(L.ui.matrixAreas[r.key], r)).join('')}</tbody>
  <tfoot>${row(L.ui.matrixTotal, M.totals, true)}</tfoot>
</table></div>`;
}
function statusLegend(ctx) {
  const { L } = ctx;
  return `<div class="legend"><p class="legend-title">${esc(L.ui.statusLegendTitle)}</p><dl class="legend-items">${STATUS_KEYS.map((k) => `<div><dt>${statusPill(k, L)}</dt><dd>${esc(L.ui.statusLegend[k])}</dd></div>`).join('')}</dl></div>`;
}

// ---------- diagrams (inline SVG, theme-aware via CSS classes) ----------
let RTL = false;
const dirA = (str) => (RTL && /[\u0600-\u06FF]/.test(str) ? ' direction="rtl"' : '');
function box(x, y, w, h, title, sub, cls = '') {
  return `<g class="node ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><text x="${x + w / 2}" y="${y + (sub ? h / 2 - 4 : h / 2 + 5)}" class="t-title"${dirA(title)}>${esc(title)}</text>${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" class="t-sub"${dirA(sub)}>${esc(sub)}</text>` : ''}</g>`;
}
function zone(x, y, w, h, label, note = '', cls = '') {
  const tx = RTL ? x + w - 14 : x + 14; const d = RTL ? ' direction="rtl"' : '';
  return `<g class="zone ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/><text x="${tx}" y="${y + 22}" class="z-label"${d}>${esc(label)}</text>${note ? `<text x="${tx}" y="${y + 40}" class="z-note"${d}>${esc(note)}</text>` : ''}</g>`;
}
const line = (x1, y1, x2, y2, cls = '') => `<line class="ln ${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;

function diagramHQ(ctx) {
  const D = ctx.L.diagrams;
  const W = 1160, H = 740;
  const parts = [];
  const C1 = 470, C2 = 730; // core / distribution column centres
  const acc = ['IT 10', 'HR 20', 'FIN 30', 'SALES 40', 'MKT 50', 'MNG 60', 'VOICE 70', 'GUEST 80', 'PRN 90', 'MGMT 99'];
  const ax = (i) => 360 + i * 77 + 35;
  // links first, so zones and nodes sit on top of them
  acc.forEach((_, i) => { parts.push(line(C1, 500, ax(i), 600, 'ln-faint')); parts.push(line(C2, 500, ax(i), 600, 'ln-faint')); });
  parts.push(line(600, 74, 600, 120));
  parts.push(line(690, 147, 840, 147, 'ln-red'));
  parts.push(line(600, 174, C1, 270));
  parts.push(line(320, 300, 370, 300));
  for (const cx of [C1, C2]) for (const dx of [C1, C2]) parts.push(line(cx, 330, dx, 440));
  parts.push(line(570, 300, 630, 300, 'ln-thick'));
  parts.push(line(570, 470, 630, 470, 'ln-thick'));
  // zones
  parts.push(zone(20, 150, 300, 220, D.dc, '172.16.20.0/24'));
  parts.push(zone(20, 400, 300, 175, D.secmon, D.secmonNote));
  parts.push(zone(840, 20, 300, 250, D.dmz, '172.16.10.0/24', 'z-red'));
  parts.push(zone(340, 600, 800, 125, D.access, '10.10.0.0/16 · VLAN 10–99'));
  // nodes
  parts.push(box(500, 20, 200, 54, D.internet, 'ISP1 · ISP2', 'n-ext'));
  parts.push(box(510, 120, 180, 54, 'HQ-FW-01', 'Cisco ASA · PAT · NAT', 'n-red'));
  parts.push(box(860, 70, 120, 44, 'WEB01', '172.16.10.10'));
  parts.push(box(1000, 70, 120, 44, 'MAILGW01', '172.16.10.14'));
  parts.push(box(860, 130, 120, 44, 'REVPROXY01'));
  parts.push(box(1000, 130, 120, 44, 'DNS-DMZ01'));
  parts.push(box(860, 190, 260, 44, 'DMZ-SW01 · VPNGW01', ''));
  parts.push(box(370, 270, 200, 60, 'CORE-SW01', 'HSRP Active · OSPF 0', 'n-blue'));
  parts.push(box(630, 270, 200, 60, 'CORE-SW02', 'HSRP Standby · OSPF 0', 'n-blue'));
  parts.push(`<text x="600" y="262" class="t-link">LACP Po1</text>`);
  parts.push(box(370, 440, 200, 60, 'DIST-SW01', 'Root guard'));
  parts.push(box(630, 440, 200, 60, 'DIST-SW02', 'Root guard'));
  parts.push(`<text x="600" y="432" class="t-link">LACP Po2</text>`);
  parts.push(`<text x="990" y="390" class="t-link"${dirA(D.trunks)}>${esc(D.trunks)}</text>`);
  parts.push(box(40, 200, 260, 50, 'DC-CORE-SW01', 'OSPF', ''));
  parts.push(`<text x="170" y="290" class="t-sub">DC01 · DC02 · DNS01 · DHCP01</text><text x="170" y="310" class="t-sub">FILE01 · APP01 · DB01 · WEB02</text><text x="170" y="330" class="t-sub">BACKUP01 · WSUS01</text>`);
  parts.push(box(40, 455, 125, 44, 'SIEM01', '.10'));
  parts.push(box(175, 455, 125, 44, 'MON01', 'NTP · .12'));
  parts.push(box(40, 509, 125, 44, 'SYSLOG01', '.13'));
  parts.push(box(175, 509, 125, 44, 'NIDS01'));
  acc.forEach((a, i) => parts.push(box(360 + i * 77, 645, 70, 64, a.split(' ')[0], 'VLAN ' + a.split(' ')[1], 'n-acc')));
  return `<svg class="diagram" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(D.hqDiagramLabel)}" dir="ltr">${parts.join('')}</svg>`;
}
function diagramBranches(ctx) {
  const D = ctx.L.diagrams;
  const W = 1160, H = 440;
  const p = [];
  const sites = [
    { x: 80, y: 250, name: 'Alexandria', lan: '172.20.0.0/16', wan: '198.51.100.2/30' },
    { x: 460, y: 40, name: 'Cairo', lan: '172.21.0.0/16', wan: '198.51.100.6/30' },
    { x: 840, y: 250, name: 'Giza', lan: '172.22.0.0/16', wan: '198.51.100.9/30' },
  ];
  const c = (s) => [s.x + 120, s.y + 70];
  const [a, b, g] = sites.map(c);
  p.push(`<line class="ln ln-gre" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`);
  p.push(`<line class="ln ln-gre" x1="${b[0]}" y1="${b[1]}" x2="${g[0]}" y2="${g[1]}"/>`);
  p.push(`<line class="ln ln-gre" x1="${a[0]}" y1="${a[1]}" x2="${g[0]}" y2="${g[1]}"/>`);
  p.push(`<text x="${(a[0] + b[0]) / 2 - 20}" y="${(a[1] + b[1]) / 2 - 8}" class="t-link t-end">10.255.0.0/30</text>`);
  p.push(`<text x="${(b[0] + g[0]) / 2 + 20}" y="${(b[1] + g[1]) / 2 - 8}" class="t-link t-start">10.255.0.8/30</text>`);
  p.push(`<text x="${(a[0] + g[0]) / 2}" y="${a[1] + 26}" class="t-link"${dirA(D.gre)}>10.255.0.4/30 · ${esc(D.gre)}</text>`);
  for (const s of sites) {
    p.push(`<g class="zone"><rect x="${s.x}" y="${s.y}" width="240" height="140" rx="12"/></g>`);
    p.push(`<text x="${s.x + 120}" y="${s.y + 30}" class="t-title">${esc(s.name)}</text>`);
    p.push(`<text x="${s.x + 120}" y="${s.y + 54}" class="t-sub">Router · ASA · L3 switch · access</text>`);
    p.push(`<text x="${s.x + 120}" y="${s.y + 82}" class="t-sub">LAN ${s.lan}</text>`);
    p.push(`<text x="${s.x + 120}" y="${s.y + 102}" class="t-sub">WAN ${s.wan} · PAT</text>`);
  }
  p.push(`<g class="node n-note"><rect x="400" y="370" width="360" height="44" rx="8"/><text x="580" y="397" class="t-title"${dirA(D.noHq)}>${esc(D.noHq)}</text></g>`);
  return `<svg class="diagram" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(D.branchDiagramLabel)}" dir="ltr">${p.join('')}</svg>`;
}
function diagramAPT(ctx) {
  const D = ctx.L.diagrams;
  const W = 820, H = 330, h = 64;
  const p = [];
  const arrow = (d) => `<path class="ln ln-arrow" d="${d}" marker-end="url(#ah)"/>`;
  p.push('<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ah"/></marker></defs>');
  // row 1 (left to right)
  p.push(arrow('M170 62 H218'), arrow('M380 62 H428'), arrow('M600 62 H648'));
  // decision -> stage 2 (yes), and skip path (no)
  p.push(arrow('M720 98 V178'));
  p.push(`<path class="ln ln-dash" d="M790 62 H808 V292 H495 V250" marker-end="url(#ah)"/>`);
  // row 2 (right to left)
  p.push(arrow('M635 212 H594'), arrow('M400 212 H354'));
  p.push(box(20, 30, 150, h, D.aptTarget, '<target_ip>', 'n-ext'));
  p.push(box(220, 30, 160, h, D.aptValidate, 'regex · 0–255', ''));
  p.push(box(430, 30, 170, h, D.aptStage1, 'nmap -sV -T4 -p-', 'n-blue'));
  p.push(`<g class="node n-decision"><polygon points="720,${30 - 6} 790,62 720,${30 + h + 6} 650,62"/><text x="720" y="67" class="t-title"${dirA(D.aptDecision)}>${esc(D.aptDecision)}</text></g>`);
  p.push(`<text x="745" y="145" class="t-link"${dirA(D.aptYes)}>${esc(D.aptYes)}</text>`);
  p.push(`<text x="650" y="312" class="t-link"${dirA(D.aptNo)}>${esc(D.aptNo)}</text>`);
  p.push(box(635, 180, 170, h, D.aptStage2, 'web_enum.py → results/', 'n-red'));
  p.push(box(400, 180, 190, h, D.aptStage3, D.aptStage3Note, ''));
  p.push(box(150, 180, 200, h, D.aptStage4, 'report_gen.py → reports/', 'n-blue'));
  return `<svg class="diagram diagram-sm" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(D.aptLabel)}" dir="ltr">${p.join('')}</svg>`;
}
const DIAGRAMS = {
  'nileforge-hq': (ctx) => ({ svg: diagramHQ(ctx), title: ctx.L.diagrams.hqTitle }),
  'nileforge-branches': (ctx) => ({ svg: diagramBranches(ctx), title: ctx.L.diagrams.branchTitle }),
  'autopentest-flow': (ctx) => ({ svg: diagramAPT(ctx), title: '' }),
};

// ---------- block renderer ----------
function renderBlocks(blocks, ctx) {
  const { L } = ctx;
  return blocks.map((b) => {
    if (b.p) return `<p>${fmt(b.p, ctx)}</p>`;
    if (b.h) return `<h3>${fmt(b.h, ctx)}</h3>`;
    if (b.ul) return `<ul class="list">${b.ul.map((i) => `<li>${fmt(i, ctx)}</li>`).join('')}</ul>`;
    if (b.ol) return `<ol class="list list-num">${b.ol.map((i) => `<li>${fmt(i, ctx)}</li>`).join('')}</ol>`;
    if (b.code) return `<pre class="code" dir="ltr" tabindex="0"><code>${esc(b.code)}</code></pre>`;
    if (b.callout) return `<div class="callout callout-${b.callout.tone || 'neutral'}"><p>${fmt(b.callout.text, ctx)}</p></div>`;
    if (b.tags) return `<ul class="tags">${b.tags.map((t) => `<li>${fmt(t, ctx)}</li>`).join('')}</ul>`;
    if (b.matrix) return matrixTable(ctx);
    if (b.statusLegend) return statusLegend(ctx);
    if (b.steps) return `<ol class="steps">${b.steps.map((s) => `<li><span class="step-k mono">${esc(s.k)}</span><div><h3>${fmt(s.t, ctx)}</h3><p>${fmt(s.d, ctx)}</p></div></li>`).join('')}</ol>`;
    if (b.cards) return `<div class="mini-cards">${b.cards.map((c) => `<div class="mini-card tone-${c.tone}"><span class="mini-tag mono">${esc(c.tag)}</span><h3>${fmt(c.title, ctx)}</h3><p>${fmt(c.text, ctx)}</p></div>`).join('')}</div>`;
    if (b.table) {
      const t = b.table;
      return `<div class="table-wrap"><table class="data-table"><caption>${esc(t.caption)}</caption><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr><th scope="row">${fmt(r[0], ctx)}</th>${r.slice(1).map((c) => `<td>${fmt(c, ctx)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    if (b.diagram) {
      RTL = ctx.L.dir === 'rtl';
      const d = DIAGRAMS[b.diagram](ctx);
      RTL = false;
      return `<figure class="diagram-fig" data-zoomable>
  ${d.title ? `<figcaption class="diagram-title">${esc(d.title)}</figcaption>` : ''}
  <div class="diagram-scroll">${d.svg}</div>
  <button class="btn btn-ghost btn-sm zoom-btn" type="button">${icon.zoom}<span>${esc(L.ui.openFull)}</span></button>
</figure>`;
    }
    if (b.gallery) {
      return `<ul class="gallery">${b.gallery.map((g) => {
        const [w, h] = imgSize(g.src);
        const cap = fmt(g.caption, ctx);
        const plain = g.caption.replace(/`/g, '');
        return `<li><figure><a class="lb-link" href="${ctx.asset(g.src)}.webp" data-caption="${esc(plain)}">${picture(ctx.asset(g.src), plain, { sizes: '(min-width: 900px) 30vw, (min-width: 600px) 45vw, 100vw', w, h })}</a><figcaption>${cap}</figcaption></figure></li>`;
      }).join('')}</ul>`;
    }
    if (b.repo) {
      return `<div class="repo-card">
  <p class="mono repo-url" dir="ltr">${extLink(ctx.repo, esc(ctx.repo.replace('https://', '')), ctx)}</p>
  <ul class="list">${b.repo.files.map((f) => `<li>${fmt(f, ctx)}</li>`).join('')}</ul>
</div>`;
    }
    return '';
  }).join('\n');
}

// ---------- home page ----------
function homePage(ctx) {
  const { L, lang } = ctx; const H = L.home; const M = shared.nileforgeMatrix.totals;
  const sec = (id, label, heading, inner, extra = '') => `<section id="${id}" class="section reveal${extra}" aria-labelledby="${id}-h">
  <div class="container">
    <div class="section-head"><p class="eyebrow mono">${esc(label)}</p><h2 id="${id}-h">${esc(heading)}</h2></div>
    ${inner}
  </div>
</section>`;

  const photoHTML = photo
    ? `<img class="hero-photo" src="${ctx.asset(photo)}" alt="${esc(L.ui.photoAlt)}" width="480" height="480" fetchpriority="high">`
    : `<div class="hero-photo monogram" dir="ltr" role="img" aria-label="${esc(L.ui.monogramLabel)}"><span class="mono" aria-hidden="true">AN<span class="c-red">_</span></span></div>`;

  const hero = `<section class="hero" aria-labelledby="hero-h">
  <div class="container hero-grid">
    <div class="hero-text">
      <p class="availability mono"><span class="dot" aria-hidden="true"></span>${esc(H.hero.availability)}</p>
      <div class="hero-id">${photo ? `<img class="hero-avatar" src="${ctx.asset(photo)}" alt="" width="56" height="56">` : ''}<div><p class="hero-name">${esc(H.hero.name)}</p><p class="hero-role mono">${esc(H.hero.role)}</p></div></div>
      <h1 id="hero-h">${H.hero.headline.map((l, i) => `<span class="hl-line${i === 2 ? ' c-blue-text' : ''}">${esc(l)}</span>`).join(' ')}</h1>
      <p class="lead">${esc(H.hero.intro)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="#projects">${esc(H.hero.ctaProjects)}</a>
        ${cvLink(ctx, L.ui.downloadCvPdf, 'btn btn-outline')}
        <a class="btn btn-ghost" href="#contact">${esc(H.hero.ctaContact)} ${icon.arrow}</a>
      </div>
      <p class="hero-links mono">${extLink(site.linkedin, `${icon.linkedin}<span>LinkedIn</span>`, ctx)} ${extLink(site.github, `${icon.github}<span>GitHub</span>`, ctx)}</p>
    </div>
    <div class="hero-side">
      ${photoHTML}
      <a class="evidence-card" href="${ctx.to(lang, 'nileforge', '#s10')}">
        <span class="ec-head"><span class="eyebrow mono">${esc(H.hero.evidenceTitle)}</span><span class="mono muted">${shared.nileforgeMatrix.version}</span></span>
        ${barSVG(M, M.tests, { h: 10, label: L.ui.matrixAria })}
        <span class="ec-stats mono"><span class="st-text-pass">✓ ${M.pass} PASS</span><span class="st-text-fail">✕ ${M.fail} FAIL</span><span>? ${M.inconclusive} INCONCLUSIVE</span><span class="muted">○ ${M.notTested + M.unsupported} ${esc(H.hero.evidenceRest)}</span></span>
        <span class="ec-note small">${esc(H.hero.evidenceNote)}</span>
        <span class="ec-link">${esc(H.hero.evidenceLink)} ${icon.arrow}</span>
      </a>
    </div>
  </div>
</section>`;

  const glance = `<section class="glance" aria-label="${esc(H.glanceLabel)}">
  <div class="container glance-grid">${H.glance.map((g) => `<div class="glance-item"><p class="eyebrow mono">${esc(g.label)}</p><p class="glance-title">${esc(g.title)}</p><p class="mono muted small">${esc(g.detail)}</p></div>`).join('')}</div>
</section>`;

  const about = sec('about', H.about.label, H.about.heading, `<div class="about-body">${H.about.paras.map((p) => `<p>${fmt(p, ctx)}</p>`).join('')}<p class="detail-line mono">${H.about.detail.map(esc).join('<span aria-hidden="true"> · </span>')}</p></div>`, ' section-split');

  const focus = `<section class="section section-tight reveal" aria-label="${esc(L.ui.nav.about)}">
  <div class="container focus-grid">${H.focus.map((f) => `<article class="focus-card tone-${f.tone}"><p class="eyebrow mono">${esc(f.tag)}</p><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p><p class="focus-ev mono"><span class="muted">${esc(H.evidenceLabelPrefix)} →</span> ${fmt(f.evidence, ctx)}</p></article>`).join('')}</div>
</section>`;

  const cards = shared.projects.map((p) => {
    const c = H.projects.cards[p.slug]; ctx.repo = p.repo;
    const inDev = p.status === 'in-development';
    const media = p.image
      ? `<div class="pc-media">${picture(ctx.asset(p.image), c.alt, { sizes: '(min-width: 1000px) 33vw, (min-width: 700px) 50vw, 100vw', w: 1600, h: 830 })}</div>`
      : `<div class="pc-media pc-media-empty">${p.slug === 'autopentest' ? `<pre class="pc-term mono" aria-hidden="true">$ python3 pentest_toolkit.py &lt;target_ip&gt;
[*] Running Nmap reconnaissance…
[+] HTTP service detected
[*] Running Gobuster / Nikto…
[+] Report written to reports/</pre>` : statusPill('inDevelopment', L)}</div>`;
    return `<li class="project-card tone-${p.tone}${inDev ? ' is-dev' : ''}" data-category="${p.category}">
  ${media}
  <div class="pc-body">
    <p class="pc-meta mono">${esc(c.meta)}</p>
    <h3><a class="pc-title" href="${ctx.to(lang, p.slug)}">${esc(c.title)}</a></h3>
    <p>${esc(c.text)}</p>
    ${c.facts.length ? `<p class="pc-facts mono">${c.facts.map(esc).join('<br>')}</p>` : ''}
    <p class="pc-links"><a href="${ctx.to(lang, p.slug)}">${esc(inDev ? L.ui.seeScope : L.ui.readCase)} ${icon.arrow}</a>${p.repo ? extLink(p.repo, `${esc(L.ui.github)} ${icon.ext}`, ctx, 'muted-link') : ''}</p>
  </div>
</li>`;
  }).join('');
  const filters = `<div class="filters" role="group" aria-label="${esc(L.ui.filterLabel)}">${Object.entries(L.ui.filters).map(([k, v], i) => `<button type="button" class="chip" data-filter="${k}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('')}</div>`;
  const ip = H.projects.inProgress;
  const inProgress = ip ? `<div class="in-progress"><h3>${esc(ip.heading)}</h3><ul>${ip.items.map((it) => `<li><p class="ip-title"><strong>${esc(it.title)}</strong> <span class="pill pill-muted mono">${esc(it.status)}</span></p><p class="small muted">${fmt(it.text, ctx)}</p></li>`).join('')}</ul></div>` : '';
  const projects = sec('projects', H.projects.label, H.projects.heading, `<div class="projects-top"><p class="section-intro">${esc(H.projects.intro)}</p>${filters}</div><ul class="project-grid">${cards}</ul><p class="filter-empty" hidden>${esc(L.ui.filterEmpty)}</p>${inProgress}`);

  const lvl = (k) => `<span class="lvl lvl-${k}"><span class="lvl-mark" aria-hidden="true"></span>${esc(L.ui.levels[k])}</span>`;
  const ev = H.evidence;
  const evidence = sec('evidence', ev.label, ev.heading, `<p class="section-intro">${esc(ev.intro)}</p>
  <div class="legend"><p class="legend-title">${esc(L.ui.levelLegendTitle)}</p><dl class="legend-items">${['built', 'labs', 'learning'].map((k) => `<div><dt>${lvl(k)}</dt><dd>${esc(L.ui.levelLegend[k])}</dd></div>`).join('')}</dl></div>
  <div class="table-wrap"><table class="data-table evidence-table"><caption class="visually-hidden">${esc(ev.caption)}</caption>
  <thead><tr>${ev.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
  <tbody>${ev.rows.map((r) => `<tr><th scope="row" data-label="${esc(ev.cols[0])}">${esc(r[0])}</th><td data-label="${esc(ev.cols[1])}">${esc(r[1])}</td><td data-label="${esc(ev.cols[2])}">${lvl(r[2])}</td><td data-label="${esc(ev.cols[3])}">${fmt(r[3], ctx)}</td></tr>`).join('')}</tbody></table></div>`);

  const ex = H.experience;
  const experience = sec('experience', ex.label, ex.heading, `<p class="section-intro">${esc(ex.intro)}</p>
  <ol class="timeline">${ex.items.map((it) => `<li class="tl-item type-${it.type}">
    <p class="tl-meta mono"><span class="badge badge-${it.type}">${esc(L.ui.types[it.type])}</span><span>${esc(it.date)}</span></p>
    <h3>${esc(it.title)} <span class="tl-org">· ${esc(it.org)}</span></h3>
    ${it.note ? `<p class="muted small">${esc(it.note)}</p>` : ''}
    <ul class="list">${it.bullets.map((b) => `<li>${fmt(b, ctx)}</li>`).join('')}</ul>
  </li>`).join('')}</ol>`, ' section-split');

  const cr = H.credentials;
  const credCard = (it) => {
    const c = it.cert ? shared.certs[it.cert] : null;
    let media = '';
    if (c && c.image) {
      const [w, h] = imgSize(c.image);
      media = `<a class="cred-media lb-link" href="${ctx.asset(c.image)}.webp" data-caption="${esc(it.title)}">${picture(ctx.asset(c.image), it.alt || it.title, { sizes: '(min-width: 900px) 25vw, 100vw', w, h })}</a>`;
    }
    const verify = c && c.verify ? extLink(c.verify, `${esc(it.verifyLabel || L.ui.verify)} ${icon.ext}`, ctx, 'cred-verify') : '';
    if (!media) media = `<div class="cred-media cred-media-text" aria-hidden="true">${esc(it.issuer).split(' · ').map((x) => `<span class="mono">${x}</span>`).join('')}</div>`;
    return `<li class="cred-card">${media}<div class="cred-body"><p class="eyebrow mono">${esc(it.type)}</p><h4>${esc(it.title)}</h4><p class="small">${esc(it.issuer)}</p><p class="mono small muted">${esc(it.date)}${it.detail ? ' · ' + esc(it.detail) : ''}</p>${it.note ? `<p class="cred-note small">${esc(it.note)}</p>` : ''}${verify}</div></li>`;
  };
  const credGroups = cr.groups.map((g) => `<div class="cred-group"><h3 class="cred-group-title">${esc(g.title)} <span class="mono muted">${g.items.length}</span></h3><ul class="cred-grid">${g.items.map(credCard).join('')}</ul></div>`).join('');
  const credentials = sec('credentials', cr.label, cr.heading, `${credGroups}<p class="muted small cred-foot">${esc(cr.footnote)}</p>`);

  const ct = H.contact;
  const copyBtn = (v) => `<button class="copy-btn" type="button" data-copy="${v}" aria-label="${esc(L.ui.copyLabel.replace('{x}', v))}">${icon.copy}<span>${esc(L.ui.copy)}</span></button>`;
  const contact = `<section id="contact" class="section contact reveal" aria-labelledby="contact-h">
  <div class="container contact-grid">
    <div><p class="eyebrow mono">${esc(ct.label)}</p><h2 id="contact-h">${esc(ct.heading)}</h2><p class="lead">${esc(ct.text)}</p></div>
    <div class="contact-actions">
      <div class="contact-pair"><a class="contact-row primary" href="mailto:${site.email}">${icon.mail}<span class="mono">${site.email}</span>${icon.arrow}</a>${copyBtn(site.email)}</div>
      <div class="contact-pair"><a class="contact-row" href="mailto:${site.email2}" aria-label="${esc(L.ui.secondaryEmail)}: ${site.email2}">${icon.mail}<span class="mono">${site.email2}</span></a>${copyBtn(site.email2)}</div>
      ${extLink(site.linkedin, `${icon.linkedin}<span>LinkedIn</span>${icon.ext}`, ctx, 'contact-row')}
      ${extLink(site.github, `${icon.github}<span>GitHub</span>${icon.ext}`, ctx, 'contact-row')}
      ${cvExists ? `${cvLink(ctx, L.ui.downloadCvPdf, 'contact-row')}<p class="muted small mono">${esc(L.ui.cvUpdated)}</p>` : `<p class="small muted cv-note">${esc(L.ui.cvOnRequest)}</p>`}
      <p class="copy-status visually-hidden" role="status" aria-live="polite"></p>
    </div>
  </div>
</section>`;

  return hero + glance + about + focus + projects + evidence + experience + credentials + contact;
}

// ---------- case study page ----------
function casePage(ctx) {
  const { L, lang, page } = ctx; const C = L.cases[page];
  const proj = shared.projects.find((p) => p.slug === page); ctx.repo = proj.repo;
  const idx = PROJECT_ORDER.indexOf(page);
  const prev = idx > 0 ? PROJECT_ORDER[idx - 1] : null; const next = idx < PROJECT_ORDER.length - 1 ? PROJECT_ORDER[idx + 1] : null;
  const pad = (n) => String(n).padStart(2, '0');
  const toc = `<nav class="toc" aria-label="${esc(L.ui.onThisPage)}"><p class="eyebrow mono">${esc(L.ui.onThisPage)}</p><ol>${C.sections.map((s, i) => `<li><a href="#s${i + 1}"><span class="mono">${pad(i + 1)}</span> ${esc(s.title)}</a></li>`).join('')}</ol></nav>`;
  const sections = C.sections.map((s, i) => `<section id="s${i + 1}" class="case-section reveal" aria-labelledby="s${i + 1}-h">
  <p class="eyebrow mono">${pad(i + 1)}</p><h2 id="s${i + 1}-h">${esc(s.title)}</h2>
  ${renderBlocks(s.blocks, ctx)}
</section>`).join('\n');
  const statusKey = proj.status === 'in-development' ? 'inDevelopment' : proj.status === 'active' ? 'active' : null;
  const pagerLink = (slug, label, dir) => slug ? `<a class="pager-link pager-${dir}" href="${ctx.to(lang, slug)}"><span class="eyebrow mono">${esc(label)}</span><span>${esc(L.cases[slug].title)}</span></a>` : '<span></span>';
  const body = `<article class="case">
  <header class="case-hero tone-${proj.tone}">
    <div class="container">
      <nav class="breadcrumb mono" aria-label="Breadcrumb"><ol><li><a href="${ctx.to(lang, 'home', '#projects')}">${esc(L.ui.breadcrumbProjects)}</a></li><li aria-current="page">${esc(C.title)}</li></ol></nav>
      <p class="case-kicker mono">${esc(C.header)}${statusKey ? ' ' + statusPill(statusKey, L) : ''}</p>
      <h1>${esc(C.title)}</h1>
      <p class="lead">${esc(C.summary)}</p>
      <div class="callout callout-neutral notice"><p><strong class="mono">${esc(L.ui.labNotice)}</strong> ${esc(C.notice)}</p></div>
      ${C.status ? `<div class="callout callout-blue notice"><p>${esc(C.status)}</p></div>` : ''}
      ${C.highlights ? `<div class="highlights"><p class="eyebrow mono">${esc(L.ui.atAGlance)}</p><ul>${C.highlights.map((h) => `<li>${fmt(h, ctx)}</li>`).join('')}</ul></div>` : ''}
      <dl class="facts">${C.facts.map((f) => `<div><dt class="eyebrow mono">${esc(f.k)}</dt><dd>${fmt(f.v, ctx)}</dd></div>`).join('')}</dl>
    </div>
  </header>
  <div class="container case-layout">
    <aside class="case-aside">${toc}</aside>
    <div class="case-content">
${sections}
      <nav class="pager" aria-label="${esc(L.ui.allProjects)}">${pagerLink(prev, L.ui.previous, 'prev')}<a class="pager-all" href="${ctx.to(lang, 'home', '#projects')}">${esc(L.ui.allProjects)}</a>${pagerLink(next, L.ui.next, 'next')}</nav>
    </div>
  </div>
</article>`;
  return body;
}

// ---------- 404 ----------
function notFoundPage() {
  const ctx = makeCtx('en', 'home');
  const bp = site.basePath;
  const block = (lg) => {
    const L = LANGS[lg];
    return `<div class="nf-block" lang="${lg}" dir="${L.dir}"><h1>${esc(L.notFound.heading)}</h1><p class="lead">${esc(L.notFound.text)}</p><p class="cta-row"><a class="btn btn-primary" href="${bp}${LANG_PREFIX[lg]}">${esc(L.notFound.home)}</a><a class="btn btn-outline" href="${bp}${LANG_PREFIX[lg]}#projects">${esc(L.notFound.projects)}</a></p></div>`;
  };
  return `<!DOCTYPE html>
<html lang="en" dir="ltr" data-theme="dark">
${head(ctx, { title: LANGS.en.meta.notFound.title }, { noindex: true, absAssets: true })}
<body id="top" class="nf">
<main id="main" class="container nf-main">
  <p class="mono nf-code" aria-hidden="true">HTTP 404</p>
  ${block('en')}
  ${block('ar')}
</main>
</body>
</html>
`;
}

// ---------- write ----------
const tidy = (html) => html.split('\n').map((l) => l.replace(/\s+$/, '')).filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
function write(rel, content) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
const urls = [];
for (const lang of Object.keys(LANGS)) {
  for (const page of Object.keys(PAGES)) {
    const ctx = makeCtx(lang, page);
    const meta = LANGS[lang].meta[page];
    const body = page === 'home' ? homePage(ctx) : casePage(ctx);
    write(pagePath(lang, page) + 'index.html', tidy(layout(ctx, meta, body)));
    urls.push({ lang, page });
  }
}
write('404.html', tidy(notFoundPage()));
write('.nojekyll', '');
const base = site.url.replace(/\/$/, '') + site.basePath;
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
const today = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map(({ lang, page }) => `  <url>
    <loc>${base}${pagePath(lang, page)}</loc>
    <lastmod>${today}</lastmod>
${Object.keys(LANGS).map((lg) => `    <xhtml:link rel="alternate" hreflang="${lg}" href="${base}${pagePath(lg, page)}"/>`).join('\n')}
  </url>`).join('\n')}
</urlset>
`);

console.log(`Built ${urls.length} pages + 404 into ${path.relative(ROOT, OUT)}/`);
for (const w of warnings) console.warn('WARNING: ' + w);
