"use client";

import { useAuth } from "@/store/auth";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useNotifications } from "@/store/notifications";

export function TopBar() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();

  return (
    <header className="h-12 shrink-0 flex items-center gap-3 px-4 glass-panel border-b border-sidebar-border">
      <div className="flex items-center gap-2">
        <span className="dot dot-mauve" />
        <span className="text-sm font-mono font-semibold text-foreground tracking-tight">
          flow-state
        </span>
      </div>

      <div className="flex-1" />

      <div className="flex items-center gap-2">
        <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md border border-border bg-surface1/40 font-mono text-xs text-overlay1">
          <Icon name="search" size={12} />
          <span>Buscar</span>
          <span className="ml-2 px-1 py-0.5 rounded bg-surface2 text-overlay2">⌘K</span>
        </div>

        {user && (
          <Link
            href="/inbox"
            aria-label={unreadCount ? "Buzón, " + unreadCount + " sin leer" : "Buzón"}
            className="flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm text-overlay1 transition-colors hover:bg-surface1 hover:text-foreground"
          >
            <Bell size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Buzón</span>
            {unreadCount > 0 && (
              <span aria-hidden="true" className="rounded-full bg-mauve px-1.5 text-xs font-semibold text-crust">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
        )}
        <button
          onClick={() => {
            if (confirm("¿Cerrar sesión?")) logout();
          }}
          className="flex items-center gap-2 px-2.5 py-1 rounded-md text-sm text-overlay1 hover:text-foreground hover:bg-surface1 transition-colors duration-150"
        >
          <div className="w-6 h-6 rounded-full bg-mauve/20 border border-mauve/40 flex items-center justify-center font-mono text-xs font-medium text-mauve">
            {user?.name?.[0]?.toUpperCase() ?? "?"}
          </div>
          <span className="hidden md:inline font-mono text-xs">{user?.handle ?? user?.email ?? "user"}</span>
        </button>
      </div>
    </header>
  );
}