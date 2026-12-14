"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { track } from "@/lib/track";

/** Mobile-only booking button that appears after the hero and hides at the booking section. */
export default function StickyCta() {
  const t = useTranslations("home.sticky");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const booking = document.getElementById("boka");
      const nearBooking = booking ? booking.getBoundingClientRect().top < window.innerHeight : false;
      setShow(window.scrollY > 600 && !nearBooking);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`fixed inset-x-4 bottom-4 z-40 transition-all duration-300 md:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      <a
        href="#boka"
        onClick={() => track("cta_book_call", { location: "sticky_mobile" })}
        className="flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-4 font-dm font-semibold text-white shadow-glow-blue"
      >
        {t("cta")} <ArrowRight size={18} />
      </a>
    </div>
  );
}
