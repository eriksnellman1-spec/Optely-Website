import Hero from "@/components/home/Hero";
import TrustBar from "@/components/home/TrustBar";
import Stats from "@/components/home/Stats";
import Problem from "@/components/home/Problem";
import Solutions from "@/components/home/Solutions";
import CaseHighlights from "@/components/home/CaseHighlights";
import Testimonials from "@/components/home/Testimonials";
import SavingsCalculator from "@/components/home/SavingsCalculator";
import ProcessSteps from "@/components/home/ProcessSteps";
import AboutErik from "@/components/home/AboutErik";
import FAQ, { FAQ_COUNT } from "@/components/home/FAQ";
import FinalCTA from "@/components/home/FinalCTA";
import StickyCta from "@/components/shared/StickyCta";
import { getTranslations } from "next-intl/server";

// Order follows the buyer's questions: what is this, can I trust it, is it my problem,
// what do I get, does it work, what is it worth, how does it go, who are you, what if, book.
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
      <TrustBar />
      <Stats />
      <Problem />
      <Solutions />
      <CaseHighlights />
      <Testimonials />
      <SavingsCalculator />
      <ProcessSteps />
      <AboutErik />
      <FAQ />
      <FinalCTA />
      <StickyCta />
    </>
  );
}
