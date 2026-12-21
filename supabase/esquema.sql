-- =====================================================================
-- Esquema de la app de juntadas.
-- Se corre UNA sola vez en el SQL Editor de Supabase (ver README).
-- Todas las fechas y horas son timestamptz (se guardan en UTC).
-- =====================================================================

create type rol_usuario    as enum ('admin', 'normal');
create type tipo_evento    as enum ('casa', 'cena', 'especial', 'salida');
create type estado_evento  as enum ('programado', 'en_curso', 'pinchado', 'cancelado');
create type respuesta_rsvp as enum ('voy', 'no_voy', 'tal_vez');
-- De dónde salió un horario de llegada o salida:
--   qr        escaneó el QR
--   boton     el organizador tocó "Llegué" en el Modo QR
--   manual    lo cargó a mano el creador o un admin
--   retro     carga retroactiva de una juntada pasada
--   anfitrion el anfitrión "llega" a la hora citada (está en su casa)
--   pinche    salida automática al pinchar la juntada
create type origen_horario as enum ('qr', 'boton', 'manual', 'retro', 'anfitrion', 'pinche');

-- ---------------------------------------------------------------------
-- Cada grupo de amigos, con su código para entrar y su configuración
create table grupos (
  id                   uuid primary key default gen_random_uuid(),
  codigo               text not null,              -- se escribe para entrar, ej: TS
  nombre               text not null,
  tolerancia_min       int not null default 10,
  umbral_salida_min    int not null default 15,
  horas_aviso_pinche   int not null default 8,
  horas_ultimo_momento int not null default 6,
  puntos               jsonb,                      -- puntos de la tabla si el grupo los cambió (si no, los de fábrica)
  conteo_desde         timestamptz,                -- si se reinició el conteo de estadísticas, desde cuándo
  creado_at            timestamptz not null default now(),
  constraint codigo_formato check (codigo ~ '^[A-Z0-9]{2,12}$')
);
create unique index grupos_codigo_idx on grupos (codigo);

-- ---------------------------------------------------------------------
create table users (
  id                uuid primary key default gen_random_uuid(),
  grupo_id          uuid not null references grupos(id) on delete cascade,
  nombre            text not null,
  apodo             text,
  color             text not null default '#1F3FA6',
  emoji             text,
  telefono          text,            -- formato wa.me: 549 + característica + número
  cumple            date,
  pin_hash          text not null,
  rol               rol_usuario not null default 'normal',
  activo            boolean not null default true,
  pendiente         boolean not null default false,  -- pidió entrar y espera que un admin lo apruebe
  cuenta_id         uuid not null default gen_random_uuid(),  -- la misma persona en varios grupos comparte cuenta_id
  intentos_fallidos int not null default 0,
  bloqueado_hasta   timestamptz,
  session_version   int not null default 1,   -- subirlo cierra todas sus sesiones
  foto              bytea,                    -- foto de perfil (JPEG chico, se achica en el celular)
  foto_tipo         text,
  foto_version      int not null default 0,   -- cambia con cada foto nueva (para el caché)
  alias_pago        text,                     -- alias o CBU para que le transfieran
  creado_at         timestamptz not null default now(),
  constraint telefono_formato check (telefono is null or telefono ~ '^549[0-9]{10}$')
);
create index users_grupo_idx on users (grupo_id);
create index users_cuenta_idx on users (cuenta_id);

-- ---------------------------------------------------------------------
create table events (
  id              uuid primary key default gen_random_uuid(),
  grupo_id        uuid not null references grupos(id) on delete cascade,
  tipo            tipo_evento not null,
  subtipo         text,              -- eventos especiales: salida, viaje, recital, partido...
  titulo          text,
  lugar           text,
  hora_citada     timestamptz not null,
  fecha_fin       timestamptz,       -- para viajes de varios días
  anfitrion_id    uuid references users(id),
  creado_por      uuid not null references users(id),
  usa_qr          boolean not null default true,
  qr_secret       text not null,
  qr_abierto_por  uuid references users(id),
  qr_abierto_at   timestamptz,
  hora_pinche     timestamptz,
  pinchado_por    uuid references users(id),
  estado          estado_evento not null default 'programado',
  es_retroactivo  boolean not null default false,
  sin_respuestas  boolean not null default false,  -- de antes de la app: las respuestas no cuentan para los puntos
  organizador_id  uuid references users(id),        -- salidas: quién la organiza (si no, el que la creó)
  hora_boliche    timestamptz,                       -- salidas con previa: a qué hora van al boliche
  cancelada_ya_terminada boolean not null default false, -- la canceló un admin cuando ya había terminado
  fin_previa      timestamptz,                       -- salidas: cuándo se fueron de la previa al boliche
  inicio_boliche  timestamptz,                       -- salidas: cuándo entraron al boliche
  notas           text,
  creado_at       timestamptz not null default now(),
  actualizado_at  timestamptz not null default now(),
  constraint casa_tiene_anfitrion check (tipo <> 'casa' or anfitrion_id is not null),
  constraint anfitrion_en_casa_o_previa check (tipo::text in ('casa', 'salida') or anfitrion_id is null),
  constraint fin_despues_de_inicio check (fecha_fin is null or fecha_fin >= hora_citada),
  constraint pinche_despues_de_inicio check (hora_pinche is null or hora_pinche >= hora_citada)
);
create index events_hora_citada_idx on events (hora_citada);
create index events_grupo_idx on events (grupo_id, hora_citada);

