"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { client } from "@/lib/api/client";
import type { InvitationDecision, Notification } from "@/lib/api/client";
import { useAuth } from "@/store/auth";

type NotificationState = {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (ids?: string[]) => Promise<void>;
  respond: (id: string, decision: InvitationDecision) => Promise<void>;
};

const NotificationContext = createContext<NotificationState | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const userId = useAuth((state) => state.user?.id);
  return <NotificationSession key={userId ?? ""} userId={userId}>{children}</NotificationSession>;
}

function NotificationSession({ userId, children }: { userId?: string; children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const version = ++requestVersion.current;
    try {
      const fresh = await client.listNotifications(userId);
      if (version !== requestVersion.current) return;
      setNotifications(fresh);
      setError(null);
    } catch {
      if (version === requestVersion.current) setError("No se pudo cargar el buzón.");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [userId]);

  const markRead = async (ids?: string[]) => {
    if (!userId || ids?.length === 0) return;
    const targetIds = ids ?? notifications.filter((item) => !item.read).map((item) => item.id);
    if (targetIds.length === 0) return;
    await client.markNotificationsRead(targetIds, userId);
    await refresh();
  };

  const respond = async (id: string, decision: InvitationDecision) => {
    if (!userId) return;
    try {
      await client.respondInvitation(id, userId, decision);
    } finally {
      await refresh();
    }
  };

  useEffect(() => {
    if (!userId) return;
    const check = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const handleChange = () => void refresh();
    handleChange();
    const timer = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("flowstate:notifications-changed", handleChange);
    return () => {
      requestVersion.current++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("flowstate:notifications-changed", handleChange);
    };
  }, [refresh, userId]);

  const unreadCount = notifications.filter((item) => !item.read).length;
  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, loading, error, refresh, markRead, respond }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("NotificationProvider is missing");
  return context;
}
