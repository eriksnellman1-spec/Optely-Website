-- "Återkommer om det blir aktuellt" utan datum (AI-kategori later, inget remind_at):
-- ingen uppföljningsjakt efter Eriks svar. Konversationen blir vilande och får
-- en påminnelse om ett nytt kort mejl om ca 3 månader (Erik 13.12.2026).
create or replace function public.conversation_schedule(p_conv uuid, p_at timestamptz)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v public.conversations%rowtype;
  v_day date := (p_at at time zone 'Europe/Helsinki')::date;
  v_name text;
  v_phone text;
  v_contact uuid;
  v_am text := coalesce(public.ringpass_setting('am'), '09:00');
  v_rem date;
begin
  select * into v from public.conversations where id = p_conv;
  if not found then return; end if;

  update public.tasks set status = 'skipped', completed_at = now()
   where status = 'open' and conversation_step is not null
     and (company_id = v.company_id or partner_id = v.partner_id);

  if v.ai_category = 'later' and v.remind_at is null then
    if v.company_id is not null then
      select c.name, coalesce(v.contact_id, c.sequence_contact_id) into v_name, v_contact
        from public.companies c where c.id = v.company_id;
    else
      select pa.name into v_name from public.partners pa where pa.id = v.partner_id;
    end if;
    -- 90 dagar fram, flyttat till måndag om det blir helg.
    v_rem := v_day + 90;
    v_rem := v_rem + case extract(isodow from v_rem) when 6 then 2 when 7 then 1 else 0 end;
    update public.conversations
       set state = 'snoozed', remind_at = v_rem, updated_at = now()
     where id = p_conv;
    insert into public.tasks (type, title, description, priority, company_id, partner_id, contact_id, due_at, conversation_step)
    values ('follow_up', 'Vilande: nytt kort mejl till ' || v_name,
            'De skulle återkomma om det blev aktuellt. Tre månader har gått.', 3,
            v.company_id, v.partner_id, v_contact, public.helsinki_at(v_rem, '09:00'), 99);
    return;
  end if;

  if v.company_id is not null then
    select c.name, coalesce(nullif(trim(k.phone), ''), nullif(trim(c.phone), '')),
           coalesce(v.contact_id, c.sequence_contact_id)
      into v_name, v_phone, v_contact
      from public.companies c left join public.contacts k on k.id = coalesce(v.contact_id, c.sequence_contact_id)
     where c.id = v.company_id;
  else
    select pa.name, nullif(trim(pa.phone), '') into v_name, v_phone from public.partners pa where pa.id = v.partner_id;
  end if;

  insert into public.tasks (type, title, description, priority, company_id, partner_id, contact_id, due_at, conversation_step)
  values
    ('follow_up', 'Uppföljningsmejl: ' || v_name, 'Kort påminnelse om ditt senaste svar.', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 2, '09:00'), 1),
    ('follow_up', 'Mejl med något nytt: ' || v_name, 'Ett case, en idé eller en fråga, inte bara "hann du läsa?".', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 7, '09:00'), 3),
    ('follow_up', 'Sista mejlet: ' || v_name, 'Avsluta vänligt: hör av dig om det blir aktuellt.', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 14, '09:00'), 5),
    ('follow_up', 'Vilande: nytt kort mejl till ' || v_name, 'Tre månader sedan sista uppföljningen.', 3,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 104, '09:00'), 6);

  -- Samtalet dag 4–5. Samtalet dag 10 läggs när det här är klart (bara ett öppet samtal per bolag).
  if v_phone is not null then
    perform public.conversation_add_call(p_conv, 2, public.helsinki_at(public.next_channel_date('phone', v_day + 3), v_am),
                                         'Samtal: följ upp ditt svar till ' || v_name, null);
  end if;
end;
$$;
