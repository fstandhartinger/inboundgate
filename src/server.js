import http from 'node:http';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { cfg, PLANS, TERMS_VERSION, DPA_VERSION } from './config.js';
import { q, one, migrate, cleanup, takeQuota, refundQuota, count, month, pool } from './db.js';
import { token, sha, seal, open, Limiter, HttpError, log } from './util.js';
import { fieldsOf, emailOf } from './extract.js';
import { scoreLead, queueLength } from './score.js';
import { deliver, checkUrl, hubspotSetup } from './deliver.js';
import { checkout, portal, stripe, syncAll, syncSession } from './stripe.js';
import { sendAccess } from './mail.js';
import { T, path } from './pages/layout.js';
import { home } from './pages/home.js';
import { guide, legalPage, docs, manage, simple } from './pages/other.js';
import { order } from './content/guides.js';

if (cfg.prod) for (const [k, v] of Object.entries({ APP_SECRET: cfg.appSecret, DATABASE_URL: cfg.dbUrl, S1_API_KEY: cfg.apiKey })) if (!v) throw new Error(`${k} is not set`);

const limiter = new Limiter();
const DAY = 86_400_000;
const pending = new Set();
const track = (p) => { pending.add(p); p.finally(() => pending.delete(p)); };

// ---------- pages, rendered once at start ----------
const pack = (body, type) => { const b = Buffer.from(body); return { type, b, gz: zlib.gzipSync(b, { level: 9 }), br: zlib.brotliCompressSync(b) }; };
const HTML = 'text/html; charset=utf-8';
const pages = new Map();
for (const lang of ['en', 'de']) {
  const add = (p, html) => pages.set(path(lang, p), { ...pack(html, HTML), lang, p });
  add('/', home(lang));
  for (const s of order) add('/' + s, guide(lang, s));
  for (const k of ['imprint', 'privacy', 'terms', 'dpa']) add('/' + k, legalPage(lang, k));
  add('/docs', docs(lang));
  add('/app', manage(lang));
}
const indexed = [...pages.entries()].filter(([, x]) => x.p !== '/app');
const built = new Date().toISOString().slice(0, 10);
const files = new Map([
  ['/sitemap.xml', pack(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${indexed.map(([u, x]) => `<url><loc>${cfg.base}${u}</loc><lastmod>${built}</lastmod>${['en', 'de'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${cfg.base}${path(l, x.p)}"/>`).join('')}</url>`).join('\n')}\n</urlset>\n`, 'application/xml')],
  ['/robots.txt', pack(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /de/app\nDisallow: /api/\nDisallow: /hook/\n\nSitemap: ${cfg.base}/sitemap.xml\n`, 'text/plain; charset=utf-8')],
  ['/llms.txt', pack(`# InboundGate\n\n> ${T.en.meta.desc}\n\n${T.en.hero.sub}\n\n- Free: ${PLANS.free.leads} leads a month. Pro: EUR 39 a month, 5,000 leads. Agency: EUR 119 a month, 30,000 leads. Prices exclude VAT. For businesses.\n- Webhook in, JSON out: route, probabilities for ICP fit, buying intent and spam or student, and the original sentence as evidence.\n- Lead text is processed in the EU and not stored.\n\n${indexed.filter(([u]) => !u.startsWith('/de')).map(([u]) => `- ${cfg.base}${u}`).join('\n')}\n`, 'text/plain; charset=utf-8')],
]);
files.set('/146fd41865cfbdc85c601e43832455ca.txt', pack('146fd41865cfbdc85c601e43832455ca', 'text/plain; charset=utf-8')); // public IndexNow ownership file
const TYPES = { css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', json: 'application/json' };
for (const f of fs.readdirSync(new URL('../public/', import.meta.url))) {
  const x = pack(fs.readFileSync(new URL('../public/' + f, import.meta.url)), TYPES[f.split('.').pop()] || 'application/octet-stream');
  files.set('/a/' + f, x);
  if (f === 'favicon.svg') files.set('/favicon.svg', x);
  if (f === 'n8n-inboundgate.json') files.set('/templates/' + f, x);
}

// ---------- helpers ----------
const SEC = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; manifest-src 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=31536000; includeSubDomains', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'cross-origin-opener-policy': 'same-origin',
};
const json = (res, status, body, headers = {}) => { const b = Buffer.from(JSON.stringify(body)); res.writeHead(status, { ...SEC, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': b.length, ...headers }); res.end(b); };
function sendFile(req, res, f, cache, status = 200) {
  const ae = req.headers['accept-encoding'] || '', bin = /png|woff2/.test(f.type);
  const [enc, b] = !bin && /\bbr\b/.test(ae) ? ['br', f.br] : !bin && /\bgzip\b/.test(ae) ? ['gzip', f.gz] : [null, f.b];
  res.writeHead(status, { ...SEC, 'content-type': f.type, 'cache-control': cache, vary: 'accept-encoding', 'content-length': b.length, ...(enc ? { 'content-encoding': enc } : {}) });
  res.end(req.method === 'HEAD' ? undefined : b);
}
const ipOf = (req) => String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || req.socket.remoteAddress;
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
const setCookie = (name, val, age) => `${name}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${cfg.base.startsWith('https') ? '; Secure' : ''}`;
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new HttpError(413, 'too_large', 'The request is too large.')); req.pause(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(new HttpError(400, 'aborted', 'The request was aborted.')));
  });
}
const BOT = /bot|crawl|spider|slurp|headless|preview|monitor|curl|wget|python|node|lighthouse|scan|facebookexternal|^$/i;
const isInternal = (req) => cookies(req).ig_int === '1' || BOT.test(req.headers['user-agent'] || '');
function sourceOf(raw) {
  const s = String(raw || '').toLowerCase().slice(0, 200);
  if (!s) return 'direct';
  const host = s.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
  if (new URL(cfg.base).hostname === host || cfg.oldHost === host) return 'direct';
  if (/^(google|bing|duckduckgo|ecosia|yahoo|startpage|qwant|search\.brave)\./.test(host)) return 'search';
  return host.replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'other';
}
const limit = (key, max, win, n) => { const r = limiter.take(key, max, win, n); if (!r.ok) throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a moment.', { retry: r.retry }); };

const DE = {
  bad_url: 'Bitte eine öffentliche https://-Adresse angeben.', gate_limit: 'Ihr Tarif enthält keine weiteren Gates. Unter „Meine Gates“ können Sie upgraden.', need_agree: 'Bitte zuerst AGB und Auftragsverarbeitung akzeptieren.',
  hubspot_auth: 'HubSpot akzeptiert diesen Schlüssel nicht. Bitte den vollständigen Service-Key erneut kopieren.', hubspot_scope: 'Dem Schlüssel fehlt eine Berechtigung. Nötig sind crm.objects.contacts.write und crm.schemas.contacts.write.', hubspot_error: 'HubSpot hat nicht wie erwartet geantwortet. Bitte erneut versuchen.',
  plan_needed: 'Diese Funktion gehört zu Pro und Agency.', billing_error: 'Der Zahlungsdienst hat nicht wie erwartet geantwortet. Bitte erneut versuchen.', no_session: 'Bitte öffnen Sie Ihren Zugangslink erneut.', bad_icp: 'Bitte beschreiben Sie Ihren Wunschkunden mit mindestens 15 Zeichen.', rate_limited: 'Zu viele Anfragen. Bitte kurz warten.', bad_email: 'Bitte eine gültige E-Mail-Adresse eingeben.', bad_threshold: 'Bitte Schwellen zwischen 50 und 99 % wählen.',
};

// ---------- accounts and gates ----------
async function account(req, need = true) {
  const k = cookies(req).ig;
  const a = k ? await one('SELECT * FROM accounts WHERE key_hash=$1', [sha(k)]) : null;
  if (!a && need) throw new HttpError(401, 'no_session', 'Please open your access link again.');
  if (a && Date.now() - a.seen_at > DAY) await q('UPDATE accounts SET seen_at=now() WHERE id=$1', [a.id]);
  return a;
}
async function newAccount(req, lang, src) {
  limit('acc:' + ipOf(req), 8, DAY);
  const key = token();
  const a = await one('INSERT INTO accounts(id,key_hash,lang,source,internal) VALUES($1,$2,$3,$4,$5) RETURNING *', ['acc_' + token(9), sha(key), lang, sourceOf(src), isInternal(req)]);
  return { a, key };
}
const icpOf = (s) => { const x = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 800); if (x.length < 15) throw new HttpError(400, 'bad_icp', 'Please describe your ideal customer in at least 15 characters.'); return x; };
async function accept(acc, agree) {
  const has = await one('SELECT 1 FROM acceptances WHERE account_id=$1 AND terms=$2 AND dpa=$3', [acc.id, TERMS_VERSION, DPA_VERSION]);
  if (has) return;
  if (agree !== true) throw new HttpError(400, 'need_agree', 'Please accept the terms and the data processing agreement first.');
  await q('INSERT INTO acceptances(account_id,terms,dpa,business) VALUES($1,$2,$3,true) ON CONFLICT DO NOTHING', [acc.id, TERMS_VERSION, DPA_VERSION]);
}
async function createGate(acc, icp, name) {
  const hook = token(24);
  const r = await one(`INSERT INTO gates(id,account_id,hook_hash,hook_enc,sign_enc,name,icp)
    SELECT $1,$2,$3,$4,$5,$6,$7 WHERE (SELECT count(*) FROM gates WHERE account_id=$2) < $8 RETURNING *`,
  ['gate_' + token(9), acc.id, sha(hook), seal(hook), seal(token(24)), name, icp, PLANS[acc.plan].gates]);
  if (!r) throw new HttpError(402, 'gate_limit', 'Your plan has no more gates. You can upgrade under My gates.');
  return { ...r, hook };
}
const view = (g, recent = []) => {
  const dest = g.dest_enc ? JSON.parse(open(g.dest_enc)) : {};
  return { id: g.id, name: g.name, icp: g.icp, url: `${cfg.base}/hook/${open(g.hook_enc)}`, sign: open(g.sign_enc), dest, hubspot: !!g.hubspot_enc, hot: Math.round(g.hot * 100), junk: Math.round(g.junk * 100), recent };
};

// ---------- the webhook ----------
function parseBody(raw, type) {
  if (/x-www-form-urlencoded/i.test(type)) return Object.fromEntries(new URLSearchParams(raw));
  if (/multipart\//i.test(type)) throw new HttpError(415, 'unsupported', 'Please send JSON or urlencoded form data.');
  try { return JSON.parse(raw); } catch {
    if (/json/i.test(type)) throw new HttpError(400, 'bad_json', 'The body is not valid JSON.');
    return raw;
  }
}
async function hook(req, res, tok) {
  if (req.method !== 'POST') return json(res, req.method === 'GET' || req.method === 'HEAD' ? 200 : 405, { ok: true, message: 'This InboundGate webhook is ready. Send a form submission as POST.' }, { allow: 'GET, POST' });
  if (!/^[\w-]{20,64}$/.test(tok)) throw new HttpError(404, 'unknown_gate', 'This webhook does not exist.');
  const g = await one(`SELECT g.*, a.plan, a.lang, a.internal, a.source FROM gates g JOIN accounts a ON a.id=g.account_id WHERE g.hook_hash=$1`, [sha(tok)]);
  if (!g) { limit('nogate:' + ipOf(req), 60, 60_000); throw new HttpError(404, 'unknown_gate', 'This webhook does not exist.'); }
  limit('gate:' + g.id, 60, 60_000);
  const lead = parseBody(await readBody(req, 262_144), req.headers['content-type'] || '');
  const { result, id } = await decide(g, lead);
  json(res, 200, result);
  if (id) track(afterwards(g, result, lead, id));
}
async function decide(g, lead) {
  const plan = PLANS[g.plan], paid = g.plan !== 'free', t = T[g.lang] || T.en;
  const fields = fieldsOf(lead);
  if (!fields.some((f) => String(f.value).trim())) return { result: { ok: true, scored: false, reason: 'no_text', message: 'No form text found, nothing was counted.' } };
  const id = 'dec_' + token(12);
  const out = { id, gate: g.name, route: 'review', scored: false };
  await q(`UPDATE accounts SET seen_at=now() WHERE id=$1 AND seen_at < now() - interval '1 day'`, [g.account_id]); // a used webhook keeps its account alive
  const quota = await takeQuota(g.account_id, plan.leads);
  if (!quota.ok) out.reason = 'monthly_limit';
  else {
    try {
      const s = await scoreLead({ icp: g.icp, fields, thresholds: paid ? { hot: g.hot, junk: g.junk } : {} });
      if (s) Object.assign(out, { route: s.route, scored: true, scores: s.scores, kind: s.kind, evidence: s.evidence, ...(s.truncated ? { truncated: true } : {}), model_ms: s.model_ms, total_ms: s.total_ms });
      else { out.reason = 'no_text'; await refundQuota(g.account_id); }
    } catch (e) { out.reason = 'scoring_unavailable'; log('hook.unscored', { gate: g.id, error: e.message }); await refundQuota(g.account_id); }
  }
  out.action = t.actions[out.route];
  out.lead_email = emailOf(fields) || null;
  out.scored_at = new Date().toISOString();
  out.usage = { used: quota.used, limit: plan.leads };
  await q('INSERT INTO decisions(id,gate_id,route,fit,intent,junk,kind,ms) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [id, g.id, out.route, out.scores?.icp_fit ?? null, out.scores?.buying_intent ?? null, out.scores?.spam_or_student ?? null, out.kind ?? null, out.total_ms ?? null]);
  log('hook.decision', { gate: g.id, decision: id, route: out.route, scored: out.scored, reason: out.reason, ms: out.total_ms });
  return { result: out, id };
}
const afterwards = (g, result, lead, id) => {
  const paid = g.plan !== 'free', dest = g.dest_enc ? JSON.parse(open(g.dest_enc)) : null;
  return deliver({ decisionId: id, dest: dest && (paid ? dest : { all: dest.all }), hubspot: paid && g.hubspot_enc ? open(g.hubspot_enc) : null, signKey: open(g.sign_enc), result, lead }).catch((e) => log('delivery.error', { decision: id, error: e.code || e.name }));
};

// ---------- JSON API for the site ----------
const api = {
  async 'POST /api/score'(req, b) {
    limit('score:' + ipOf(req), 20, 600_000);
    const icp = icpOf(b.icp);
    const msgs = (Array.isArray(b.messages) ? b.messages : []).map((m) => String(m ?? '')).filter((m) => m.trim());
    if (!msgs.length) throw new HttpError(400, 'empty', 'Please enter at least one message.');
    if (msgs.length > 5) throw new HttpError(400, 'too_many', 'Up to 5 messages at a time.');
    if (msgs.some((m) => m.length > 6000)) throw new HttpError(400, 'too_long', 'One message is longer than 6,000 characters.');
    limit('score:all', 5000, DAY, msgs.length);
    if (queueLength() > 80) throw new HttpError(503, 'busy', 'The scoring service is busy. Please try again in a moment.');
    const t0 = performance.now();
    const results = await Promise.all(msgs.map((m) => scoreLead({ icp, fields: [{ label: '', value: m }] }))).catch(() => { throw new HttpError(503, 'busy', 'The scoring service is busy. Please try again in a moment.'); });
    if (!isInternal(req)) count('test', b.lang, sourceOf(b.src));
    return { ms: Math.round(performance.now() - t0), results };
  },
  async 'POST /api/gates'(req, b, lang) {
    limit('mk:' + ipOf(req), 20, DAY);
    const icp = icpOf(b.icp);
    let a = await account(req, false), key;
    if (!a && b.agree !== true) await accept({ id: '' }, false);
    if (!a) ({ a, key } = await newAccount(req, lang, b.src));
    await accept(a, b.agree);
    const g = await createGate(a, icp, String(b.name || '').trim().slice(0, 60) || (lang === 'de' ? 'Mein Formular' : 'My form'));
    if (!a.internal && !isInternal(req)) count('gate', lang, a.source);
    log('gate.created', { gate: g.id, account: a.id, plan: a.plan });
    return { body: { gate: view(g), ...(key ? { access: `${cfg.base}${path(lang, '/app')}#key=${key}` } : {}) }, cookie: key && setCookie('ig', key, 180 * 86400) };
  },
  async 'GET /api/me'(req) {
    const a = await account(req);
    const gates = await q('SELECT * FROM gates WHERE account_id=$1 ORDER BY created_at', [a.id]);
    const rec = await Promise.all(gates.map((g) => q('SELECT at,route,fit,intent,delivery FROM decisions WHERE gate_id=$1 ORDER BY at DESC LIMIT 20', [g.id])));
    const u = await one('SELECT n FROM usage WHERE account_id=$1 AND month=$2', [a.id, month()]);
    const ok = await one('SELECT 1 FROM acceptances WHERE account_id=$1 AND terms=$2 AND dpa=$3', [a.id, TERMS_VERSION, DPA_VERSION]);
    return { plan: a.plan, status: a.sub_status, email: a.email, billing: !!a.stripe_customer, ends: a.cancel_at_end ? a.period_end : null, used: u?.n || 0, limit: PLANS[a.plan].leads, maxGates: PLANS[a.plan].gates, accepted: !!ok, gates: gates.map((g, i) => view(g, rec[i])) };
  },
  async 'POST /api/gate'(req, b) {
    const a = await account(req), g = await one('SELECT * FROM gates WHERE id=$1 AND account_id=$2', [String(b.id), a.id]);
    if (!g) throw new HttpError(404, 'unknown_gate', 'This gate does not exist.');
    const paid = a.plan !== 'free', dest = {};
    for (const [k, v] of Object.entries(b.dest || {})) {
      if (!['all', 'hot_sales', 'review', 'nurture', 'spam'].includes(k) || !String(v || '').trim()) continue;
      if (k !== 'all' && !paid) throw new HttpError(402, 'plan_needed', 'This is part of Pro and Agency.');
      dest[k] = checkUrl(String(v).trim().slice(0, 1000));
    }
    let { hot, junk, hubspot_enc: hs } = g;
    if (paid) {
      [hot, junk] = [+b.hot / 100, +b.junk / 100];
      if (!(hot >= 0.5 && hot <= 0.99 && junk >= 0.5 && junk <= 0.99)) throw new HttpError(400, 'bad_threshold', 'Please choose thresholds between 50 and 99 %.');
    }
    if (b.hubspotOff) hs = null;
    else if (String(b.hubspot || '').trim()) {
      if (!paid) throw new HttpError(402, 'plan_needed', 'This is part of Pro and Agency.');
      const key = String(b.hubspot).trim();
      if (!/^[\w-]{20,200}$/.test(key)) throw new HttpError(400, 'hubspot_auth', 'HubSpot does not accept this key. Copy the full service key again.');
      limit('hs:' + a.id, 10, 600_000);
      await hubspotSetup(key);
      hs = seal(key);
    }
    const r = await one('UPDATE gates SET name=$3, icp=$4, dest_enc=$5, hot=$6, junk=$7, hubspot_enc=$8 WHERE id=$1 AND account_id=$2 RETURNING *',
      [g.id, a.id, String(b.name || g.name).trim().slice(0, 60), icpOf(b.icp), Object.keys(dest).length ? seal(JSON.stringify(dest)) : null, hot, junk, hs]);
    return { gate: view(r) };
  },
  async 'POST /api/gate/delete'(req, b) {
    const a = await account(req);
    await q('DELETE FROM gates WHERE id=$1 AND account_id=$2', [String(b.id), a.id]);
    return { ok: true };
  },
  async 'POST /api/gate/test'(req, b, lang) {
    const a = await account(req), g = await one('SELECT * FROM gates WHERE id=$1 AND account_id=$2', [String(b.id), a.id]);
    if (!g) throw new HttpError(404, 'unknown_gate', 'This gate does not exist.');
    limit('gate:' + g.id, 60, 60_000);
    const lead = { company: 'Example GmbH', email: 'test.lead@example.com', message: T[lang].samples.saas.messages[0], test: true };
    const { result, id } = await decide({ ...g, plan: a.plan, lang: a.lang }, lead);
    if (id) await Promise.race([afterwards({ ...g, plan: a.plan }, result, lead, id), new Promise((r) => setTimeout(r, 4000))]);
    return { result };
  },
  async 'POST /api/checkout'(req, b, lang) {
    limit('co:' + ipOf(req), 30, DAY);
    let a = await account(req, false), key;
    if (!a) ({ a, key } = await newAccount(req, lang, b.src));
    if (a.stripe_sub && a.plan !== 'free') return { url: await portal(a, lang) };
    const url = await checkout(a, String(b.plan), lang, T[lang].checkoutAgree.replaceAll('{base}', cfg.base));
    if (!a.internal && !isInternal(req)) count('checkout_' + b.plan, lang, a.source);
    return { body: { url }, cookie: key && setCookie('ig', key, 180 * 86400) };
  },
  async 'POST /api/portal'(req, b, lang) { return { url: await portal(await account(req), lang) }; },
  async 'POST /api/open'(req, b) {
    limit('open:' + ipOf(req), 30, 600_000);
    let key = String(b.key || '');
    if (b.token) {
      const t = await one('DELETE FROM login_tokens WHERE hash=$1 AND expires > now() RETURNING account_id', [sha(String(b.token))]);
      if (!t) throw new HttpError(401, 'bad_link', 'This link is not valid any more.');
      key = token();
      await q('UPDATE accounts SET key_hash=$2, seen_at=now() WHERE id=$1', [t.account_id, sha(key)]); // a mail link replaces the old access link
    } else if (!(await one('SELECT 1 FROM accounts WHERE key_hash=$1', [sha(key)]))) throw new HttpError(401, 'bad_link', 'This link is not valid any more.');
    return { body: { ok: true }, cookie: setCookie('ig', key, 180 * 86400) };
  },
  async 'POST /api/login'(req, b, lang) {
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw new HttpError(400, 'bad_email', 'Please enter a valid e-mail address.');
    limit('login:' + ipOf(req), 10, 3_600_000); limit('mail:' + sha(email), 3, 3_600_000);
    const list = await q('SELECT id FROM accounts WHERE lower(email)=$1 ORDER BY created_at DESC LIMIT 3', [email]);
    track((async () => { for (const a of list) await mailLink(a.id, lang, false); })().catch(() => log('mail.error')));
    return { ok: true };
  },
  async 'POST /api/access'(req, b, lang) { // shows the current private link again; the key only exists in the cookie
    await account(req);
    return { access: `${cfg.base}${path(lang, '/app')}#key=${cookies(req).ig}` };
  },
  async 'POST /api/logout'() { return { body: { ok: true }, cookie: setCookie('ig', '', 0) }; },
  async 'POST /api/account/delete'(req) {
    const a = await account(req);
    if (a.stripe_sub && a.plan !== 'free') await stripe('DELETE', '/subscriptions/' + a.stripe_sub);
    await q('DELETE FROM accounts WHERE id=$1', [a.id]);
    log('account.deleted', { account: a.id });
    return { body: { ok: true }, cookie: setCookie('ig', '', 0) };
  },
};
async function mailLink(id, lang, isWelcome) {
  const a = await one('SELECT id,email,lang FROM accounts WHERE id=$1', [id]);
  if (!a?.email) return;
  const t = token();
  await q(`INSERT INTO login_tokens(hash,account_id,expires) VALUES($1,$2,now() + $3::interval)`, [sha(t), id, isWelcome ? '7 days' : '15 minutes']);
  await sendAccess(a.email, `${cfg.base}${path(lang || a.lang, '/app')}#token=${t}`, lang || a.lang, isWelcome);
}

// ---------- routing ----------
async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  let p;
  try { p = decodeURIComponent(url.pathname).replace(/(.)\/+$/, '$1'); } catch { throw new HttpError(400, 'bad_path', 'This address is not valid.'); }
  if (p === '/healthz') { await q('SELECT 1'); return json(res, 200, { ok: true }); }
  if (p.startsWith('/hook/')) return hook(req, res, p.slice(6));
  if (p.startsWith('/api/')) {
    const fn = api[`${req.method} ${p}`];
    if (!fn) throw new HttpError(404, 'not_found', 'Not found.');
    let b = {};
    if (req.method === 'POST') {
      if (!/^application\/json/i.test(req.headers['content-type'] || '') || (req.headers.origin && req.headers.origin !== cfg.base && req.headers.origin !== `https://${cfg.oldHost}`)) throw new HttpError(403, 'forbidden', 'Forbidden.');
      try { b = JSON.parse((await readBody(req, 65_536)) || '{}') || {}; } catch (e) { throw e instanceof HttpError ? e : new HttpError(400, 'bad_json', 'The body is not valid JSON.'); }
    }
    b.lang = req.headers['x-lang'] === 'de' ? 'de' : 'en';
    const r = await fn(req, b, b.lang);
    return json(res, 200, r.body || r, r.cookie ? { 'set-cookie': r.cookie } : {});
  }
  if (p === '/internal/funnel') {
    if (!cfg.internalToken || req.headers.authorization !== `Bearer ${cfg.internalToken}`) throw new HttpError(404, 'not_found', 'Not found.');
    return json(res, 200, { funnel: await q(`SELECT to_char(day,'YYYY-MM-DD') AS day,event,lang,source,n FROM funnel ORDER BY day DESC, event LIMIT 2000`), accounts: await q(`SELECT plan, internal, count(*)::int AS n FROM accounts GROUP BY 1,2`), leads: await q(`SELECT u.month, a.internal, sum(u.n)::int AS n FROM usage u JOIN accounts a ON a.id=u.account_id GROUP BY 1,2`) });
  }
  if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'method', 'Method not allowed.');
  if (p === '/welcome') {
    const lang = url.searchParams.get('lang') === 'de' ? 'de' : 'en';
    let state = 'pending';
    try { const s = await syncSession(url.searchParams.get('session_id') || ''); if (s) { state = 'ok'; if (s.fresh) track(mailLink(s.fresh, lang, true).catch(() => log('mail.error'))); } } catch { /* the minute sync picks it up */ }
    res.writeHead(303, { ...SEC, location: `${path(lang, '/app')}?welcome=${state}`, 'cache-control': 'no-store' });
    return res.end();
  }
  if (String(req.headers.host || '').split(':')[0].toLowerCase() === cfg.oldHost && !p.startsWith('/a/') && !(/^(\/de)?\/app$/.test(p) && cookies(req).ig)) {
    res.writeHead(301, { ...SEC, location: cfg.base + url.pathname + url.search, 'cache-control': /\/app$/.test(p) ? 'no-store' : 'public, max-age=3600' });
    return res.end();
  }
  if (cfg.internalToken && url.searchParams.get('internal') === cfg.internalToken) {
    res.writeHead(303, { ...SEC, location: p, 'set-cookie': setCookie('ig_int', '1', 365 * 86400), 'cache-control': 'no-store' });
    return res.end();
  }
  if (p !== url.pathname && pages.has(p)) { res.writeHead(301, { ...SEC, location: p + url.search }); return res.end(); }
  if (p === '/impressum' || p === '/de/impressum') { res.writeHead(301, { ...SEC, location: '/de/imprint' }); return res.end(); }
  const pg = pages.get(p);
  if (pg) {
    if (req.method === 'GET' && pg.p !== '/app' && !isInternal(req)) count(pg.p === '/' ? 'visit' : 'visit' + pg.p.slice(0, 40), pg.lang, sourceOf(url.searchParams.get('utm_source') || url.searchParams.get('ref') || req.headers.referer));
    return sendFile(req, res, pg, pg.p === '/app' ? 'no-store' : 'public, max-age=0, must-revalidate');
  }
  const f = files.get(p);
  if (f) return sendFile(req, res, f, p.startsWith('/a/') ? `public, max-age=${url.search || p.endsWith('.woff2') ? '31536000, immutable' : '86400'}` : 'public, max-age=3600');
  const de = p.startsWith('/de');
  return sendFile(req, res, pack(simple(de ? 'de' : 'en', de ? 'Seite nicht gefunden' : 'Page not found', de ? 'Diese Adresse gibt es nicht.' : 'There is nothing at this address.'), HTML), 'no-store', 404);
}
const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (!(e instanceof HttpError)) { log('error', { path: (req.url || '').split('?')[0].replace(/^\/hook\/.*/, '/hook/*'), name: e.name, code: e.code, at: e.stack?.split('\n')[1]?.trim() }); e = new HttpError(500, 'internal', 'Something went wrong on our side. Please try again.'); }
    if (res.headersSent) return res.destroy();
    const de = req.headers['x-lang'] === 'de';
    json(res, e.status, { error: { code: e.code, message: (de && DE[e.code]) || e.message, ...e.extra } }, { ...(e.extra.retry ? { 'retry-after': String(e.extra.retry) } : {}), ...(e.status === 413 ? { connection: 'close' } : {}) });
  });
});
server.requestTimeout = 30_000;

await migrate();
server.listen(cfg.port, () => log('start', { port: cfg.port, pages: pages.size, billing: !!cfg.stripeKey, mail: !!(cfg.sesUser && cfg.sesPass) || !!cfg.resendKey }));
let syncing = false;
const sync = async () => { if (syncing || !cfg.stripeKey) return; syncing = true; try { await syncAll((id) => mailLink(id, null, true).catch(() => log('mail.error'))); } catch (e) { log('billing.sync_error', { code: e.code }); } finally { syncing = false; } };
setInterval(sync, 60_000).unref(); sync();
setInterval(() => cleanup().catch(() => log('cleanup.error')), 3_600_000).unref(); cleanup().catch(() => log('cleanup.error'));
process.on('SIGTERM', async () => { log('stop', { pending: pending.size }); server.close(); await Promise.race([Promise.allSettled([...pending]), new Promise((r) => setTimeout(r, 40_000))]); await pool.end().catch(() => {}); process.exit(0); });
