import { config } from './config';
import type { ChatwootInbox, WorkingHourDay } from './types';

const baseUrl = `${config.chatwootUrl}/api/v1/accounts/${config.accountId}`;

const headers = {
  'Content-Type': 'application/json',
  api_access_token: config.apiToken,
};

export async function listInboxes(): Promise<ChatwootInbox[]> {
  const res = await fetch(`${baseUrl}/inboxes`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Failed to list inboxes: HTTP ${res.status}`);
  }
  const body = (await res.json()) as { payload: ChatwootInbox[] };
  return body.payload;
}

export async function getInbox(inboxId: number): Promise<ChatwootInbox> {
  const res = await fetch(`${baseUrl}/inboxes/${inboxId}`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch inbox ${inboxId}: HTTP ${res.status}`);
  }
  return (await res.json()) as ChatwootInbox;
}

export interface UpdateInboxPayload {
  out_of_office_message: string;
  working_hours_enabled: boolean;
  working_hours: WorkingHourDay[];
}

export async function updateInbox(inboxId: number, payload: UpdateInboxPayload): Promise<void> {
  if (config.dryRun) {
    console.log(`[DRY-RUN] PATCH /inboxes/${inboxId} →`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const res = await fetch(`${baseUrl}/inboxes/${inboxId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to update inbox ${inboxId}: HTTP ${res.status} - ${body}`);
  }
}

/**
 * Returns the day_of_week (0-6) for "today" in the configured timezone.
 * 0 = Sunday, 6 = Saturday — matches Chatwoot's working_hours format.
 */
export function todayDayOfWeek(): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: config.timezone,
    weekday: 'short',
  });
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[formatter.format(new Date())] ?? 0;
}
