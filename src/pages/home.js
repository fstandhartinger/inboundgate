import fs from 'node:fs';
import { cfg } from '../config.js';
import { esc } from '../util.js';
import { T, page, ld, faqLd } from './layout.js';
import { tool, faqHtml, pricing, finalCta, LANES } from './parts.js';

const evalFile = new URL('../content/eval.json', import.meta.url);
export const ev = fs.existsSync(evalFile) ? JSON.parse(fs.readFileSync(evalFile)) : null;
export const sampleAnswer = (lang) => ({
  route: 'hot_sales', scored: true,
  scores: { icp_fit: 0.99, buying_intent: 0.994, spam_or_student: 0.008 },
  kind: 'prospect',
  evidence: { intent: T[lang].samples.saas.messages[0].match(/[^.?!]*[.?!]/g).at(-1).trim(), sender: T[lang].samples.saas.messages[0].match(/[^.?!]*[.?!]/g)[0].trim() },
  action: T[lang].actions.hot_sales,
});
export function home(lang) {
  const t = T[lang], c = t.cost, q = t.quality;
  const pct = (x) => Math.round(x * 100) + (lang === 'de' ? ' %' : '%');
  const body = `<div class="hero"><div class="wrap">
<div class="pitch"><h1>${t.hero.h1}</h1><p>${t.hero.sub}</p>
<ul class="lanes" aria-hidden="true">${LANES.map((l) => `<li class="${l}">${t.lanes[l]}</li>`).join('')}</ul><button class="btn hot herogo" type="submit" form="score">${t.tool.heroRun}</button></div>
${tool(lang)}</div></div>
<section class="wrap" id="cost"><h2>${c.h2}</h2><p class="sub">${c.p}</p>
<div class="scroll" tabindex="0" role="region" aria-label="${esc(c.h2)}"><table class="cost"><thead><tr>${c.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${c.rows.map(([a, b, p, u], i) => `<tr${i ? '' : ' class="us"'}><th scope="row">${a}</th><td>${b}</td><td><b>${p}</b>${u ? ` <a href="${u}" rel="nofollow noopener">${c.source}</a>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="fine">${c.note}</p></section>
<section class="band" id="how"><div class="wrap"><h2>${t.how.h2}</h2><ol class="steps">${t.how.steps.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
<div class="answer"><div><h2>${t.answer.h2}</h2><p>${t.answer.p}</p></div><pre tabindex="0"><code>${esc(JSON.stringify(sampleAnswer(lang), null, 2))}</code></pre></div></div></section>
${ev ? `<section class="wrap" id="quality"><h2>${q.h2}</h2><p class="sub">${q.p.replace('{n}', ev.n)}</p><dl class="stats">${[[pct(ev.hot_not_lost), q.items.hot], [pct(ev.junk_kept_out), q.items.junk], [pct(ev.hot_precision), q.items.precision], [ev.model_ms_p50 + ' ms', q.items.ms]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p class="fine">${q.note.replace('{date}', ev.date[lang])}</p></section>` : ''}
${pricing(lang)}
<section class="wrap" id="privacy"><h2>${t.privacy.h2}</h2><div class="facts">${t.privacy.items.map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></section>
${faqHtml(t.faqTitle, t.faq)}
${finalCta(lang)}`;
  const off = (name, price) => ({ '@type': 'Offer', name, price, priceCurrency: 'EUR', url: cfg.base + t.home + '#pricing', ...(price !== '0' ? { priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'EUR', unitText: 'MONTH', valueAddedTaxIncluded: false } } : {}) });
  return page({ lang, p: '/', title: t.meta.title, desc: t.meta.desc, body, data: client(lang),
    head: ld({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'InboundGate', url: cfg.base + (lang === 'de' ? '/de' : '/'), applicationCategory: 'BusinessApplication', applicationSubCategory: 'Lead scoring', operatingSystem: 'Web', inLanguage: ['en', 'de'], description: t.meta.desc, offers: [off('Free', '0'), off('Pro', '39'), off('Agency', '119')], publisher: { '@type': 'Organization', name: 'Decision Models', url: 'https://decisionmodels.io' } }) + faqLd(t.faq) });
}
export const client = (lang) => { const t = T[lang]; return { lang, base: cfg.base, tool: t.tool, lanes: t.lanes, actions: t.actions, samples: t.samples, appUrl: lang === 'de' ? '/de/app' : '/app' }; };
