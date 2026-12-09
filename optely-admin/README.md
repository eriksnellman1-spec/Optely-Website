# Optely Admin

Optelys ekonomi, fakturor och investeringar. Ersätter PHP-panelen på bosneinvest.fi/optely-admin.

- Next.js (App Router) + TypeScript + Tailwind v4, samma stil och komponenter som `optely-outreach/`.
- Supabase: samma projekt som Optely O.R. Tabellerna har prefixet `admin_` – schemat i
  `supabase/migrations/0001_admin_init.sql`. Inloggning med samma Supabase-användare.
- Eget Vercel-projekt med Root Directory `optely-admin`.

## Sidor

| Sida | Innehåll |
| --- | --- |
| Ekonomi (`/`) | Månadsdata, nyckeltal, grafer, kumulativ omsättning och resultat |
| Fakturor | Lista, status, förfallna, nästa fakturanummer (ÅÅÅÅ-NNN) |
| Investeringar | Innehav, transaktioner, avkastning mot nettoinsättningar, IRR, historik |
| Integrationer | Import från PHP-panelen, API för n8n, Stripe-webhook, export, händelselogg |

Beräkningarna i `lib/metrics.ts` är portade 1:1 från `app/metrics.php` och testas med `npm test`.

## Kom igång

```bash
cp .env.example .env.local   # fyll i Supabase-värdena
npm install
npm run dev                  # http://localhost:3001
```
