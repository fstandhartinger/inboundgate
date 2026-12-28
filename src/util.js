import crypto from 'node:crypto';
import { cfg } from './config.js';

export const token = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const key = () => crypto.createHash('sha256').update('inboundgate:enc:' + cfg.appSecret).digest();

export function seal(text) {
  if (!text) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function open(sealed) {
  if (!sealed) return '';
  const b = Buffer.from(sealed, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Fixed-window limiter kept in memory only: no address is ever written to disk. */
export class Limiter {
  constructor() { this.m = new Map(); setInterval(() => this.sweep(), 60_000).unref(); }
  sweep() { const now = Date.now(); for (const [k, v] of this.m) if (v.until < now) this.m.delete(k); }
  take(k, max, windowMs, n = 1) {
    const now = Date.now();
    let v = this.m.get(k);
    if (!v || v.until < now) { v = { n: 0, until: now + windowMs }; this.m.set(k, v); }
    if (v.n + n > max) return { ok: false, retry: Math.max(1, Math.ceil((v.until - now) / 1000)) };
    v.n += n;
    return { ok: true, left: max - v.n };
  }
}
export function log(event, data = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), app: 'inboundgate', event, ...data }));
}
export class HttpError extends Error {
  constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; this.extra = extra; }
}
