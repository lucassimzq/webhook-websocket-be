"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createJob } from "@/lib/api";

export function NewJobForm() {
  const router = useRouter();
  const [sender, setSender] = useState("Lucas");
  const [receiver, setReceiver] = useState("Vivien");
  const [amount, setAmount] = useState("500");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const job = await createJob(sender, receiver, parseFloat(amount));
      router.push(`/jobs/${job.jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to create job");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="from">
          <Input
            value={sender}
            onChange={setSender}
            placeholder="sender"
            required
          />
        </Field>
        <Field label="to">
          <Input
            value={receiver}
            onChange={setReceiver}
            placeholder="receiver"
            required
          />
        </Field>
      </div>

      <Field label="amount (RM)">
        <Input
          type="number"
          value={amount}
          onChange={setAmount}
          placeholder="500.00"
          required
          min="1"
          step="0.01"
        />
      </Field>

      {error && (
        <div style={{ fontSize: 12, color: "#f87171" }}>
          <span style={{ color: "var(--text-3)" }}>// error </span>
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        style={{
          fontFamily: "var(--font)",
          fontSize: 13,
          letterSpacing: "0.04em",
          padding: "10px 16px",
          border: "1px solid var(--accent-border)",
          background: "var(--accent-dim)",
          color: loading ? "var(--text-3)" : "var(--accent)",
          cursor: loading ? "default" : "pointer",
          transition: "background 0.15s",
          width: "100%",
        }}
      >
        {loading ? "initializing..." : "→ simulate transfer"}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  required,
  type = "text",
  min,
  step,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  required?: boolean;
  type?: string;
  min?: string;
  step?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      min={min}
      step={step}
      style={{
        fontFamily: "var(--font)",
        fontSize: 13,
        background: "var(--bg)",
        border: "1px solid var(--border)",
        color: "var(--text-1)",
        padding: "8px 12px",
        outline: "none",
        width: "100%",
        boxSizing: "border-box",
      }}
      onFocus={(e) => (e.target.style.borderColor = "var(--accent-border)")}
      onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
    />
  );
}
