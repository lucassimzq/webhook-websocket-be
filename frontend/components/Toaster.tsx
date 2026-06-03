"use client";

import { useEffect, useState } from "react";
import { subscribe, ToastItem } from "@/lib/toast";

const config: Record<
  ToastItem["type"],
  { label: string; icon: string; accentColor: string }
> = {
  "ajax-call":    { label: "// ajax", icon: "▶", accentColor: "var(--text-3)" },
  "ajax-success": { label: "// ajax", icon: "✓", accentColor: "var(--text-2)" },
  "ws-event":     { label: "// ws  ", icon: "⚡", accentColor: "var(--accent)" },
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribe(setItems), []);

  if (items.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 24,
        right: 24,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 6,
        pointerEvents: "none",
        alignItems: "flex-end",
      }}
    >
      {items.map((item) => {
        const { label, icon, accentColor } = config[item.type];
        return (
          <div
            key={item.id}
            className={item.exiting ? "toast-exit" : "toast-enter"}
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderLeft: `2px solid ${accentColor}`,
              padding: "7px 14px",
              fontSize: 12,
              color: "var(--text-2)",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: "var(--text-3)", letterSpacing: "0.02em" }}>
              {label}
            </span>
            <span style={{ color: accentColor }}>{icon}</span>
            <span>{item.message}</span>
          </div>
        );
      })}
    </div>
  );
}
