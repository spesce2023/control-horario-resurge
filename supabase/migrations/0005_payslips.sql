-- Recibos de sueldo: el dueño sube un PDF por empleado y mes; cada empleado
-- solo ve (y descarga) los suyos.

create table public.payslips (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  year smallint not null check (year between 2000 and 2100),
  month smallint not null check (month between 1 and 12),
  -- Ruta del PDF dentro del bucket privado "payslips".
  file_path text not null,
  original_filename text not null,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Un recibo por empleado y mes. Para reemplazarlo hay que eliminar el anterior.
  unique (employee_id, year, month)
);

create index payslips_period on public.payslips (year desc, month desc);

alter table public.payslips enable row level security;

-- Solo lectura desde el cliente (igual que el resto de las tablas): el
-- dueño ve todos, cada empleado únicamente los suyos. Las escrituras van por
-- el servidor con la service role key.
create policy payslips_select on public.payslips
  for select using (employee_id = auth.uid() or public.is_owner());

-- Bucket privado para los PDFs. No se agregan políticas sobre storage.objects:
-- nadie puede leer ni escribir directo desde el cliente; los archivos se
-- sirven desde el servidor (que valida quién los pide) con la service role key.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payslips', 'payslips', false, 4194304, array['application/pdf'])
on conflict (id) do nothing;
