"use client";

import { useEffect, useRef } from "react";

export type LogEntry = {
  id: number;
  time: string;
  type: "ajax-call" | "ajax-success" | "ws-event";
  message: string;
};

const typeConfig: Record<
  LogEntry["type"],
  { label: string; icon: string; labelColor: string; iconColor: string }
> = {
  "ajax-call":    { label: "ajax     ", icon: "▶", labelColor: "#f59e0b", iconColor: "#f59e0b" },
  "ajax-success": { label: "ajax     ", icon: "✓", labelColor: "#f59e0b", iconColor: "#f59e0b" },
  "ws-event":     { label: "websocket", icon: "⚡", labelColor: "var(--accent)", iconColor: "var(--accent)" },
};

export function EventLog({ entries }: { entries: LogEntry[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries.length]);

  return (
    <div style={{ border: "1px solid var(--border)", background: "var(--bg)" }}>
      {/* Header */}
      <div style={{
        padding: "8px 16px",
        borderBottom: "1px solid var(--border)",
        fontSize: 11,
        color: "var(--text-3)",
        letterSpacing: "0.04em",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <span><span style={{ color: "var(--accent)" }}>//</span> event log</span>
        <span>{entries.length} events</span>
      </div>

      {/* Log body */}
      <div style={{
        height: 260,
        overflowY: "auto",
        padding: "8px 0",
        scrollbarWidth: "thin",
        scrollbarColor: "#27272a var(--bg)",
      }}>
        {entries.length === 0 ? (
          <div style={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            color: "var(--text-3)",
          }}>
            waiting for events<span className="cursor-blink">▌</span>
          </div>
        ) : (
          entries.map((entry) => {
            const { label, icon, labelColor, iconColor } = typeConfig[entry.type];
            return (
              <div
                key={entry.id}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 12,
                  padding: "3px 16px",
                  fontSize: 12,
                  lineHeight: 1.7,
                  animation: "fadeUp 0.15s ease-out",
                }}
              >
                <span style={{ color: "var(--text-3)", flexShrink: 0, letterSpacing: "0.02em" }}>
                  {entry.time}
                </span>
                <span style={{ color: labelColor, flexShrink: 0, letterSpacing: "0.02em" }}>
                  {label}
                </span>
                <span style={{ color: iconColor, flexShrink: 0 }}>{icon}</span>
                <span style={{ color: "var(--text-2)" }}>{entry.message}</span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
