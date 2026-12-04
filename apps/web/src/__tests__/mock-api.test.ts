import { describe, it, expect } from "vitest";
import {
  login,
  register,
  verifyEmail,
  createNote,
  updateNote,
  deleteNote,
  getNoteLinks,
  createGoal,
  addProgress,
  deleteGoal,
  createTask,
  updateTask,
  deleteTask,
  listTasks,
  findUserByEmail,
  createTeam,
  inviteMember,
  listTeamMembers,
} from "../lib/api/mock/api";

const stamp = Date.now();

describe("mock auth flow", () => {
  it("registers an unverified user, blocks login and verifies the email", () => {
    const email = `nuevo-${stamp}@flowstate.app`;
    const registered = register({ email, password: "secreto123", name: "Nuevo Usuario" });

    expect(registered.requires_verification).toBe(true);
    expect(findUserByEmail(email)?.verified).toBe(false);

    const pending = login({ email, password: "secreto123" });
    expect(pending.requires_verification).toBe(true);

    const verified = verifyEmail({ email, code: "123456" });
    expect(verified.requires_verification).toBeUndefined();
    expect(findUserByEmail(email)?.verified).toBe(true);

    expect(() => verifyEmail({ email, code: "123" })).toThrow("invalid_code");
  });

  it("rejects a login for an unknown email", () => {
    expect(() => login({ email: `nadie-${stamp}@flowstate.app`, password: "x" })).toThrow(
      "invalid_credentials",
    );
  });
});

describe("mock notes and wikilinks", () => {
  it("stores each wikilink once and replaces links when the note is edited", () => {
    const note = createNote("user-sofia", {
      title: `Nota unidad ${stamp}`,
      content: "Enlaza [[Alfa]] y otra vez [[ Alfa ]] y [[Beta]]",
      tags: ["unidad"],
    });

    expect(getNoteLinks(note.id).map((l) => l.target_title).sort()).toEqual(["Alfa", "Beta"]);

    updateNote(note.id, { content: "Ahora solo [[Gamma]]" });
    expect(getNoteLinks(note.id).map((l) => l.target_title)).toEqual(["Gamma"]);

    deleteNote(note.id);
    expect(getNoteLinks(note.id)).toHaveLength(0);
  });
});

describe("mock goals", () => {
  it("caps progress at the target and removes tasks when the goal is deleted", () => {
    const goal = createGoal("user-sofia", {
      title: `Meta unidad ${stamp}`,
      target: 10,
      unit: "páginas",
    });
    const task = createTask("user-sofia", { title: `Tarea meta ${stamp}`, goal_id: goal.id });

    addProgress(goal.id, 25);
    expect(goal.current).toBe(10);

    deleteGoal(goal.id);
    expect(listTasks("user-sofia", { goalId: goal.id })).toHaveLength(0);
    expect(listTasks("user-sofia").some((t) => t.id === task.id)).toBe(false);
  });
});

describe("mock tasks", () => {
  it("moves a task to done and advances its linked goal", () => {
    const goal = createGoal("user-sofia", {
      title: `Meta tarea ${stamp}`,
      target: 5,
      unit: "tareas",
    });
    const task = createTask("user-sofia", { title: `Tarea done ${stamp}`, goal_id: goal.id });

    updateTask(task.id, { status: "done" });
    expect(task.status).toBe("done");
    expect(goal.current).toBe(1);

    deleteTask(task.id);
    deleteGoal(goal.id);
  });
});

describe("mock teams", () => {
  it("creates a team, invites a new user and exposes member name and email", () => {
    const team = createTeam("user-sofia", { name: `Equipo unidad ${stamp}` });
    const email = `invitado-${stamp}@flowstate.app`;

    const member = inviteMember(team.id, { email, role: "member" });
    expect(member.role).toBe("member");
    expect(() => inviteMember(team.id, { email, role: "member" })).toThrow("already_member");

    const members = listTeamMembers(team.id);
    const invited = members.find((m) => m.user_id === member.user_id);
    expect(invited?.email).toBe(email);
    expect(invited?.name).toBe(email.split("@")[0]);
    expect(members.find((m) => m.role === "owner")?.email).toBe("sofia@flowstate.app");
  });
});
