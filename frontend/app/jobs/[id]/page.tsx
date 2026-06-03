import { getJob } from "@/lib/api";
import { JobBoard } from "@/components/JobBoard";
import Link from "next/link";

export default async function JobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let job;
  try {
    job = await getJob(id);
  } catch {
    return (
      <div style={{
        display: "flex",
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 12 }}>
            <span style={{ color: "var(--accent)" }}>//</span> error — job not found
          </div>
          <Link
            href="/"
            style={{ fontSize: 12, color: "var(--accent)", textDecoration: "none" }}
          >
            ← back
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: "flex",
      flex: 1,
      justifyContent: "center",
      padding: "40px 24px",
    }}>
      <div style={{ width: "100%", maxWidth: 480 }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 32,
          fontSize: 12,
        }}>
          <Link
            href="/"
            style={{ color: "var(--accent)", textDecoration: "none", letterSpacing: "0.02em" }}
          >
            ← new transfer
          </Link>
          <span style={{ color: "var(--text-3)", letterSpacing: "0.04em" }}>
            {id.slice(0, 8)}…
          </span>
        </div>

        <JobBoard initialJob={job} />
      </div>
    </div>
  );
}
