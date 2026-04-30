import type { HolidayProvider, ProviderHoliday } from './types';

interface NagerHoliday {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
  global: boolean;
  counties: string[] | null;
  types: string[];
}

/**
 * Nager.Date — free, no auth, 100+ countries.
 * Docs: https://date.nager.at/Api
 */
export const nagerProvider: HolidayProvider = {
  id: 'nager',

  async fetchYear(year: number, countryCode: string): Promise<ProviderHoliday[]> {
    const url = `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode.toUpperCase()}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });

    if (!res.ok) {
      throw new Error(`Nager.Date returned ${res.status} for ${countryCode} ${year}`);
    }

    const data = (await res.json()) as NagerHoliday[];

    // Prefer localName (e.g. "Tiradentes") over name (e.g. "Tiradentes' Day")
    return data.map((h) => ({
      date: h.date,
      name: h.localName || h.name,
    }));
  },
};
