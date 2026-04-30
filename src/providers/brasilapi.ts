import type { HolidayProvider, ProviderHoliday } from './types';

interface BrasilAPIHoliday {
  date: string;
  name: string;
  type: string;
}

/**
 * BrasilAPI — alternative for Brazil. Country-locked (only "BR").
 * Sometimes faster and uses the official Portuguese names.
 * Docs: https://brasilapi.com.br/docs#tag/Feriados-Nacionais
 */
export const brasilApiProvider: HolidayProvider = {
  id: 'brasilapi',

  async fetchYear(year: number, countryCode: string): Promise<ProviderHoliday[]> {
    if (countryCode.toUpperCase() !== 'BR') {
      throw new Error('BrasilAPI provider only supports BR. Use Nager.Date for other countries.');
    }

    const url = `https://brasilapi.com.br/api/v1/feriados/${year}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });

    if (!res.ok) {
      throw new Error(`BrasilAPI returned ${res.status} for ${year}`);
    }

    const data = (await res.json()) as BrasilAPIHoliday[];

    return data.map((h) => ({
      date: h.date,
      name: h.name,
    }));
  },
};
