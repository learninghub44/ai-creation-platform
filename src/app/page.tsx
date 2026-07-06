export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
      <h1 className="mb-4 text-4xl font-bold">AI Creation Platform</h1>
      <p className="mb-8 text-slate-500">
        One prompt. A website, a SaaS app, business documents, content — generated, planned, and exportable.
      </p>
      <div className="flex gap-3">
        <a href="/register" className="rounded-lg bg-slate-900 px-5 py-2 text-white dark:bg-white dark:text-slate-900">
          Get started
        </a>
        <a href="/login" className="rounded-lg border border-slate-300 px-5 py-2 dark:border-slate-700">
          Log in
        </a>
      </div>
    </main>
  );
}
