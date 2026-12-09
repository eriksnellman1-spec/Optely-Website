"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { signOut } from "@/lib/actions/auth";
import { NAV_ITEMS, isActive } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** App shell: sidebar on desktop, a tab row on mobile. */
export function AdminShell({ email, children }: { email: string | null; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[216px] shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex h-12 items-center gap-2 px-3">
          <LogoMark className="size-5 shrink-0" />
          <span className="truncate text-sm font-semibold tracking-tight">Optely Admin</span>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2 pt-1" aria-label="Huvudmeny">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  active && "bg-accent text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-2">
          {email && <div className="truncate px-2 pb-1.5 text-xs text-subtle">{email}</div>}
          <form action={signOut}>
            <button
              type="submit"
              className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LogOut className="size-4" />
              Logga ut
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur md:hidden">
          <div className="flex h-11 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <LogoMark className="size-4" />
              <span className="text-sm font-semibold">Optely Admin</span>
            </div>
            <form action={signOut}>
              <button type="submit" aria-label="Logga ut" className="text-muted-foreground">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-2 pb-2" aria-label="Huvudmeny">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1 text-sm text-muted-foreground",
                    active && "bg-accent text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
