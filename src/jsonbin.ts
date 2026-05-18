import type { TransactionRecord } from "./types";

export type CloudStore = {
  records: TransactionRecord[];
  seedDone: boolean;
};

const API_BASE = "https://api.jsonbin.io/v3";

export function isCloudConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_JSONBIN_BIN_ID && import.meta.env.VITE_JSONBIN_API_KEY,
  );
}

function headers(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "X-Master-Key": import.meta.env.VITE_JSONBIN_API_KEY,
  };
}

function binUrl(): string {
  return `${API_BASE}/b/${import.meta.env.VITE_JSONBIN_BIN_ID}`;
}

export async function readCloudStore(): Promise<CloudStore> {
  const res = await fetch(`${binUrl()}/latest`, { headers: headers() });
  if (!res.ok) {
    throw new Error(`Could not load data (${res.status}). Check JSONBin keys.`);
  }
  const json = (await res.json()) as { record?: CloudStore };
  const store = json.record;
  if (!store || !Array.isArray(store.records)) {
    return { records: [], seedDone: false };
  }
  return store;
}

export async function writeCloudStore(store: CloudStore): Promise<void> {
  const res = await fetch(binUrl(), {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(store),
  });
  if (!res.ok) {
    throw new Error(`Could not save data (${res.status}).`);
  }
}
