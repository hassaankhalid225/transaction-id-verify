import type { TransactionRecord } from "./types";

export type CloudStore = {
  records: TransactionRecord[];
  seedDone: boolean;
};

const API_BASE = "https://api.jsonbin.io/v3";

function binId(): string {
  return import.meta.env.VITE_JSONBIN_BIN_ID?.trim() ?? "";
}

function apiKey(): string {
  return import.meta.env.VITE_JSONBIN_API_KEY?.trim() ?? "";
}

export function isCloudConfigured(): boolean {
  return Boolean(binId() && apiKey());
}

/** Runs before API calls — catches the most common Vercel setup mistake. */
export function getCloudConfigError(): string | null {
  const id = binId();
  const key = apiKey();

  if (!id || !key) return null;

  if (id.startsWith("$2") || id.includes("/") || id.includes(".")) {
    return (
      "Wrong Bin ID in Vercel. VITE_JSONBIN_BIN_ID must be the Bin ID from jsonbin.io " +
      "(e.g. 65a1b2c3d4e5f6…), not your API key or password hash."
    );
  }

  if (key.length < 20 && !key.startsWith("$2")) {
    return "Wrong API key. VITE_JSONBIN_API_KEY must be your X-Master-Key from jsonbin.io.";
  }

  if (id === key) {
    return "Bin ID and API key cannot be the same. Use two different values from jsonbin.io.";
  }

  return null;
}

function headers(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "X-Master-Key": apiKey(),
  };
}

function binUrl(): string {
  return `${API_BASE}/b/${encodeURIComponent(binId())}`;
}

function apiError(status: number, action: "load" | "save"): string {
  if (status === 404) {
    return (
      "Bin not found (404). Open jsonbin.io → your bin → copy the Bin ID into " +
      "VITE_JSONBIN_BIN_ID on Vercel, then redeploy."
    );
  }
  if (status === 401 || status === 403) {
    return (
      "Invalid API key (401/403). Copy X-Master-Key into VITE_JSONBIN_API_KEY on Vercel, then redeploy."
    );
  }
  if (action === "load") {
    return `Could not load data (${status}). Check JSONBin settings on Vercel.`;
  }
  return `Could not save data (${status}). Check JSONBin settings on Vercel.`;
}

export async function readCloudStore(): Promise<CloudStore> {
  const configError = getCloudConfigError();
  if (configError) throw new Error(configError);

  const res = await fetch(`${binUrl()}/latest`, { headers: headers() });
  if (!res.ok) {
    throw new Error(apiError(res.status, "load"));
  }

  const json = (await res.json()) as { record?: CloudStore };
  const store = json.record;
  if (!store || !Array.isArray(store.records)) {
    return { records: [], seedDone: false };
  }
  return store;
}

export async function writeCloudStore(store: CloudStore): Promise<void> {
  const configError = getCloudConfigError();
  if (configError) throw new Error(configError);

  const res = await fetch(binUrl(), {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(store),
  });
  if (!res.ok) {
    throw new Error(apiError(res.status, "save"));
  }
}
