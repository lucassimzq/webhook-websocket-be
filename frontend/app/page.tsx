import { NewJobForm } from "@/components/NewJobForm";

export default function Home() {
  return (
    <div style={{
      display: "flex",
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: "48px 24px",
    }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        {/* Terminal prompt */}
        <div style={{ marginBottom: 32, fontSize: 13, color: "var(--text-2)", lineHeight: 2 }}>
          <div>
            <span style={{ color: "var(--accent)", marginRight: 8 }}>→</span>
            <span>./webhook-playground --new-transfer</span>
          </div>
          <div style={{ color: "var(--text-3)", fontSize: 12 }}>
            Simulates a real-time bank transfer with WebSocket event streaming.
          </div>
        </div>

        {/* Form card */}
        <div style={{
          border: "1px solid var(--border)",
          background: "var(--bg-card)",
        }}>
          <div style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
            fontSize: 11,
            color: "var(--text-3)",
            letterSpacing: "0.04em",
          }}>
            <span style={{ color: "var(--accent)" }}>//</span> new transfer
          </div>
          <div style={{ padding: 16 }}>
            <NewJobForm />
          </div>
        </div>
      </div>
    </div>
  );
}
