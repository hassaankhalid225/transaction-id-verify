import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getCloudConfigError } from "../jsonbin";
import {
  fetchRecords,
  getStatsFromRecords,
  initStorage,
  isCloudConfigured,
  reloadLocalRecords,
  subscribeRecords,
} from "../storage";
import type { TransactionRecord } from "../types";

type RecordsContextValue = {
  records: TransactionRecord[];
  stats: { total: number; verified: number; pending: number };
  loading: boolean;
  error: string | null;
  synced: boolean;
  refresh: () => Promise<void>;
};

const RecordsContext = createContext<RecordsContextValue | null>(null);

export function RecordsProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      if (isCloudConfigured()) {
        setRecords(await fetchRecords());
      } else {
        setRecords(reloadLocalRecords());
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh data.");
    }
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let active = true;

    async function boot() {
      try {
        const configError = getCloudConfigError();
        if (configError) {
          setError(configError);
          setLoading(false);
          return;
        }

        await initStorage();
        if (!active) return;

        unsubscribe = subscribeRecords(
          (next) => {
            if (!active) return;
            setRecords(next);
            setLoading(false);
            setError(null);
          },
          (message) => {
            if (!active) return;
            if (message) setError(message);
            setLoading(false);
          },
        );
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load data.");
        setLoading(false);
      }
    }

    boot();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const value = useMemo<RecordsContextValue>(
    () => ({
      records,
      stats: getStatsFromRecords(records),
      loading,
      error,
      synced: isCloudConfigured(),
      refresh,
    }),
    [records, loading, error, refresh],
  );

  return <RecordsContext.Provider value={value}>{children}</RecordsContext.Provider>;
}

export function useRecords() {
  const ctx = useContext(RecordsContext);
  if (!ctx) throw new Error("useRecords must be used inside RecordsProvider");
  return ctx;
}
