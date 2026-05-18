import { FormEvent, useState } from "react";
import { useRecords } from "../context/RecordsContext";
import { lookupTransactionId, verifyTransactionId } from "../storage";
import type { TransactionRecord, VerifyStatus } from "../types";

type Message = { type: "success" | "error" | "info" | "warning"; text: string } | null;

function statusMessage(status: VerifyStatus, record: TransactionRecord | null): Message {
  const name = record?.accountName ? ` Account: ${record.accountName}.` : "";

  switch (status) {
    case "not_found":
      return {
        type: "error",
        text: "This Transaction ID is not in our system.",
      };
    case "found":
      return {
        type: "info",
        text: `This Transaction ID exists in our system.${name} Click Submit to verify it.`,
      };
    case "already_verified":
      return {
        type: "warning",
        text: `This Transaction ID has already been submitted and verified.${name}`,
      };
    case "verified_success":
      return {
        type: "success",
        text: `Success! Verified.${name}`,
      };
    default:
      return null;
  }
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
        setMessage(statusMessage("not_found", null));
        return;
      }

      setMatched(record);

      if (record.verified) {
        setStatus("already_verified");
        setCanSubmit(false);
        setMessage(statusMessage("already_verified", record));
        return;
      }

      setStatus("found");
      setCanSubmit(true);
      setMessage(statusMessage("found", record));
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
        setMessage(statusMessage("not_found", null));
        return;
      }

      if (result === "already_verified") {
        setStatus("already_verified");
        setCanSubmit(false);
        setMessage(statusMessage("already_verified", matched));
        return;
      }

      const updated = matched ? { ...matched, verified: true } : null;
      setMatched(updated);
      await refresh();
      setStatus("verified_success");
      setCanSubmit(false);
      setMessage(statusMessage("verified_success", updated ?? matched));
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

  const activeMessage = message ?? statusMessage(status, matched);

  return (
    <section className="card">
      <div className="card-head">
        <h2>Verify Transaction ID</h2>
        <p>Check the ID first, then submit to mark it as verified.</p>
      </div>

      {activeMessage && status !== "idle" && (
        <div
          className={`alert alert-${activeMessage.type}`}
          role="status"
          aria-live="polite"
        >
          {activeMessage.text}
        </div>
      )}

      {matched && status !== "idle" && status !== "not_found" && (
        <div className="match-card">
          <span className="match-label">Account Name</span>
          <strong>{matched.accountName || "—"}</strong>
          <span className="match-label">Transaction ID</span>
          <span className="mono">{matched.id}</span>
        </div>
      )}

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
          <li>You will see the account name if the ID exists.</li>
          <li>Click Submit / Verify to mark it as verified.</li>
        </ol>
      </div>
    </section>
  );
}
