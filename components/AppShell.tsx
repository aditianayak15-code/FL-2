"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon, type IconName } from "./icons";

const PAGES: Array<{ href: string; label: string; short: string; icon: IconName }> = [
  { href: "/", label: "Home", short: "Home", icon: "grid" },
  { href: "/capture", label: "Voice capture", short: "Voice", icon: "mic" },
  { href: "/workspace", label: "Review the message", short: "Review", icon: "doc" },
  { href: "/plan", label: "Plan and quote", short: "Plan", icon: "plan" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const index = Math.max(
    0,
    PAGES.findIndex((page) => page.href === pathname),
  );
  const prev = PAGES[(index - 1 + PAGES.length) % PAGES.length];
  const next = PAGES[(index + 1) % PAGES.length];

  /* Arrow keys move between pages, except while typing. */
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      if (event.key === "ArrowLeft") router.push(prev.href);
      if (event.key === "ArrowRight") router.push(next.href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next.href, prev.href, router]);

  return (
    <div className="app">
      <aside className="rail" aria-label="Pages">
        <Link className="rail__mark" href="/" aria-label="Alignify home">
          A
        </Link>
        <nav className="rail__group">
          {PAGES.map((page) => {
            const on = page.href === pathname;
            return (
              <Link
                key={page.href}
                href={page.href}
                className={on ? "rail__link rail__link--on" : "rail__link"}
                aria-current={on ? "page" : undefined}
                title={page.label}
              >
                <Icon name={page.icon} />
                <span className="rail__label">{page.short}</span>
              </Link>
            );
          })}
        </nav>
        <div className="rail__spacer" />
        <span className="rail__dot" title="Server ready" aria-label="Server ready" />
      </aside>

      <div className="shell">
        <header className="topbar">
          <Link className="brand" href="/">
            <span className="brand__word">Alignify</span>
            <span className="brand__tag">Clarity workspace</span>
          </Link>
          <nav className="site-nav" aria-label="Main">
            <Link href="/capture">Voice</Link>
            <Link href="/workspace">Review</Link>
            <Link href="/plan">Plan</Link>
            <Link className="site-nav__cta" href="/workspace">
              Start <span aria-hidden="true">→</span>
            </Link>
          </nav>
        </header>

        <div key={pathname} className="page-enter">
          {children}
        </div>

        <footer className="site-foot">
          <div className="site-foot__inner">
            <p className="site-foot__brand">Alignify</p>
            <p className="site-foot__tag">Settle it before you build it.</p>
            <p className="site-foot__note">Clear agreements. Considered work.</p>
          </div>
        </footer>
      </div>

      <div className="pager pager--left">
        <Link className="pager__btn" href={prev.href} aria-label={`Previous page: ${prev.label}`}>
          <Icon name="left" />
          <span className="pager__tip">{prev.short}</span>
        </Link>
      </div>
      <div className="pager pager--right">
        <Link className="pager__btn" href={next.href} aria-label={`Next page: ${next.label}`}>
          <Icon name="right" />
          <span className="pager__tip">{next.short}</span>
        </Link>
      </div>
    </div>
  );
}
