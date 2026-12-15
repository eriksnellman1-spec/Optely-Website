import Hero from "@/components/home/Hero";
import Ledger from "@/components/home/Ledger";
import Testimonials from "@/components/home/Testimonials";
import Solutions from "@/components/home/Solutions";
import ProcessSteps from "@/components/home/ProcessSteps";
import AboutErik from "@/components/home/AboutErik";
import FAQ, { FAQ_COUNT } from "@/components/home/FAQ";
import FinalCTA from "@/components/home/FinalCTA";
import StickyCta from "@/components/shared/StickyCta";
import { getTranslations } from "next-intl/server";

// The hero is the live analysis: the visitor sees their own work automated before anything else.
// Then proof (before/after, customer words), what I build, how it goes, who I am, questions, booking.
export default async function HomePage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const t = await getTranslations({ locale, namespace: "faq" });
  // Same questions as the visible FAQ section, so search engines can show them as rich results
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => i + 1).map((n) => ({
      "@type": "Question",
      name: t(`q${n}`),
      acceptedAnswer: { "@type": "Answer", text: t(`a${n}`) },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <Hero />
      <Ledger />
      <Testimonials />
      <Solutions />
      <ProcessSteps />
      <AboutErik />
      <FAQ />
      <FinalCTA />
      <StickyCta />
    </>
  );
}
