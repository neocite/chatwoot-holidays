#!/usr/bin/env node
/**
 * Doctor: validates configuration and connectivity.
 * Run with: npm run doctor
 */
import { config } from '../config';
import { listInboxes } from '../chatwoot';
import { getProvider } from '../providers';
import { todayInTimezone, currentYearInTimezone } from '../holidays';

const ok = (msg: string) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const fail = (msg: string) => console.log(`  \x1b[31m✗\x1b[0m ${msg}`);
const info = (msg: string) => console.log(`  \x1b[36mℹ\x1b[0m ${msg}`);

async function main() {
  console.log('\n🩺 chatwoot-holidays doctor\n');
  let failures = 0;

  // 1. Config
  console.log('Configuration:');
  ok(`Chatwoot URL: ${config.chatwootUrl}`);
  ok(`Account ID: ${config.accountId}`);
  ok(`Country: ${config.countryCode}`);
  ok(`Provider: ${config.provider}`);
  ok(`Timezone: ${config.timezone}`);
  ok(`Today (in tz): ${todayInTimezone()}`);
  ok(`Target inboxes: ${config.inboxIds.join(', ')}`);
  console.log('');

  // 2. Holiday provider
  console.log('Holiday provider:');
  try {
    const provider = getProvider(config.provider);
    const holidays = await provider.fetchYear(currentYearInTimezone(), config.countryCode);
    ok(`Fetched ${holidays.length} holidays for ${config.countryCode} ${currentYearInTimezone()}`);
    if (holidays.length > 0) {
      const next = holidays.find((h) => h.date >= todayInTimezone());
      if (next) info(`Next holiday: ${next.date} — ${next.name}`);
    }
  } catch (err) {
    fail(`Provider error: ${err instanceof Error ? err.message : err}`);
    failures++;
  }
  console.log('');

  // 3. Chatwoot API
  console.log('Chatwoot API:');
  try {
    const inboxes = await listInboxes();
    ok(`API reachable, found ${inboxes.length} inbox(es)`);

    for (const id of config.inboxIds) {
      const inbox = inboxes.find((i) => i.id === id);
      if (inbox) {
        const whEnabled = inbox.working_hours_enabled ? 'enabled' : 'DISABLED';
        ok(`Inbox ${id}: "${inbox.name}" (${inbox.channel_type}) — working hours ${whEnabled}`);
        if (!inbox.working_hours_enabled) {
          info(`  → Inbox ${id} has working_hours_enabled=false. Holiday close won't be visible to users until you enable it in Chatwoot.`);
        }
      } else {
        fail(`Inbox ${id} not found in your account`);
        failures++;
      }
    }
  } catch (err) {
    fail(`Chatwoot API error: ${err instanceof Error ? err.message : err}`);
    failures++;
  }
  console.log('');

  // 4. Summary
  if (failures === 0) {
    console.log('\x1b[32m✓ All checks passed!\x1b[0m\n');
    process.exit(0);
  } else {
    console.log(`\x1b[31m✗ ${failures} check(s) failed.\x1b[0m\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\x1b[31mFatal error:\x1b[0m', err);
  process.exit(1);
});
