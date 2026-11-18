-- Frank (18/11/2026) : ajouter le BTS aux diplômes du questionnaire (étape « Votre profil »).
-- 1. La colonne tv_profils.diplome accepte « BTS » ; 2. la fiche du Smart CRM écrit « BTS » (et non « doctorat »).
do $$
declare
  c text;
  d text;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.tv_profils'::regclass and con.contype = 'c' and pg_get_constraintdef(con.oid) ilike '%diplome%'
  loop
    execute format('alter table public.tv_profils drop constraint %I', c);
  end loop;
  alter table public.tv_profils add constraint tv_profils_diplome_check
    check (diplome in ('AUCUN', 'BEPC', 'BAC', 'CERTIFICAT_PRO', 'BTS', 'LICENCE', 'MASTER', 'DOCTORAT'));

  select pg_get_functiondef('public.tv_crm_fiche(uuid)'::regprocedure) into d;
  if position('''BTS''' in d) = 0 then
    d := replace(d, 'when ''CERTIFICAT_PRO'' then ''certificat professionnel''',
                    'when ''CERTIFICAT_PRO'' then ''certificat professionnel'' when ''BTS'' then ''BTS''');
    execute d;
  end if;
end;
$$;
