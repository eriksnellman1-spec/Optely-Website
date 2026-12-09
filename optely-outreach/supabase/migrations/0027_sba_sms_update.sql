-- SBA narrowed to plumbing (VVS) and electrical firms (Erik 9.12.2026):
-- new day-9 SMS text for the SBA sequence.
insert into public.context_entries (kind, slug, title, content, sort_order, offer) values
  ('template', 'sms-sekvens-dag-9-sba', 'SMS: efter samtalet dag 9 (SBA, kall e-post)',
$md$Hej! Erik från Optely här, försökte nå dig angående mejlet om fler bokade husägare i vår. Ring eller svara gärna här när det passar. Mvh Erik$md$, 305, 'sba')
on conflict (slug) do update set content = excluded.content, title = excluded.title;
