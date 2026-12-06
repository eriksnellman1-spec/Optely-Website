-- =============================================================================
-- 0025 – Eriks godkända SBA-sms dag 9 (beslut 2026-12-06, huvudkopia mallar/sba-mallar.md).
--   coldmail_followup_after_sent (0024) väljer redan sms-sekvens-dag-9-<erbjudande> först.
-- Idempotent – säker att köra igen.
-- =============================================================================
insert into public.context_entries (kind, slug, title, content, sort_order, offer) values
  ('template', 'sms-sekvens-dag-9-sba', 'SMS: efter samtalet dag 9 (SBA, kall e-post)',
$md$Hej! Erik från Optely här, försökte nå dig angående mejlet om fler bokade kunder. Ring eller svara gärna här när det passar. Mvh Erik$md$, 305, 'sba')
on conflict (slug) do update set content = excluded.content, title = excluded.title;
