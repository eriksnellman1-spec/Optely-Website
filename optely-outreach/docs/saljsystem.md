# Optelys säljsystem (Optely + SBA)

> **Källa:** CONTEXT från Erik (2026-11-07). Den här filen är projektets sanning för *vad* som ska byggas.
> `CLAUDE.md` beskriver *hur*. Vid krock gäller CONTEXT. Beslut under bygget står längst ner.

## Syfte

En egen app för all kall outreach för två erbjudanden, **Optely** och **SBA**, med en gemensam databas,
ringlista och dashboard. Erik jobbar ensam och ringer själv. Allt ska vara kopplat och så automatiserat som
möjligt. Språk i appen: svenska.

## Erbjudanden

1. **Optely** – AI-automation av administration (listor/rapporter, offerter + uppföljning, kundkort).
   Målgrupp: svenskspråkiga företag i Österbotten, alla branscher utom bygg, tillverkning först.
2. **SBA** – färdigt system för fler bokade kunder åt hantverkare och installatörer (bygg, VVS, el, måleri, tak).
   Löfte: minst 3 extra bokade möten/offerttider/besök per månad, räknas när bokat. Färre än 3 = ingen avgift den
   månaden. Pris 490 €/mån fast, kunden betalar själv annonsbudgeten. Leveransen sker i GoHighLevel, inte i appen.

**Regel:** ett företag kan bara ha ett aktivt erbjudande. Bygg = SBA, övriga = Optely.
(I appen: `companies.offer`. Byte spärras när bolaget är i sekvens eller längre fram, utom vid Ny, Nej, Vilande
och Kontakta ej.)

## Stack

- Frontend: webbapp (fungerar även i mobilens webbläsare)
- Databas: Supabase
- Automatik: n8n
- Kall e-post: Smartlead (5 inkorgar: 3 på optely-team.com, 2 på getoptely.com, Hostinger). Hälften av volymen
  till respektive erbjudande.
- LinkedIn: DM görs manuellt, loggas i appen
- Samtal: nu `tel:`-länkar (ringer från Android-telefonen med appen öppen i mobilen). Senare Twilio Voice JS SDK
  i webbläsaren med Eriks verifierade mobilnummer som avsändare.

## Datamodell (Supabase)

| Tabell | Innehåll | I appen |
|---|---|---|
| companies | namn, kommun, postort, bransch, anställda, omsättning, telefon, VD, webb, erbjudande, status, källa, anteckning | `companies` (+ `offer`) |
| contacts | företag, namn, roll, telefon, e-post, linkedin | `contacts` |
| activities | företag, kontakt, kanal (samtal/e-post/linkedin/partner), typ, utfall, tidpunkt, varaktighet, erbjudande | vyn `activities` (samlar calls, emails, replies, sms_messages, linkedin_messages, partner_checkins, meetings) |
| deals | företag, erbjudande, steg, värde, nästa åtgärd, datum för nästa åtgärd | `deals` (steg synkas från status) |
| partners | typ (bokföring/IT/reklam-webb), namn, kontakt, status, svar, nästa åtgärd | `partners` |
| sba_clients | företag, bokningar denna månad (från GoHighLevel), garantin uppnådd, fakturera | `sba_clients` (bokningar manuellt tills GoHighLevel kopplas) |

Dessutom: `customers_optely` (projekt, fakturerad, driftsavtal), `linkedin_messages` (manuell loggning),
`weekly_reviews` (Lördagsanalysens "vad ska ändras"), vyn `offer_stats_weekly` (veckosiffror per erbjudande och kanal).

Underlag: CSV med 1 176 aktiva bolag (PRH + Profinder), ringlista med 189 bolag (2–15 anställda),
partnerlista med 109 byråer.

## Sidor

Växel högst upp: **Alla / Optely / SBA** – styr all data på alla sidor (sparas i URL `?offer=` och cookie).

1. **Översikt** (`/`) – kontaktade, svar, bokade möten, avtal per erbjudande sida vid sida. Bokade möten per 100
   kontaktade per erbjudande och kanal.
