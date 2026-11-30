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
    throw new Error(
      "Falta la variable de entorno DATABASE_URL. Revisá el README, paso 4.",
    );
  }
  globalThis.__sql = postgres(url, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    // El pooler de Supabase (Supavisor) puede colgarse con consultas encadenadas.
    max_pipeline: 1,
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
// que correr SQL a mano cuando se agrega algo. Se chequea una vez por instancia.

let esquemaListo: Promise<void> | null = null;

export function asegurarEsquema(): Promise<void> {
  esquemaListo ??= (async () => {
    const [{ falta }] = await sql<{ falta: boolean }[]>`
      select not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'users' and column_name = 'foto_version'
      ) as falta
    `;
    if (falta) {
      await sql`
        alter table users
          add column if not exists foto bytea,
          add column if not exists foto_tipo text,
          add column if not exists foto_version int not null default 0
      `;
    }
  })().catch((e) => {
    esquemaListo = null; // que lo reintente en el próximo pedido
    throw e;
  });
  return esquemaListo;
}
