import { FormEvent, useMemo, useState } from "react";
import { useRecords } from "../context/RecordsContext";
import { addTransactionId, importBulkIds } from "../storage";

type Message = { type: "success" | "error" | "info"; text: string } | null;

export function AddPage() {
  const { records, refresh } = useRecords();
  const [input, setInput] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return records;
    return records.filter((r) => r.id.includes(q));
  }, [records, search]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await addTransactionId(input);

      if (result === "empty") {
        setMessage({ type: "error", text: "Please enter a Transaction ID." });
        return;
      }
      if (result === "duplicate") {
        setMessage({ type: "info", text: "This ID already exists." });
        return;
      }

      setInput("");
      await refresh();
      setMessage({ type: "success", text: "Transaction ID added successfully." });
    } catch {
      setMessage({ type: "error", text: "Could not save. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkImport() {
    setBusy(true);
    try {
      const { added, skipped } = await importBulkIds(bulkText);
      if (added === 0 && skipped === 0) {
        setMessage({ type: "error", text: "No valid IDs found." });
        return;
      }
      setBulkText("");
      setShowBulk(false);
      await refresh();
      setMessage({
        type: "success",
        text: `${added} added, ${skipped} skipped (duplicate or empty).`,
      });
    } catch {
      setMessage({ type: "error", text: "Import failed. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Add Transaction IDs</h2>
        <p>Add your transaction IDs one by one or in bulk.</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`} role="status">
          {message.text}
        </div>
      )}

      <form className="form" onSubmit={handleAdd}>
        <label htmlFor="txn-add">Transaction ID</label>
        <div className="input-row">
          <input
            id="txn-add"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="e.g. TXN123456789"
            value={input}
            disabled={busy}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Add"}
          </button>
        </div>
      </form>

      <button
        type="button"
        className="btn btn-ghost btn-block"
        disabled={busy}
        onClick={() => setShowBulk((v) => !v)}
      >
        {showBulk ? "Close bulk import" : "Import many IDs at once"}
      </button>

      {showBulk && (
        <div className="bulk-box">
          <label htmlFor="bulk-ids">One ID per line (or comma-separated)</label>
          <textarea
            id="bulk-ids"
            rows={6}
            disabled={busy}
            placeholder={"TXN001\nTXN002\nTXN003"}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={busy}
            onClick={handleBulkImport}
          >
            {busy ? "Importing…" : "Import all"}
          </button>
        </div>
      )}

      <div className="list-section">
        <div className="list-toolbar">
          <h3>All IDs ({records.length})</h3>
          <input
            type="search"
            className="search"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="empty">No IDs yet. Add above or put them in seed.ts.</p>
        ) : (
          <ul className="id-list">
            {filtered.map((record) => (
              <li key={record.id} className="id-item">
                <span className="mono">{record.id}</span>
                <span className={`badge ${record.verified ? "badge-done" : "badge-pending"}`}>
                  {record.verified ? "Verified" : "Pending"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
