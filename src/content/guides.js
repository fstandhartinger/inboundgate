// Four search pages, each in English and German. Vendor facts were read on the vendor pages on 28 Dec 2026.
const S = {
  clay: 'https://www.clay.com/pricing', hsM: 'https://www.hubspot.com/pricing/marketing/professional', hsS: 'https://www.hubspot.com/pricing/sales/professional',
  hsScore: 'https://knowledge.hubspot.com/scoring/build-lead-scores', key: 'https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/account-service-keys',
};
const a = (u, t) => `<a href="${u}" rel="nofollow noopener">${t}</a>`;
export const order = ['clay-alternative-lead-scoring', 'hubspot-ai-lead-scoring', 'webhook-lead-qualifier', 'free-icp-lead-scorer'];
export const guides = {
  'clay-alternative-lead-scoring': {
    en: {
      nav: 'Clay alternative for lead scoring', title: 'Clay alternative for inbound lead scoring at €39/month', desc: 'Clay includes webhooks and CRM sync from Growth, $446 a month billed annually. To score and route inbound leads, InboundGate costs €39 flat. Honest comparison.',
      h1: 'A Clay alternative when you only need inbound lead scoring', lead: 'Clay finds and enriches companies. If your leads already write to you, the open question is simpler: who fits, who wants to buy, and who should answer first? That job costs €39 a month here.',
      table: { head: ['', 'InboundGate Pro', 'Clay Growth'], rows: [
        ['List price', '€39 a month plus VAT', '$446 a month billed annually, $495 monthly'],
        ['Included volume', '5,000 scored leads', '40,000 actions and 6,000 data credits'],
        ['Trigger by webhook', 'Yes, also on the free plan', 'Yes, from Growth'],
        ['CRM sync', 'HubSpot contact fields (beta)', 'HubSpot, Salesforce and more, from Growth'],
        ['Company and contact data', 'No', 'Yes, a core strength'],
        ['Outbound lists and sequences', 'No', 'Yes'],
        ['Processing', 'EU only, in attested hardware, text not stored', 'See the vendor’s documents'],
      ] },
      sections: [
        ['When InboundGate is the better fit', `<p>You get demo requests, contact forms or trial sign-ups and someone reads them by hand. You want each one judged by the same rule, within a second, with the original sentence from the message as proof your sales team can check.</p><p>You also want a price that does not move with credits or seats. A lead is a lead: one form submission counts once, however long it is.</p>`],
        ['When Clay is the better fit', `<p>Stay with Clay if you build outbound lists, need phone numbers and firmographics from many data sources, or run multi-step research per account. InboundGate has no contact database and does not look anyone up. It judges what the sender wrote.</p><p>Both can work together: let InboundGate filter the inbox first and send only the hot and unclear leads into your enrichment table. You then spend credits on the leads that matter.</p>`],
        ['Move your inbound scoring in five minutes', `<ol><li>Copy the customer description you use in Clay into the box on our start page.</li><li>Score a few real requests, without names, and compare them with your current result.</li><li>Create the webhook and enter it in your form tool. Keep the old flow running for a week if you like.</li><li>Send the <code>hot_sales</code> route to Slack or your CRM.</li></ol>`],
      ],
      faq: [['Is InboundGate a full replacement for Clay?', 'No. It replaces one job: scoring and routing inbound leads by their message. It does not enrich data or build outbound lists.'], ['Which Clay plan includes webhooks?', 'According to Clay’s pricing table, triggering workflows with webhooks, HTTP API and CRM sync are included from Growth. We read the page on 28 December 2026.'], ['Can I test it without an account?', 'Yes. The scorer on the start page works without login, and the free webhook covers 50 leads a month.']],
      sources: [[S.clay, 'Clay pricing page']],
    },
    de: {
      nav: 'Clay-Alternative fürs Lead-Scoring', title: 'Clay-Alternative für Inbound-Lead-Scoring ab 39 €', desc: 'Clay bietet Webhooks und CRM-Sync ab Growth (446 $ im Monat bei Jahreszahlung). Wer nur Anfragen bewerten und weiterleiten will, zahlt bei InboundGate 39 €. Der ehrliche Vergleich.',
      h1: 'Die Clay-Alternative, wenn Sie nur Anfragen bewerten wollen', lead: 'Clay findet Firmen und reichert Daten an. Wenn Ihre Leads Ihnen bereits schreiben, ist die Frage einfacher: Wer passt, wer will kaufen und wer braucht zuerst eine Antwort? Das kostet hier 39 € im Monat.',
      table: { head: ['', 'InboundGate Pro', 'Clay Growth'], rows: [
        ['Listenpreis', '39 € im Monat zzgl. USt.', '446 $ im Monat bei Jahreszahlung, monatlich 495 $'],
        ['Enthaltenes Volumen', '5.000 bewertete Leads', '40.000 Actions und 6.000 Data Credits'],
        ['Start per Webhook', 'Ja, auch im Gratis-Tarif', 'Ja, ab Growth'],
        ['CRM-Sync', 'HubSpot-Kontaktfelder (Beta)', 'HubSpot, Salesforce und weitere, ab Growth'],
        ['Firmen- und Kontaktdaten', 'Nein', 'Ja, eine Kernstärke'],
        ['Outbound-Listen und Sequenzen', 'Nein', 'Ja'],
        ['Verarbeitung', 'Nur EU, auf geprüfter Hardware, Text wird nicht gespeichert', 'Siehe Unterlagen des Anbieters'],
      ] },
      sections: [
        ['Wann InboundGate besser passt', `<p>Bei Ihnen kommen Demo-Anfragen, Kontaktformulare oder Testanmeldungen an, und jemand liest sie von Hand. Sie möchten jede nach derselben Regel bewerten, in Sekundenbruchteilen und mit dem Originalsatz aus der Nachricht als Beleg, den der Vertrieb nachprüfen kann.</p><p>Außerdem soll der Preis nicht mit Credits oder Nutzern wachsen. Eine Formularanfrage zählt einmal, egal wie lang sie ist.</p>`],
        ['Wann Clay besser passt', `<p>Bleiben Sie bei Clay, wenn Sie Outbound-Listen aufbauen, Telefonnummern und Firmendaten aus vielen Quellen brauchen oder pro Firma mehrstufig recherchieren. InboundGate hat keine Kontaktdatenbank und schlägt niemanden nach. Es bewertet, was die Person geschrieben hat.</p><p>Beides lässt sich verbinden: InboundGate filtert zuerst das Postfach und gibt nur heiße und unklare Leads an Ihre Anreicherung weiter. So geben Sie Credits nur für die Leads aus, die zählen.</p>`],
        ['In fünf Minuten umziehen', `<ol><li>Kopieren Sie die Kundenbeschreibung, die Sie in Clay nutzen, in das Feld auf unserer Startseite.</li><li>Bewerten Sie einige echte Anfragen ohne Namen und vergleichen Sie mit Ihrem bisherigen Ergebnis.</li><li>Erstellen Sie den Webhook und tragen Sie ihn im Formular-Tool ein. Der alte Ablauf kann eine Woche parallel laufen.</li><li>Leiten Sie die Route <code>hot_sales</code> an Slack oder Ihr CRM.</li></ol>`],
      ],
      faq: [['Ersetzt InboundGate Clay komplett?', 'Nein. Es ersetzt eine Aufgabe: eingehende Leads anhand ihrer Nachricht bewerten und weiterleiten. Es reichert keine Daten an und baut keine Outbound-Listen.'], ['Welcher Clay-Tarif enthält Webhooks?', 'Laut Preistabelle von Clay sind Webhook-Trigger, HTTP-API und CRM-Sync ab Growth enthalten. Wir haben die Seite am 28. Dezember 2026 gelesen.'], ['Kann ich ohne Konto testen?', 'Ja. Der Test auf der Startseite läuft ohne Login, und der Gratis-Webhook umfasst 50 Leads im Monat.']],
      sources: [[S.clay, 'Preisseite von Clay']],
    },
  },
  'hubspot-ai-lead-scoring': {
    en: {
      nav: 'AI lead scoring for HubSpot forms', title: 'HubSpot AI lead scoring for forms, without a Pro plan', desc: 'HubSpot’s lead scoring tool needs a Professional or Enterprise plan. Score HubSpot form messages for fit and intent and write the result to contact fields, from €39 a month.',
      h1: 'AI lead scoring for HubSpot forms, without upgrading to Professional', lead: 'HubSpot’s own scoring tool is available in Marketing Hub and Sales Hub Professional and Enterprise. InboundGate reads the message itself and writes fit, intent and the proof sentence into your contact fields.',
      table: { head: ['', 'InboundGate Pro', 'HubSpot lead scoring'], rows: [
        ['Needs', 'A HubSpot account with a service key', 'Marketing Hub Professional for contact scores. Sales Hub Professional scores deals and companies'],
        ['List price', '€39 a month plus VAT', 'Marketing Hub Professional from $800 a month billed annually ($890 paid monthly with an annual commitment), plus $3,000 onboarding'],
        ['Scores by', 'The meaning of the message against your customer profile', 'Contact properties and activity, with rules or AI suggestions'],
        ['Works from the first lead', 'Yes', 'With rules you set up first'],
        ['Shows the reason', 'Original sentence stored in a contact field', 'Score history by rule'],
        ['Website visits and e-mail opens', 'No', 'Yes'],
      ] },
      sections: [
        ['What lands in HubSpot', `<p>InboundGate creates a field group called InboundGate and fills six contact fields. You can use them in lists, views and reports like any other field.</p><ul class="fields"><li><b>InboundGate route</b> hot_sales, review or nurture</li><li><b>ICP fit (%)</b> and <b>Buying intent (%)</b></li><li><b>Spam or student (%)</b></li><li><b>Evidence</b> the sentence behind the score</li><li><b>Scored at</b> date and time</li></ul><p>Messages routed to “Not a lead” are not written to HubSpot, so your CRM stays clean.</p>`],
        ['Connect it in five minutes', `<p>The HubSpot connection is in beta.</p><ol><li>In HubSpot open <b>Development</b>, then <b>Keys</b>, then <b>Service keys</b>, and choose <b>Create service key</b>. You need to be a super admin or have access to developer tools. ${a(S.key, 'HubSpot’s guide')}</li><li>Give the key these scopes: <code>crm.objects.contacts.read</code>, <code>crm.objects.contacts.write</code>, <code>crm.schemas.contacts.write</code>.</li><li>Paste the key into your gate under <b>HubSpot</b>. We check it, create the fields and store the key encrypted.</li><li>Send the form to your gate. With HubSpot workflows use the action “Send a webhook”. On smaller plans use the webhook of your form tool, or Zapier, Make or n8n with the trigger “New form submission”.</li></ol>`],
        ['When HubSpot’s own scoring is the better choice', `<p>If you already pay for Professional, use it for behaviour: page visits, e-mail clicks, repeated sessions. InboundGate adds the part that behaviour cannot show, which is what the person wrote. Many teams will want both numbers side by side in one contact view.</p>`],
        ['Data protection', `<p>The form text is scored in the EU in attested hardware and is not stored by InboundGate. A data processing agreement is part of the sign-up. The sentence saved in HubSpot is saved in your own account.</p>`],
      ],
      faq: [['Is InboundGate in the HubSpot Marketplace?', 'Not yet, a listing is planned. The connection uses a service key and is in beta: it is built to HubSpot’s published API description and tested against a simulation of it, not yet in a live HubSpot account.'], ['Does it work with the free HubSpot CRM?', 'HubSpot marks the contact scopes we use as available to all accounts. You need an account that can create a service key. We have not tested each HubSpot plan.'], ['Does InboundGate create new contacts?', 'If a lead has an e-mail address that is not in HubSpot yet, the contact is created with that address and the score fields. Existing contacts are only updated.']],
      sources: [[S.hsScore, 'HubSpot: build lead scores (required subscriptions)'], [S.hsM, 'Marketing Hub pricing'], [S.key, 'HubSpot service keys']],
    },
    de: {
      nav: 'KI-Lead-Scoring für HubSpot', title: 'HubSpot KI-Lead-Scoring für Formulare ohne Pro-Tarif', desc: 'Das Lead-Scoring von HubSpot braucht Professional oder Enterprise. InboundGate bewertet Formularnachrichten und schreibt Passung und Kaufabsicht in Kontaktfelder, ab 39 € im Monat.',
      h1: 'KI-Lead-Scoring für HubSpot-Formulare, ohne Upgrade auf Professional', lead: 'Das eigene Scoring von HubSpot gibt es in Marketing Hub und Sales Hub ab Professional. InboundGate liest die Nachricht selbst und schreibt Passung, Kaufabsicht und den Beleg-Satz in Ihre Kontaktfelder.',
      table: { head: ['', 'InboundGate Pro', 'HubSpot Lead-Scoring'], rows: [
        ['Voraussetzung', 'HubSpot-Konto mit Service-Key', 'Marketing Hub Professional für Kontakt-Scores. Sales Hub Professional bewertet Deals und Unternehmen'],
        ['Listenpreis', '39 € im Monat zzgl. USt.', 'Marketing Hub Professional ab 800 $ im Monat bei Jahreszahlung (890 $ bei Monatszahlung mit Jahresbindung), dazu 3.000 $ Onboarding'],
        ['Bewertet nach', 'Inhalt der Nachricht gegen Ihr Kundenprofil', 'Kontakteigenschaften und Aktivität, mit Regeln oder KI-Vorschlägen'],
        ['Ab dem ersten Lead nutzbar', 'Ja', 'Mit vorher angelegten Regeln'],
        ['Zeigt den Grund', 'Originalsatz in einem Kontaktfeld', 'Verlauf je Regel'],
        ['Seitenbesuche und E-Mail-Öffnungen', 'Nein', 'Ja'],
      ] },
      sections: [
        ['Das steht danach in HubSpot', `<p>InboundGate legt eine Feldgruppe „InboundGate“ an und füllt sechs Kontaktfelder. Sie nutzen sie in Listen, Ansichten und Berichten wie jedes andere Feld.</p><ul class="fields"><li><b>InboundGate route</b> hot_sales, review oder nurture</li><li><b>ICP fit (%)</b> und <b>Buying intent (%)</b></li><li><b>Spam or student (%)</b></li><li><b>Evidence</b> der Satz hinter der Bewertung</li><li><b>Scored at</b> Datum und Uhrzeit</li></ul><p>Nachrichten mit der Route „Kein Lead“ schreiben wir nicht nach HubSpot. So bleibt Ihr CRM sauber.</p>`],
        ['In fünf Minuten verbinden', `<p>Die HubSpot-Verbindung ist in der Beta.</p><ol><li>Öffnen Sie in HubSpot <b>Development</b>, dann <b>Keys</b>, dann <b>Service keys</b>, und wählen Sie <b>Create service key</b>. Dafür brauchen Sie Super-Admin-Rechte oder Zugriff auf die Entwickler-Tools. ${a(S.key, 'Anleitung von HubSpot')}</li><li>Vergeben Sie diese Berechtigungen: <code>crm.objects.contacts.read</code>, <code>crm.objects.contacts.write</code>, <code>crm.schemas.contacts.write</code>.</li><li>Fügen Sie den Schlüssel in Ihrem Gate unter <b>HubSpot</b> ein. Wir prüfen ihn, legen die Felder an und speichern den Schlüssel verschlüsselt.</li><li>Schicken Sie das Formular an Ihr Gate. In HubSpot-Workflows mit der Aktion „Webhook senden“. In kleineren Tarifen über den Webhook Ihres Formular-Tools oder über Zapier, Make oder n8n mit dem Auslöser „Neue Formulareinsendung“.</li></ol>`],
        ['Wann das eigene Scoring von HubSpot besser ist', `<p>Wenn Sie Professional schon bezahlen, nutzen Sie es für Verhalten: Seitenbesuche, Klicks in E-Mails, wiederholte Sitzungen. InboundGate ergänzt, was Verhalten nicht zeigt, nämlich was die Person geschrieben hat. Beide Werte passen nebeneinander in eine Kontaktansicht.</p>`],
        ['Datenschutz', `<p>Der Formulartext wird in der EU auf geprüfter Hardware bewertet und von InboundGate nicht gespeichert. Der Vertrag zur Auftragsverarbeitung gehört zur Anmeldung. Der Beleg-Satz liegt nur in Ihrem eigenen HubSpot-Konto.</p>`],
      ],
      faq: [['Gibt es InboundGate im HubSpot Marketplace?', 'Noch nicht, ein Eintrag ist geplant. Die Verbindung läuft über einen Service-Key und ist in der Beta: Sie folgt der veröffentlichten API-Beschreibung von HubSpot und ist gegen eine Simulation davon getestet, noch nicht in einem echten HubSpot-Konto.'], ['Funktioniert es mit dem kostenlosen HubSpot-CRM?', 'HubSpot nennt die benötigten Kontakt-Berechtigungen als für alle Konten verfügbar. Ihr Konto muss einen Service-Key anlegen können. Wir haben nicht jeden HubSpot-Tarif getestet.'], ['Legt InboundGate neue Kontakte an?', 'Ist die E-Mail-Adresse eines Leads noch nicht in HubSpot, entsteht ein Kontakt mit dieser Adresse und den Bewertungsfeldern. Bestehende Kontakte werden nur aktualisiert.']],
      sources: [[S.hsScore, 'HubSpot: Lead-Scores erstellen (nötige Tarife)'], [S.hsM, 'Preise Marketing Hub'], [S.key, 'HubSpot Service-Keys']],
    },
  },
  'webhook-lead-qualifier': {
    en: {
      nav: 'Webhook lead qualifier', title: 'Webhook lead qualifier for Typeform, Tally, n8n & Zapier', desc: 'One webhook URL that qualifies leads from Typeform, Tally, Webflow, HubSpot, Zapier, Make and n8n. Returns fit, intent, route and the proof sentence as JSON. 50 leads a month free.',
      h1: 'One webhook that qualifies leads from any form', lead: 'Send a form submission in, get a decision back in the same request: hot, review, nurture or not a lead. No SDK, no prompt to maintain, no table of points.',
      table: { head: ['Source', 'Where to paste the URL', 'What it can do next'], rows: [
        ['Typeform', 'Connect, Webhooks, Add a webhook', 'Gate pushes the result to Slack, HubSpot or your webhook'],
        ['Tally', 'Integrations, Webhooks, Connect', 'Same'],
        ['Webflow', 'Site settings, Apps & integrations, Webhooks, Form submission', 'Same'],
        ['HubSpot workflow', 'Action: Send a webhook, POST', 'HubSpot sync writes the contact fields'],
        ['Zapier', 'Webhooks by Zapier, POST', 'Branch with Paths on the field route'],
        ['Make', 'HTTP, Make a request, parse response on', 'Branch with a Router on route'],
        ['n8n', 'HTTP Request node, POST', 'Branch with a Switch node on route'],
        ['Your own form', 'POST JSON or a normal form post from your server', 'Use the answer in your code'],
      ] },
      sections: [
        ['The answer, field by field', `<p><code>route</code> is one of <code>hot_sales</code>, <code>review</code>, <code>nurture</code> or <code>spam</code>. <code>scores</code> holds three probabilities between 0 and 1. <code>evidence</code> quotes the original sentences. <code>action</code> is a short recommendation for the person who picks the lead up.</p><p>If scoring is not possible, for example during an outage or above your monthly limit, you still get status 200 with <code>"scored": false</code> and the route <code>review</code>. Your flow can branch on it like on any other answer. Keep the original submission in your form tool, because we store no lead text.</p>`],
        ['Why not a prompt in Zapier or n8n?', `<p>You can build this with a chat model and a prompt. For a few leads a week that is fine. It gets harder when you need the same number for the same message, a probability you can set a threshold on, protection against messages that try to talk the model into a top score, and a data processing agreement for the text. That is the part we take over.</p>`],
        ['Ready-made n8n workflow', `<p>Import <a href="/templates/n8n-inboundgate.json" download>this n8n workflow</a>, enter your gate URL in the HTTP node and connect the four outputs. It contains a form webhook, the scoring call and a switch for the four routes.</p>`],
      ],
      faq: [['How fast is the answer?', 'The model needs about a tenth of a second per lead. With network time you usually have the answer in well under a second.'], ['Do I have to map fields?', 'No. We read the labels and values your tool sends. Technical fields such as IDs, tracking parameters and timestamps are ignored.'], ['Is the webhook signed?', 'Results we push to your URL carry a signature in the header X-InboundGate-Signature, so you can check that they come from us.']],
      sources: [],
    },
    de: {
      nav: 'Lead-Filter per Webhook', title: 'KI-Lead-Filter per Webhook für Typeform, Tally & n8n', desc: 'Eine Webhook-URL, die Leads aus Typeform, Tally, Webflow, HubSpot, Zapier, Make und n8n qualifiziert. Liefert Passung, Kaufabsicht, Route und Beleg als JSON. 50 Leads im Monat gratis.',
      h1: 'Ein Webhook, der Leads aus jedem Formular qualifiziert', lead: 'Formular rein, Entscheidung zurück, in derselben Anfrage: heiß, prüfen, später nachfassen oder kein Lead. Ohne SDK, ohne Prompt-Pflege und ohne Punktetabelle.',
      table: { head: ['Quelle', 'Hier tragen Sie die URL ein', 'So geht es weiter'], rows: [
        ['Typeform', 'Connect, Webhooks, Add a webhook', 'Das Gate sendet das Ergebnis an Slack, HubSpot oder Ihren Webhook'],
        ['Tally', 'Integrations, Webhooks, Connect', 'Ebenso'],
        ['Webflow', 'Site settings, Apps & integrations, Webhooks, Form submission', 'Ebenso'],
        ['HubSpot-Workflow', 'Aktion „Webhook senden“, POST', 'Der HubSpot-Sync füllt die Kontaktfelder'],
        ['Zapier', 'Webhooks by Zapier, POST', 'Mit Paths nach dem Feld route verzweigen'],
        ['Make', 'HTTP, Make a request, Parse response an', 'Mit einem Router nach route verzweigen'],
        ['n8n', 'HTTP-Request-Node, POST', 'Mit einem Switch-Node nach route verzweigen'],
        ['Eigenes Formular', 'JSON oder normaler Formular-POST von Ihrem Server', 'Antwort direkt im Code nutzen'],
      ] },
      sections: [
        ['Die Antwort, Feld für Feld', `<p><code>route</code> ist <code>hot_sales</code>, <code>review</code>, <code>nurture</code> oder <code>spam</code>. <code>scores</code> enthält drei Wahrscheinlichkeiten zwischen 0 und 1. <code>evidence</code> zitiert die Originalsätze. <code>action</code> ist eine kurze Empfehlung für die Person, die den Lead übernimmt.</p><p>Ist keine Bewertung möglich, etwa bei einer Störung oder über Ihrem Monatslimit, erhalten Sie trotzdem Status 200 mit <code>"scored": false</code> und der Route <code>review</code>. Ihr Ablauf kann darauf verzweigen wie bei jeder anderen Antwort. Lassen Sie das Original in Ihrem Formular-Tool gespeichert, denn wir speichern keinen Lead-Text.</p>`],
        ['Warum kein Prompt in Zapier oder n8n?', `<p>Mit einem Chat-Modell und einem Prompt lässt sich das selbst bauen. Für ein paar Leads pro Woche reicht das. Schwieriger wird es, wenn dieselbe Nachricht immer denselben Wert ergeben soll, wenn Sie eine Schwelle auf eine Wahrscheinlichkeit setzen wollen, wenn Absender das Modell zu einer Bestnote überreden wollen und wenn Sie für den Text einen Vertrag zur Auftragsverarbeitung brauchen. Genau das übernehmen wir.</p>`],
        ['Fertiger n8n-Workflow', `<p>Importieren Sie <a href="/templates/n8n-inboundgate.json" download>diesen n8n-Workflow</a>, tragen Sie Ihre Gate-URL im HTTP-Node ein und verbinden Sie die vier Ausgänge. Enthalten sind ein Formular-Webhook, der Bewertungsaufruf und ein Switch für die vier Routen.</p>`],
      ],
      faq: [['Wie schnell kommt die Antwort?', 'Das Modell braucht etwa eine Zehntelsekunde je Lead. Mit Netzwerkzeit ist die Antwort meist deutlich unter einer Sekunde da.'], ['Muss ich Felder zuordnen?', 'Nein. Wir lesen die Bezeichnungen und Werte, die Ihr Tool sendet. Technische Felder wie IDs, Tracking-Parameter und Zeitstempel ignorieren wir.'], ['Ist der Webhook signiert?', 'Ergebnisse an Ihre URL tragen eine Signatur im Header X-InboundGate-Signature. So prüfen Sie, dass sie von uns kommen.']],
      sources: [],
    },
  },
  'free-icp-lead-scorer': {
    en: {
      nav: 'Free ICP lead scorer', title: 'Free ICP lead scorer: test your form leads, no login', desc: 'Paste your ideal customer profile and up to 5 contact form messages. Get fit, buying intent, route and the proof sentence in about a second. Free, without login.',
      h1: 'Free ICP lead scorer for contact form messages', lead: 'Describe your ideal customer, paste up to five messages and see who fits and who wants to buy. No login, nothing is stored.', tool: true,
      sections: [
        ['How to write a customer profile that scores well', `<p>The model compares every message with your text. The more concrete the text, the clearer the score.</p><ul><li><b>Say what you sell.</b> “Payroll software”, “sensor modules from 500 units a year”.</li><li><b>Name the company.</b> Sector, size and region, as ranges: “20 to 500 employees in Europe”.</li><li><b>Name the buyer.</b> “Heads of support, COOs and founders.”</li><li><b>Name what does not fit.</b> “No private customers, no projects under 3,000 euros.”</li></ul><p>Leave out wishes that no message will ever prove, such as “innovative companies with a growth mindset”.</p>`],
        ['Template to copy', `<blockquote>We sell [product] to [sector] companies with [size] employees in [region]. Buyers are [roles]. A good project is worth at least [budget]. We do not work with [exclusions].</blockquote>`],
        ['Fit and intent are two different questions', `<p>A perfect company that is “just looking” is not a hot lead. A private person who needs something tomorrow is not one either. That is why you see two numbers. Only leads that are high on both go to Hot. If the two disagree, a person should look.</p>`],
      ],
      faq: [['Is this lead scorer really free?', 'Yes. The test on this page needs no login. The free webhook covers 50 leads a month without a card.'], ['What happens to the messages I paste?', 'They are scored in memory on EU servers and then dropped. Please remove names or use sample data for the test.'], ['How many messages can I test?', 'Up to five at a time. There is a short pause if you run many tests in a row.']],
      sources: [],
    },
    de: {
      nav: 'Kostenloser ICP-Lead-Scorer', title: 'Kostenloser ICP-Lead-Scorer für Formulare, ohne Login', desc: 'Wunschkunden beschreiben, bis zu 5 Formularanfragen einfügen und in etwa einer Sekunde Passung, Kaufabsicht, Route und Beleg-Satz sehen. Gratis und ohne Login.',
      h1: 'Kostenloser Lead-Scorer für Kontaktformular-Anfragen', lead: 'Beschreiben Sie Ihren Wunschkunden, fügen Sie bis zu fünf Anfragen ein und sehen Sie, wer passt und wer kaufen will. Ohne Login, nichts wird gespeichert.', tool: true,
      sections: [
        ['So schreiben Sie ein Kundenprofil, das gut trennt', `<p>Das Modell vergleicht jede Nachricht mit Ihrem Text. Je konkreter er ist, desto klarer die Bewertung.</p><ul><li><b>Was verkaufen Sie?</b> „Lohnsoftware“, „Sensormodule ab 500 Stück im Jahr“.</li><li><b>Welche Firmen?</b> Branche, Größe und Region als Spanne: „20 bis 500 Mitarbeitende in Europa“.</li><li><b>Wer entscheidet?</b> „Support-Leitung, COO und Gründer.“</li><li><b>Was passt nicht?</b> „Keine Privatkunden, keine Projekte unter 3.000 Euro.“</li></ul><p>Lassen Sie Wünsche weg, die keine Nachricht je belegt, etwa „innovative Firmen mit Wachstumswillen“.</p>`],
        ['Vorlage zum Kopieren', `<blockquote>Wir verkaufen [Produkt] an [Branche] mit [Größe] Mitarbeitenden in [Region]. Es entscheiden [Rollen]. Ein gutes Projekt bringt mindestens [Budget]. Wir arbeiten nicht mit [Ausschlüsse].</blockquote>`],
        ['Passung und Kaufabsicht sind zwei Fragen', `<p>Eine perfekte Firma, die sich „nur umsieht“, ist kein heißer Lead. Eine Privatperson, die morgen etwas braucht, auch nicht. Deshalb sehen Sie zwei Werte. Nur wer bei beiden hoch liegt, landet in Heiß. Widersprechen sie sich, sollte ein Mensch hinsehen.</p>`],
      ],
      faq: [['Ist der Lead-Scorer wirklich kostenlos?', 'Ja. Der Test auf dieser Seite braucht keinen Login. Der Gratis-Webhook umfasst 50 Leads im Monat, ohne Karte.'], ['Was passiert mit den eingefügten Nachrichten?', 'Sie werden im Arbeitsspeicher auf EU-Servern bewertet und dann verworfen. Bitte entfernen Sie für den Test Namen oder nutzen Sie Beispieldaten.'], ['Wie viele Nachrichten kann ich testen?', 'Bis zu fünf auf einmal. Bei vielen Tests hintereinander gibt es eine kurze Pause.']],
      sources: [],
    },
  },
};
