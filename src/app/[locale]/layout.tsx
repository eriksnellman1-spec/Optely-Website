import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { display, serif, dmSans, jetbrainsMono } from "@/lib/fonts";
import Navbar from "@/components/navigation/Navbar";
import Footer from "@/components/shared/Footer";
import ChatWidget from "@/components/ChatWidget";
import PageViewTracker from "@/components/shared/PageViewTracker";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL, OG_IMAGE, localeNames, buildCanonical, buildAlternates } from "@/lib/seo";
import "../globals.css";

const locales = ["sv", "fi", "en"];

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = t("title");
  const description = t("description");
  const canonical = buildCanonical(locale);
  const alternates = buildAlternates(locale);

  return {
    title: {
      default: title,
      template: `%s | Optely`,
    },
    description,
    metadataBase: new URL(SITE_URL),
    icons: {
      icon: "/favicon.png",
      apple: "/favicon.png",
    },
    alternates,
    openGraph: {
      type: "website",
      locale: localeNames[locale] ?? "sv_SE",
      alternateLocale: Object.values(localeNames).filter(
        (l) => l !== localeNames[locale]
      ),
      url: canonical,
      siteName: "Optely",
      title,
      description,
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: "Optely — AI-konsult & AI-automation",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
  };
}

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Optely",
  description:
    "AI consulting and automation company in Jakobstad (Pietarsaari), Ostrobothnia, Finland. We help businesses across Finland work smarter with AI — automation, chatbots and AI customer service, advice and custom AI solutions.",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.webp`,
  image: OG_IMAGE,
  telephone: "+358449718103",
  email: "erik@optely.eu",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Jakobstad",
    addressRegion: "Pohjanmaa",
    addressCountry: "FI",
  },
  areaServed: { "@type": "Country", name: "Finland" },
  founder: [
    { "@type": "Person", name: "Erik Snellman" },
  ],
  sameAs: [
    "https://www.instagram.com/optelyai/",
    "https://www.facebook.com/profile.php?id=61584709153263",
    "https://www.linkedin.com/company/145356229/",
  ],
};

export default async function LocaleLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  if (!locales.includes(locale)) notFound();

  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${display.variable} ${serif.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
      </head>
      <body className="bg-bg text-ink antialiased">
        <NextIntlClientProvider messages={messages}>
          <PageViewTracker />
          <Navbar />
          <main>{children}</main>
          <Footer />
          {/* Shown once the API keys are set up in Vercel (docs/chatbot-setup.md) */}
          {process.env.NEXT_PUBLIC_CHATBOT_ENABLED === "true" && <ChatWidget />}
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
