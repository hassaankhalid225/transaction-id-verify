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
    return Array.isArray(parsed) ? parsed : [];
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
  for (const rawId of SEED_TRANSACTION_IDS) {
    const id = normalizeId(rawId);
    if (!id || map.has(id)) continue;
    map.set(id, { id, addedAt: Date.now(), verified: false });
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
  return sortRecords(store.records);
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
): Promise<"added" | "duplicate" | "empty"> {
  const id = normalizeId(rawId);
  if (!id) return "empty";

  const store = await readStore();
  if (store.records.some((r) => r.id === id)) return "duplicate";

  store.records.unshift({ id, addedAt: Date.now(), verified: false });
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

export async function importBulkIds(text: string): Promise<{ added: number; skipped: number }> {
  const lines = text
    .split(/[\n,;]+/)
    .map((line) => normalizeId(line))
    .filter(Boolean);

  const store = await readStore();
  const existing = new Set(store.records.map((r) => r.id));
  let added = 0;
  let skipped = 0;

  for (const id of lines) {
    if (existing.has(id)) {
      skipped += 1;
      continue;
    }
    existing.add(id);
    store.records.unshift({ id, addedAt: Date.now(), verified: false });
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
