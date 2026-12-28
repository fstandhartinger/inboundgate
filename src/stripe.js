import { cfg, PLANS } from './config.js';
import { one, q, count } from './db.js';
import { HttpError, log } from './util.js';

const flat = (o, pre = '', out = new URLSearchParams()) => {
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null) continue;
    const key = pre ? `${pre}[${k}]` : k;
    if (typeof v === 'object') flat(v, key, out); else out.append(key, String(v));
  }
  return out;
};
export async function stripe(method, path, body, idem) {
  const url = 'https://api.stripe.com/v1' + path + (method === 'GET' && body ? '?' + flat(body) : '');
  const res = await fetch(url, {
    method, headers: { authorization: `Bearer ${cfg.stripeKey}`, 'stripe-version': '2025-03-31.basil', ...(idem ? { 'idempotency-key': idem } : {}), ...(method !== 'GET' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: method !== 'GET' && body ? flat(body) : undefined, signal: AbortSignal.timeout(20_000),
  });
  const d = await res.json();
  if (!res.ok) { log('stripe.error', { path: path.split('/').slice(0, 3).join('/'), status: res.status, code: d.error?.code, param: d.error?.param }); throw new HttpError(502, 'billing_error', 'The payment service did not answer as expected. Please try again.'); }
  return d;
}
const planOf = (price) => Object.keys(cfg.prices).find((p) => cfg.prices[p] === price);

export async function checkout(acc, plan, lang, agree) {
  if (!PLANS[plan]?.eur || !cfg.prices[plan]) throw new HttpError(400, 'bad_plan', 'Unknown plan.');
  const root = cfg.base + (lang === 'de' ? '/de' : '');
  const s = await stripe('POST', '/checkout/sessions', {
    mode: 'subscription', locale: lang, client_reference_id: acc.id,
    line_items: { 0: { price: cfg.prices[plan], quantity: 1 } },
    automatic_tax: { enabled: true }, adaptive_pricing: { enabled: false }, billing_address_collection: 'required', tax_id_collection: { enabled: true },
    ...(acc.stripe_customer ? { customer: acc.stripe_customer, customer_update: { address: 'auto', name: 'auto' } } : acc.email ? { customer_email: acc.email } : {}),
    custom_text: { submit: { message: agree } },
    metadata: { app: 'inboundgate', plan }, subscription_data: { metadata: { app: 'inboundgate', account: acc.id, plan } },
    success_url: cfg.base + '/welcome?session_id={CHECKOUT_SESSION_ID}&lang=' + lang, cancel_url: root + '#pricing',
  });
  return s.url;
}
export async function portal(acc, lang) {
  if (!acc.stripe_customer) throw new HttpError(400, 'no_billing', 'There is no subscription yet.');
  const s = await stripe('POST', '/billing_portal/sessions', { customer: acc.stripe_customer, locale: lang, return_url: cfg.base + (lang === 'de' ? '/de' : '') + '/app', ...(cfg.portalCfg ? { configuration: cfg.portalCfg } : {}) });
  return s.url;
}
/** Applies a subscription to its account. Returns the account id when it was newly activated. */
export async function applySub(sub, email) {
  const id = sub.metadata?.account;
  if (!id || sub.metadata.app !== 'inboundgate') return null;
  const acc = await one('SELECT * FROM accounts WHERE id=$1', [id]);
  if (!acc) return null;
  if (acc.stripe_sub && acc.stripe_sub !== sub.id && ['canceled', 'incomplete', 'incomplete_expired', 'unpaid'].includes(sub.status)) return null; // an old one ended
  const item = sub.items.data[0];
  const good = ['active', 'trialing', 'past_due'].includes(sub.status);
  const plan = good ? planOf(item.price.id) || acc.plan : 'free';
  const end = item.current_period_end ? new Date(item.current_period_end * 1000) : null;
  const fresh = good && acc.plan === 'free';
  if (acc.plan === plan && acc.sub_status === sub.status && acc.stripe_sub === sub.id && acc.cancel_at_end === !!sub.cancel_at_period_end && +acc.period_end === +end && (!email || acc.email)) return null;
  await q(`UPDATE accounts SET plan=$2, stripe_customer=$3, stripe_sub=$4, sub_status=$5, period_end=$6, cancel_at_end=$7, email=coalesce(email,$8) WHERE id=$1`,
    [id, plan, sub.customer?.id || sub.customer, sub.id, sub.status, end, !!sub.cancel_at_period_end, email || null]);
  log('billing.sync', { account: id, plan, status: sub.status });
  if (fresh && !acc.internal) count('paid_' + plan, acc.lang, acc.source);
  return fresh ? id : null;
}
/** The shared Stripe account has few webhook slots left, so subscriptions are read every minute instead. */
export async function syncAll(onFresh) {
  for (const price of Object.values(cfg.prices).filter(Boolean)) {
    let after;
    do {
      const page = await stripe('GET', '/subscriptions', { price, status: 'all', limit: 100, starting_after: after, expand: { 0: 'data.customer' } });
      for (const s of page.data) { const id = await applySub(s, s.customer?.email); if (id) await onFresh(id); }
      after = page.has_more ? page.data.at(-1).id : null;
    } while (after);
  }
}
export async function syncSession(id) {
  if (!/^cs_(test|live)_[A-Za-z0-9]{20,}$/.test(id)) return null;
  const s = await stripe('GET', '/checkout/sessions/' + id, { expand: { 0: 'subscription' } });
  if (s.metadata?.app !== 'inboundgate' || s.status !== 'complete' || !s.subscription) return null;
  return { account: s.client_reference_id, fresh: await applySub(s.subscription, s.customer_details?.email) };
}
