import { FormEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  addTransactionId,
  getAllRecords,
  importBulkIds,
} from "../storage";

type Message = { type: "success" | "error" | "info"; text: string } | null;

export function AddPage() {
  const [input, setInput] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const location = useLocation();

  const records = useMemo(
    () => getAllRecords(),
    [refreshKey, location.key],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return records;
    return records.filter((r) => r.id.includes(q));
  }, [records, search]);

  function bump() {
    setRefreshKey((k) => k + 1);
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const result = addTransactionId(input);

    if (result === "empty") {
      setMessage({ type: "error", text: "Please enter a Transaction ID." });
      return;
    }
    if (result === "duplicate") {
      setMessage({ type: "info", text: "This ID already exists." });
      return;
    }

    setInput("");
    bump();
    setMessage({ type: "success", text: "Transaction ID added successfully." });
  }

  function handleBulkImport() {
    const { added, skipped } = importBulkIds(bulkText);
    if (added === 0 && skipped === 0) {
      setMessage({ type: "error", text: "No valid IDs found." });
      return;
    }
    setBulkText("");
    setShowBulk(false);
    bump();
    setMessage({
      type: "success",
      text: `${added} added, ${skipped} skipped (duplicate or empty).`,
    });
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
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Add
          </button>
        </div>
      </form>

      <button
        type="button"
        className="btn btn-ghost btn-block"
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
            placeholder={"TXN001\nTXN002\nTXN003"}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <button type="button" className="btn btn-primary btn-block" onClick={handleBulkImport}>
            Import all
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
