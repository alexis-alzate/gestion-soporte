-- =============================================
-- PlayTech | SOPORTE — Schema Supabase
-- Ejecutar en: Supabase > SQL Editor
-- =============================================

-- AGENTES
create table if not exists agents (
  id uuid default gen_random_uuid() primary key,
  nombre text not null,
  correo text,
  codigo_acceso char(6) unique not null,
  created_at timestamptz default now()
);

-- TAREAS
create table if not exists tasks (
  id uuid default gen_random_uuid() primary key,
  nombre text not null,
  clientes text[] default '{}',
  agent_id uuid references agents(id) on delete set null,
  prioridad text default 'normal' check (prioridad in ('normal','alta','critica')),
  estado text default 'pendiente' check (estado in ('pendiente','en-proceso','bloqueada','finalizada')),
  fecha_limite date,
  created_at timestamptz default now()
);

-- HORARIOS
create table if not exists schedules (
  id uuid default gen_random_uuid() primary key,
  agent_id uuid references agents(id) on delete cascade not null,
  fecha date not null,
  hora_entrada time,
  hora_salida time,
  nota text,
  created_at timestamptz default now(),
  unique(agent_id, fecha)
);

-- =============================================
-- RLS (Row Level Security)
-- =============================================
alter table agents enable row level security;
alter table tasks enable row level security;
alter table schedules enable row level security;

-- Lectura pública (agentes entran con código, solo leen)
create policy "lectura_publica_agents" on agents for select using (true);
create policy "lectura_publica_tasks" on tasks for select using (true);
create policy "lectura_publica_schedules" on schedules for select using (true);

-- Escritura solo para usuarios autenticados (admin)
create policy "escritura_admin_agents" on agents for all using (auth.role() = 'authenticated');
create policy "escritura_admin_tasks" on tasks for all using (auth.role() = 'authenticated');
create policy "escritura_admin_schedules" on schedules for all using (auth.role() = 'authenticated');
