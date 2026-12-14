"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Menu, X, ArrowRight } from "lucide-react";
import LanguageSwitcher from "@/components/shared/LanguageSwitcher";
import { track } from "@/lib/track";

export default function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const prefix = locale === "sv" ? "" : `/${locale}`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: `${prefix}/services`, label: t("services") },
    { href: `${prefix}/cases`, label: t("cases") },
    { href: `${prefix}/process`, label: t("process") },
    { href: `${prefix}/about`, label: t("about") },
    { href: `${prefix}/contact`, label: t("contact") },
  ];
  // The booking calendar lives at the bottom of the home page
  const bookHref = `${prefix || ""}/#boka`;

  return (
    <header
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        scrolled || mobileOpen ? "border-b border-border bg-bg/85 backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href={prefix || "/"} className="flex items-center gap-2.5" aria-label="Optely">
          <Image src="/logo.webp" alt="" width={36} height={36} className="rounded-lg" priority />
          <span className="font-display text-xl font-semibold tracking-tight text-ink">Optely</span>
        </Link>

        <ul className="hidden items-center gap-8 lg:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="font-dm text-[15px] text-muted transition-colors hover:text-ink">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          <a
            href={bookHref}
            onClick={() => track("cta_book_call", { location: "nav" })}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-dm text-sm font-semibold text-white transition hover:bg-accent"
          >
            {t("cta")} <ArrowRight size={15} />
          </a>
        </div>

        <div className="flex items-center gap-3 lg:hidden">
          <LanguageSwitcher />
          <button className="text-ink" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Meny" aria-expanded={mobileOpen}>
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-border bg-bg px-6 pb-8 pt-4 lg:hidden">
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="block border-b border-border py-4 font-display text-xl font-medium text-ink"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <a
            href={bookHref}
            onClick={() => {
              track("cta_book_call", { location: "nav_mobile" });
              setMobileOpen(false);
            }}
            className="mt-6 flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-4 font-dm font-semibold text-white"
          >
            {t("cta")} <ArrowRight size={16} />
          </a>
        </div>
      )}
    </header>
  );
}
