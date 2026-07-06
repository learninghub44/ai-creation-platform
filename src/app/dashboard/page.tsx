"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";

const PROJECT_TYPES = [
  { value: "WEBSITE", label: "Website" },
  { value: "SAAS", label: "SaaS App" },
  { value: "APP", label: "Business App (CRM/POS/ERP)" },
  { value: "CONTENT", label: "Content / Marketing" },
  { value: "DOCUMENT", label: "Business Document" },
  { value: "BRAND", label: "Brand Package" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<{ id: string; name: string } | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState("WEBSITE");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<any | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.push("/login");
      return;
    }
    api
      .me()
      .then((data) => {
        const ws = data.workspaces?.[0];
        if (!ws) return;
        setWorkspace(ws);
        return api.listProjects(ws.id);
      })
      .then((data) => data && setProjects(data.projects))
      .catch(() => router.push("/login"));
  }, [router]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!workspace) return;
    setError(null);
    setLoading(true);
    setActivePlan(null);
    try {
      const data = await api.createProject({
        workspaceId: workspace.id,
        name: name || prompt.slice(0, 50),
        type,
        prompt,
      });
      setProjects((prev) => [data.project, ...prev]);
      setActivePlan(data.project.spec);
      setPrompt("");
      setName("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{workspace?.name ?? "Dashboard"}</h1>
      </div>

      <form onSubmit={handleCreate} className="mb-10 flex flex-col gap-3 rounded-2xl border border-slate-200 p-6 dark:border-slate-800">
        <label className="text-sm font-medium text-slate-500">What do you want to build?</label>
        <textarea
          className="min-h-[100px] rounded-lg border border-slate-300 px-4 py-3 dark:border-slate-700 dark:bg-slate-900"
          placeholder="e.g. A landing page for a Nairobi flower delivery business with M-Pesa checkout and a WhatsApp order button"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          required
        />
        <div className="flex gap-3">
          <input
            className="flex-1 rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-700 dark:bg-slate-900"
            placeholder="Project name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select
            className="rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-700 dark:bg-slate-900"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {PROJECT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={loading || !workspace}
          className="self-start rounded-lg bg-slate-900 px-5 py-2 text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900"
        >
          {loading ? "Planning..." : "Generate plan"}
        </button>
      </form>

      {activePlan && (
        <div className="mb-10 rounded-2xl border border-slate-200 p-6 dark:border-slate-800">
          <h2 className="mb-2 text-lg font-semibold">Plan</h2>
          <p className="mb-4 text-sm text-slate-500">{activePlan.summary}</p>
          <ol className="flex flex-col gap-2">
            {activePlan.tasks?.map((task: any) => (
              <li key={task.id} className="rounded-lg bg-slate-50 px-4 py-3 dark:bg-slate-900">
                <span className="font-medium">{task.title}</span>
                <span className="ml-2 text-xs uppercase text-slate-400">{task.taskType}</span>
                <p className="mt-1 text-sm text-slate-500">{task.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold">Your projects</h2>
      <ul className="flex flex-col gap-2">
        {projects.map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-800">
            <span>{p.name}</span>
            <span className="text-xs uppercase text-slate-400">{p.status}</span>
          </li>
        ))}
        {projects.length === 0 && <p className="text-sm text-slate-400">No projects yet — create one above.</p>}
      </ul>
    </main>
  );
}
