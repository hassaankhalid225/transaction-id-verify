import { FormEvent, useState } from "react";
import { useRecords } from "../context/RecordsContext";
import { lookupTransactionId, verifyTransactionId } from "../storage";
import type { TransactionRecord, VerifyStatus } from "../types";

type Message = { type: "success" | "error" | "info" | "warning"; text: string } | null;

function shortMessage(status: VerifyStatus): Message {
  switch (status) {
    case "not_found":
      return { type: "error", text: "This Transaction ID is not in our system." };
    case "found":
      return { type: "info", text: "ID found. Review details below, then tap Submit / Verify." };
    case "already_verified":
      return { type: "warning", text: "This ID was already verified." };
    case "verified_success":
      return { type: "success", text: "Verification completed successfully." };
    default:
      return null;
  }
}

function statusLabel(status: VerifyStatus): string {
  switch (status) {
    case "not_found":
      return "Not Found";
    case "found":
      return "Pending Verification";
    case "already_verified":
      return "Already Verified";
    case "verified_success":
      return "Verified";
    default:
      return "";
  }
}

function statusTone(status: VerifyStatus): string {
  switch (status) {
    case "not_found":
      return "result-error";
    case "found":
      return "result-info";
    case "already_verified":
      return "result-warning";
    case "verified_success":
      return "result-success";
    default:
      return "";
  }
}

function formatDate(ts?: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

type ResultViewProps = {
  status: VerifyStatus;
  record: TransactionRecord | null;
  searchedId: string;
};

function ResultView({ status, record, searchedId }: ResultViewProps) {
  if (status === "idle") return null;

  const id = record?.id ?? (searchedId.trim().toUpperCase() || "—");

  return (
    <section className={`result-view ${statusTone(status)}`} aria-label="Verification result">
      <div className="result-view-head">
        <span className="result-icon" aria-hidden="true">
          {status === "not_found" ? "✕" : status === "verified_success" ? "✓" : "ℹ"}
        </span>
        <div>
          <p className="result-kicker">Result</p>
          <h3 className="result-title">{statusLabel(status)}</h3>
        </div>
      </div>

      <div className="result-rows">
        <div className="result-row">
          <span>Transaction ID</span>
          <strong className="mono">{id}</strong>
        </div>
        <div className="result-row">
          <span>Account Name</span>
          <strong>{record?.accountName || "—"}</strong>
        </div>
        <div className="result-row">
          <span>Verification Status</span>
          <strong>
            {status === "not_found"
              ? "—"
              : status === "found"
                ? "Pending"
                : "Verified"}
          </strong>
        </div>
        {record?.verifiedAt && (
          <div className="result-row">
            <span>Verified At</span>
            <strong>{formatDate(record.verifiedAt)}</strong>
          </div>
        )}
      </div>
    </section>
  );
}

export function VerifyPage() {
  const { refresh } = useRecords();
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<VerifyStatus>("idle");
  const [matched, setMatched] = useState<TransactionRecord | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [canSubmit, setCanSubmit] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleCheck(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    try {
      const record = await lookupTransactionId(input);

      if (!record) {
        setMatched(null);
        setStatus("not_found");
        setCanSubmit(false);
        setMessage(shortMessage("not_found"));
        return;
      }

      setMatched(record);

      if (record.verified) {
        setStatus("already_verified");
        setCanSubmit(false);
        setMessage(shortMessage("already_verified"));
        return;
      }

      setStatus("found");
      setCanSubmit(true);
      setMessage(shortMessage("found"));
    } catch {
      setMessage({ type: "error", text: "Could not check. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit() {
    setBusy(true);
    try {
      const result = await verifyTransactionId(input);

      if (result === "not_found") {
        setMatched(null);
        setStatus("not_found");
        setCanSubmit(false);
        setMessage(shortMessage("not_found"));
        return;
      }

      if (result === "already_verified") {
        setStatus("already_verified");
        setCanSubmit(false);
        setMessage(shortMessage("already_verified"));
        return;
      }

      const updated = matched
        ? { ...matched, verified: true, verifiedAt: Date.now() }
        : null;
      setMatched(updated);
      await refresh();
      setStatus("verified_success");
      setCanSubmit(false);
      setMessage(shortMessage("verified_success"));
    } catch {
      setMessage({ type: "error", text: "Could not verify. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  function handleReset() {
    setInput("");
    setMatched(null);
    setStatus("idle");
    setMessage(null);
    setCanSubmit(false);
  }

  const activeMessage = message ?? shortMessage(status);

  return (
    <section className="card">
      <div className="card-head">
        <h2>Verify Transaction ID</h2>
        <p>Check the ID first, then submit to mark it as verified.</p>
      </div>

      <form className="form" onSubmit={handleCheck}>
        <label htmlFor="txn-verify">Transaction ID</label>
        <input
          id="txn-verify"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="Enter ID here"
          value={input}
          disabled={busy}
          onChange={(e) => {
            setInput(e.target.value);
            if (status !== "idle") {
              setStatus("idle");
              setMatched(null);
              setMessage(null);
              setCanSubmit(false);
            }
          }}
        />

        <div className="btn-group">
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            {busy ? "Please wait…" : "Check"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit || busy}
            onClick={handleSubmit}
          >
            Submit / Verify
          </button>
        </div>
      </form>

      {activeMessage && status !== "idle" && (
        <div
          className={`alert alert-${activeMessage.type}`}
          role="status"
          aria-live="polite"
        >
          {activeMessage.text}
        </div>
      )}

      <ResultView status={status} record={matched} searchedId={input} />

      <button
        type="button"
        className="btn btn-ghost btn-block"
        disabled={busy}
        onClick={handleReset}
      >
        Start new verification
      </button>

      <div className="steps">
        <h3>How it works</h3>
        <ol>
          <li>Enter a Transaction ID and click Check.</li>
          <li>Review the result view below.</li>
          <li>Click Submit / Verify if the ID is pending.</li>
        </ol>
      </div>
    </section>
  );
}
