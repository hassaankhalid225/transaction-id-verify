import {
  isCloudConfigured,
  readCloudStore,
  writeCloudStore,
  type CloudStore,
} from "./jsonbin";
import { SEED_TRANSACTION_IDS } from "./seed";
import type { TransactionRecord } from "./types";

const LOCAL_KEY = "txn_verify_records_v1";
const LOCAL_SEED_KEY = "txn_verify_seeded_v1";
const MIGRATED_KEY = "txn_migrated_to_cloud_v1";
const POLL_MS = 4000;

export function normalizeId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeAccountName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function withAccountName(record: Partial<TransactionRecord> & { id: string }): TransactionRecord {
  return {
    id: record.id,
    accountName: record.accountName?.trim() ?? "",
    addedAt: record.addedAt ?? Date.now(),
    verified: record.verified ?? false,
    verifiedAt: record.verifiedAt,
  };
}

function normalizeRecord(record: TransactionRecord): TransactionRecord {
  return withAccountName(record);
}

function sortRecords(records: TransactionRecord[]): TransactionRecord[] {
  return [...records].sort((a, b) => b.addedAt - a.addedAt);
}

function emptyStore(): CloudStore {
  return { records: [], seedDone: false };
}

function readLocal(): TransactionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TransactionRecord[];
    return Array.isArray(parsed) ? parsed.map(normalizeRecord) : [];
  } catch {
    return [];
  }
}

function writeLocal(records: TransactionRecord[]): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(sortRecords(records)));
}

export function reloadLocalRecords(): TransactionRecord[] {
  return sortRecords(readLocal());
}

async function readStore(): Promise<CloudStore> {
  if (!isCloudConfigured()) {
    return {
      records: readLocal(),
      seedDone: localStorage.getItem(LOCAL_SEED_KEY) === "1",
    };
  }
  return readCloudStore();
}

async function saveStore(store: CloudStore): Promise<void> {
  if (!isCloudConfigured()) {
    writeLocal(store.records);
    if (store.seedDone) localStorage.setItem(LOCAL_SEED_KEY, "1");
    return;
  }
  await writeCloudStore(store);
}

function applySeed(store: CloudStore): CloudStore {
  if (store.seedDone || SEED_TRANSACTION_IDS.length === 0) return store;

  const map = new Map(store.records.map((r) => [r.id, r]));
  for (const entry of SEED_TRANSACTION_IDS) {
    const id = normalizeId(entry.id);
    const accountName = normalizeAccountName(entry.accountName);
    if (!id || !accountName || map.has(id)) continue;
    map.set(id, { id, accountName, addedAt: Date.now(), verified: false });
  }

  return {
    records: sortRecords([...map.values()]),
    seedDone: true,
  };
}

async function migrateLocalToCloud(store: CloudStore): Promise<CloudStore> {
  if (!isCloudConfigured() || localStorage.getItem(MIGRATED_KEY) === "1") return store;

  const local = readLocal();
  localStorage.setItem(MIGRATED_KEY, "1");
  if (local.length === 0) return store;

  const map = new Map(store.records.map((r) => [r.id, r]));
  for (const record of local) {
    if (!map.has(record.id)) map.set(record.id, record);
  }
  return { ...store, records: sortRecords([...map.values()]) };
}

export async function fetchRecords(): Promise<TransactionRecord[]> {
  const store = await readStore();
  return sortRecords(store.records.map(normalizeRecord));
}

export function subscribeRecords(
  onData: (records: TransactionRecord[]) => void,
  onError: (message: string) => void,
): () => void {
  let active = true;

  async function pull() {
    try {
      const records = await fetchRecords();
      if (active) {
        onData(records);
        onError("");
      }
    } catch (err) {
      if (active) {
        onError(err instanceof Error ? err.message : "Failed to load data.");
      }
    }
  }

  pull();

  if (!isCloudConfigured()) {
    return () => {
      active = false;
    };
  }

  const timer = window.setInterval(pull, POLL_MS);
  return () => {
    active = false;
    window.clearInterval(timer);
  };
}

export async function initStorage(): Promise<void> {
  let store = isCloudConfigured() ? await readCloudStore() : emptyStore();
  store = await migrateLocalToCloud(store);
  store = applySeed(store);
  await saveStore(store);
}

export async function addTransactionId(
  rawId: string,
  rawAccountName: string,
): Promise<"added" | "duplicate" | "empty" | "missing_name"> {
  const id = normalizeId(rawId);
  const accountName = normalizeAccountName(rawAccountName);
  if (!id) return "empty";
  if (!accountName) return "missing_name";

  const store = await readStore();
  if (store.records.some((r) => r.id === id)) return "duplicate";

  store.records.unshift({ id, accountName, addedAt: Date.now(), verified: false });
  await saveStore({ ...store, records: sortRecords(store.records) });
  return "added";
}

export async function lookupTransactionId(rawId: string): Promise<TransactionRecord | null> {
  const id = normalizeId(rawId);
  if (!id) return null;
  const store = await readStore();
  return store.records.find((r) => r.id === id) ?? null;
}

export async function verifyTransactionId(
  rawId: string,
): Promise<"verified" | "already_verified" | "not_found"> {
  const id = normalizeId(rawId);
  if (!id) return "not_found";

  const store = await readStore();
  const index = store.records.findIndex((r) => r.id === id);
  if (index === -1) return "not_found";
  if (store.records[index].verified) return "already_verified";

  store.records[index] = {
    ...store.records[index],
    verified: true,
    verifiedAt: Date.now(),
  };
  await saveStore(store);
  return "verified";
}

export function parseBulkLine(line: string): { id: string; accountName: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(/[|,\t]/).map((p) => p.trim());
  if (parts.length >= 2) {
    const id = normalizeId(parts[0]);
    const accountName = normalizeAccountName(parts.slice(1).join(" "));
    if (!id || !accountName) return null;
    return { id, accountName };
  }

  const id = normalizeId(trimmed);
  if (!id) return null;
  return { id, accountName: "" };
}

export async function importBulkIds(text: string): Promise<{ added: number; skipped: number }> {
  const lines = text.split("\n").map(parseBulkLine).filter(Boolean) as {
    id: string;
    accountName: string;
  }[];

  const store = await readStore();
  const existing = new Set(store.records.map((r) => r.id));
  let added = 0;
  let skipped = 0;

  for (const { id, accountName } of lines) {
    if (!accountName || existing.has(id)) {
      skipped += 1;
      continue;
    }
    existing.add(id);
    store.records.unshift({ id, accountName, addedAt: Date.now(), verified: false });
    added += 1;
  }

  if (added > 0) {
    await saveStore({ ...store, records: sortRecords(store.records) });
  }

  return { added, skipped };
}

export function getStatsFromRecords(records: TransactionRecord[]) {
  return {
    total: records.length,
    verified: records.filter((r) => r.verified).length,
    pending: records.filter((r) => !r.verified).length,
  };
}

export { isCloudConfigured };
