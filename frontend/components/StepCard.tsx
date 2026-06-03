"use client";

import { Step } from "@/lib/api";

type Props = {
  step: Step;
  stepNumber: number;
  isActive: boolean;
  onTrigger: () => void;
  triggering: boolean;
  wsFlash: boolean;
};

function StatusIcon({
  status,
  isActive,
}: {
  status: Step["status"];
  isActive: boolean;
}) {
  if (status === "processing") {
    return (
      <div
        className="animate-spin"
        style={{
          width: 14,
          height: 14,
          borderRadius: "50%",
          border: "2px solid #f59e0b",
          borderTopColor: "transparent",
          flexShrink: 0,
        }}
      />
    );
  }
  if (status === "success") {
    return <span style={{ color: "var(--accent)", fontSize: 13, lineHeight: 1 }}>✓</span>;
  }
  if (status === "failed") {
    return <span style={{ color: "#f87171", fontSize: 13, lineHeight: 1 }}>✗</span>;
  }
  // idle
  return (
    <span
      style={{
        color: isActive ? "var(--accent)" : "var(--text-3)",
        fontSize: 13,
        lineHeight: 1,
      }}
    >
      {isActive ? "→" : "·"}
    </span>
  );
}

function statusSubtext(step: Step, isActive: boolean): string {
  if (step.status === "idle") return isActive ? "ready" : "waiting";
  if (step.status === "processing") return "processing...";
  return step.message ?? "";
}

export function StepCard({
  step,
  stepNumber,
  isActive,
  onTrigger,
  triggering,
  wsFlash,
}: Props) {
  const num = String(stepNumber).padStart(2, "0");
  const isFailed = step.status === "failed";
  const showRun = isActive && step.status === "idle" && !triggering;
  const showRetry = isFailed && !triggering;
  const subtext = statusSubtext(step, isActive);

  const subtextColor =
    step.status === "success"
      ? "var(--accent)"
      : step.status === "failed"
      ? "#f87171"
      : step.status === "processing"
      ? "#f59e0b"
      : isActive
      ? "var(--text-2)"
      : "var(--text-3)";

  return (
    <div
      className={wsFlash ? "ws-ring" : ""}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "11px 16px",
        transition: "background 0.15s",
        background:
          isActive && step.status === "idle"
            ? "var(--accent-dim)"
            : "transparent",
      }}
    >
      {/* Step number */}
      <span
        style={{
          fontSize: 11,
          color: "var(--text-3)",
          width: 18,
          flexShrink: 0,
          letterSpacing: "0.04em",
        }}
      >
        {num}
      </span>

      {/* Status icon */}
      <div style={{ width: 16, display: "flex", justifyContent: "center", flexShrink: 0 }}>
        <StatusIcon status={step.status} isActive={isActive} />
      </div>

      {/* Name + sub */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <span
          style={{
            fontSize: 13,
            color:
              step.status === "idle" && !isActive
                ? "var(--text-3)"
                : "var(--text-1)",
          }}
        >
          {step.name}
        </span>
        {subtext && (
          <span
            style={{
              fontSize: 12,
              color: subtextColor,
              marginLeft: 12,
            }}
          >
            {subtext}
          </span>
        )}
      </div>

      {/* Action button */}
      {(showRun || showRetry) && (
        <button
          onClick={onTrigger}
          disabled={triggering}
          style={{
            flexShrink: 0,
            fontSize: 11,
            fontFamily: "var(--font)",
            letterSpacing: "0.04em",
            padding: "4px 10px",
            border: `1px solid ${showRetry ? "#f87171" : "var(--accent)"}`,
            background: showRetry
              ? "rgba(248,113,113,0.08)"
              : "var(--accent-dim)",
            color: showRetry ? "#f87171" : "var(--accent)",
            cursor: "pointer",
            transition: "background 0.15s",
          }}
        >
          {showRetry ? "retry →" : "run →"}
        </button>
      )}
    </div>
  );
}
