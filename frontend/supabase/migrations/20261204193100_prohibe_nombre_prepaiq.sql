insert into public.usuarios_prohibidos (termino, tipo)
values ('prepaiq', 'contiene')
on conflict (termino) do nothing;
