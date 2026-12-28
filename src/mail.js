import { cfg } from './config.js';
import { log } from './util.js';
const TXT = {
  en: { s: ['Your InboundGate access link', 'Your InboundGate plan is active'], b: (u, w) => `${w ? 'Thank you. Your InboundGate plan is active.\n\nOpen your gates here' : 'Open your gates here'}:\n${u}\n\nThe link works once${w ? ' within 7 days' : ' within 15 minutes'}. You can request a new one on the page "My gates" at any time.\n\nOpening it replaces your earlier private access link.\n\nQuestions? Just reply to info@decisionmodels.io.\n\nInboundGate by Decision Models\nproductivity-boost.com Betriebs UG (haftungsbeschränkt) & Co. KG, Reichenberger Str. 2, 94036 Passau, Germany` },
  de: { s: ['Ihr Zugangslink für InboundGate', 'Ihr InboundGate-Tarif ist aktiv'], b: (u, w) => `${w ? 'Vielen Dank. Ihr InboundGate-Tarif ist aktiv.\n\nHier öffnen Sie Ihre Gates' : 'Hier öffnen Sie Ihre Gates'}:\n${u}\n\nDer Link funktioniert einmal${w ? ' innerhalb von 7 Tagen' : ' innerhalb von 15 Minuten'}. Auf der Seite „Meine Gates“ können Sie jederzeit einen neuen anfordern.\n\nMit dem Öffnen ersetzt er Ihren bisherigen privaten Zugangslink.\n\nFragen? Schreiben Sie an info@decisionmodels.io.\n\nInboundGate von Decision Models\nproductivity-boost.com Betriebs UG (haftungsbeschränkt) & Co. KG, Reichenberger Str. 2, 94036 Passau` },
};
export async function sendAccess(to, url, lang, welcome) {
  if (!cfg.resendKey) return log('mail.disabled');
  const t = TXT[lang] || TXT.en;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${cfg.resendKey}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ from: cfg.mailFrom, to: [to], reply_to: 'info@decisionmodels.io', subject: t.s[welcome ? 1 : 0], text: t.b(url, welcome) }) });
  log('mail.sent', { status: r.status, welcome: !!welcome });
}
