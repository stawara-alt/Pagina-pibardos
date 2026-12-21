import "server-only";
import postgres from "postgres";

// Una sola conexión compartida por instancia del servidor.
// En Vercel conviene usar la URL del "Transaction pooler" de Supabase (puerto 6543),
// que no soporta prepared statements: por eso prepare: false.

declare global {
  var __sql: postgres.Sql | undefined;
}

function cliente(): postgres.Sql {
  if (globalThis.__sql) return globalThis.__sql;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta la variable de entorno DATABASE_URL. Revisá el README, paso 4.");
  }
  globalThis.__sql = postgres(url, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    // El pooler de Supabase (Supavisor) puede colgarse con consultas encadenadas.
    max_pipeline: 1,
    onnotice: () => {}, // los avisos de "ya existe, se saltea" de la migración no hacen falta en el log
    query_timeout: 15,
    transform: { undefined: null },
    // Las columnas `date` (cumpleaños) se devuelven como texto "AAAA-MM-DD"
    // para que no se corran de día por la zona horaria.
    types: {
      date: {
        to: 1082,
        from: [1082],
        serialize: (x: string) => x,
        parse: (x: string) => x,
      },
    },
  });
  return globalThis.__sql;
}

// `sql` se crea recién en la primera consulta, así el build no necesita la base.
export const sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  apply(_target, _this, args: unknown[]) {
    return (cliente() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_target, prop) {
    const c = cliente() as unknown as Record<PropertyKey, unknown>;
    const valor = c[prop];
    return typeof valor === "function" ? (valor as (...a: unknown[]) => unknown).bind(c) : valor;
  },
});

// ---------------------------------------------------------------------
// Cambios de esquema que la app aplica sola (idempotentes), así nadie tiene
// que correr SQL a mano cuando se agrega algo. Se chequea una vez por instancia
// y con un candado, por si arrancan dos servidores a la vez.

/** Código del grupo al que pasan los datos que existían antes de que hubiera grupos. */
export const CODIGO_GRUPO_INICIAL = "TS";

let esquemaListo: Promise<void> | null = null;

async function existeColumna(tx: postgres.TransactionSql, tabla: string, columna: string): Promise<boolean> {
  const [{ existe }] = await tx<{ existe: boolean }[]>`
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = ${tabla} and column_name = ${columna}
    ) as existe
  `;
  return existe;
}

