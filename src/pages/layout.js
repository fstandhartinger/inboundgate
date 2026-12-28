import crypto from 'node:crypto';
import fs from 'node:fs';
import { cfg } from '../config.js';
import { esc } from '../util.js';
import en from '../content/en.js';
import de from '../content/de.js';
import { guides, order } from '../content/guides.js';

export const T = { en, de };
const dir = new URL('../../public/', import.meta.url);
const v = (f) => crypto.createHash('sha256').update(fs.readFileSync(new URL(f, dir))).digest('hex').slice(0, 10);
export const asset = { css: `/a/app.css?v=${v('app.css')}`, js: `/a/app.js?v=${v('app.js')}`, manage: `/a/manage.js?v=${v('manage.js')}` };
export const path = (lang, p) => (lang === 'de' ? '/de' + (p === '/' ? '' : p) : p);
export const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
export const faqLd = (faq) => ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
export const logo = `<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#12251d"/><path d="M6 14h6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M12 14c4 0 3-6.5 9.5-6.5" stroke="#ff6a3d" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M12 14h9.5" stroke="#f3b61f" stroke-width="2.4" stroke-linecap="round"/><path d="M12 14c4 0 3 6.5 9.5 6.5" stroke="#5b9dff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;

export function page({ lang, p, title, desc, body, head = '', noindex = false, script = asset.js, alt = true, data }) {
  const t = T[lang], url = cfg.base + path(lang, p), n = t.nav, f = t.footer, L = (x) => path(lang, x);
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
${alt && !noindex ? `<link rel="alternate" hreflang="en" href="${cfg.base + path('en', p)}"><link rel="alternate" hreflang="de" href="${cfg.base + path('de', p)}"><link rel="alternate" hreflang="x-default" href="${cfg.base + path('en', p)}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="InboundGate"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${cfg.base}/a/og-${lang}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="${lang === 'de' ? 'de_DE' : 'en_US'}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${cfg.base}/a/og-${lang}.png">
<meta name="theme-color" content="#12251d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/a/sg.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset.css}">
${head}
</head>
<body>
<a class="skip" href="#main">${lang === 'de' ? 'Zum Inhalt' : 'Skip to content'}</a>
<header class="top"><div class="wrap">
<a class="brand" href="${t.home}">${logo}<span>InboundGate</span></a>
<nav aria-label="${lang === 'de' ? 'Hauptmenü' : 'Main menu'}"><a href="${t.home}#how">${n.how}</a><a href="${t.home}#pricing">${n.pricing}</a><a href="${L('/docs')}">${n.docs}</a><a href="${L('/app')}">${n.app}</a></nav>
<a class="lang" href="${path(t.other, p)}" hreflang="${t.other}" lang="${t.other}">${t.other.toUpperCase()}</a>
</div></header>
<main id="main">${body}</main>
<footer><div class="wrap">
<div class="fcols">
<div><h2>${f.product}</h2><a href="${t.home}#pricing">${n.pricing}</a><a href="${L('/docs')}">${n.docs}</a><a href="${L('/app')}">${n.app}</a><a href="mailto:info@decisionmodels.io">${f.contact}</a></div>
<div><h2>${f.guides}</h2>${order.map((s) => `<a href="${L('/' + s)}">${guides[s][lang].nav}</a>`).join('')}</div>
<div><h2>${f.legal}</h2><a href="${L('/imprint')}">${f.imprint}</a><a href="${L('/privacy')}">${f.privacy}</a><a href="${L('/terms')}">${f.terms}</a><a href="${L('/dpa')}">${f.dpa}</a></div>
</div>
<p>${esc(f.by)} <a href="https://decisionmodels.io">decisionmodels.io</a></p><p>${esc(f.marks)}</p>
</div></footer>
${data ? `<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
<script src="${script}" defer></script>
</body></html>`;
}
