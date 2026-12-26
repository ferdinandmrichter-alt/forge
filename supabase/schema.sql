-- Forge: Datenbank und Schutzregeln für Supabase.
-- Einmal komplett im SQL Editor ausführen. Kann gefahrlos noch einmal laufen.

-- 1) Einträge: Trainings, eigene Übungen, Einheiten und Einstellungen. Eine Zeile je Eintrag.
create table if not exists public.eintraege (
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id       text not null check (char_length(id) <= 80),
  art      text not null check (art in ('uebung','training','einheit','einst')),
  daten    jsonb check (octet_length(daten::text) < 100000),
  weg      boolean not null default false,
  stand    bigint not null,               -- Zeitpunkt der Änderung auf dem Gerät, in Millisekunden
  primary key (user_id, id)
);
alter table public.eintraege enable row level security;
drop policy if exists "eigene eintraege" on public.eintraege;
create policy "eigene eintraege" on public.eintraege for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.eintraege from anon, authenticated;
grant select, insert, update, delete on public.eintraege to authenticated;

-- Ältere Stände (z. B. von einem Handy, das lange offline war) überschreiben nie neuere.
create or replace function public.nur_neuere() returns trigger language plpgsql set search_path = '' as $$
begin if new.stand < old.stand then return null; end if; return new; end; $$;
drop trigger if exists nur_neuere on public.eintraege;
create trigger nur_neuere before update on public.eintraege for each row execute function public.nur_neuere();

-- 2) Betreiber: darf Einladungen erzeugen
create table if not exists public.betreiber (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.betreiber enable row level security;
revoke all on public.betreiber from anon, authenticated;
create or replace function public.ist_betreiber() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.betreiber where user_id = (select auth.uid())); $$;
revoke all on function public.ist_betreiber() from public, anon;
grant execute on function public.ist_betreiber() to authenticated;

-- 3) Einladungen: 8 Zeichen, einmal nutzbar, 7 Tage gültig
create table if not exists public.einladungen (
  code          text primary key check (code ~ '^[A-Z2-9]{8}$'),
  erstellt_von  uuid references auth.users(id) on delete cascade,
  erstellt_am   timestamptz not null default now(),
  gueltig_bis   timestamptz not null default now() + interval '7 days',
  notiz         text check (char_length(notiz) <= 40),
  fuer_betreiber boolean not null default false,
  benutzt_am    timestamptz,
  widerrufen_am timestamptz
);
alter table public.einladungen enable row level security;
drop policy if exists "eigene einladungen lesen" on public.einladungen;
create policy "eigene einladungen lesen" on public.einladungen for select to authenticated
  using ((select auth.uid()) = erstellt_von and (select public.ist_betreiber()));
revoke all on public.einladungen from anon, authenticated;
grant select on public.einladungen to authenticated;

create or replace function public.zufallscode() returns text language plpgsql volatile security definer set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text := ''; b int;
begin
  while char_length(c) < 8 loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 248 then c := c || substr(abc, b % 31 + 1, 1); end if;   -- 248 = 8*31: jedes Zeichen gleich wahrscheinlich
  end loop;
  return c;
end; $$;
revoke all on function public.zufallscode() from public, anon, authenticated;

create or replace function public.einladung_erzeugen(p_notiz text default null) returns public.einladungen
language plpgsql volatile security definer set search_path = '' as $$
declare r public.einladungen;
begin
  if not public.ist_betreiber() then raise exception 'Nur der Betreiber' using errcode = '42501'; end if;
  if (select count(*) from public.einladungen where erstellt_von = auth.uid() and benutzt_am is null and widerrufen_am is null and gueltig_bis > now()) >= 20 then
    raise exception 'Zu viele offene Einladungen'; end if;
  insert into public.einladungen (code, erstellt_von, notiz) values (public.zufallscode(), auth.uid(), nullif(left(trim(coalesce(p_notiz,'')),40),'')) returning * into r;
  return r;
end; $$;
revoke all on function public.einladung_erzeugen(text) from public, anon;
grant execute on function public.einladung_erzeugen(text) to authenticated;

create or replace function public.einladung_widerrufen(p_code text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.ist_betreiber() then raise exception 'Nur der Betreiber' using errcode = '42501'; end if;
  update public.einladungen set widerrufen_am = now() where code = p_code and erstellt_von = auth.uid() and benutzt_am is null;
end; $$;
revoke all on function public.einladung_widerrufen(text) from public, anon;
grant execute on function public.einladung_widerrufen(text) to authenticated;

-- 4) Türsteher: kein neues Konto ohne gültigen Code, auch nicht bei direkten API-Aufrufen
create or replace function public.einladung_pruefen() returns trigger language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  c := upper(regexp_replace(coalesce(new.raw_user_meta_data->>'einladung',''), '[^A-Za-z0-9]', '', 'g'));
  update public.einladungen set benutzt_am = now() where code = c and benutzt_am is null and widerrufen_am is null and gueltig_bis > now();
  if not found then raise exception 'FORGE_EINLADUNG_UNGUELTIG'; end if;
  return new;
end; $$;
create or replace function public.einladung_abschliessen() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.einladungen where fuer_betreiber and code = upper(regexp_replace(coalesce(new.raw_user_meta_data->>'einladung',''), '[^A-Za-z0-9]', '', 'g'))) then
    insert into public.betreiber (user_id) values (new.id) on conflict do nothing; end if;
  return new;
end; $$;
revoke all on function public.einladung_pruefen(), public.einladung_abschliessen() from public, anon, authenticated;
drop trigger if exists forge_einladung_pruefen on auth.users;
create trigger forge_einladung_pruefen before insert on auth.users for each row execute function public.einladung_pruefen();
drop trigger if exists forge_einladung_abschliessen on auth.users;
create trigger forge_einladung_abschliessen after insert on auth.users for each row execute function public.einladung_abschliessen();

-- 5) Eigenes Konto samt Daten löschen
create or replace function public.konto_loeschen() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nicht angemeldet'; end if;
  delete from auth.users where id = auth.uid();
end; $$;
revoke all on function public.konto_loeschen() from public, anon;
grant execute on function public.konto_loeschen() to authenticated;

-- 6) Startcode für den Betreiber (nur wenn es noch keinen gibt). Er erscheint unten als Ergebnis.
insert into public.einladungen (code, notiz, fuer_betreiber)
  select public.zufallscode(), 'Betreiber', true where not exists (select 1 from public.betreiber)
    and not exists (select 1 from public.einladungen where fuer_betreiber and benutzt_am is null and gueltig_bis > now());
select code as startcode, gueltig_bis from public.einladungen where fuer_betreiber and benutzt_am is null;
