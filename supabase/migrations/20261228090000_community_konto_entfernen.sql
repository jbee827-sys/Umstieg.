-- Clerk meldet ein geloeschtes Konto (/api/clerk/ereignis). Das Profil geht
-- weg, Beitraege und Hinweise bleiben ohne Namen stehen (autor_id wird leer).
-- Nur das Backend mit dem Dienstschluessel.
create function public.konto_entfernen(p_konto text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.profil where id = p_konto;
  return found;
end $$;
revoke all on function public.konto_entfernen(text) from public, anon, authenticated, service_role;
grant execute on function public.konto_entfernen(text) to service_role;
