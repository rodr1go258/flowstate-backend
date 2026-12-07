import type { ApiClient } from "./types";
import * as api from "../mock/api";
import { saveDb } from "../mock/data";

/**
 * Ejecuta una operación del mock y persiste el estado en localStorage,
 * para que notas, equipos y usuarios sobrevivan a las recargas.
 */
function run<T>(fn: () => T): Promise<T> {
  try {
    const result = fn();
    saveDb();
    return Promise.resolve(result);
  } catch (error) {
    return Promise.reject(error);
  }
}

export const mockClient: ApiClient = {
  findUserByEmail: api.findUserByEmail,

  login: (b) => run(() => api.login(b)),
  register: (b) => run(() => api.register(b)),
  googleAuth: (b) => run(() => api.googleAuth(b)),
  verifyEmail: (b) => run(() => api.verifyEmail(b)),
  updateProfile: (u, b) => run(() => api.updateProfile(u, b)),
  getMe: (u) => run(() => api.getMe(u)),
  logout: () => run(() => api.mockLogout()),
  refresh: (t) => run(() => api.mockRefresh(t)),
  getUser: (id) => run(() => api.getUser(id)),
  getTeamJoinCode: (teamId, userId) => run(() => {
    if (api.getTeam(teamId)?.owner_id !== userId) throw new Error("forbidden");
    return { token: [teamId, Date.now() + 86_400_000, "demo"].join(".") };
  }),
  joinTeam: (teamId, userId, token) => run(() => {
    const [target, expires, signature, extra] = token.split(".");
    if (target !== teamId || !(Number(expires) > Date.now()) || signature !== "demo" || extra !== undefined) {
      throw new Error("invalid_team_code");
    }
    return api.joinTeam(teamId, userId, token);
  }),
  addExplicitLink: (n, t) => run(() => api.addExplicitLink(n, t)),

  listNotes: (u, o) => run(() => api.listNotes(u, o)),
  getNote: (id) => run(() => api.getNote(id)),
  createNote: (u, b) => run(() => api.createNote(u, b)),
  updateNote: (id, b) => run(() => api.updateNote(id, b)),
  deleteNote: (id) => run(() => api.deleteNote(id)),
  getNoteLinks: (id) => run(() => api.getNoteLinks(id)),
  getBacklinks: (t) => run(() => api.getBacklinks(t)),
  shareNoteToTeam: (n, t) => run(() => api.shareNoteToTeam(n, t)),

  listGoals: (u) => run(() => api.listGoals(u)),
  getGoal: (id) => run(() => api.getGoal(id)),
  createGoal: (u, b) => run(() => api.createGoal(u, b)),
  updateGoal: (id, b) => run(() => api.updateGoal(id, b)),
  deleteGoal: (id) => run(() => api.deleteGoal(id)),
  addProgress: (g, a) => run(() => api.addProgress(g, a)),

  listTasks: (u, o) => run(() => api.listTasks(u, o)),
  createTask: (u, b) => run(() => api.createTask(u, b)),
  updateTask: (id, b) => run(() => api.updateTask(id, b)),
  deleteTask: (id) => run(() => api.deleteTask(id)),

  listTeams: (u) => run(() => api.listTeams(u)),
  getTeam: (id) => run(() => api.getTeam(id)),
  createTeam: (u, b) => run(() => api.createTeam(u, b)),
  listTeamMembers: (t) => run(() => api.listTeamMembers(t)),
  inviteMember: (t, b) => run(() => api.inviteMember(t, b)),

  getGraph: (u, t) => run(() => api.getGraph(u, t)),

  respondInvitation: (id, userId, decision) => run(() => api.respondInvitation(id, userId, decision)),
  listNotifications: (u) => run(() => api.listNotifications(u)),
  markNotificationsRead: (ids, userId) => run(() => api.markNotificationsRead(ids, userId)),

  getActivityDates: () => run(() => api.getActivityDates()),
  computeStreak: () => run(() => api.computeStreak()),
  getWeekActivity: () => run(() => api.getWeekActivity()),
  getActivityStats: (u) => run(() => api.getActivityStats(u)),
};
