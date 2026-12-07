"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { InvitationDecision } from "@/lib/api/client";
import { useNotifications } from "@/store/notifications";

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "short" });

export default function InboxPage() {
  const { notifications, unreadCount, loading, error, refresh, markRead, respond } = useNotifications();
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answering, setAnswering] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const visible = onlyUnread ? notifications.filter((item) => !item.read) : notifications;

  useEffect(() => { void refresh(); }, [refresh]);

  const mark = async (ids?: string[]) => {
    setSaving(true);
    setSaveError(null);
    try {
      await markRead(ids);
    } catch {
      setSaveError("No se pudo marcar como leída la notificación. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const answer = async (id: string, decision: InvitationDecision) => {
    setAnswering(id);
    setSaveError(null);
    setFeedback("");
    try {
      await respond(id, decision);
      setFeedback(decision === "accepted" ? "Invitación aceptada. Ya perteneces al equipo." : "Invitación rechazada.");
    } catch {
      setSaveError("No se pudo responder. Comprueba el estado de la invitación e intenta de nuevo.");
    } finally {
      setAnswering(null);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Buzón</h1>
          <p className="mt-1 text-sm text-overlay1">{unreadCount} sin leer</p>
        </div>
        <button type="button" disabled={saving || unreadCount === 0} onClick={() => void mark()}
          className="rounded-lg border border-mauve/40 px-3 py-2 text-sm text-mauve hover:bg-mauve/15 disabled:opacity-40">
          Marcar todas como leídas
        </button>
      </header>

      <div className="flex gap-2">
        <button type="button" aria-pressed={!onlyUnread} onClick={() => setOnlyUnread(false)}
          className="rounded-md px-3 py-1.5 text-sm text-overlay1 aria-pressed:bg-mauve/20 aria-pressed:text-mauve">
          Todas
        </button>
        <button type="button" aria-pressed={onlyUnread} onClick={() => setOnlyUnread(true)}
          className="rounded-md px-3 py-1.5 text-sm text-overlay1 aria-pressed:bg-mauve/20 aria-pressed:text-mauve">
          Sin leer
        </button>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red">
          {error}
          <button type="button" onClick={() => void refresh()} className="underline">Reintentar</button>
        </div>
      )}
      {feedback && <p role="status" className="text-sm text-foreground">{feedback}</p>}
      {saveError && <p role="alert" className="text-sm text-red">{saveError}</p>}
      {loading && <p role="status" className="text-sm text-overlay1">Cargando el buzón…</p>}
      {!loading && !error && visible.length === 0 && (
        <p className="glass-card rounded-xl p-6 text-sm text-overlay1">
          {onlyUnread ? "Estás al día. No hay notificaciones sin leer." : "Las novedades de tus equipos y tareas aparecerán aquí."}
        </p>
      )}

      <ul aria-label="Notificaciones" className="space-y-2">
        {visible.map((item) => (
          <li key={item.id} className={"glass-card rounded-xl border-l-2 p-4 " + (item.read ? "border-transparent" : "border-mauve")}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-foreground">{item.title}</p>
              <time dateTime={item.created_at} className="text-xs text-overlay1">
                {dateFormat.format(new Date(item.created_at))}
              </time>
            </div>
            <p className="mt-1 break-words text-sm text-overlay1">{item.body}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              {item.invitation?.status === "pending" ? (
                <>
                  <button type="button" disabled={answering !== null}
                    onClick={() => void answer(item.id, "accepted")}
                    className="rounded-md bg-mauve px-3 py-1.5 font-semibold text-crust disabled:opacity-40">
                    Aceptar invitación
                  </button>
                  <button type="button" disabled={answering !== null}
                    onClick={() => void answer(item.id, "rejected")}
                    className="rounded-md border border-border px-3 py-1.5 text-overlay1 hover:text-foreground disabled:opacity-40">
                    Rechazar invitación
                  </button>
                </>
              ) : (
                <>
                  {item.invitation?.status === "accepted" && <span className="text-overlay1">Aceptada</span>}
                  {item.invitation?.status === "rejected" && <span className="text-overlay1">Rechazada</span>}
                  {item.invitation?.status === "joined_by_code" && <span className="text-overlay1">Te uniste con código</span>}
                  {item.type === "invitation" && item.invitation?.status !== "rejected" && (
                    <Link href="/team" className="text-mauve hover:underline">Ver equipos</Link>
                  )}
                </>
              )}
              {item.type === "task" && <Link href="/today" className="text-mauve hover:underline">Ver tareas</Link>}
              {!item.read && (
                <button type="button" disabled={saving} onClick={() => void mark([item.id])}
                  className="text-overlay1 hover:text-foreground disabled:opacity-40">
                  Marcar como leída
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
