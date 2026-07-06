const BASE = "/api/backend";

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.join(", ") || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  register: (body: { email: string; password: string; fullName: string; workspaceName: string }) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  me: () => request("/me"),
  createProject: (body: { workspaceId: string; name: string; type: string; prompt: string }) =>
    request("/projects", { method: "POST", body: JSON.stringify(body) }),
  listProjects: (workspaceId: string) => request(`/projects?workspaceId=${workspaceId}`),
  getProject: (id: string) => request(`/projects/${id}`),
};
