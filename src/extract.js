// Turns any form/CRM payload into labelled text lines and removes what scoring does not need.
const EMAIL = /[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})/gi;
const PHONE = /(?<![\w@.])\(?(?:\+|00)?\d[\d\s()/.-]{7,}\d(?!\w)/g;
// Starts like a phone number and is neither a date nor an amount.
const isPhone = (m) => m.replace(/\D/g, '').length >= 9 && /^(\(|\+|0|\d{3}[-. ]\d{3}[-. ]\d{4}$)/.test(m) && !/\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{4}-\d{2}-\d{2}/.test(m);
const FREEMAIL = /^(gmail|googlemail|gmx|web|yahoo|hotmail|outlook|live|icloud|aol|t-online|proton|protonmail|mail)\./i;
const SKIP = /^(id|ids|uuid|guid|token|ip|ip_?address|ref|referr?er|referrer_?url|page_?url|pageuri|timestamp|signature|hash|user_?agent|cookie|cookies|hutk|gclid|fbclid|event|event_?type|type|trigger_?type|schema|version|locale|key|created|created_?at|updated_?at|submitted_?at|landed_?at|portal_?id|vid|consent.*|g-recaptcha-response|utm_.*)$|(_|-)id$|[a-z]Id$/;
const NAME = /^(your[ _-]?|full[ _-]?|first[ _-]?|last[ _-]?|sur|nach|vor|contact[ _-]?)?name$|^(vorname|nachname|surname|firstname|lastname|ansprechpartner)$/i;

const clean = (s) => String(s).replace(/<[^>]{1,200}>/g, ' ').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

function answerValue(a) {
  if (a == null) return '';
  if (typeof a !== 'object') return String(a);
  const v = a[a.type] ?? a.value ?? a.text ?? a.label ?? a.email ?? a.number ?? a.boolean;
  if (v && typeof v === 'object') return v.label ?? (Array.isArray(v.labels) ? v.labels.join(', ') : Object.values(v).filter((x) => typeof x !== 'object').join(', '));
  return v == null ? '' : String(v);
}

/** @returns {{label:string,value:string}[]} */
export function fieldsOf(p) {
  if (typeof p === 'string') return [{ label: '', value: p }];
  if (!p || typeof p !== 'object') return [];
  const fr = p.form_response; // Typeform
  if (fr?.answers) {
    const title = Object.fromEntries((fr.definition?.fields || []).map((f) => [f.id, f.title]));
    return [...fr.answers.map((a) => ({ label: title[a.field?.id] || a.field?.ref || a.type, value: answerValue(a) })),
      ...Object.entries(fr.hidden || {}).map(([label, value]) => ({ label, value: String(value) }))];
  }
  if (Array.isArray(p.data?.fields)) { // Tally
    return p.data.fields.map((f) => {
      let v = f.value;
      if (Array.isArray(v) && Array.isArray(f.options)) v = v.map((id) => f.options.find((o) => o.id === id)?.text ?? id).join(', ');
      return { label: f.label || f.key, value: v && typeof v === 'object' ? Object.values(v).join(', ') : String(v ?? '') };
    });
  }
  const root = p.payload?.data ?? p.payload ?? p.lead ?? p.data ?? p; // Webflow and generic wrappers
  const out = [];
  const walk = (o, label, depth) => {
    if (out.length >= 80 || depth > 5 || o == null) return;
    if (typeof o !== 'object') {
      if (label && (SKIP.test(label) || SKIP.test(label.toLowerCase()))) return;
      return void out.push({ label, value: String(o) });
    }
    if (Array.isArray(o)) {
      if (o.every((x) => x === null || typeof x !== 'object')) return void out.push({ label, value: o.join(', ') });
      for (const x of o) {
        if (x && typeof x === 'object' && (x.name || x.label || x.question) && ('value' in x || 'answer' in x)) walk(x.value ?? x.answer, String(x.label || x.question || x.name), depth + 1);
        else walk(x, label, depth + 1);
      }
      return;
    }
    if ('value' in o && Object.keys(o).every((k) => ['value', 'versions', 'timestamp', 'source', 'sourceId', 'label'].includes(k))) return walk(o.value, label, depth + 1); // HubSpot
    for (const [k, v] of Object.entries(o)) walk(v, k, depth + 1);
  };
  walk(root, '', 0);
  return out;
}

export function mask(s) {
  return s
    .replace(EMAIL, (_, d) => (FREEMAIL.test(d) ? '[private e-mail address]' : `[e-mail address at ${d.toLowerCase()}]`))
    .replace(PHONE, (m) => (isPhone(m) ? '[phone number]' : m));
}

/** Cuts an overlong sentence at word boundaries, so that nothing of it is dropped and every piece can be quoted in full. */
function pieces(x, max = 340) {
  const out = [];
  while (x.length > max) { let i = x.lastIndexOf(' ', max); if (i < max / 2) i = max; out.push(x.slice(0, i).trim()); x = x.slice(i).trim(); }
  if (x) out.push(x);
  return out;
}
export const MAX_TEXT = 10_000;
/** Text lines for the model (masked) next to the original line for the quote. `truncated` is set when a lead has more text than we score. */
export function segments(fields, max = 48) {
  const out = [];
  let size = 0;
  out.truncated = false;
  for (const { label, value } of fields) {
    const v = clean(value ?? '');
    if (!v || NAME.test(label.trim())) continue;
    const parts = v.length < 90 && !/\n/.test(v) ? [v] : v.split(/(?<=[.!?…])\s+(?=[\p{Lu}\d"'„(¿¡])|\n+/u);
    const lbl = label && !/^(message|nachricht|text|comment|kommentar)$/i.test(label) ? label.replace(/[_-]+/g, ' ').slice(0, 80) + ': ' : '';
    for (const x of parts.flatMap((p) => pieces(p.trim()))) {
      if (size + x.length > MAX_TEXT) { out.truncated = true; return out; }
      size += x.length;
      out.push({ text: lbl + mask(x), quote: x });
    }
  }
  for (let limit = 200; out.length > max; limit += 100) join(out, limit); // too many lines: neighbours move together, each still with its own quote
  return out;
}
function join(out, limit) {
  let n = 0;
  for (let i = 1; i < out.length; i++) {
    const a = out[n], b = out[i];
    if (a.quote.length + b.quote.length < limit) { a.text += ' ' + b.text; a.quote += ' ' + b.quote; } else out[++n] = b;
  }
  out.length = n + 1;
}
export function emailOf(fields) {
  const f = fields.find((x) => /e-?mail/i.test(x.label) && /@/.test(x.value)) || fields.find((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.value.trim()));
  const m = f?.value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : '';
}
