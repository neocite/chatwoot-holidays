import type { HolidayProvider } from './types';
import { nagerProvider } from './nager';
import { brasilApiProvider } from './brasilapi';

export const providers: Record<string, HolidayProvider> = {
  nager: nagerProvider,
  brasilapi: brasilApiProvider,
};

export function getProvider(id: string): HolidayProvider {
  const provider = providers[id.toLowerCase()];
  if (!provider) {
    const available = Object.keys(providers).join(', ');
    throw new Error(`Unknown holiday provider "${id}". Available: ${available}`);
  }
  return provider;
}
