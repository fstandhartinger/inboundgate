import { esc } from '../util.js';
import { T, path } from './layout.js';

export const LANES = ['hot_sales', 'review', 'nurture', 'spam'];
const card = (t, text, i) => `<li class="msg"><div class="msg-in"><label class="vh" for="m${i}">${t.lang === 'de' ? 'Anfrage' : 'Message'} ${i + 1}</label><textarea id="m${i}" rows="3" maxlength="6000" placeholder="${esc(t.tool.placeholder)}">${esc(text)}</textarea><button type="button" class="x" aria-label="${esc(t.tool.remove)}">×</button></div><div class="res" hidden></div></li>`;

export function tool(lang) {
  const t = T[lang], u = t.tool, s = t.samples.saas;
  return `<section class="tool" id="tool" aria-label="${lang === 'de' ? 'Leads testen' : 'Test leads'}">
<form id="score" novalidate>
<div class="icp"><div class="row"><label for="icp">${u.icpLabel}</label><div class="presets" role="group" aria-label="${lang === 'de' ? 'Vorlagen' : 'Presets'}">${Object.entries(u.presets).map(([k, n], i) => `<button type="button" data-preset="${k}" aria-pressed="${i === 0}">${n}</button>`).join('')}</div></div>
<textarea id="icp" rows="2" maxlength="800">${esc(s.icp)}</textarea></div>
<div class="row"><h2>${u.msgLabel}</h2><button type="button" class="link" id="clear">${u.clear}</button></div>
<ol class="msgs" id="msgs">${s.messages.map((m, i) => card(t, m, i)).join('')}</ol>
<div class="run"><button class="btn hot" id="go">${u.run}</button><button type="button" class="link" id="add">${u.add}</button><p id="status" role="status" aria-live="polite">${u.note}</p></div>
</form>
<div class="next" id="next" hidden>
<div><h2>${u.next}</h2><p>${u.nextSub}</p></div>
<form id="create"><label class="check"><input type="checkbox" id="agree"> <span>${u.agree}</span></label><button class="btn">${u.create}</button><p class="err" id="cerr" role="alert"></p></form>
<div id="made" hidden></div>
</div>
</section>`;
}
export const table = (tb, cls = '') => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(tb.head.filter(Boolean).join(', '))}"><table class="${cls}"><thead><tr>${tb.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${tb.rows.map((r) => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map((c, i) => `<td data-l="${esc(tb.head[i + 1])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const faqHtml = (title, faq) => `<section class="wrap narrow faq"><h2>${title}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;

export function pricing(lang) {
  const t = T[lang], p = t.pricing;
  return `<section class="wrap" id="pricing"><h2>${p.h2}</h2><div class="plans">${['free', 'pro', 'agency'].map((k) => { const x = p.plans[k];
    return `<div class="plan ${k}"><h3>${x.name}</h3><p class="price"><b>${x.price}</b> <span>${p.per}${k === 'free' ? '' : ', ' + p.net}</span></p><ul>${x.items.map((i) => `<li>${i}</li>`).join('')}</ul>${k === 'free' ? `<a class="btn ghost" href="#tool" data-free>${x.cta}</a>` : `<button class="btn ${k === 'pro' ? '' : 'ghost'}" data-plan="${k}">${x.cta}</button>`}</div>`; }).join('')}</div>
<p class="fine">${p.note}</p><p class="fine">${p.over}</p><p class="err" id="perr" role="alert"></p></section>`;
}
export const finalCta = (lang, toHome = false) => { const c = T[lang].finalCta; return `<section class="last"><div class="wrap"><div><h2>${c.h2}</h2><p>${c.p}</p></div><a class="btn light" href="${toHome ? T[lang].home : ''}#tool" data-free>${c.btn}</a></div></section>`; };
export const link = path;
