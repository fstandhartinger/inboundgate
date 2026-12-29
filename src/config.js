const env = process.env;
export const cfg = {
  port: +(env.PORT || 8080),
  base: (env.BASE_URL || 'http://localhost:8080').replace(/\/$/, ''),
  oldHost: 'leadintent.app.mintapis.com', // older public address: pages redirect (301); hooks, API, checkout return and signed-in gates are served there directly
  dbUrl: env.DATABASE_URL || '',
  apiUrl: env.S1_API_URL || 'https://api.decisionmodels.io/v1/systemone',
  apiKey: env.S1_API_KEY || '',
  model: 'reax-1.5',
  appSecret: env.APP_SECRET || '',
  stripeKey: env.STRIPE_SECRET_KEY || '',
  prices: { pro: env.STRIPE_PRICE_PRO || '', agency: env.STRIPE_PRICE_AGENCY || '' },
  portalCfg: env.STRIPE_PORTAL_CONFIGURATION || '',
  resendKey: env.RESEND_API_KEY || '',
  sesHost: env.SES_SMTP_HOST || 'email-smtp.eu-central-1.amazonaws.com',
  sesPort: +(env.SES_SMTP_PORT || 587),
  sesUser: env.SES_SMTP_USER || '',
  sesPass: env.SES_SMTP_PASSWORD || '',
  mailFrom: env.MAIL_FROM || 'InboundGate by Decision Models <login@mail.decisionmodels.io>',
  hubspotUrl: env.HUBSPOT_API_URL || 'https://api.hubapi.com',
  internalToken: env.INTERNAL_TOKEN || '',
  allowPrivateDest: env.ALLOW_PRIVATE_DEST === '1',
  prod: env.NODE_ENV === 'production',
};
export const PLANS = {
  free: { leads: 50, gates: 1 },
  pro: { leads: 5000, gates: 3, eur: 39 },
  agency: { leads: 30000, gates: 25, eur: 119 },
};
export const TERMS_VERSION = '1.0';
export const DPA_VERSION = '1.0';