2. **Idag** (`/ringpass`) – dagens samtalslista: varma först (svarat/öppnat mejl flera gånger), sedan kalla.
   Etikett för erbjudande + rätt manus per rad. Dagens uppföljningar.
3. **Företag** (`/contacts`) – hela registret med filter, kontaktkort med all historik över kanaler, spärr för
   dubbla erbjudanden.
4. **Pipeline** (`/pipeline`) – Kontaktad → Svar → Möte bokat → Möte hållet → Offert → Kund. Filter per erbjudande.
5. **Kunder** (`/customers`) – Optely: projekt, faktura, eventuellt driftsavtal. SBA: bokningar mot garantin
   (3/mån), fakturera ja/nej.
6. **Manus och sekvenser** (`/scripts`) – flikarna Optely och SBA: samtalsmanus, invändningar, e-postsekvenser.
7. **Partner** (`/partners`) – endast Optely.

Under "Mer": Outreach (`/outreach`, mejl per status), Företagshjärnan (`/brain`), Inställningar (`/settings`).

## Ring-knappen

Ett klick: (1) startar samtalet via `tel:`-länk (senare Twilio), (2) loggar försöket med tid i activities,
(3) öppnar en ruta för utfall: inget svar / svar – nej / ring senare (datum) / möte bokat (tid) / fel person.
Utfallet uppdaterar status, deal och nästa åtgärd automatiskt.

> **Nuvarande läge (2026-11-13):** Ring-knappen är en `tel:`-länk utan timer. Försöket loggas när utfallet
> väljs i rutan för företaget. Fem stora utfall (Inget svar, Svar – nej, Ring senare, Möte bokat, Fel person,
> tangent 1–5) och tre under Mer (Skicka info, Nej inte nu, Ring ej, 6–8). Kortet visar nästa steg per utfall
> och ett eget fält för nästa åtgärd som sparas på affären.

## Automatik (n8n)

- Smartlead → Supabase: skickat, öppnat, svar och avregistrering loggas i activities
- Positivt svar eller flera öppningar → företaget läggs automatiskt i dagens samtalslista
- Flerkanalsuppföljning, upp till 5–7 kontakter per företag (e-post → samtal → LinkedIn → e-post …), nästa steg
  skapas automatiskt efter varje utfall
- Avregistrerade och "nej tack" spärras i alla kanaler
- GoHighLevel → sba_clients: antal bokningar per kund och månad
- Lördag: sammanställning av veckans statistik till sidan Lördagsanalys

## Regler

- Inga fasta datum, milstolpar eller stoppregler i appen. Bara mätning.
- Inga dokument, inga Meta-annonser.
- Håll det enkelt: bygg det som behövs för att ringa och mejla först, resten efter.

---

## Kvar från tidigare spec (gäller tills det byggs om)

Det här finns i appen sedan fas A–C och ändras inte förrän en egen omgång:

- **Statusar:** Ny → I sekvens → Svarat → Behovssamtal bokat → Behovssamtal klart → Lösning visad →
  Offert skickad → Kund, samt Vilande, Nej, Kontakta ej, Hos partner. Deal-stegen härleds från dessa.
- **Globala regler:** ett företag = en rad; dubbletter (e-postdomän, telefon, namn) stoppas och visas; svar i en
  kanal stoppar alla andra; Nej/Kontakta ej stoppar allt permanent; partnerägda bolag kontaktas inte kallt;
  kunder ligger utanför sekvenserna.
- **Samtalskanalen (Ringpasset):** 15 nya bolag per ringdag; 3 försök på ringdagar med växlande fm/em;
  SMS efter försök 1; sista mejl + Vilande 2 mån efter försök 3; utfallen Bokat, Ej svar, Ring senare,
  Fel person, Skicka info, Nej inte nu, Nej inget behov, Ring ej.

## Krockar mellan CONTEXT och tidigare spec

