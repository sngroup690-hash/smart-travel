-- Admin → Prospection emploi (19/11/2026, demande de Frank) : les entreprises qui publient en ce moment des offres d'emploi
-- (relevées par Smart Travel sur le FNE, Emploi.cm, Emploi.ci, Africarrières, Cameroon Desk, GoAfrica, les affiches),
-- avec les e-mails et téléphones écrits dans leurs annonces, pour les inviter à publier leurs offres directement sur Smart Travel.
-- La liste se met à jour toute seule à chaque collecte ; le suivi (statut, note) est gardé par entreprise.

create table if not exists public.tv_prospects_emploi (
  cle text primary key check (char_length(cle) between 2 and 200),
  statut text not null default 'a_contacter' check (statut in ('a_contacter', 'contacte', 'interesse', 'inscrit', 'refus')),
  note text not null default '' check (char_length(note) <= 600),
  contacte_le timestamptz,
  maj_le timestamptz not null default now()
);
alter table public.tv_prospects_emploi enable row level security;
revoke all on public.tv_prospects_emploi from anon, authenticated;

create or replace function public.tv_admin_prospects_emploi()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  liste jsonb;
begin
  perform public.tv_admin_exiger();
  with o as (
    select trim(regexp_replace(employeur, '\s*\([^)]*\)', '', 'g')) as ent, destination, titre, resume, url, image, source, cree_le
    from public.tv_offres
    where active and employeur <> '' and (date_limite is null or date_limite >= current_date)
      and source in ('fne-cameroun','emploi-cm','emploi-ci','africarrieres','cameroon-desks','goafrica','telegram-fne-bafia')
  ), e as (
    select ent, lower(ent) as cle, mode() within group (order by destination) as pays, count(*) as n,
      (array_agg(titre order by cree_le desc))[1:3] as postes, (array_agg(url order by cree_le desc))[1] as lien,
      (array_agg(image order by cree_le desc) filter (where image is not null))[1] as image,
      string_agg(distinct source, ',') as sources, max(cree_le) as derniere,
      (select coalesce(jsonb_agg(distinct lower(m[1])), '[]'::jsonb) from o o2, regexp_matches(o2.resume, '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') m where o2.ent = o.ent) as emails,
      (select coalesce(jsonb_agg(distinct regexp_replace(m[1], '[^0-9+]', '', 'g')), '[]'::jsonb) from o o2, regexp_matches(o2.resume, '((?:\+?237[\s.]?)?6(?:[\s.]?\d){8})', 'g') m where o2.ent = o.ent) as telephones
    from o group by ent
  )
  select coalesce(jsonb_agg(jsonb_build_object('cle', e.cle, 'entreprise', e.ent, 'pays', e.pays, 'offres', e.n, 'postes', to_jsonb(e.postes), 'lien', e.lien, 'image', e.image,
           'sources', e.sources, 'derniere', e.derniere, 'emails', e.emails, 'telephones', e.telephones,
           'statut', coalesce(p.statut, 'a_contacter'), 'note', coalesce(p.note, ''), 'contacteLe', p.contacte_le)
         order by (jsonb_array_length(e.emails) + jsonb_array_length(e.telephones) > 0) desc, e.n desc, e.ent), '[]'::jsonb)
    into liste
  from e left join public.tv_prospects_emploi p on p.cle = e.cle;
  return liste;
end;
$$;
revoke all on function public.tv_admin_prospects_emploi() from public, anon;
grant execute on function public.tv_admin_prospects_emploi() to authenticated;

create or replace function public.tv_admin_prospect_emploi_suivi(p_cle text, p_statut text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  insert into public.tv_prospects_emploi as t (cle, statut, note, contacte_le, maj_le)
  values (left(lower(p_cle), 200), p_statut, coalesce(left(p_note, 600), ''), case when p_statut = 'contacte' then now() end, now())
  on conflict (cle) do update set statut = excluded.statut, note = coalesce(left(p_note, 600), t.note),
    contacte_le = case when excluded.statut = 'contacte' and t.contacte_le is null then now() else t.contacte_le end, maj_le = now();
end;
$$;
revoke all on function public.tv_admin_prospect_emploi_suivi(text, text, text) from public, anon;
grant execute on function public.tv_admin_prospect_emploi_suivi(text, text, text) to authenticated;
