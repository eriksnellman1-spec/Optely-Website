// Customer case studies. Text, customer name and quote are approved by the owner and
// the customer. Quotes are kept in the language they were given; other locales get a
// translation marked with `translated`.

import type { Locale } from "@/lib/servicePages";

export interface CaseStudyContent {
  slug: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  quote?: { text: string; author: string; translated?: boolean };
  sections: { title: string; text?: string; items?: string[] }[];
}

export interface CaseStudy {
  id: string;
  content: Record<Locale, CaseStudyContent>;
}

export const caseStudyLabels: Record<Locale, { label: string; readMore: string }> = {
  sv: { label: "Kundcase", readMore: "Läs kundcaset" },
  fi: { label: "Asiakastarina", readMore: "Lue asiakastarina" },
  en: { label: "Case study", readMore: "Read the case study" },
};

export const caseStudies: CaseStudy[] = [
  {
    id: "boat-dealer-margin",
    content: {
      sv: {
        slug: "kundcase-automatisk-lonsamhetskalkyl",
        metaTitle: "Kundcase OD Center: Automatisk lönsamhetskalkyl för begagnade båtar | Optely",
        metaDescription:
          "Hur Optely automatiserade lönsamhetskalkylen för OD Center i Bosund: en n8n-automation kopplar kassasystemet Tehden till ett kalkylark.",
        h1: "OD Center: automatisk lönsamhetskalkyl för begagnade båtar och maskiner",
        intro:
          "OD Center (Ocean Dealers Ab Oy) i Bosund säljer båtar, motorer och fyrhjulingar och har omkring 710 begagnade produkter i sortimentet. Optely byggde en automation som räknar ut vad varje begagnad produkt har kostat och vad den lämnar i bidrag.",
        quote: {
          text: "Optely byggde en automation som kopplar vår Tehden-kassa till ett kalkylark och räknar ut värdeuppräkningen på våra begagnade produkter automatiskt. Det sparar oss manuellt arbete.",
          author: "Bertil, OD Center",
        },
        sections: [
          {
            title: "Utmaningen",
            text: "När en begagnad båt eller maskin servas eller får nya delar inför försäljning ökar dess värde. Men det värdet fanns inte samlat någonstans. Att räkna ut vad varje produkt egentligen kostat – inköpspris, arbete och delar – var ett manuellt jobb.",
          },
          {
            title: "Lösningen",
            text: "Jag byggde en automation i n8n som kopplar kassasystemet Tehden till ett Google Sheets-ark. Automationen:",
            items: [
              "hämtar de begagnade produkterna och deras inköpspris",
              "hittar arbete och delar för varje produkt via ordernumret och räknar ut det tillagda värdet – arbetet räknas med ett internt timpris",
              "visar allt i kalkylarket i två vyer som uppdateras automatiskt",
              "räknar ut bidraget per produkt: försäljningspris minus inköpspris, arbete och delar",
            ],
          },
          {
            title: "Resultatet",
            text: "OD Center ser nu direkt vad varje begagnad produkt har kostat och vad den lämnar i bidrag – utan att räkna för hand.",
          },
        ],
      },
      fi: {
        slug: "asiakastarina-automaattinen-kannattavuuslaskelma",
        metaTitle: "Asiakastarina OD Center: Automaattinen kannattavuuslaskelma käytetyille veneille | Optely",
        metaDescription:
          "Näin Optely automatisoi OD Centerin kannattavuuslaskelman: n8n-automaatio yhdistää Tehden-kassajärjestelmän laskentataulukkoon.",
        h1: "OD Center: automaattinen kannattavuuslaskelma käytetyille veneille ja koneille",
        intro:
          "Bosundissa toimiva OD Center (Ocean Dealers Ab Oy) myy veneitä, moottoreita ja mönkijöitä, ja valikoimassa on noin 710 käytettyä tuotetta. Optely rakensi automaation, joka laskee, mitä kukin käytetty tuote on maksanut ja paljonko se jättää katetta.",
        quote: {
          text: "Optely rakensi automaation, joka yhdistää Tehden-kassamme laskentataulukkoon ja laskee käytettyjen tuotteidemme arvonnousun automaattisesti. Se säästää meiltä käsityötä.",
          author: "Bertil, OD Center",
          translated: true,
        },
        sections: [
          {
            title: "Haaste",
            text: "Kun käytetty vene tai kone huolletaan tai siihen vaihdetaan osia ennen myyntiä, sen arvo nousee. Tätä arvoa ei kuitenkaan ollut koottu mihinkään. Sen laskeminen, mitä kukin tuote todellisuudessa maksoi – ostohinta, työ ja osat – oli käsityötä.",
          },
          {
            title: "Ratkaisu",
            text: "Rakensin n8n-automaation, joka yhdistää Tehden-kassajärjestelmän Google Sheets -taulukkoon. Automaatio:",
            items: [
              "hakee käytetyt tuotteet ja niiden ostohinnat",
              "löytää kunkin tuotteen työt ja osat tilausnumeron perusteella ja laskee lisätyn arvon – työ lasketaan sisäisellä tuntihinnalla",
              "näyttää kaiken laskentataulukossa kahdessa näkymässä, jotka päivittyvät automaattisesti",
              "laskee tuotekohtaisen katteen: myyntihinta miinus ostohinta, työ ja osat",
            ],
          },
          {
            title: "Tulos",
            text: "OD Center näkee nyt suoraan, mitä kukin käytetty tuote on maksanut ja paljonko se jättää katetta – ilman käsin laskemista.",
          },
        ],
      },
      en: {
        slug: "case-study-automated-margin-calculation",
        metaTitle: "Case study OD Center: Automated margin calculation for used boats | Optely",
        metaDescription:
          "How Optely automated the margin calculation for OD Center in Bosund, Finland: an n8n automation connects the Tehden POS system to a spreadsheet.",
        h1: "OD Center: automated margin calculation for used boats and machines",
        intro:
          "OD Center (Ocean Dealers Ab Oy) in Bosund sells boats, engines and ATVs and has around 710 used products in stock. Optely built an automation that calculates what each used product has cost and the margin it leaves.",
        quote: {
          text: "Optely built an automation that connects our Tehden POS to a spreadsheet and automatically calculates the added value of our used products. It saves us manual work.",
          author: "Bertil, OD Center",
          translated: true,
        },
        sections: [
          {
            title: "The challenge",
            text: "When a used boat or machine is serviced or gets new parts before sale, its value increases. But that value wasn't collected anywhere. Working out what each product had really cost – purchase price, labour and parts – was manual work.",
          },
          {
            title: "The solution",
            text: "I built an n8n automation that connects the Tehden POS system to a Google Sheets spreadsheet. The automation:",
            items: [
              "fetches the used products and their purchase prices",
              "finds labour and parts for each product via the order number and calculates the added value – labour is counted at an internal hourly rate",
              "shows everything in the spreadsheet in two views that update automatically",
              "calculates the margin per product: sales price minus purchase price, labour and parts",
            ],
          },
          {
            title: "The result",
            text: "OD Center now sees straight away what each used product has cost and the margin it leaves – without calculating by hand.",
          },
        ],
      },
    },
  },
  {
    id: "timber-merchant-website",
    content: {
      sv: {
        slug: "kundcase-ny-hemsida-och-sociala-medier",
        metaTitle: "Kundcase Holmängs Trävaruhandel: Ny hemsida och sociala medier | Optely",
        metaDescription:
          "Hur Optely gav Holmängs Trävaruhandel en ny hemsida och startade företagets sociala medier. I dag syns Holmängs på Google och är aktivt på sociala medier.",
        h1: "Holmängs Trävaruhandel: ny hemsida och aktiva sociala medier",
        intro:
          "Holmängs Trävaruhandel hade en gammal och dålig hemsida. Optely byggde en ny hemsida och startade företagets sociala medier – i dag syns Holmängs på Google och är aktivt på sociala medier.",
        sections: [
          {
            title: "Utmaningen",
            text: "Holmängs hade en gammal hemsida som inte fungerade bra, och företaget var inte igång med sociala medier.",
          },
          {
            title: "Lösningen",
            text: "Optely byggde en ny hemsida åt Holmängs och startade företagets sociala medier, med ett nytt inlägg varje månad.",
          },
          {
            title: "Resultatet",
            text: "I dag syns Holmängs på Google och är aktivt på sociala medier.",
          },
        ],
      },
      fi: {
        slug: "asiakastarina-uusi-verkkosivusto-ja-some",
        metaTitle: "Asiakastarina Holmängs Trävaruhandel: Uusi verkkosivusto ja some | Optely",
        metaDescription:
          "Näin Optely teki Holmängs Trävaruhandelille uuden verkkosivuston ja käynnisti yrityksen sosiaalisen median. Nyt Holmängs näkyy Googlessa ja on aktiivinen somessa.",
        h1: "Holmängs Trävaruhandel: uusi verkkosivusto ja aktiivinen some",
        intro:
          "Holmängs Trävaruhandelilla oli vanha ja huono verkkosivusto. Optely rakensi uuden verkkosivuston ja käynnisti yrityksen sosiaalisen median – nyt Holmängs näkyy Googlessa ja on aktiivinen somessa.",
        sections: [
          {
            title: "Haaste",
            text: "Holmängsin verkkosivusto oli vanha eikä toiminut hyvin, eikä yritys ollut vielä aloittanut sosiaalisen median käyttöä.",
          },
          {
            title: "Ratkaisu",
            text: "Optely rakensi Holmängsille uuden verkkosivuston ja käynnisti yrityksen sosiaalisen median, jonne julkaistaan uusi päivitys kerran kuukaudessa.",
          },
          {
            title: "Tulos",
            text: "Nyt Holmängs näkyy Googlessa ja on aktiivinen sosiaalisessa mediassa.",
          },
        ],
      },
      en: {
        slug: "case-study-new-website-and-social-media",
        metaTitle: "Case study Holmängs Trävaruhandel: New website and social media | Optely",
        metaDescription:
          "How Optely gave Holmängs Trävaruhandel a new website and started the company's social media. Today Holmängs shows up on Google and is active on social media.",
        h1: "Holmängs Trävaruhandel: a new website and active social media",
        intro:
          "Holmängs Trävaruhandel had an old, poor website. Optely built a new website and started the company's social media – today Holmängs shows up on Google and is active on social media.",
        sections: [
          {
            title: "The challenge",
            text: "Holmängs had an old website that didn't work well, and the company hadn't got started with social media.",
          },
          {
            title: "The solution",
            text: "Optely built a new website for Holmängs and started the company's social media, with a new post every month.",
          },
          {
            title: "The result",
            text: "Today Holmängs shows up on Google and is active on social media.",
          },
        ],
      },
    },
  },
  {
    id: "metal-railing-templates",
    content: {
      sv: {
        slug: "kundcase-mallar-for-racken-och-trappor",
        metaTitle: "Kundcase: Parametriska mallar för räcken och trappor i Autodesk Fusion | Optely",
        metaDescription:
          "För ett metallföretag i Jakobstad bygger Optely mallar för räcken och trappor i Autodesk Fusion: ändra måtten och få ritning, DXF-fil och kaplista direkt.",
        h1: "Metallföretag i Jakobstad: mallar för räcken och trappor i Autodesk Fusion",
        intro:
          "För ett metallföretag i Jakobstad bygger jag mallar för räcken och trappor i Autodesk Fusion. Man ändrar måtten och får direkt en färdig ritning, DXF-fil och kaplista.",
        sections: [
          {
            title: "Lösningen",
            text: "Mallarna är parametriska. När måtten ändras får man direkt:",
            items: ["en färdig ritning", "en DXF-fil", "en kaplista"],
          },
          {
            title: "AI-assistenten i Fusion",
            text: "Måtten kan också ändras genom att skriva till AI-assistenten i Fusion.",
          },
          {
            title: "Läget",
            text: "Projektet pågår sedan november 2026.",
          },
        ],
      },
      fi: {
        slug: "asiakastarina-kaide-ja-porrasmallit",
        metaTitle: "Asiakastarina: Parametriset kaide- ja porrasmallit Autodesk Fusionissa | Optely",
        metaDescription:
          "Optely rakentaa pietarsaarelaiselle metalliyritykselle kaide- ja porrasmalleja Autodesk Fusioniin: muuta mitat ja saat piirustuksen, DXF-tiedoston ja katkaisulistan heti.",
        h1: "Metalliyritys Pietarsaaresta: kaide- ja porrasmallit Autodesk Fusionissa",
        intro:
          "Rakennan pietarsaarelaiselle metalliyritykselle kaide- ja porrasmalleja Autodesk Fusioniin. Kun mitat muutetaan, saat heti valmiin piirustuksen, DXF-tiedoston ja katkaisulistan.",
        sections: [
          {
            title: "Ratkaisu",
            text: "Mallit ovat parametrisia. Kun mitat muutetaan, saat heti:",
            items: ["valmiin piirustuksen", "DXF-tiedoston", "katkaisulistan"],
          },
          {
            title: "Fusionin AI-avustaja",
            text: "Mittoja voi muuttaa myös kirjoittamalla Fusionin AI-avustajalle.",
          },
          {
            title: "Tilanne",
            text: "Projekti on käynnissä marraskuusta 2026 lähtien.",
          },
        ],
      },
      en: {
        slug: "case-study-railing-and-stair-templates",
        metaTitle: "Case study: Parametric railing and stair templates in Autodesk Fusion | Optely",
        metaDescription:
          "For a metal company in Jakobstad, Optely builds railing and stair templates in Autodesk Fusion: change the measurements and get a drawing, DXF file and cut list right away.",
        h1: "Metal company in Jakobstad: railing and stair templates in Autodesk Fusion",
        intro:
          "For a metal company in Jakobstad I'm building templates for railings and stairs. You change the measurements and get a finished drawing, DXF file and cut list right away.",
        sections: [
          {
            title: "The solution",
            text: "The templates are parametric. When you change the measurements you get right away:",
            items: ["a finished drawing", "a DXF file", "a cut list"],
          },
          {
            title: "The AI assistant in Fusion",
            text: "The measurements can also be changed by typing to the AI assistant in Fusion.",
          },
          {
            title: "Status",
            text: "The project has been running since November 2026.",
          },
        ],
      },
    },
  },
  {
    id: "ai-ad-reporting",
    content: {
      sv: {
        slug: "kundcase-ai-driven-annonsrapport",
        metaTitle: "Kundcase: AI-driven annonsrapport för Google Ads och Meta Ads med n8n | Optely",
        metaDescription:
          "En helt automatisk månadsrapport för Google Ads och Meta Ads, byggd i n8n: data hämtas, analyseras med AI och ger rekommendationer på svenska.",
        h1: "AI-driven annonsrapport för Google Ads och Meta Ads",
        intro:
          "Jag byggde en helt automatisk månadsrapport för Google Ads och Meta Ads i n8n.",
        sections: [
          {
            title: "Lösningen",
            text: "Rapporten:",
            items: [
              "hämtar annonsdatan automatiskt",
              "analyserar den med AI",
              "ger rekommendationer på svenska",
              "jämför automatiskt med föregående månad",
              "kan exporteras som PDF",
            ],
          },
        ],
      },
      fi: {
        slug: "asiakastarina-tekoalypohjainen-mainosraportti",
        metaTitle: "Asiakastarina: Tekoälypohjainen mainosraportti Google Adsille ja Meta Adsille n8n:llä | Optely",
        metaDescription:
          "Täysin automaattinen kuukausiraportti Google Adsille ja Meta Adsille n8n:llä: data haetaan, analysoidaan tekoälyllä ja raportti antaa suosituksia.",
        h1: "Tekoälypohjainen mainosraportti Google Adsille ja Meta Adsille",
        intro:
          "Rakensin n8n:llä täysin automaattisen kuukausiraportin Google Adsille ja Meta Adsille.",
        sections: [
          {
            title: "Ratkaisu",
            text: "Raportti:",
            items: [
              "hakee mainosdatan automaattisesti",
              "analysoi sen tekoälyllä",
              "antaa suositukset ruotsiksi",
              "vertaa automaattisesti edelliseen kuukauteen",
              "voidaan viedä PDF-muodossa",
            ],
          },
        ],
      },
      en: {
        slug: "case-study-ai-ad-reporting",
        metaTitle: "Case study: AI-driven ad reporting for Google Ads and Meta Ads with n8n | Optely",
        metaDescription:
          "A fully automated monthly report for Google Ads and Meta Ads built in n8n: it fetches the data, analyzes it with AI and delivers recommendations.",
        h1: "AI-driven ad reporting for Google Ads and Meta Ads",
        intro:
          "I built a fully automated monthly report for Google Ads and Meta Ads in n8n.",
        sections: [
          {
            title: "The solution",
            text: "The report:",
            items: [
              "fetches the ad data automatically",
              "analyzes it with AI",
              "delivers recommendations in Swedish",
              "compares automatically against the previous month",
              "can be exported as a PDF",
            ],
          },
        ],
      },
    },
  },
  {
    id: "tyre-service-booking",
    content: {
      sv: {
        slug: "kundcase-automatiskt-bokningssystem-tyre-center",
        metaTitle: "Kundcase Tyre Center: Automatiskt bokningssystem med Make | Optely",
        metaDescription:
          "För däckservicen Tyre Center byggde Optely ett automationssystem i Make.com som sköter kundernas bokningar helt utan manuellt arbete.",
        h1: "Tyre Center: automatiskt bokningssystem med Make",
        intro:
          "För däckservicen Tyre Center byggde jag ett automationssystem i Make.com som sköter kundernas bokningar helt utan manuellt arbete.",
        sections: [
          {
            title: "Lösningen",
            text: "Bokningarna sköttes automatiskt i Make.com, utan att någon behövde föra in dem för hand. Projektet genomfördes i april 2026.",
          },
        ],
      },
      fi: {
        slug: "asiakastarina-automaattinen-ajanvaraus-tyre-center",
        metaTitle: "Asiakastarina Tyre Center: Automaattinen ajanvarausjärjestelmä Makella | Optely",
        metaDescription:
          "Optely rakensi rengasliike Tyre Centerille Make.com-automaation, joka hoitaa asiakkaiden ajanvaraukset täysin ilman käsityötä.",
        h1: "Tyre Center: automaattinen ajanvarausjärjestelmä Makella",
        intro:
          "Rakensin rengasliike Tyre Centerille Make.com-automaation, joka hoitaa asiakkaiden ajanvaraukset täysin ilman käsityötä.",
        sections: [
          {
            title: "Ratkaisu",
            text: "Ajanvaraukset hoituivat automaattisesti Make.comissa ilman, että kenenkään tarvitsi kirjata niitä käsin. Projekti toteutettiin huhtikuussa 2026.",
          },
        ],
      },
      en: {
        slug: "case-study-automated-booking-tyre-center",
        metaTitle: "Case study Tyre Center: Automated booking system with Make | Optely",
        metaDescription:
          "For the tire service Tyre Center, Optely built an automation system in Make.com that handles customer bookings completely without manual work.",
        h1: "Tyre Center: automated booking system with Make",
        intro:
          "I built an automation system in Make.com for a tire service (Tyre Center) that handles customer bookings completely without manual work.",
        sections: [
          {
            title: "The solution",
            text: "Bookings were handled automatically in Make.com, with no one entering them by hand. The project was carried out in April 2026.",
          },
        ],
      },
    },
  },
];

export function findCaseStudy(locale: Locale, slug: string) {
  return caseStudies.find((c) => c.content[locale].slug === slug);
}

export function findCaseStudyAnyLocale(slug: string) {
  return caseStudies.find((c) =>
    (Object.keys(c.content) as Locale[]).some((l) => c.content[l].slug === slug)
  );
}

export function caseStudyPath(locale: Locale, study: CaseStudy) {
  const prefix = locale === "sv" ? "" : `/${locale}`;
  return `${prefix}/${study.content[locale].slug}`;
}
