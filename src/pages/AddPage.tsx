import { FormEvent, useMemo, useState } from "react";
import { useRecords } from "../context/RecordsContext";
import { addTransactionId, importBulkIds } from "../storage";

type Message = { type: "success" | "error" | "info"; text: string } | null;

export function AddPage() {
  const { records, refresh } = useRecords();
  const [input, setInput] = useState("");
  const [accountName, setAccountName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) => r.id.toLowerCase().includes(q) || r.accountName.toLowerCase().includes(q),
    );
  }, [records, search]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await addTransactionId(input, accountName);

      if (result === "empty") {
        setMessage({ type: "error", text: "Please enter a Transaction ID." });
        return;
      }
      if (result === "missing_name") {
        setMessage({ type: "error", text: "Please enter an account name." });
        return;
      }
      if (result === "duplicate") {
        setMessage({ type: "info", text: "This ID already exists." });
        return;
      }

      setInput("");
      setAccountName("");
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
        setMessage({
          type: "error",
          text: "No valid rows found. Use: ID, Account Name (one per line).",
        });
        return;
      }
      setBulkText("");
      setShowBulk(false);
      await refresh();
      setMessage({
        type: "success",
        text: `${added} added, ${skipped} skipped (duplicate, missing name, or invalid).`,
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
        <p>Each Transaction ID must have an account name.</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`} role="status">
          {message.text}
        </div>
      )}

      <form className="form" onSubmit={handleAdd}>
        <label htmlFor="txn-add">Transaction ID</label>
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

        <label htmlFor="account-name">Account Name</label>
        <input
          id="account-name"
          type="text"
          autoComplete="name"
          placeholder="e.g. Ali Khan"
          value={accountName}
          disabled={busy}
          onChange={(e) => setAccountName(e.target.value)}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Saving…" : "Add"}
        </button>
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
          <label htmlFor="bulk-ids">One per line: Transaction ID, Account Name</label>
          <textarea
            id="bulk-ids"
            rows={6}
            disabled={busy}
            placeholder={"TXN001, Ali Khan\nTXN002, Sara Ahmed\nTXN003 | Hassan Ali"}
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
            placeholder="Search ID or name..."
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
                <div className="id-main">
                  <span className="mono">{record.id}</span>
                  <span className="account-name">{record.accountName || "—"}</span>
                </div>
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
