import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import type { WorkingHourDay } from './types';

const SNAPSHOT_PATH = join(process.cwd(), 'data', 'inbox-snapshots.json');

export interface InboxSnapshot {
  inboxId: number;
  workingHours: WorkingHourDay[];
  oooMessage: string | null;
  workingHoursEnabled: boolean;
  capturedAt: string;
}

interface SnapshotFile {
  snapshots: Record<string, InboxSnapshot>;
}

function ensureDir() {
  const dir = dirname(SNAPSHOT_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function load(): SnapshotFile {
  if (!existsSync(SNAPSHOT_PATH)) return { snapshots: {} };
  try {
    return JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf-8')) as SnapshotFile;
  } catch {
    return { snapshots: {} };
  }
}

function save(data: SnapshotFile) {
  ensureDir();
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(data, null, 2));
}

export function getSnapshot(inboxId: number): InboxSnapshot | null {
  return load().snapshots[String(inboxId)] ?? null;
}

export function saveSnapshot(snap: Omit<InboxSnapshot, 'capturedAt'>): void {
  const data = load();
  data.snapshots[String(snap.inboxId)] = {
    ...snap,
    capturedAt: new Date().toISOString(),
  };
  save(data);
}

export function hasSnapshot(inboxId: number): boolean {
  return getSnapshot(inboxId) !== null;
}
