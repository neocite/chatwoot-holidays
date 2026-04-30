export interface WorkingHourDay {
  day_of_week: number; // 0 = Sunday, 6 = Saturday
  closed_all_day: boolean;
  open_hour: number | null;
  open_minutes: number | null;
  close_hour: number | null;
  close_minutes: number | null;
  open_all_day: boolean;
}

export interface ChatwootInbox {
  id: number;
  name: string;
  channel_type: string;
  working_hours_enabled: boolean;
  working_hours: WorkingHourDay[];
  out_of_office_message: string | null;
  timezone: string;
}

/**
 * Normalized holiday object across all providers.
 */
export interface Holiday {
  date: string; // YYYY-MM-DD
  name: string;
  source: 'national' | 'custom';
}

export interface CustomHolidaysFile {
  holidays: Record<string, string>; // "YYYY-MM-DD": "Holiday name"
}
