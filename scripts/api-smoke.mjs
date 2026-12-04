#!/usr/bin/env node
/**
 * FlowState API smoke test.
 *
 * Exercises the public API end to end against a running backend (Docker or
 * production). It uses an already verified account because verifying a new
 * account requires reading a real email inbox.
 *
 * Usage:
 *   node scripts/api-smoke.mjs
 *   API_URL=https://flowstate-api-sczg.onrender.com \
 *   SMOKE_EMAIL=rodrigozeballos521+fs1203f@gmail.com \
 *   SMOKE_PASSWORD='Flowstate2026!' \
 *   SMOKE_INVITE_EMAIL=rodrigozeballos521+fs1203e@gmail.com \
 *   node scripts/api-smoke.mjs
 *
 * Set SMOKE_INVITE_EMAIL="" to skip the invite check (single-user databases).
 */

const API_URL = (process.env.API_URL || "http://localhost:8080").replace(/\/$/, "");
const EMAIL = process.env.SMOKE_EMAIL || "rodrigozeballos521+fs1203f@gmail.com";
const PASSWORD = process.env.SMOKE_PASSWORD || "Flowstate2026!";
const INVITE_EMAIL = (process.env.SMOKE_INVITE_EMAIL ?? "rodrigozeballos521+fs1203e@gmail.com").trim();
const SKIP_INVITE = process.env.SMOKE_SKIP_INVITE === "1" || INVITE_EMAIL === "";

const results = [];
let token = "";
let userId = "";

function pass(name, detail = "") {
  results.push({ ok: true, name, detail });
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
}

function fail(name, detail) {
  results.push({ ok: false, name, detail });
  console.error(`FAIL  ${name} — ${detail}`);
}

function assert(name, condition, detail) {
  if (condition) pass(name, detail);
  else fail(name, detail);
}