| # | Tidigare spec | CONTEXT (gäller) | Hur det hanteras nu |
|---|---|---|---|
| 1 | Ett erbjudande, målgrupp 2–15 anställda, bygg sist | Två erbjudanden: bygg/VVS/el/måleri/tak = SBA, övriga = Optely | `companies.offer`. Ringpassets "bygg sist" i kön finns kvar tills ringlogiken görs om. |
| 2 | 8 utfall, försöket loggas när utfallet väljs | Ring-knapp med 5 utfall, försöket loggas vid klick | Oförändrat i denna omgång (ringlogiken rörs inte). |
| 3 | Samtal: 3 försök, sedan Vilande 2 mån | Flerkanal 5–7 kontakter via n8n | Oförändrat tills n8n kopplas. |
| 4 | Dashboard "mot veckomål", lördag max 3 ändringar | Inga mål, bara mätning; lördag "vad ska ändras" | Översikt och Lördagsanalys visar bara siffror; fritext för ändringar. |
| 5 | Idag-lista på Hem (fas C) | Översikt på `/`, Idag = samtalslistan | Fas C:s delar ligger överst på Idag (`/ringpass`). |
| 6 | Partnertyper inkl. affärssystem | Bokföring, IT, reklam-webb | Befintlig typ "övrigt/affärssystem" finns kvar i databasen. |
| 7 | Google Kalender, SMS-tjänst (fas F) | Inte nämnt; Twilio för samtal senare; GoHighLevel för SBA | Inga integrationer nu; tabeller och fält finns för senare. |
| 8 | Offert/behovssamtal-flöde §7 med påminnelser | "Inga dokument" | Inga dokument skapas; deals har bara steg, värde och nästa åtgärd. |
| 9 | Idag: positiva svar först | Varma först (svarat/öppnat mejl flera gånger) | Öppningar kommer först med Smartlead/n8n; svar ligger redan först. |

## Beslut under bygget