-- Cumpleaños festejados en un evento
create table event_birthdays (
  event_id uuid not null references events(id) on delete cascade,
  user_id  uuid not null references users(id),
  primary key (event_id, user_id)
);

-- Invitados y su respuesta actual
create table invitations (
  event_id      uuid not null references events(id) on delete cascade,
  user_id       uuid not null references users(id),
  rsvp          respuesta_rsvp,       -- null = no respondió
  respondido_at timestamptz,
  primary key (event_id, user_id)
);
create index invitations_user_idx on invitations (user_id);

-- Cada cambio de respuesta (para saber quién se bajó a último momento)
create table rsvp_history (
  id        bigint generated always as identity primary key,
  event_id  uuid not null references events(id) on delete cascade,
  user_id   uuid not null references users(id),
  de        respuesta_rsvp,
  a         respuesta_rsvp not null,
  at        timestamptz not null default now()
);
create index rsvp_history_event_idx on rsvp_history (event_id);

-- Una fila = esa persona fue. Los horarios pueden faltar.
create table attendance (
  event_id          uuid not null references events(id) on delete cascade,
  user_id           uuid not null references users(id),
  llegada           timestamptz,
  salida            timestamptz,
  salida_automatica boolean not null default false,
  origen_llegada    origen_horario,
  origen_salida     origen_horario,
  ultimo_scan_at    timestamptz,
  editado_manual    boolean not null default false,
  previa            boolean,      -- salidas: fue a la previa (null en las demás juntadas)
  boliche           boolean,      -- salidas: fue al boliche
  llegada_boliche   timestamptz,  -- salidas: a qué hora llegó al boliche
  primary key (event_id, user_id),
  constraint salida_despues_de_llegada check (salida is null or llegada is null or salida >= llegada)
);
create index attendance_user_idx on attendance (user_id);

-- Registro de correcciones y acciones sensibles
create table audit_log (
  id        bigint generated always as identity primary key,
  actor_id  uuid references users(id),
  accion    text not null,
  event_id  uuid references events(id) on delete set null,
  user_id   uuid references users(id),
  campo     text,
  antes     text,
  despues   text,
  at        timestamptz not null default now()
);
create index audit_log_event_idx on audit_log (event_id);

-- ---------------------------------------------------------------------
-- Cuentas compartidas (como Splitwise). Montos en CENTAVOS.
create table gastos (
  id             uuid primary key default gen_random_uuid(),
  grupo_id       uuid not null references grupos(id) on delete cascade,
  event_id       uuid references events(id) on delete set null,   -- la juntada, si es de una
  descripcion    text not null,
  monto          bigint not null check (monto > 0),
  pagado_por     uuid not null references users(id),
  fecha          date not null,
  creado_por     uuid not null references users(id),
  creado_at      timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create index gastos_grupo_idx on gastos (grupo_id, fecha desc);
create index gastos_evento_idx on gastos (event_id);

-- Cuánto le toca a cada uno de un gasto (la suma da el monto del gasto)
create table gasto_partes (
  gasto_id uuid not null references gastos(id) on delete cascade,
  user_id  uuid not null references users(id),
  monto    bigint not null check (monto >= 0),
  primary key (gasto_id, user_id)
);
create index gasto_partes_user_idx on gasto_partes (user_id);

-- Pagos para saldar deudas ("Ya le pagué")
create table pagos (
  id         uuid primary key default gen_random_uuid(),
  grupo_id   uuid not null references grupos(id) on delete cascade,
  de         uuid not null references users(id),
  a          uuid not null references users(id),
  monto      bigint not null check (monto > 0),
  creado_por uuid not null references users(id),
  at         timestamptz not null default now(),
  constraint pago_entre_distintos check (de <> a)
);
create index pagos_grupo_idx on pagos (grupo_id, at desc);


-- ---------------------------------------------------------------------
-- Seguridad: la app accede a la base SOLO desde el servidor.
-- Se activa Row Level Security en todas las tablas y no se crea ninguna
-- política, así que con la clave pública de Supabase no se puede leer
-- ni escribir nada.
-- ---------------------------------------------------------------------
alter table grupos          enable row level security;
alter table users           enable row level security;
alter table events          enable row level security;
alter table event_birthdays enable row level security;
alter table invitations     enable row level security;
alter table rsvp_history    enable row level security;
alter table attendance      enable row level security;
alter table audit_log       enable row level security;
alter table gastos          enable row level security;
alter table gasto_partes    enable row level security;
alter table pagos           enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon;
    revoke all on all sequences in schema public from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables in schema public from authenticated;
    revoke all on all sequences in schema public from authenticated;
  end if;
end $$;
