"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/client";
import { notificationService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import type { AppNotification } from "@/types";

const REFRESH_MS = 60_000;

interface NotificationsState {
  items: AppNotification[] | null; // null = loading
  unread: number;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (ids: number[]) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsState | null>(null);

/** Keeps one copy of the notifications, so the menu count and the page always agree. */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user && user.role !== "Administrator" ? user.user_id : null;
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setItems(await notificationService.list());
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "Notifications aren't available on this server yet."
          : errorText(err, "Couldn't load your notifications.")
      );
    }
  }, []);

  useEffect(() => {
    setItems(null);
    setError(null);
    if (userId === null) return;
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [userId, refresh]);

  const markRead = useCallback(
    async (ids: number[]) => {
      try {
        await Promise.all(ids.map((id) => notificationService.markRead(id)));
      } finally {
        await refresh();
      }
    },
    [refresh]
  );

  const value = useMemo(
    () => ({ items, unread: items?.filter((n) => !n.is_read).length ?? 0, error, refresh, markRead }),
    [items, error, refresh, markRead]
  );
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return ctx;
}
