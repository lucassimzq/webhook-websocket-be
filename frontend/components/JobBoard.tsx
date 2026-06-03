"use client";

import { useState, useCallback, useRef } from "react";
import { Job, Step, triggerStep } from "@/lib/api";
import { useWebSocket, WSEvent } from "@/hooks/useWebSocket";
import { StepCard } from "@/components/StepCard";
import { EventLog, LogEntry } from "@/components/EventLog";

type Props = { initialJob: Job };

let _logId = 0;

function now(): string {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

function makeEntry(message: string, type: LogEntry["type"]): LogEntry {
  return { id: _logId++, time: now(), type, message };
}

export function JobBoard({ initialJob }: Props) {
  const [job, setJob] = useState(initialJob);
  const [triggering, setTriggering] = useState<string | null>(null);
  const [wsFlashIds, setWsFlashIds] = useState<Set<string>>(new Set());
  const [log, setLog] = useState<LogEntry[]>([]);
  const flashTimer = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  function addLog(message: string, type: LogEntry["type"]) {
    setLog((prev) => [...prev, makeEntry(message, type)]);
  }

  const flashStep = useCallback((stepId: string) => {
    const existing = flashTimer.current.get(stepId);
    if (existing) clearTimeout(existing);
    setWsFlashIds((prev) => new Set(prev).add(stepId));
    const t = setTimeout(() => {
      setWsFlashIds((prev) => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
      flashTimer.current.delete(stepId);
    }, 500);
    flashTimer.current.set(stepId, t);
  }, []);

  const updateStep = useCallback(
    (stepId: string, patch: Partial<Step>) => {
      setJob((prev) => ({
        ...prev,
        steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
      }));
      flashStep(stepId);
    },
    [flashStep]
  );

  const handleEvent = useCallback(
    (event: WSEvent) => {
      switch (event.event) {
        case "step.processing":
          updateStep(event.stepId!, { status: "processing", message: null });
          addLog("step.processing received", "ws-event");
          break;
        case "step.success":
          updateStep(event.stepId!, { status: "success", message: event.message });
          setTriggering(null);
          addLog("step.success received", "ws-event");
          break;
        case "step.failed":
          updateStep(event.stepId!, { status: "failed", message: event.message });
          setTriggering(null);
          addLog("step.failed received", "ws-event");
          break;
        case "job.completed":
          setJob((prev) => ({ ...prev, status: "completed" }));
          addLog("job.completed received", "ws-event");
          break;
      }
    },
    [updateStep]
  );

  const { connected } = useWebSocket(job.jobId, handleEvent);

  const activeStepIndex = job.steps.findIndex((s) => s.status !== "success");
  const completedCount = job.steps.filter((s) => s.status === "success").length;
  const barLen = 20;
  const filled = Math.round((completedCount / job.steps.length) * barLen);
  const bar = "█".repeat(filled) + "░".repeat(barLen - filled);

  async function handleTrigger(step: Step) {
    setTriggering(step.id);
    addLog(`POST /jobs/${job.jobId}/steps/${step.id}/trigger`, "ajax-call");
    try {
      await triggerStep(job.jobId, step.id);
      addLog("202 Accepted", "ajax-success");
    } catch {
      setTriggering(null);
      addLog("request failed", "ajax-success");
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header */}
      <div>
        <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12, letterSpacing: "0.04em" }}>
          <span style={{ color: "var(--accent)" }}>//</span> transfer
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, color: "var(--text-2)" }}>
          <div>
            <span style={{ color: "var(--text-3)", marginRight: 8 }}>from</span>
            <span style={{ color: "var(--text-1)" }}>{job.sender}</span>
            <span style={{ color: "var(--text-3)", margin: "0 8px" }}>→</span>
            <span style={{ color: "var(--text-1)" }}>{job.receiver}</span>
          </div>
          <div>
            <span style={{ color: "var(--text-3)", marginRight: 8 }}>amount</span>
            <span style={{ color: "var(--accent)" }}>RM {job.amount.toFixed(2)}</span>
          </div>
          <div>
            <span style={{ color: "var(--text-3)", marginRight: 8 }}>status</span>
            <span style={{ color: job.status === "completed" ? "var(--accent)" : "var(--text-2)" }}>
              {job.status}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "var(--text-3)", marginRight: 8 }}>ws</span>
            <div style={{
              width: 7, height: 7, borderRadius: "50%",
              background: connected ? "var(--accent)" : "var(--text-3)",
              transition: "background 0.3s",
              boxShadow: connected ? "0 0 6px var(--accent)" : "none",
            }} />
            <span style={{ fontSize: 12, color: connected ? "var(--accent)" : "var(--text-3)" }}>
              {connected ? "connected" : "connecting..."}
            </span>
          </div>
        </div>
        <div style={{ marginTop: 16, fontSize: 12, color: "var(--text-3)" }}>
          [{bar}]{" "}
          <span style={{ color: completedCount === job.steps.length ? "var(--accent)" : "var(--text-3)" }}>
            {completedCount}/{job.steps.length}
          </span>
        </div>
      </div>

      {/* Step list */}
      <div style={{ border: "1px solid var(--border)", background: "var(--bg-card)" }}>
        <div style={{
          fontSize: 11, color: "var(--text-3)", letterSpacing: "0.04em",
          padding: "8px 16px", borderBottom: "1px solid var(--border)",
        }}>
          <span style={{ color: "var(--accent)" }}>//</span> pipeline steps
        </div>
        {job.steps.map((step, i) => (
          <div key={step.id}>
            {i > 0 && <div style={{ height: 1, background: "var(--border)", margin: "0 16px" }} />}
            <StepCard
              step={step}
              stepNumber={i + 1}
              isActive={i === activeStepIndex && job.status !== "completed"}
              onTrigger={() => handleTrigger(step)}
              triggering={triggering === step.id}
              wsFlash={wsFlashIds.has(step.id)}
            />
          </div>
        ))}
      </div>

      {/* Event log */}
      <EventLog entries={log} />

      {job.status === "completed" && (
        <div style={{
          border: "1px solid var(--accent-border)", background: "var(--accent-dim)",
          padding: "12px 16px", fontSize: 13, color: "var(--accent)",
        }}>
          <span style={{ color: "var(--text-3)", marginRight: 8 }}>//</span>
          transfer completed successfully 🎉
        </div>
      )}
    </div>
  );
}
