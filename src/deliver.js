import crypto from 'node:crypto';
import dns from 'node:dns';
import https from 'node:https';
import http from 'node:http';
import net from 'node:net';
import { cfg } from './config.js';
import { q } from './db.js';
import { HttpError, log } from './util.js';

const blocked = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(a, p, 'ipv4');
export function isPrivate(ip) {
  if (net.isIPv4(ip)) return blocked.check(ip, 'ipv4');
  const v = ip.toLowerCase();
  const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (m) return blocked.check(m[1], 'ipv4');
  return !/^[23]/.test(v) || v.startsWith('2001:db8') || v.startsWith('2002:') || v.startsWith('2001:0:') || v.startsWith('2001::'); // only global unicast
}
export function checkUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new HttpError(400, 'bad_url', 'This is not a valid URL.'); }
  if (cfg.allowPrivateDest) return u.href;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (u.protocol !== 'https:' || u.username || (u.port && u.port !== '443') || (net.isIP(host) && isPrivate(host)) || !host.includes('.') && !net.isIP(host))
    throw new HttpError(400, 'bad_url', 'Use a public https:// address.');
  if (new URL(cfg.base).hostname === host || cfg.oldHost === host) throw new HttpError(400, 'bad_url', 'The destination cannot be InboundGate itself.');
  return u.href;
}
// The address is checked at connect time, so a changed DNS answer cannot point into a private network.
const safeLookup = (host, opts, cb) => dns.lookup(host, { ...opts, all: true }, (err, list) => {
  if (err) return cb(err);
  if (!cfg.allowPrivateDest && list.some((x) => isPrivate(x.address))) return cb(Object.assign(new Error('private address'), { code: 'EPRIVATE' }));
  return opts.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
});
export function post(url, body, headers = {}, method = 'POST') {
  return new Promise((resolve) => {
    const data = Buffer.from(JSON.stringify(body));
    const req = (url.startsWith('https:') ? https : http).request(url, {
      method, lookup: safeLookup, timeout: 10_000,
      headers: { 'content-type': 'application/json', 'content-length': data.length, 'user-agent': 'InboundGate/1.0', ...headers },
    }, (res) => {
      let text = '';
      res.on('data', (c) => { if (text.length < 20_000) text += c; });
      res.on('end', () => resolve({ status: res.statusCode, text }));
      res.on('error', () => resolve({ status: 0, text: '' }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => resolve({ status: 0, text: '', code: e.code }));
    req.end(data);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(fn) {
  let r;
  for (const wait of [0, 5_000, 30_000]) {
    if (wait) await sleep(wait);
    r = await fn();
    if (r.status >= 200 && r.status < 300) return r;
    if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408) return r;
  }
  return r;
}

const LANE = { hot_sales: '🔥 Hot: call now', review: '👀 Review', nurture: '🌱 Nurture', spam: '🚫 Not a lead' };
function slackBody(d) {
  const pct = (x) => (x == null ? 'n/a' : Math.round(x * 100) + ' %');
  const s = d.scores || {};
  const quote = d.evidence?.intent || d.evidence?.sender;
  return { text: `*${LANE[d.route]}* (${d.gate})\nFit ${pct(s.icp_fit)} · Intent ${pct(s.buying_intent)}${d.lead_email ? ' · ' + d.lead_email : ''}${quote ? `\n> ${quote.replace(/[<>&]/g, ' ')}` : ''}` };
}

const hs = (tok, path, body) => post(cfg.hubspotUrl + path, body, { authorization: `Bearer ${tok}` });
const PROPS = [
  ['inboundgate_route', 'InboundGate route', 'string', 'text'],
  ['inboundgate_icp_fit', 'InboundGate ICP fit (%)', 'number', 'number'],
  ['inboundgate_buying_intent', 'InboundGate buying intent (%)', 'number', 'number'],
  ['inboundgate_not_a_lead', 'InboundGate spam or student (%)', 'number', 'number'],
  ['inboundgate_evidence', 'InboundGate evidence', 'string', 'textarea'],
  ['inboundgate_scored_at', 'InboundGate scored at', 'datetime', 'date'],
];
/** Creates the contact fields in the customer's HubSpot account; existing ones are kept. */
export async function hubspotSetup(tok) {
  const g = await hs(tok, '/crm/v3/properties/contacts/groups', { name: 'inboundgate', label: 'InboundGate', displayOrder: -1 });
  if (g.status === 401) throw new HttpError(400, 'hubspot_auth', 'HubSpot does not accept this key. Copy the full service key again.');
  if (g.status === 403) throw new HttpError(400, 'hubspot_scope', 'The key lacks a scope. It needs crm.objects.contacts.write and crm.schemas.contacts.write.');
  if (!(g.status < 300 || g.status === 409)) throw new HttpError(502, 'hubspot_error', `HubSpot answered with status ${g.status}. Please try again.`);
  for (const [name, label, type, fieldType] of PROPS) {
    const r = await hs(tok, '/crm/v3/properties/contacts', { groupName: 'inboundgate', name, label, type, fieldType });
    if (!(r.status < 300 || r.status === 409)) throw new HttpError(r.status === 403 ? 400 : 502, 'hubspot_error', `HubSpot refused the field "${label}" (status ${r.status}).`);
  }
}
// HubSpot's API description asks for every value as a string; status 207 means that the contact was not written.
const hubspotSync = async (tok, email, d) => { const r = await hs(tok, '/crm/v3/objects/contacts/batch/upsert', { inputs: [{ idProperty: 'email', id: email, properties: {
  email, inboundgate_route: d.route,
  ...(d.scores ? { inboundgate_icp_fit: String(Math.round(d.scores.icp_fit * 100)), inboundgate_buying_intent: String(Math.round(d.scores.buying_intent * 100)), inboundgate_not_a_lead: String(Math.round(d.scores.spam_or_student * 100)) } : {}),
  inboundgate_evidence: [d.evidence?.intent, d.evidence?.sender].filter(Boolean).join('\n').slice(0, 2000),
  inboundgate_scored_at: d.scored_at,
} }] }); return r.status === 207 ? { ...r, status: 422 } : r; };

/** Sends the result onward after the response. The original lead lives only in memory until the last try. */
export async function deliver({ decisionId, dest, hubspot, signKey, result, lead }) {
  const jobs = [];
  for (const [name, url] of [['all', dest?.all], [result.route, dest?.[result.route]]]) {
    if (!url) continue;
    jobs.push((async () => {
      const slack = /^https:\/\/hooks\.slack\.com\//.test(url);
      const body = slack ? slackBody(result) : { ...result, lead };
      const r = await withRetry(() => {
        const t = Math.floor(Date.now() / 1000);
        const sig = crypto.createHmac('sha256', signKey).update(`${t}.${JSON.stringify(body)}`).digest('hex');
        return post(url, body, slack ? {} : { 'x-inboundgate-signature': `t=${t},v1=${sig}` });
      });
      return `${name === 'all' ? 'webhook' : name}:${r.status || r.code || 'failed'}`;
    })());
  }
  if (hubspot) {
    if (!result.lead_email) jobs.push('hubspot:no_email');
    else if (result.route === 'spam') jobs.push('hubspot:skipped');
    else jobs.push(withRetry(() => hubspotSync(hubspot, result.lead_email, result)).then((r) => `hubspot:${r.status || r.code || 'failed'}`));
  }
  if (!jobs.length) return '';
  const out = (await Promise.all(jobs)).join(' ');
  await q(`UPDATE decisions SET delivery=$2 WHERE id=$1`, [decisionId, out]).catch(() => log('delivery.log_error'));
  log('delivery', { decision: decisionId, out });
  return out;
}
