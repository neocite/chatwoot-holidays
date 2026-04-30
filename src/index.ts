#!/usr/bin/env node
import { config } from './config';
import { getTodayHoliday, todayInTimezone } from './holidays';
import { getInbox, updateInbox, todayDayOfWeek } from './chatwoot';
import { getSnapshot, saveSnapshot, hasSnapshot } from './snapshot';
import type { Holiday, WorkingHourDay } from './types';

function log(...args: unknown[]) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}

/**
 * Marks the current day_of_week as closed_all_day=true while leaving other days untouched.
 */
function applyHolidayToWorkingHours(
  original: WorkingHourDay[],
  todayDow: number,
): WorkingHourDay[] {
  return original.map((day) => {
    if (day.day_of_week !== todayDow) return day;
    return {
      day_of_week: day.day_of_week,
      closed_all_day: true,
      open_hour: null,
      open_minutes: null,
      close_hour: null,
      close_minutes: null,
      open_all_day: false,
    };
  });
}

async function processInbox(inboxId: number, holiday: Holiday | null) {
  const todayDow = todayDayOfWeek();

  // Capture original state on first run
  if (!hasSnapshot(inboxId)) {
    log(`[inbox ${inboxId}] No snapshot found — capturing current state`);
    const current = await getInbox(inboxId);
    saveSnapshot({
      inboxId,
      workingHours: current.working_hours,
      oooMessage: current.out_of_office_message,
      workingHoursEnabled: current.working_hours_enabled,
    });
    log(`[inbox ${inboxId}] Snapshot saved.`);
  }

  const snapshot = getSnapshot(inboxId)!;

  if (holiday) {
    const message = config.holidayTemplate.replace(/\{name\}/g, holiday.name);
    const workingHours = applyHolidayToWorkingHours(snapshot.workingHours, todayDow);

    log(`[inbox ${inboxId}] HOLIDAY: ${holiday.name} — closing day ${todayDow}`);

    await updateInbox(inboxId, {
      out_of_office_message: message,
      working_hours_enabled: true,
      working_hours: workingHours,
    });
  } else {
    log(`[inbox ${inboxId}] Regular day — restoring original config from snapshot`);

    await updateInbox(inboxId, {
      out_of_office_message: snapshot.oooMessage ?? config.defaultOooMessage,
      working_hours_enabled: snapshot.workingHoursEnabled,
      working_hours: snapshot.workingHours,
    });
  }
}

async function main() {
  log('='.repeat(70));
  log(`chatwoot-holidays | ${todayInTimezone()} (${config.timezone})`);
  log(`Mode: ${config.dryRun ? 'DRY-RUN (no real changes)' : 'PRODUCTION'}`);
  log(`Country: ${config.countryCode} | Provider: ${config.provider}`);
  log(`Target inboxes: ${config.inboxIds.join(', ')}`);
  log('='.repeat(70));

  const holiday = await getTodayHoliday();
  if (holiday) {
    log(`✓ Today is a holiday: ${holiday.name} (source: ${holiday.source})`);
  } else {
    log('✓ Today is not a holiday.');
  }

  const errors: Array<{ inboxId: number; error: unknown }> = [];

  for (const inboxId of config.inboxIds) {
    try {
      await processInbox(inboxId, holiday);
    } catch (err) {
      log(`[inbox ${inboxId}] ERROR:`, err instanceof Error ? err.message : err);
      errors.push({ inboxId, error: err });
    }
  }

  log('='.repeat(70));
  if (errors.length > 0) {
    log(`Finished with ${errors.length} error(s).`);
    process.exit(1);
  } else {
    log('Finished successfully.');
  }
}

main().catch((err) => {
  log('FATAL ERROR:', err);
  process.exit(1);
});
