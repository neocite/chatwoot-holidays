export interface ProviderHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface HolidayProvider {
  /** Unique identifier for the provider (e.g. "nager", "brasilapi") */
  readonly id: string;
  /** Fetch all public holidays for a given year and country. */
  fetchYear(year: number, countryCode: string): Promise<ProviderHoliday[]>;
}
