"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BookHeart,
  BookOpenCheck,
  CalendarDays,
  ChefHat,
  Feather,
  Home,
  Images,
  LogOut,
  MailOpen,
  Menu,
  MoreHorizontal,
  X,
} from "lucide-react";
import type { AuthUser } from "@/types/journal";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/memories", label: "Our Memories", icon: BookHeart },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/kitchen", label: "Our Kitchen", icon: ChefHat },
  { href: "/little-things", label: "Little Things", icon: Feather },
  { href: "/notebook", label: "Understand", mobileLabel: "Things I Need You To Understand", icon: BookOpenCheck },
  { href: "/letter", label: "A Letter For You", icon: MailOpen },
];

const MOBILE_PRIMARY = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/kitchen", label: "Kitchen", icon: ChefHat },
];

export function JournalShell({
  user,
  spaceTitle = "Our Little World",
  children,
}: {
  user: AuthUser;
  spaceTitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        {/* Desktop & Mobile Top Navigation */}
        <header className="sticky top-0 z-40 border-b border-border-soft bg-ivory/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <Link
              href="/"
              prefetch={false}
              className="group flex shrink-0 items-center gap-2.5 text-forest"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sage/60 bg-cream text-forest shadow-xs transition group-hover:bg-sage/20">
                <span className="font-serif-editorial text-lg font-semibold italic">
                  O
                </span>
              </span>
              <div className="whitespace-nowrap">
                <span className="block font-serif-editorial text-xl font-semibold leading-none tracking-tight text-forest">
                  {spaceTitle}
                </span>
                <span className="block text-[11px] tracking-wide text-olive">
                  Private space · {user.displayName}
                </span>
              </div>
            </Link>

            {/* Desktop Horizontal Nav */}
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-0.5 lg:flex"
            >
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className={cn(
                      "relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors xl:px-3 xl:text-sm",
                      active
                        ? "bg-forest text-cream"
                        : "text-charcoal/75 hover:bg-beige/70 hover:text-forest"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="hidden whitespace-nowrap items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3 py-1.5 text-xs font-medium text-charcoal/80 transition hover:border-sage hover:bg-beige/50 sm:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? "Leaving..." : "Lock Journal"}</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Open navigation menu"
                className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3 py-1.5 text-xs font-medium text-forest lg:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
                <span>Menu</span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile / Tablet Drawer Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-x-0 top-[57px] z-30 border-b border-border-soft bg-cream/95 px-4 py-4 shadow-lg backdrop-blur-md lg:hidden"
            >
              <nav className="mx-auto grid max-w-md grid-cols-1 gap-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition",
                        active
                          ? "bg-forest text-cream"
                          : "text-charcoal/85 hover:bg-beige/70"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{"mobileLabel" in item && item.mobileLabel ? item.mobileLabel : item.label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="mt-2 flex items-center gap-3 rounded-2xl border border-border-soft bg-ivory px-4 py-2.5 text-sm font-medium text-charcoal/80 hover:bg-beige"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{loggingOut ? "Locking..." : "Lock Journal"}</span>
                </button>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-14">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>

        {/* Subtle Footer */}
        <footer className="hidden border-t border-border-soft/80 bg-beige/40 py-6 text-center text-xs text-charcoal/60 lg:block">
          Our Little World · A private keepsake shared between two people
        </footer>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border-soft bg-cream/95 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-center">
            {MOBILE_PRIMARY.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition",
                    active ? "text-forest" : "text-charcoal/60"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-10 items-center justify-center rounded-full transition",
                      active ? "bg-sage/30 text-forest" : ""
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition",
                ["/memories", "/little-things", "/notebook", "/letter"].some((p) =>
                  pathname.startsWith(p)
                )
                  ? "text-forest"
                  : "text-charcoal/60"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-10 items-center justify-center rounded-full transition",
                  mobileMenuOpen ||
                    ["/memories", "/little-things", "/notebook", "/letter"].some((p) =>
                      pathname.startsWith(p)
                    )
                    ? "bg-sage/30 text-forest"
                    : ""
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
              </span>
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}
