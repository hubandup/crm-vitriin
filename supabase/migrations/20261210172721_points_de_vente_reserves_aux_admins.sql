-- CRM Vitriin · les points de vente d'un réseau ne se modifient que par un administrateur.
-- Les membres continuent de modifier le reste de la fiche, et de saisir les points de vente à la création d'un réseau.
-- La règle vise les sessions de l'application (rôle « authenticated ») : l'éditeur SQL et une future
-- synchronisation depuis l'application Vitriin ne sont pas bloqués.

create function app.guard_network_pos() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.pos_signed is distinct from old.pos_signed or new.pos_potential is distinct from old.pos_potential)
     and current_user = 'authenticated'
     and not (select app.is_admin()) then
    raise exception 'points_de_vente_reserves_aux_administrateurs' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function app.guard_network_pos() from public, anon, authenticated;

create trigger networks_guard_pos before update on public.networks
  for each row execute function app.guard_network_pos();
