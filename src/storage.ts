import { SEED_TRANSACTION_IDS } from "./seed";
import type { TransactionRecord } from "./types";

const STORAGE_KEY = "txn_verify_records_v1";
const SEED_FLAG_KEY = "txn_verify_seeded_v1";

function normalizeId(raw: string): string {
  return raw.trim().toUpperCase();
}

function readAll(): TransactionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TransactionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(records: TransactionRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function initStorage(): void {
  if (localStorage.getItem(SEED_FLAG_KEY) === "1") return;

  const existing = readAll();
  const map = new Map(existing.map((r) => [r.id, r]));

  for (const rawId of SEED_TRANSACTION_IDS) {
    const id = normalizeId(rawId);
    if (!id || map.has(id)) continue;
    map.set(id, {
      id,
      addedAt: Date.now(),
      verified: false,
    });
  }

  writeAll([...map.values()].sort((a, b) => b.addedAt - a.addedAt));
  localStorage.setItem(SEED_FLAG_KEY, "1");
}

export function getAllRecords(): TransactionRecord[] {
  return readAll().sort((a, b) => b.addedAt - a.addedAt);
}

export function addTransactionId(rawId: string): "added" | "duplicate" | "empty" {
  const id = normalizeId(rawId);
  if (!id) return "empty";

  const records = readAll();
  if (records.some((r) => r.id === id)) return "duplicate";

  records.unshift({
    id,
    addedAt: Date.now(),
    verified: false,
  });
  writeAll(records);
  return "added";
}

export function lookupTransactionId(rawId: string): TransactionRecord | null {
  const id = normalizeId(rawId);
  if (!id) return null;
  return readAll().find((r) => r.id === id) ?? null;
}

export function verifyTransactionId(rawId: string): "verified" | "already_verified" | "not_found" {
  const id = normalizeId(rawId);
  if (!id) return "not_found";

  const records = readAll();
  const index = records.findIndex((r) => r.id === id);
  if (index === -1) return "not_found";

  if (records[index].verified) return "already_verified";

  records[index] = {
    ...records[index],
    verified: true,
    verifiedAt: Date.now(),
  };
  writeAll(records);
  return "verified";
}

export function getStats() {
  const records = readAll();
  return {
    total: records.length,
    verified: records.filter((r) => r.verified).length,
    pending: records.filter((r) => !r.verified).length,
  };
}

export function exportIds(): string {
  return readAll()
    .map((r) => r.id)
    .join("\n");
}

export function importBulkIds(text: string): { added: number; skipped: number } {
  const lines = text
    .split(/[\n,;]+/)
    .map((line) => normalizeId(line))
    .filter(Boolean);

  let added = 0;
  let skipped = 0;

  for (const id of lines) {
    const result = addTransactionId(id);
    if (result === "added") added += 1;
    else skipped += 1;
  }

  return { added, skipped };
}
