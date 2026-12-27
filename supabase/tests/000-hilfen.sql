-- Hilfen fuer alle Tests. Laeuft zuerst und bleibt bestehen; nie im
-- Testprojekt ausfuehren (nur lokal und im CI).
set search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
create schema if not exists test;

-- Stellt die Uhr fuer diese Transaktion.
create or replace function test.um(p timestamptz) returns void language sql as
$$ select set_config('umstieg.jetzt', p::text, true) $$;
create or replace function test.weiter(p interval) returns void language sql as
$$ select set_config('umstieg.jetzt', (intern.jetzt() + p)::text, true) $$;

-- Legt ein Konto an, das so alt ist wie angegeben.
create or replace function test.konto(p_id text, p_alter interval default '10 days', p_rolle text default 'mitglied')
returns void language sql as $$
  insert into intern.profil (id, benutzername, rolle, erstellt_am, regeln_akzeptiert_am)
  values (p_id, 'Nutzer ' || p_id, p_rolle, intern.jetzt() - p_alter, intern.jetzt() - p_alter)
$$;

-- Fuehrt einen Aufruf als dieses Konto aus (null = Gast) und gibt das Ergebnis
-- oder „FEHLER <code>“ zurueck - ueber dieselbe Rolle wie die Schnittstelle.
create or replace function test.als(p_konto text, p_sql text, p_email text default null, p_rolle text default null)
returns text language plpgsql as $$
declare r text;
begin
  begin
    perform set_config('request.jwt.claims', case when p_konto is null then '' else jsonb_strip_nulls(jsonb_build_object(
      'sub', p_konto, 'role', 'authenticated', 'email', p_email, 'email_verified', case when p_email is not null then true end))::text end, true);
    perform set_config('role', coalesce(p_rolle, case when p_konto is null then 'anon' else 'authenticated' end), true);
    execute p_sql into r;
    perform set_config('role', 'postgres', true);
    perform set_config('request.jwt.claims', '', true);
    return r;
  exception when others then
    return 'FEHLER ' || case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
end $$;

-- pg_prove erwartet in jeder Datei einen Plan.
select plan(1);
select pass('Hilfen angelegt');
select * from finish();
