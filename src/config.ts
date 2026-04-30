import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

function optional(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== '' ? value.trim() : fallback;
}

export const config = {
  chatwootUrl: required('CHATWOOT_URL').replace(/\/$/, ''),
  apiToken: required('CHATWOOT_API_TOKEN'),
  accountId: required('CHATWOOT_ACCOUNT_ID'),

  inboxIds: required('CHATWOOT_INBOX_IDS')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => parseInt(id, 10)),

  countryCode: optional('COUNTRY_CODE', 'BR').toUpperCase(),
  provider: optional('HOLIDAY_PROVIDER', 'nager').toLowerCase(),
  timezone: optional('TIMEZONE', 'America/Sao_Paulo'),

  defaultOooMessage: required('DEFAULT_OOO_MESSAGE'),
  holidayTemplate: required('HOLIDAY_OOO_TEMPLATE'),

  dryRun:
    (process.env.DRY_RUN ?? 'false').toLowerCase() === 'true' ||
    process.argv.includes('--dry-run'),
};

if (config.inboxIds.some(isNaN)) {
  throw new Error('CHATWOOT_INBOX_IDS contains invalid values. Use comma-separated integers.');
}

if (!/^[A-Z]{2}$/.test(config.countryCode)) {
  throw new Error(`COUNTRY_CODE must be a 2-letter ISO code (got "${config.countryCode}")`);
}
