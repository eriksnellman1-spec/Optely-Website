import type { Metadata } from "next";
import { headers } from "next/headers";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/input";
import { Kpi } from "@/components/ui/kpi";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Table, Td, Th } from "@/components/ui/table";
import { clearEvents, importJson, wipeAll } from "@/lib/actions/integrations";
import { formatDateTime, thisMonth } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Integrationer" };

export default async function IntegrationsPage() {
  const db = await createClient();
  const [{ data: events }, h] = await Promise.all([
    db.from("admin_events").select("*").order("created_at", { ascending: false }).limit(50),
    headers(),
  ]);
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3001";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = `${proto}://${host}`;
  const apiOn = (process.env.ADMIN_API_TOKEN ?? "").length >= 32;
  const stripeOn = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const stripeToMonth = process.env.STRIPE_ADD_TO_MONTH === "true";

  return (
    <div className="space-y-6">
      <PageHeader title="Integrationer" description="API för n8n, Stripe, import och export" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="API" value={apiOn ? "Aktivt" : "Avstängt"} sub={apiOn ? "nyckel inställd" : "sätt ADMIN_API_TOKEN i Vercel"} tone={apiOn ? "good" : null} />
        <Kpi label="Stripe" value={stripeOn ? "Kopplat" : "Ej kopplat"} sub={stripeOn ? (stripeToMonth ? "fakturor + månadsdata" : "fakturor") : "sätt STRIPE_WEBHOOK_SECRET"} tone={stripeOn ? "good" : null} />
        <Kpi label="Händelser" value={events?.length ?? 0} sub="senaste 50" />
      </div>

      <Section id="import" title="Importera från gamla PHP-panelen" description="Månader, fakturor, innehav, portföljhistorik och transaktioner. Går att köra flera gånger: befintliga poster skrivs över, inget dubbleras.">
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Logga in på bosneinvest.fi/optely-admin och öppna Integrationer.</li>
          <li>Klicka på Ladda ner JSON under Export.</li>
          <li>Välj filen här och klicka på Importera.</li>
        </ol>
        <form action={importJson} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="file">JSON-fil</Label>
            <Input id="file" name="file" type="file" accept="application/json,.json" className="h-auto py-1.5" />
          </div>
          <Button type="submit">Importera</Button>
        </form>
      </Section>

      <Section id="api" title="API för n8n, Make och skript" description={<>Skicka nyckeln i headern <code className="font-mono">Authorization: Bearer &lt;ADMIN_API_TOKEN&gt;</code>. Nyckeln läggs som miljövariabel i Vercel.</>}>
        {!apiOn && (
          <div className="mb-4 rounded-md border border-status-yellow/30 bg-status-yellow/10 px-3 py-2 text-sm text-status-yellow">
            API:t är avstängt. Skapa en slumpad nyckel på minst 32 tecken (t.ex. <code className="font-mono">openssl rand -hex 24</code>) och spara den som <code className="font-mono">ADMIN_API_TOKEN</code> i Vercel-projektet.
          </div>
        )}
        <p className="mb-3 text-sm">Adress: <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">{base}/api/v1</code></p>
        <div className="-mx-4 border-y border-border">
          <Table>
            <thead>
              <tr>
                <Th>Åtgärd</Th>
                <Th>Vad den gör</Th>
                <Th>Fält</Th>
              </tr>
            </thead>
            <tbody className="[&_td]:whitespace-normal [&_td]:py-2 [&_td]:align-top">
              <ApiRow a="GET ?action=metrics" d="Alla nyckeltal: ekonomi, fakturor och investeringar." f="month (valfri)" />
              <ApiRow a="GET ?action=months · invoices · holdings" d="Rådata som listor." f="–" />
              <ApiRow a="month.set" d="Sätter fält för en månad. Bara de fält du skickar ändras." f="month, revenue, mrr, one_off, costs, customers, leads, hours, note" />
              <ApiRow a="month.add" d="Lägger till på befintliga värden, t.ex. en ny kostnad eller ett nytt lead." f="samma som ovan" />
              <ApiRow a="invoice.upsert" d="Skapar eller uppdaterar en faktura (matchas på external_id, sedan number)." f="customer, amount, vat, number, external_id, issued, due, status, description" />
              <ApiRow a="invoice.status" d="Byter status, t.ex. till Betald." f="id / external_id / number, status, paid_at" />
              <ApiRow a="holding.value" d="Uppdaterar ett innehavs värde." f="name, value, create, type" />
              <ApiRow a="portfolio.log" d="Sparar månadens portföljvärde (standard: innehavens summa)." f="month, total" />
            </tbody>
          </Table>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-xs leading-relaxed">{`curl -H "Authorization: Bearer $OPTELY_TOKEN" "${base}/api/v1?action=metrics"

curl -X POST "${base}/api/v1" \\
  -H "Authorization: Bearer $OPTELY_TOKEN" -H "Content-Type: application/json" \\
  -d '{"action":"month.add","month":"${thisMonth()}","costs":29,"note":"Ny prenumeration"}'`}</pre>
      </Section>

      <Section id="stripe" title="Stripe" description="Fakturor från Stripe läggs in och uppdateras automatiskt.">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>
            I Stripe: Developers → Webhooks → Add endpoint med adressen{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-foreground">{base}/api/stripe/webhook</code>
          </li>
          <li>Välj händelserna invoice.finalized, invoice.sent, invoice.paid och invoice.voided.</li>
          <li>Kopiera Signing secret (whsec_…) till <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> i Vercel.</li>
          <li>Vill du att betalningar även läggs på månadens omsättning? Sätt <code className="font-mono">STRIPE_ADD_TO_MONTH</code> till <code className="font-mono">true</code>.</li>
        </ol>
      </Section>

      <Section id="export" title="Export" description="All data i adminen som en JSON-fil, t.ex. som säkerhetskopia.">
        <Button asChild variant="outline">
          <a href="/api/export">Ladda ner JSON</a>
        </Button>
      </Section>

      <Section
        id="logg"
        title="Händelselogg"
        description="Det senaste som kommit in via API, Stripe och import."
        flush
        actions={
          events && events.length > 0 ? (
            <form action={clearEvents}>
              <ConfirmButton size="sm" variant="outline" message="Töm händelseloggen?">Töm logg</ConfirmButton>
            </form>
          ) : null
        }
      >
        {!events || events.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Inga händelser ännu. När n8n, Stripe eller en import skickar data syns det här.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Tid</Th>
                <Th>Källa</Th>
                <Th>Händelse</Th>
                <Th>Detaljer</Th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <Td className="font-mono text-xs">{formatDateTime(e.created_at)}</Td>
                  <Td>
                    <Badge variant={e.ok ? "green" : "red"}>{e.source}</Badge>
                  </Td>
                  <Td className="font-mono text-xs">{e.type}</Td>
                  <Td className={`max-w-[420px] truncate ${e.ok ? "" : "text-status-red"}`}>{e.summary}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Section>

      <Section title="Radera all data" description="Tömmer alla admin-tabeller. Går inte att ångra – ladda ner en export först.">
        <form action={wipeAll} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Skriv RADERA</Label>
            <Input id="confirm" name="confirm" autoComplete="off" className="w-40" />
          </div>
          <ConfirmButton variant="destructive" message="Radera ALL data i adminen?">Radera allt</ConfirmButton>
        </form>
      </Section>
    </div>
  );
}

function ApiRow({ a, d, f }: { a: string; d: string; f: string }) {
  return (
    <tr>
      <Td className="font-mono text-xs">{a}</Td>
      <Td>{d}</Td>
      <Td className="font-mono text-xs text-muted-foreground">{f}</Td>
    </tr>
  );
}
