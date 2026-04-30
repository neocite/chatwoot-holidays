import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { config } from './config';
import { getProvider } from './providers';
import type { Holiday, CustomHolidaysFile } from './types';

const CUSTOM_HOLIDAYS_PATH = join(process.cwd(), 'holidays-custom.json');

/**
 * Returns today's date in the configured timezone in YYYY-MM-DD format.
 * Uses Intl.DateTimeFormat with en-CA locale (which uses YYYY-MM-DD natively).
 * Critical: do NOT use toISOString() here — it returns UTC and crosses days.
 */
export function todayInTimezone(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: config.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function currentYearInTimezone(): number {
  return parseInt(todayInTimezone().slice(0, 4), 10);
}

function loadCustomHolidays(): Record<string, string> {
  if (!existsSync(CUSTOM_HOLIDAYS_PATH)) return {};

  try {
    const raw = readFileSync(CUSTOM_HOLIDAYS_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as CustomHolidaysFile;
    return parsed.holidays ?? {};
  } catch (err) {
    console.warn(
      `[holidays] Could not parse ${CUSTOM_HOLIDAYS_PATH}. Continuing with national holidays only.`,
    );
    return {};
  }
}

/**
 * Returns today's holiday or null. Custom holidays take precedence over national.
 */
export async function getTodayHoliday(): Promise<Holiday | null> {
  const today = todayInTimezone();
  const year = currentYearInTimezone();

  // 1. Custom holidays first (allows override)
  const custom = loadCustomHolidays();
  if (custom[today]) {
    return { date: today, name: custom[today], source: 'custom' };
  }

  // 2. National holidays via provider
  const provider = getProvider(config.provider);
  const nationalHolidays = await provider.fetchYear(year, config.countryCode);
  const match = nationalHolidays.find((h) => h.date === today);

  if (match) {
    return { date: today, name: match.name, source: 'national' };
  }

  return null;
}
