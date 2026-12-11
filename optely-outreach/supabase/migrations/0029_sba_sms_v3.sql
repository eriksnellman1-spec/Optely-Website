-- New SBA day-9 SMS text (Erik 11.12.2026), replaces the one from 0027.
update public.context_entries
   set content = $md$Hej! Erik från Optely här, försökte nå dig angående mejlet om fler kunder i kalendern i vår. Ring eller svara gärna här när det passar. Mvh Erik$md$
 where slug = 'sms-sekvens-dag-9-sba';