async function request(method, path, { body, auth = true, headers = {} } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function main() {
  console.log(`FlowState API smoke test → ${API_URL}`);
  console.log(`Verified user → ${EMAIL}\n`);

  // ---- Health -------------------------------------------------------------
  {
    const { status, data } = await request("GET", "/healthz", { auth: false });
    assert("healthz returns 200", status === 200, `status=${status}`);
    assert("healthz reports ok", data?.status === "ok", JSON.stringify(data));
  }

  // ---- Auth guards and validation ----------------------------------------
  {
    const { status } = await request("GET", "/api/v1/notes", { auth: false });
    assert("protected endpoint without token returns 401", status === 401, `status=${status}`);
  }
  {
    const { status } = await request("POST", "/api/v1/auth/login", {
      auth: false,
      body: { email: EMAIL, password: "definitely-wrong" },
    });
    assert("login with wrong password returns 401", status === 401, `status=${status}`);
  }
  {
    const { status } = await request("POST", "/api/v1/auth/register", {
      auth: false,
      body: { email: `bad-${Date.now()}@example.com`, password: "123", name: "Bad" },
    });
    assert("register with weak password returns 400", status === 400, `status=${status}`);
  }

  // ---- Login --------------------------------------------------------------
  {
    const { status, data } = await request("POST", "/api/v1/auth/login", {
      auth: false,
      body: { email: EMAIL, password: PASSWORD },
    });
    assert("login with valid credentials returns 200", status === 200, `status=${status}`);
    assert("login returns an access token", Boolean(data?.tokens?.access_token));
    assert("login returns a refresh token", Boolean(data?.tokens?.refresh_token));
    assert("login user is verified", data?.user?.verified === true);
    token = data?.tokens?.access_token || "";
    userId = data?.user?.id || "";
  }

  if (!token) {
    fail("smoke test aborted", "no access token was issued");
    return report();
  }

  // ---- Current user -------------------------------------------------------
  {
    const { status, data } = await request("GET", "/api/v1/auth/me");
    assert("auth/me returns the logged-in user", status === 200 && data?.email === EMAIL, `status=${status}`);
  }

  // ---- Refresh ------------------------------------------------------------
  {
    const login = await request("POST", "/api/v1/auth/login", {
      auth: false,
      body: { email: EMAIL, password: PASSWORD },
    });
    const refreshToken = login.data?.tokens?.refresh_token;
    const { status, data } = await request("POST", "/api/v1/auth/refresh", {
      auth: false,
      body: { refresh_token: refreshToken },
    });
    assert("refresh issues new tokens", status === 200 && Boolean(data?.access_token), `status=${status}`);
  }

  // ---- Notes + wikilinks --------------------------------------------------
  const stamp = Date.now();
  let noteId = "";
  {
    const { status, data } = await request("POST", "/api/v1/notes", {
      body: {
        title: `API smoke note ${stamp}`,
        content: "Borrador con [[Enlace Smoke]] y [[Enlace Smoke]]",
        tags: ["smoke", "api"],
      },
    });
    assert("create note returns 201", status === 201, `status=${status}`);
    assert("note has a UUID", /^[0-9a-f-]{36}$/i.test(data?.id || ""), String(data?.id));
    noteId = data?.id || "";
  }
  {
    const { status, data } = await request("GET", `/api/v1/notes/${noteId}`);
    assert("get note returns 200", status === 200, `status=${status}`);
    assert("get note returns the created title", data?.title === `API smoke note ${stamp}`);
  }
  {
    const { status, data } = await request("GET", `/api/v1/notes/${noteId}/links`);
    const titles = Array.isArray(data) ? data.map((l) => l.target_title) : [];
    assert("get note links returns 200", status === 200, `status=${status}`);
    assert(
      "repeated wikilink is stored once",
      titles.filter((t) => t === "Enlace Smoke").length === 1,
      JSON.stringify(titles),
    );
  }
  {
    const { status, data } = await request("PATCH", `/api/v1/notes/${noteId}`, {
      body: { content: "Contenido actualizado", is_public: false },
    });
    assert("update note returns 200", status === 200, `status=${status}`);
    assert("update note saves new content", data?.content === "Contenido actualizado");
  }
  {
    const { status } = await request("GET", "/api/v1/notes?limit=5&offset=0");
    assert("list notes returns 200", status === 200, `status=${status}`);
  }

  // ---- Teams --------------------------------------------------------------
  let teamId = "";
  {
    const { status, data } = await request("POST", "/api/v1/teams", {
      body: {
        name: `API Smoke Team ${stamp}`,
        description: "Equipo creado por scripts/api-smoke.mjs",
      },
    });
    assert("create team returns 201", status === 201, `status=${status}`);
    teamId = data?.id || "";
  }
  {
    const { status, data } = await request("GET", `/api/v1/teams/${teamId}/members`);
    const owner = Array.isArray(data) ? data.find((m) => m.role === "owner") : null;
    assert("list team members returns 200", status === 200, `status=${status}`);
    assert("owner is present with name and email", Boolean(owner?.email && owner?.name), JSON.stringify(owner));
  }
  if (SKIP_INVITE) {
    pass("team invite skipped", "SMOKE_SKIP_INVITE is set");
  } else {
    const { status, data } = await request("POST", `/api/v1/teams/${teamId}/members`, {
      body: { email: INVITE_EMAIL, role: "member" },
    });
    assert("invite existing user returns 201", status === 201, `status=${status}`);
    assert("invited member includes email", data?.email === INVITE_EMAIL, JSON.stringify(data));
    const members = await request("GET", `/api/v1/teams/${teamId}/members`);
    assert(
      "invited member appears in team list",
      Array.isArray(members.data) && members.data.some((m) => m.email === INVITE_EMAIL),
    );
  }

  // ---- Goals + progress ---------------------------------------------------
  let goalId = "";
  {
    const { status, data } = await request("POST", "/api/v1/goals", {
      body: {
        title: `API smoke goal ${stamp}`,
        target: 100,
        unit: "páginas",
        description: "Meta de prueba automatizada",
      },
    });
    assert("create goal returns 201", status === 201, `status=${status}`);
    goalId = data?.id || "";
  }
  {
    const { status, data } = await request("POST", `/api/v1/goals/${goalId}/progress`, {
      body: { amount: 40 },
    });
    assert("add goal progress returns 200", status === 200, `status=${status}`);
    assert("goal progress reaches 40", data?.current === 40, `current=${data?.current}`);
  }
  {
    const { status } = await request("POST", `/api/v1/goals/${goalId}/progress`, {
      body: { amount: 80 },
    });
    assert("progress above target is rejected with 400", status === 400, `status=${status}`);
  }

  // ---- Tasks --------------------------------------------------------------
  let taskId = "";
  {
    const { status, data } = await request("POST", "/api/v1/tasks", {
      body: { title: `API smoke task ${stamp}`, goal_id: goalId || undefined },
    });
    assert("create task returns 201", status === 201, `status=${status}`);
    assert("new task starts in todo", data?.status === "todo", String(data?.status));
    taskId = data?.id || "";
  }
  {
    const { status, data } = await request("PATCH", `/api/v1/tasks/${taskId}`, {
      body: { status: "done" },
    });
    assert("update task status returns 200", status === 200, `status=${status}`);
    assert("task status changes to done", data?.status === "done", String(data?.status));
  }
  {
    const { status, data } = await request("GET", "/api/v1/tasks?status=done");
    assert(
      "list done tasks includes the updated task",
      status === 200 && Array.isArray(data) && data.some((t) => t.id === taskId),
      `status=${status}`,
    );
  }

  // ---- Graph and notifications -------------------------------------------
  {
    const { status, data } = await request("GET", "/api/v1/graph");
    assert("get graph returns 200", status === 200, `status=${status}`);
    assert("graph has nodes and edges", Array.isArray(data?.nodes) && Array.isArray(data?.edges));
  }
  {
    const { status } = await request("GET", "/api/v1/notifications");
    assert("list notifications returns 200", status === 200, `status=${status}`);
  }

  // ---- Cleanup (best effort) ---------------------------------------------
  if (taskId) await request("DELETE", `/api/v1/tasks/${taskId}`);
  if (goalId) await request("DELETE", `/api/v1/goals/${goalId}`);
  if (noteId) await request("DELETE", `/api/v1/notes/${noteId}`);

  return report();
}

function report() {
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\n${passed}/${results.length} checks passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Smoke test crashed:", err);
  process.exitCode = 1;
});
