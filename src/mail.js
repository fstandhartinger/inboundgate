import net from 'node:net';
import tls from 'node:tls';
import { cfg } from './config.js';
import { log } from './util.js';

const TXT = {
  en: { s: ['Your InboundGate access link', 'Your InboundGate plan is active'], b: (u, w) => `${w ? 'Thank you. Your InboundGate plan is active.\n\nOpen your gates here' : 'Open your gates here'}:\n${u}\n\nThe link works once${w ? ' within 7 days' : ' within 15 minutes'}. You can request a new one on the page "My gates" at any time.\n\nOpening it replaces your earlier private access link.\n\nQuestions? Just reply to info@decisionmodels.io.\n\nInboundGate by Decision Models\nproductivity-boost.com Betriebs UG (haftungsbeschränkt) & Co. KG, Reichenberger Str. 2, 94036 Passau, Germany` },
  de: { s: ['Ihr Zugangslink für InboundGate', 'Ihr InboundGate-Tarif ist aktiv'], b: (u, w) => `${w ? 'Vielen Dank. Ihr InboundGate-Tarif ist aktiv.\n\nHier öffnen Sie Ihre Gates' : 'Hier öffnen Sie Ihre Gates'}:\n${u}\n\nDer Link funktioniert einmal${w ? ' innerhalb von 7 Tagen' : ' innerhalb von 15 Minuten'}. Auf der Seite „Meine Gates“ können Sie jederzeit einen neuen anfordern.\n\nMit dem Öffnen ersetzt er Ihren bisherigen privaten Zugangslink.\n\nFragen? Schreiben Sie an info@decisionmodels.io.\n\nInboundGate von Decision Models\nproductivity-boost.com Betriebs UG (haftungsbeschränkt) & Co. KG, Reichenberger Str. 2, 94036 Passau` },
};

export function extractAddress(spec) {
  const s = String(spec || '').trim();
  const m = s.match(/<([^<>\r\n\s]+)>/);
  const addr = m ? m[1] : s;
  if (!addr || /[\r\n\s<>]/.test(addr) || !addr.includes('@')) throw new Error('invalid_email_address');
  return addr;
}

export function encodeHeader(value) {
  const clean = String(value || '').replace(/[\r\n]+/g, ' ').trim();
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

export function formatMime({ from, to, replyTo, subject, text }) {
  extractAddress(from);
  extractAddress(to);
  const cleanFrom = String(from).replace(/[\r\n]+/g, ' ').trim();
  const cleanTo = String(to).replace(/[\r\n]+/g, ' ').trim();
  const cleanReply = String(replyTo || '').replace(/[\r\n]+/g, ' ').trim();
  const headers = [
    `From: ${cleanFrom}`,
    `To: ${cleanTo}`,
    ...(cleanReply ? [`Reply-To: ${cleanReply}`] : []),
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
  ].join('\r\n');
  const body = String(text || '')
    .replace(/\r?\n/g, '\r\n')
    .replace(/^\./gm, '..');
  return `${headers}\r\n\r\n${body}\r\n.\r\n`;
}

function makeReader(sock) {
  let buf = '';
  let waiter = null;
  let closedErr = null;
  const onData = (chunk) => {
    buf += chunk.toString('utf8');
    if (waiter) check();
  };
  const onErr = (err) => {
    closedErr = err || new Error('smtp_closed');
    if (waiter) { const w = waiter; waiter = null; w.reject(closedErr); }
  };
  const onClose = () => onErr(new Error('smtp_eof'));
  sock.on('data', onData);
  sock.on('error', onErr);
  sock.on('close', onClose);
  function check() {
    const lines = buf.split('\r\n');
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^\d{3} /.test(lines[i])) {
        const resp = lines.slice(0, i + 1);
        buf = lines.slice(i + 1).join('\r\n');
        const code = +resp[resp.length - 1].slice(0, 3);
        const w = waiter; waiter = null;
        w.resolve({ code, lines: resp });
        return;
      }
    }
  }
  return {
    next() {
      if (closedErr) return Promise.reject(closedErr);
      return new Promise((resolve, reject) => {
        waiter = { resolve, reject };
        check();
      });
    },
    detach() {
      sock.off('data', onData);
      sock.off('error', onErr);
      sock.off('close', onClose);
    },
  };
}

export async function sendSesSmtp({ host, port, user, pass, from, to, replyTo, subject, text, timeoutMs = 15_000 }) {
  const fromAddr = extractAddress(from);
  const toAddr = extractAddress(to);
  const mime = formatMime({ from, to: toAddr, replyTo, subject, text });

  let sock = net.connect({ host, port });
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { sock.destroy(); reject(new Error('smtp_timeout')); }, timeoutMs);
  });

  const run = async () => {
    await new Promise((resolve, reject) => { sock.once('connect', resolve); sock.once('error', reject); });
    let reader = makeReader(sock);
    const expect = async (ok) => {
      const r = await reader.next();
      if (!ok.includes(r.code)) throw new Error(`smtp_${r.code}`);
      return r;
    };
    const cmd = async (line, ok) => { sock.write(`${line}\r\n`); return expect(ok); };

    await expect([220]);
    await cmd('EHLO inboundgate.decisionmodels.io', [250]);
    await cmd('STARTTLS', [220]);
    reader.detach();

    sock = tls.connect({ socket: sock, servername: host, rejectUnauthorized: true });
    await new Promise((resolve, reject) => { sock.once('secureConnect', resolve); sock.once('error', reject); });
    reader = makeReader(sock);

    await cmd('EHLO inboundgate.decisionmodels.io', [250]);
    await cmd('AUTH LOGIN', [334]);
    await cmd(Buffer.from(user, 'utf8').toString('base64'), [334]);
    await cmd(Buffer.from(pass, 'utf8').toString('base64'), [235]);
    await cmd(`MAIL FROM:<${fromAddr}>`, [250]);
    await cmd(`RCPT TO:<${toAddr}>`, [250, 251]);
    await cmd('DATA', [354]);
    sock.write(mime);
    const dataResp = await expect([250]);
    try { await cmd('QUIT', [221]); } catch {}
    sock.end();
    return dataResp;
  };

  try {
    return await Promise.race([run(), timeout]);
  } finally {
    clearTimeout(timer);
    if (!sock.destroyed) sock.destroy();
  }
}

export async function sendAccess(to, url, lang, welcome) {
  const t = TXT[lang] || TXT.en;
  const subject = t.s[welcome ? 1 : 0];
  const text = t.b(url, welcome);
  if (cfg.sesUser && cfg.sesPass) {
    await sendSesSmtp({
      host: cfg.sesHost,
      port: cfg.sesPort,
      user: cfg.sesUser,
      pass: cfg.sesPass,
      from: cfg.mailFrom,
      to,
      replyTo: 'info@decisionmodels.io',
      subject,
      text,
    });
    return log('mail.sent', { transport: 'ses', welcome: !!welcome });
  }
  if (!cfg.resendKey) return log('mail.disabled');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${cfg.resendKey}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ from: cfg.mailFrom, to: [to], reply_to: 'info@decisionmodels.io', subject, text }),
  });
  log('mail.sent', { transport: 'resend', status: r.status, welcome: !!welcome });
}