async function migrar(): Promise<void> {
  // Chequeo rápido sin candado: si ya está todo, no se toca nada
  const [{ listo }] = await sql<{ listo: boolean }[]>`
    select
      exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'users' and column_name = 'foto_version')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'events' and column_name = 'grupo_id')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'users' and column_name = 'alias_pago')
      and to_regclass('public.pagos') is not null
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'users' and column_name = 'pendiente')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'grupos' and column_name = 'conteo_desde')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'users' and column_name = 'cuenta_id')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'events' and column_name = 'sin_respuestas')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'events' and column_name = 'hora_boliche')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'events' and column_name = 'cancelada_ya_terminada')
      and exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'attendance' and column_name = 'llegada_boliche')
      as listo
  `;
  if (listo) return;

  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(424242)`;

    // 1. Fotos de perfil
    if (!(await existeColumna(tx, "users", "foto_version"))) {
      await tx`
        alter table users
          add column if not exists foto bytea,
          add column if not exists foto_tipo text,
          add column if not exists foto_version int not null default 0
      `;
    }

    // 2. Varios grupos de amigos
    await tx`
      create table if not exists grupos (
        id                   uuid primary key default gen_random_uuid(),
        codigo               text not null,
        nombre               text not null,
        tolerancia_min       int not null default 10,
        umbral_salida_min    int not null default 15,
        horas_aviso_pinche   int not null default 8,
        horas_ultimo_momento int not null default 6,
        creado_at            timestamptz not null default now(),
        constraint codigo_formato check (codigo ~ '^[A-Z0-9]{2,12}$')
      )
    `;
    await tx`create unique index if not exists grupos_codigo_idx on grupos (codigo)`;
    await tx`alter table grupos enable row level security`;
    await tx.unsafe(`
      do $$ begin
        if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on grupos from anon; end if;
        if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on grupos from authenticated; end if;
      end $$
    `);

    if (!(await existeColumna(tx, "users", "grupo_id"))) {
      await tx`alter table users add column grupo_id uuid references grupos(id) on delete cascade`;
      await tx`alter table events add column grupo_id uuid references grupos(id) on delete cascade`;
      // Lo que ya existía pasa al grupo inicial, con la configuración que tenía
      const [{ hay }] = await tx<{ hay: boolean }[]>`
        select exists (select 1 from users) or exists (select 1 from events) as hay
      `;
      if (hay) {
        const conSettings = (await tx<{ t: string | null }[]>`select to_regclass('public.settings')::text as t`)[0].t;
        const [g] = conSettings
          ? await tx<{ id: string }[]>`
              insert into grupos (codigo, nombre, tolerancia_min, umbral_salida_min, horas_aviso_pinche, horas_ultimo_momento)
              select ${CODIGO_GRUPO_INICIAL}, coalesce(s.nombre_grupo, 'Mi grupo'), coalesce(s.tolerancia_min, 10),
                     coalesce(s.umbral_salida_min, 15), coalesce(s.horas_aviso_pinche, 8), coalesce(s.horas_ultimo_momento, 6)
              from (select 1) x left join settings s on s.id = 1
              on conflict (codigo) do update set codigo = excluded.codigo
              returning id
            `
          : await tx<{ id: string }[]>`
              insert into grupos (codigo, nombre) values (${CODIGO_GRUPO_INICIAL}, 'Mi grupo')
              on conflict (codigo) do update set codigo = excluded.codigo
              returning id
            `;
        await tx`update users set grupo_id = ${g.id} where grupo_id is null`;
        await tx`update events set grupo_id = ${g.id} where grupo_id is null`;
      }
      await tx`alter table users alter column grupo_id set not null`;
      await tx`alter table events alter column grupo_id set not null`;
      await tx`create index if not exists users_grupo_idx on users (grupo_id)`;
      await tx`create index if not exists events_grupo_idx on events (grupo_id, hora_citada)`;
    }

    // 3. Cuentas compartidas (montos en centavos)
    await tx`alter table users add column if not exists alias_pago text`;
    await tx`
      create table if not exists gastos (
        id             uuid primary key default gen_random_uuid(),
        grupo_id       uuid not null references grupos(id) on delete cascade,
        event_id       uuid references events(id) on delete set null,
        descripcion    text not null,
        monto          bigint not null check (monto > 0),
        pagado_por     uuid not null references users(id),
        fecha          date not null,
        creado_por     uuid not null references users(id),
        creado_at      timestamptz not null default now(),
        actualizado_at timestamptz not null default now()
      )
    `;
    await tx`create index if not exists gastos_grupo_idx on gastos (grupo_id, fecha desc)`;
    await tx`create index if not exists gastos_evento_idx on gastos (event_id)`;
    await tx`
      create table if not exists gasto_partes (
        gasto_id uuid not null references gastos(id) on delete cascade,
        user_id  uuid not null references users(id),
        monto    bigint not null check (monto >= 0),
        primary key (gasto_id, user_id)
      )
    `;
    await tx`create index if not exists gasto_partes_user_idx on gasto_partes (user_id)`;
    await tx`
      create table if not exists pagos (
        id         uuid primary key default gen_random_uuid(),
        grupo_id   uuid not null references grupos(id) on delete cascade,
        de         uuid not null references users(id),
        a          uuid not null references users(id),
        monto      bigint not null check (monto > 0),
        creado_por uuid not null references users(id),
        at         timestamptz not null default now(),
        constraint pago_entre_distintos check (de <> a)
      )
    `;
    await tx`create index if not exists pagos_grupo_idx on pagos (grupo_id, at desc)`;
    // 4. Pedidos para entrar: la persona se anota sola y queda pendiente hasta que un admin la aprueba
    await tx`alter table users add column if not exists pendiente boolean not null default false`;

    // 5. Puntos propios de cada grupo y reinicio del conteo de estadísticas
    await tx`alter table grupos add column if not exists puntos jsonb`;
    await tx`alter table grupos add column if not exists conteo_desde timestamptz`;

    // 6. Una persona en varios grupos: sus perfiles (uno por grupo) comparten cuenta_id
    await tx`alter table users add column if not exists cuenta_id uuid not null default gen_random_uuid()`;
    await tx`create index if not exists users_cuenta_idx on users (cuenta_id)`;

    // 7. Juntadas de antes de la app: las respuestas (voy / no voy) no cuentan para los puntos
    await tx`alter table events add column if not exists sin_respuestas boolean not null default false`;

    // 8. Salidas: previa en lo de alguien (anfitrión) + boliche, con organizador
    await tx`alter type tipo_evento add value if not exists 'salida'`;
    await tx`alter table events add column if not exists organizador_id uuid references users(id)`;
    await tx`alter table events add column if not exists hora_boliche timestamptz`;
    // El anfitrión ahora puede ser el de la casa o el de la previa (con ::text, porque el valor nuevo
    // del tipo todavía no se puede usar en esta misma transacción)
    await tx`alter table events drop constraint if exists anfitrion_solo_en_casa`;
    await tx`alter table events drop constraint if exists anfitrion_en_casa_o_previa`;
    await tx`alter table events add constraint anfitrion_en_casa_o_previa check (tipo::text in ('casa', 'salida') or anfitrion_id is null)`;

    // 9. Un admin puede cancelar una juntada que ya terminó: se recuerda para poder devolverla tal cual
    await tx`alter table events add column if not exists cancelada_ya_terminada boolean not null default false`;

    // 10. Salidas en dos partes: la previa y el boliche, cada una con sus horarios
    await tx`alter table events add column if not exists fin_previa timestamptz`;
    await tx`alter table events add column if not exists inicio_boliche timestamptz`;
    await tx`alter table attendance add column if not exists previa boolean`;
    await tx`alter table attendance add column if not exists boliche boolean`;
    await tx`alter table attendance add column if not exists llegada_boliche timestamptz`;

    for (const tabla of ["gastos", "gasto_partes", "pagos"]) {
      await tx.unsafe(`alter table ${tabla} enable row level security`);
      await tx.unsafe(`
        do $$ begin
          if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on ${tabla} from anon; end if;
          if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on ${tabla} from authenticated; end if;
        end $$
      `);
    }
  });
}

export function asegurarEsquema(): Promise<void> {
  esquemaListo ??= migrar().catch((e) => {
    esquemaListo = null; // que lo reintente en el próximo pedido
    throw e;
  });
  return esquemaListo;
}
