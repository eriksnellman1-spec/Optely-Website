-- Erik 11.12.2026: Optely is written in first person singular ("jag", not "vi")
-- on every platform. Rewrites the templates, scripts and profile texts where
-- "vi" meant Optely. Inclusive "vi" (e.g. "hörs vi", "Ska vi ta 20 minuter")
-- is kept.
update public.context_entries set content = replace(content, 'Vi hjälper småföretag', 'Jag hjälper småföretag')
  where slug in ('sms-ej-svar', 'manus-kallt-samtal');
update public.context_entries set content = replace(content, 'vi hjälper småföretag', 'jag hjälper småföretag')
  where slug = 'mejl-sista';
update public.context_entries set content = replace(content, 'kort om vad vi gör: vi hjälper', 'kort om vad jag gör: jag hjälper')
  where slug = 'mejl-skicka-info';
update public.context_entries set content = replace(content, 'Vi hjälper företag', 'Jag hjälper företag')
  where slug = 'optely-sekvens-mejl-1';
update public.context_entries set content = replace(content, 'Vi sätter upp', 'Jag sätter upp')
  where slug = 'sba-manus-kallt-samtal';
update public.context_entries set content = replace(content, 'Vi säljer tid tillbaka', 'Jag säljer tid tillbaka')
  where slug = 'optely-profil';
update public.context_entries set content = replace(content, 'vi hjälper med det som görs', 'jag hjälper med det som görs')
  where slug in ('case-hagnas-tyre-center', 'ny-post-mw0pu7e2');
update public.context_entries set content = replace(content, 'vi jobbar ofta tillsammans', 'jag jobbar ofta tillsammans')
  where slug = 'invandning-har-redan-nagon';
update public.context_entries set content = replace(content, 'Skillnaden är att vi räknar', 'Skillnaden är att jag räknar')
  where slug = 'sba-invandning-provat-annonser';