| Datum | Fråga | Beslut |
|---|---|---|
| 2026-11-02 | Godkänns AI-meningen innan mejl skickas? | Ja i början (Gatekeeper). Helautomatik slås på med en inställning när tonen sitter. |
| 2026-11-02 | SMS och kalender innan fas F (SMS-tjänst/Google Kalender) | Köas och visas i appen med färdig text; skickas/läggs in för hand tills vidare. |
| 2026-11-02 | "Annan dag och tid" för nytt försök | Nästa ringdag enligt veckoplanen, växla förmiddag/eftermiddag. |
| 2026-11-02 | "Nej, inget behov" | Bara status Nej (inget fält för annan person). |
| 2026-11-02 | Dubblett hittas | Stoppa och visa matchen; "lägg till ändå" går att välja. |
| 2026-11-02 | Ingång till ringkön innan Smartlead (fas D) | Alla nya företag går direkt till ringkön. |
| 2026-11-02 | Nya företag per ringdag | 15 (ändras i `settings.ringpass.new_per_day`). Återuppringningar och svar räknas inte. |
| 2026-11-02 | "Fel person" | Nytt samtal direkt, samma dag, överst i kön. |
| 2026-11-02 | "Nej, inte nu" | Status Vilande till valt datum; samtalet ligger färdigt då. |
| 2026-11-02 | Bekräftelse vid "Bokat" | SMS om mobilnummer finns, annars mejl. |
| 2026-11-02 | "Skicka info" | Mallen öppnas i dialogen och skrivs/justeras för hand varje gång. |
| 2026-11-02 | Var ligger idag-listan? (fas C) | På Hem. Ringpasset finns kvar som läge för att ringa ("Starta ringpass"). |
| 2026-11-02 | Vad visar idag-listan? | Svar och partnertips, dagens/morgondagens möten, ringpass (antal + nästa), Att göra för hand, partner som behöver höras. |
| 2026-11-02 | Notiser vid svar och tips | Bara i appen: siffra vid Hem (obehandlade) + toast när något kommer in medan appen är öppen. |
| 2026-11-02 | Ordning i idag-listan | Efter typ: svar/tips → möten → ringpass → att göra → partner. |
| 2026-11-02 | Möten i idag-listan | Enkla knappar: Genomfört (→ Behovssamtal klart), Dök inte upp (→ nytt samtal först i kön). Resten i fas I. |
| 2026-11-02 | När ska en partner höras? | När senaste check-in är äldre än partnerns intervall (standard 30 dagar) eller aldrig skett. |
| 2026-11-07 | Fas C (PR #31, ej mergad) | Följer med i grund-PR:en. Idag-listans delar ligger överst på Idag (/ringpass); / blir Översikt. |
| 2026-11-07 | "Svar" i samtalskanalen | Någon svarade i telefon: alla utfall utom Ej svar och Röstmeddelande (även nej). E-post: inkomna svar. LinkedIn: inkommande meddelanden. |
| 2026-11-07 | Vilken kanal får ett bokat möte? | Kanalen som bokade det: bokat i samtal → samtal, annars kanalen för senaste utgående kontakt före bokningen. |
| 2026-11-07 | Vad är ett "avtal"? | Bolag vars affär nådde steget Kund den veckan (Optely och SBA). |
| 2026-11-13 | Utfall i Ringpasset | 5 stora (Inget svar, Svar – nej, Ring senare, Möte bokat, Fel person) + 3 under Mer (Skicka info, Nej inte nu, Ring ej). |
| 2026-11-13 | Ring-knappen | Bara `tel:`-länk; ingen timer och ingen loggning vid klick. Försöket loggas med utfallet. |
| 2026-11-13 | "Svar – nej" | Status Nej (befintligt utfall `no_need`); alla kanaler stoppas. |
| 2026-11-13 | Nästa steg i kortet | Visas per utfall; eget fält för nästa åtgärd + datum sparas på bolagets öppna affär (syns i Pipeline). |
| 2026-11-13 | Ringlistan | CSV-import i appen (Företag → Importera CSV) med kolumnval, gissning av PRH/Profinder-rubriker, dubblettkontroll och erbjudande utifrån bransch. Nya bolag får status Ny. |
| 2026-11-13 | Extra i passet | Redigera kontakt i kortet (`e`), dagens siffror (ringda/svar/bokade/kvar), hoppa över (`s`) och skjut upp till nästa ringdag (`u`). |
| 2026-11-13 | Testdata | Knappen "Töm testdata" tar bort bolag och partner med .test-adresser. Manus, mallar och inställningar behålls. |
| 2026-11-13 | Smartlead efter trialen | Erik betalar billigaste planen så att uppvärmningen av de 5 inkorgarna fortsätter. Ingen integration med appen än. |
| 2026-11-13 | Partnermejlen (109 byråer) | Skickas personligt från Eriks egen Gmail, ca 20 per dag. Svar och samtal loggas som check-in i appen. |
| 2026-11-13 | Partnerlistan in i appen | CSV-import (Partner → Importera CSV) med kolumnval, typ gissad ur typkolumn eller namn, dubblettkontroll (namn, e-postdomän, telefon, samma fil). |
| 2026-11-13 | Radera bolag och partner | På Företag och Partner: en i taget (papperskorg per rad), markera flera, eller Radera alla. Radera alla följer växeln och filtret och tar även bolag med historik. Allt kopplat raderas med. |
| 2026-11-13 | Bekräftelse vid radering | Ett klick vid färre än 10. Vid 10 eller fler, och alltid vid Radera alla, måste RADERA skrivas. |
| 2026-11-16 | Lägga till i pipeline för hand | Knappen "Lägg till i pipeline" på Pipeline. Ett fält för företaget: välj befintligt eller skapa nytt (dubblettkontroll). Fält: steg, kontaktperson, telefon, e-post, källa (Rekommendation, Nätverk, Partner, Inkommande, Egen kontakt, Annat). Källan sparas som anteckning på bolaget. Bolag med öppen affär eller Kontakta ej stoppas. |
| 2026-11-16 | Partnermejl loggas automatiskt | n8n läser Eriks Gmail (Skickat + Inkorg, var 10:e min) och skickar varje mejl till `/api/webhooks/n8n` (`gmail.message`). Mejl till/från en partners adress eller domän loggas i `partner_emails` och som check-in. Redan skickade mejl hämtas bakåt en gång. |
| 2026-11-16 | Svar från partner | Visas överst på Idag ("Svar från partner") tills Erik klickar Hanterad. |
| 2026-11-16 | Bara partnermejl hämtas | n8n frågar först appen (`GET /api/webhooks/n8n/gmail-query`) efter en Gmail-sökning byggd på partnerlistan (domän, eller hela adressen för gmail.com m.fl.) och hämtar bara de mejlen. Övrig post lämnas orörd. Nya partner kommer med automatiskt. |
| 2026-11-16 | Idag bara för samtal | Idag visar bara dagens siffror, kön och kontaktkortet. Svar och partnertips, svar från partner, möten, Att göra för hand och partner som behöver höras ligger överst på Översikt, följt av Partnermejl (veckosiffror + logg) och veckostatistiken. |
| 2026-11-16 | Gmail-synk med knapp | Ett n8n-flöde i stället för schema: knappen "Synka Gmail" på Översikt (Partnermejl) startar flödet, som hämtar partnermejl sedan dagen före det senast loggade. Ny env: `N8N_GMAIL_SYNC_URL`. (Svar synkas igen sedan 2026-11-18, se Partnersekvens.) |
| 2026-11-18 | Partnersekvens | Dag 0 första mejlet (från Gmail-synken) → dag 2 samtal om telefon finns, annars dag 3 kort påminnelse i tråden → dag 7 mejl med kundexempel → dag 14 sista mejlet → +3 mån ny kontakt. Mejlsteg klara när ett nytt skickat mejl synkas, samtal när de loggas. Helgsteg → måndag. Försenat visas gult. Inga färdiga texter – bara vad som ska göras. |
| 2026-11-18 | Svar stoppar partnersekvensen | Synka Gmail hämtar även svar (inkorg, partnerns adress eller domän). Svar efter senaste skickade → "Svar att hantera": Boka möte (blir aktiv partner med check-in var 30:e dag), Ring upp, Inte nu (vilande till datum, då ny kontakt) eller Nej (avslutad). Ersätter 30-dagarsregeln för partner som inte är aktiva. |
| 2026-11-18 | Hoppa över steg | Steget markeras klart utan kontakt; nästa steg räknas från i dag. Befintliga mejlade partner startar sekvensen från senaste skickade mejlet. |
| 2026-11-22 | Markera partnermejl för hand | Knappen "Mejl skickat" på mejlsteg gör steget klart direkt (check-in, kanal mejl, `manual`). Synkas samma mejl från Gmail inom 3 dagar räknas det inte igen. |
| 2026-11-23 | Uppföljningssamtal på Idag | Partnersekvensens samtalssteg och affärer vars nästa steg har kanal Samtal visas i rutan "Uppföljningssamtal" överst på Idag när dagen kommer, med etikett för källan (Partnersekvens / Pipeline · steg) och bakgrund. Utfall: Inget svar (nästa ringdag), Pratade – fortsätt (partner → nästa mejlsteg; affär → nytt nästa steg med kanal), Möte bokat, Inte nu (datum), Nej. Därefter tillbaka till sin kanal. Bolag i den kalla ringkön visas där i stället. |
| 2026-11-23 | Kanal på nästa steg | Affärens nästa steg har kanal (Samtal, Mejl, Möte) och redigeras på Pipeline-kortet. Befintliga steg som börjar med "Ring" fick Samtal. |
| 2026-12-02 | Översikt som dashboard | Översikt blir dashboarden. Överst "Behöver åtgärdas nu": svar att behandla, samtal i dag, försenade steg och möten i dag (klickbara). Under: statistik vecka för vecka per erbjudande och för partner (kontaktade → svar → bokade → kunder, möten per 100) och tabellen per kanal. Inga "positiva svar" separat. |
| 2026-12-02 | Svarssynk från inkorgen | Ja (ersätter "SKIT I DEN" 2026-11-22), men bara som signal att ett svar finns att behandla – texten behövs inte. Gmail nu, Smartlead i steg 2. |
| 2026-12-02 | Ny sekvens | Mejl dag 1 → samtal dag 3 → mejl dag 6 → samtal dag 9 + påminnelse om sms (utan text) → sista mejl dag 14 → ny kontakt +3 mån. Gäller partner nu (0015) och bolag i steg 2 med Smartlead. Partner utan telefon hoppar över samtalen. |
| 2026-12-02 | Försenat | Samtal blir aldrig försenade. Bara mejl- och mötessteg kan bli gula. Samtal fördelas på ringtider (nästa PR). |
| 2026-12-02 | Ringtider (nästa PR) | Veckoschema + enstaka tider, 5 min per samtal, alla samtalstyper med tydlig typetikett (sekvens och uppföljning först, sedan kalla). Ej hunna går tillbaka i kön i prioordning till nästa ringtid. Visas grupperat på Idag. Sparas i `settings.call_slots` (ingen migration). |
| 2026-12-03 | Idag på en skärm | Idag (`/ringpass`) visar bara dagens siffror (ringda, svarade, bokade) + veckans (kontaktade, bokade, kunder) och dagens program: ringtiderna med samtal, möten i dag och svar att behandla. Ingen scroll på datorn; på mobilen staplas allt. Själva ringpasset (kort, manus, utfall, uppföljningssamtal) ligger på `/ringpass/pass` och öppnas med "Starta ringpass" eller ett klick på ett samtal. |
| 2026-12-03 | Veckoplanen tas bort | Bara ringtiderna styr ringdagar. En ringdag är en dag med minst en ringtid (veckoschema minus strukna, plus enstaka). Då släpps nya bolag in och dit läggs nya försök ("nästa ringdag"). Inga ringtider ⇒ inga ringdagar, inget nytt släpps in (SQL 0017). Mejl går på vardagar. Topbaren visar dagens ringtider. Ersätter raden 2026-11-02 om veckoplanen. SQL 0016. |
| 2026-12-03 | Realtid och kall e-post | Gmail kollas varje minut av n8n. Appen uppdateras av sig själv (Supabase Realtime) när svar, mejl, möten eller samtal ändras. Smartlead → n8n → appen: skickat, svar, studs och avregistrering (inga öppningar). Bolagen laddas upp i Smartlead som CSV från Outreach och markeras I sekvens vid export; matchning på e-post, annars FO-nummer. Svar stoppar bolaget i alla kanaler och hamnar under Svar att behandla (bara signal, ingen text). Avregistrering = Kontakta ej. SQL 0018. |
| 2026-12-03 | Efter sista mejlet dag 14 | Inget svar efter sista mejlet: Vilande, göms från aktiva listor och kommer tillbaka efter ca 3 månader med ett nytt kort mejl. Nej tack: avslutad, kontaktas aldrig igen. "Hör av dig senare": påminnelse på datumet de nämnt. Byggs med bolagssekvensen i steg 2. |
| 2026-12-03 | Kall e-post till partner | Partnerkampanjen i Smartlead matchas på partnerns e-post (SQL 0019). Skickat och svar läggs i partner_emails som Gmail-mejlen: skickat för partnersekvensen framåt, svar hamnar under Svar att behandla. Avregistrering avslutar sekvensen. |
| 2026-12-03 | Partner kommer in först vid svar | Eriks val (kort): utskicken till byråerna sköts i Smartlead. Partnersekvensen och partnersamtalen i appen tas bort. Partner som inte svarat arkiveras (syns inte under Partner, finns kvar för matchning); ett svar i Smartlead eller Gmail ger status Svar och tar fram partnern. Svar i en kampanj vars namn börjar med "Partner" skapar partnern om den saknas. Importerade partner arkiveras direkt (SQL 0020). Svarsnotis: n8n mejlar erik@optely.eu och skickar push via ntfy. |
| 2026-12-03 | Samtal mellan Smartlead-mejlen (bolag) | När Smartlead skickat mejl 1 läggs ett samtal på första ringdagen från dag 3, efter mejl 2 på första ringdagen från dag 9 med en sms-text att skicka från telefonen (mall `sms-sekvens-dag-9`). Smartlead-kampanjen: mejl dag 1, 6 och 14. Eriks regel: hinner nästa mejl gå innan samtalet är ringt tas det gamla bort ur kön. Ej svar (Eriks val, kort): nytt försök nästa ringtid tills nästa mejl går, inga sms eller sista mejl från appen. Andra utfall (t.ex. Ring senare) gör samtalet till ett vanligt samtal som ligger kvar. Bolag utan telefon får inga samtal. Visas som "Sekvens" i ringtiderna. SQL 0021. |
| 2026-12-04 | Ringkort | Eriks val (kort: Båda): på Idag öppnar ett tryck på ett bolag i ringtiderna ett litet ringkort med namn, kontakt, Ring-knapp, kort bolagsinfo och manuset för erbjudandet (Optely/SBA). Ringpasset: listan med alla bolag först, ett tryck öppnar samma kort med manus inne i kortet och utfallsknapparna. På mobilen visas listan först och kortet har Till listan; efter loggat utfall går den tillbaka till listan. Manuspanelen som egen kolumn togs bort. |
| 2026-12-04 | Svar i telefon stoppar kall e-post | Eriks val: utfallen Möte bokat, Svar – nej, Nej inte nu, Ring ej och Skicka info på ett bolag som finns i den kalla e-posten ger påminnelsen "Pausa i Smartlead" (bolag + e-post) överst på Idag och i ringpasset tills Erik trycker Pausad. Automatisk paus via API gick inte: Smartlead Base saknar API (Eriks val: pausa för hand i stället för Pro 94 $/mån). companies.coldmail_exported_at sätts vid export. SQL 0022. |
| 2026-12-04 | Vilande-mejl efter kall e-post | Eriks val: bolag som inte svarat (fortfarande I sekvens) hamnar 3 månader efter sista kalla mejlet (steg 3) i listan "Vilande, dags att höra av sig" på Outreach. Erik laddar ner dem som CSV per erbjudande när det passar och laddar upp i en egen Smartlead-kampanj. CSV:n har halsning, amne_namn och manad (månaden för första kontakten). Nedladdade markeras (dormant_exported_at) och får inga nya samtal. Sms dag 9 per erbjudande (sms-sekvens-dag-9-optely, SQL 0023; sms-sekvens-dag-9-sba, SQL 0025, godkänd 2026-12-06). Kall e-post-CSV:n har nu också halsning och amne_namn. SQL 0024. |
| 2026-12-06 | Fliken Lördagsanalys borttagen | Eriks beslut: sidan /strategy och menyvalet tas bort. Veckosiffrorna finns kvar på Översikt. Tabellen weekly_reviews ligger kvar i databasen (ingen data raderad). |
| 2026-12-08 | Översikt med nyckeltal som går att agera på | Eriks val: Översikt först, sedan animeras resten av appen sida för sida. Under "Behöver åtgärdas nu" visas, för senaste 8 veckorna: KPI:er (möten/100 kontakter, svarsandel, möten per ringtimme, dagar till möte, vunnet + pipeline), automatiska slutsatser, tratt per kanal, möten/100 vecka för vecka, värmekarta för när du når folk i telefon, samtalsutfall per erbjudande, kall e-post per mejl (svar, studs, avreg.) och möten/100 per bransch. Andelar visas som "för lite data" under 20 kontakter. Allt animeras (motion, ren SVG). SQL 0026 (overview_metrics). |
| 2026-12-09 | Nytt SBA-sms dag 9 | SBA smalnat till VVS- och elfirmor: sms-sekvens-dag-9-sba ändrad till "fler bokade husägare i vår" (SQL 0027). 2026-12-11 ändrad igen till "fler kunder i kalendern i vår" (SQL 0029). |
| 2026-12-11 | Jag-form | Erik: Optely skrivs i jag-form på alla plattformar. Mallar, manus, invändningar och profiltexter ändrade från "vi" till "jag" där vi betydde Optely. Inkluderande "vi" ("hörs vi", "Ska vi ta 20 minuter") och kundens egna ord i invändningarna ligger kvar. SQL 0028. |
| 2026-12-13 | Uppföljning efter svar | Erik: appen ska visa när en kontakt svarat och han svarat tillbaka men de är tysta, och läsa svaren själv. Ersätter beslutet 2.12 om bara svarssignal: svarstexten sparas. AI (OpenAI i n8n) sorterar svaret: intresserad/fråga (Din tur, prio), senare (påminnelse på datumet, ingen sekvens), frånvaro (ingen konversation), fel person (rätt person visas), nej tack/avregistrering (avslutad). Statusar Din tur och Väntar på svar under Behöver åtgärdas nu. Efter Eriks svar: mejl dag 2, samtal dag 4–5, mejl med något nytt dag 7, samtal + sms dag 10 (mall sms-uppfoljning-svar), sista mejl dag 14, vilande och nytt mejl efter ca 3 mån. Nytt svar stoppar sekvensen. Eriks svar läses från Gmail (partner) och Smartlead-inkorgarna via IMAP (Eriks val), knappen "Jag har svarat" som reserv. SQL 0030. |
| 2026-12-13 | "Återkommer om det blir aktuellt" utan datum | Erik valde vilande: efter Eriks svar ingen uppföljningsjakt, konversationen pausas och en påminnelse om ett nytt kort mejl läggs om 90 dagar. Smartlead sparar inte svar från master inbox i Hostingers Skickat (SMTP-inkorgar) och skickar ingen webhook för dem, så IMAP-flödet ser bara svar som skickas från webbmejlet eller en mejlapp. SQL 0031. |
| 2026-12-13 | Partner "Inte nu" = 3 månader | Erik: partner som svarar "inte nu" ska följas upp automatiskt efter 3 månader. Knappen Inte nu frågar inte längre efter datum utan sätter vilande i 3 mån (helg flyttas till vardag), sedan dyker steget Ny kontakt med något nytt upp. Samtalsdialogen föreslår också 3 mån. Konversationen på Översikt pausas (Inte nu) eller stängs (Nej) samtidigt. |
| 2026-12-14 | Svarsagent | Erik: agenten läser svaret och skriver ett förslag i Eriks ton (kort, jag-form, "Hej igen {namn}!", inga tankstreck, "Mvh, Erik"). Bara vanliga svar får förslag (intresserad, senare, fel person, nej tack, avregistrering). Unika svar (frågor, villkor, övrigt) får inget förslag. Mötestider lämnas tomma som [tid 1]/[tid 2] och Erik fyller i dem; Skicka är spärrad tills dess. Erik skickar direkt från Din tur; mejlet går via n8n (Hostinger SMTP) från samma inkorg som kontakten svarade till, och uppföljningen startar som när han svarar själv. |
| 2026-12-16 | Ringsession | "Starta ringsession" öppnar ringpasset med ett kort i taget: Samtal X av N med förloppsrad, gul ruta "Viktigt om kunden" (anteckningar, egen nästa åtgärd, senaste kontakt), större fält "Hur gick det?", manus hopfällt. Utfallet sparar och nästa kort kommer upp. "Visa kön" växlar till listvyn. |
| 2026-12-16 | Ringsession med alla samtal | Erik: alla samtal ska med. Ordning: svar först, sedan partner- och affärsuppföljningar, sedan resten. Varje kort visar typ av samtal (t.ex. "Samtal efter kallt mejl 1", "Kalla listan · försök 2 av 3", "Partneruppföljning", "Affärsuppföljning") och "Senaste aktivitet" (samtal, mejl skickat, de svarade, du svarade). |
| 2026-12-13 | Ändra status manuellt | Erik: en felklickad status ska gå att ändra tillbaka. Statusen på Företag och på bolagskortet är en klickbar meny med alla statusar, och toasten har Ångra. Kontakta ej-flaggan följer statusen. Stoppade sekvenser startas inte om av sig själva. |
| 2026-12-13 | Ändra kundens belopp | Erik ska kunna ändra vad en kund betalat. Beloppet (€) på bolagets senaste affär går att skriva in på Kunder (Optely) och på bolagskortet och sparas när fältet lämnas. Pipelinens summor räknas på samma belopp. |

## Implementationsnoter

- `weekly_reviews` har en rad per vecka **och** erbjudande (null = alla), så att Optely och SBA kan få egna
  anteckningar. Unikt på (vecka, erbjudande).
- Värde på SBA-affärer sätts till 490 € (månadsavgift) som standard; Optely-affärer har inget standardvärde.
