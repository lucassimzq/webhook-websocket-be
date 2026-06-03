const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type Step = {
  id: string;
  jobId: string;
  stepOrder: number;
  name: string;
  status: "idle" | "processing" | "success" | "failed";
  message: string | null;
  triggeredAt: string | null;
  completedAt: string | null;
};

export type Job = {
  jobId: string;
  title: string;
  amount: number;
  sender: string;
  receiver: string;
  status: "pending" | "running" | "completed" | "failed";
  createdAt: string;
  steps: Step[];
};

export async function createJob(
  sender: string,
  receiver: string,
  amount: number
): Promise<Job> {
  const res = await fetch(`${API_URL}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sender, receiver, amount }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getJob(id: string): Promise<Job> {
  const res = await fetch(`${API_URL}/jobs/${id}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function triggerStep(
  jobId: string,
  stepId: string
): Promise<void> {
  const res = await fetch(`${API_URL}/jobs/${jobId}/steps/${stepId}/trigger`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(await res.text());
}
