/**
 * Carga datos de prueba en el grupo TS ("Pibardos"): 8 personas y ~20 juntadas
 * del año, con respuestas, llegadas, salidas y pinches (muchas cruzan la medianoche).
 *
 *   npm run seed            → solo si la base está vacía
 *   npm run seed -- --forzar → BORRA TODO y vuelve a cargar
 *
 * Todos los usuarios de prueba tienen PIN 1234. Juan es admin.
 */

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import postgres from "postgres";
import { TZDate } from "@date-fns/tz";
import { calcularSaldos, repartirIgual, simplificarDeudas, type GastoParaSaldos } from "../src/lib/cuentas";

const TZ = "America/Argentina/Buenos_Aires";
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL. Corré: npm run seed (que lee .env.local)");
  process.exit(1);
}
const forzar = process.argv.includes("--forzar");
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });

// PRNG determinístico para que el seed dé siempre lo mismo
let semilla = 20261130;
function azar(): number {
  semilla = (semilla * 1664525 + 1013904223) % 4294967296;
  return semilla / 4294967296;
}
function normal(media: number, desvio: number): number {
  const u = 1 - azar();
  const v = azar();
  return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const minutos = (n: number) => n * 60_000;
const ar = (a: number, m: number, d: number, hh: number, mm: number) => new Date(new TZDate(a, m - 1, d, hh, mm, TZ).getTime());

// Cada persona tiene su "personalidad" para que las estadísticas tengan gracia
const PERSONAS = [
  { nombre: "Juan Pérez", apodo: "Juan", color: "#1F3FA6", emoji: "🧉", cumple: "2000-03-14", tel: "5491134567801", rol: "admin", tardanza: 5, va: 0.95, seVa: 0.1, fiable: 0.95 },
  { nombre: "Tomás García", apodo: "Tomi", color: "#C8283A", emoji: null, cumple: "2000-12-09", tel: "5491134567802", rol: "normal", tardanza: 45, va: 0.8, seVa: 0.15, fiable: 0.7 },
  { nombre: "Facundo López", apodo: "Facu", color: "#0F7B53", emoji: "🎸", cumple: "2000-07-22", tel: "5491134567803", rol: "normal", tardanza: 12, va: 0.9, seVa: 0.05, fiable: 0.9 },
  { nombre: "Martín Díaz", apodo: "Tincho", color: "#A86500", emoji: null, cumple: "2000-12-03", tel: "5493515551234", rol: "normal", tardanza: 20, va: 0.85, seVa: 0.5, fiable: 0.85 },
  { nombre: "Nicolás Romero", apodo: "Nico", color: "#6D28D9", emoji: "🏀", cumple: "2000-05-30", tel: "5491134567805", rol: "normal", tardanza: 8, va: 0.7, seVa: 0.2, fiable: 0.6 },
  { nombre: "Sofía Fernández", apodo: "Sofi", color: "#0E7490", emoji: "🌻", cumple: "2000-01-18", tel: "5491134567806", rol: "normal", tardanza: 2, va: 0.92, seVa: 0.25, fiable: 0.95 },
  { nombre: "Camila Ruiz", apodo: "Cami", color: "#BE185D", emoji: null, cumple: "2000-02-29", tel: "5491134567807", rol: "normal", tardanza: 30, va: 0.75, seVa: 0.1, fiable: 0.8 },
  { nombre: "Lucía Gómez", apodo: "Lu", color: "#4D7C0F", emoji: "🎧", cumple: "2000-09-05", tel: null, rol: "normal", tardanza: 15, va: 0.6, seVa: 0.3, fiable: 0.5 },
] as const;

type Plan = {
  tipo: "casa" | "cena" | "especial";
  fecha?: [number, number, number]; // mes, día, hora:min abajo
  enDias?: number; // las próximas: a cuántos días de hoy (así el seed sirve cualquier día)
  hora: [number, number];
  anfitrion?: number; // índice en PERSONAS
  creador?: number;
  subtipo?: string;
  titulo?: string;
  lugar?: string;
  usaQr?: boolean;
  retro?: boolean;
  cumple?: number[];
  durHoras?: number; // duración hasta el pinche
  diasViaje?: number;
};

const A = 2026;
const PASADAS: Plan[] = [
  { tipo: "casa", fecha: [1, 10, 0], hora: [21, 30], anfitrion: 0, retro: true, durHoras: 5 },
  { tipo: "casa", fecha: [1, 17, 0], hora: [22, 0], anfitrion: 5, retro: true, durHoras: 4.5, cumple: [5] },
  { tipo: "casa", fecha: [2, 7, 0], hora: [21, 0], anfitrion: 2, retro: true, durHoras: 5.5 },
  { tipo: "especial", fecha: [2, 20, 0], hora: [8, 0], subtipo: "viaje", titulo: "Finde en Mar de las Pampas", creador: 3, usaQr: false, diasViaje: 2 },
  { tipo: "casa", fecha: [3, 14, 0], hora: [21, 30], anfitrion: 0, durHoras: 6, cumple: [0] },
  { tipo: "cena", fecha: [3, 28, 0], hora: [21, 0], creador: 4, lugar: "Pizzería Güerrin", durHoras: 2.5 },
  { tipo: "casa", fecha: [4, 11, 0], hora: [21, 30], anfitrion: 3, durHoras: 5 },
  { tipo: "casa", fecha: [4, 25, 0], hora: [22, 0], anfitrion: 2, durHoras: 4 },
  { tipo: "casa", fecha: [5, 16, 0], hora: [21, 0], anfitrion: 0, durHoras: 5.5 },
  { tipo: "especial", fecha: [5, 30, 0], hora: [20, 0], subtipo: "recital", titulo: "Recital en el Luna Park", creador: 2, lugar: "Luna Park", usaQr: false, cumple: [4] },
  { tipo: "casa", fecha: [6, 13, 0], hora: [21, 30], anfitrion: 6, durHoras: 4.5 },
  { tipo: "cena", fecha: [6, 27, 0], hora: [21, 30], creador: 5, lugar: "Bodegón Don Carlos", durHoras: 3 },
  { tipo: "casa", fecha: [7, 11, 0], hora: [21, 0], anfitrion: 3, durHoras: 6 },
  { tipo: "casa", fecha: [7, 25, 0], hora: [22, 0], anfitrion: 2, durHoras: 5, cumple: [2] },
  { tipo: "casa", fecha: [8, 15, 0], hora: [21, 30], anfitrion: 0, durHoras: 5 },
  { tipo: "cena", fecha: [8, 29, 0], hora: [21, 0], creador: 1, lugar: "Parrilla La Cabrera", durHoras: 2.5 },
  { tipo: "casa", fecha: [9, 12, 0], hora: [21, 30], anfitrion: 5, durHoras: 4.5, cumple: [7] },
  { tipo: "casa", fecha: [10, 3, 0], hora: [21, 0], anfitrion: 3, durHoras: 5.5 },
  { tipo: "cena", fecha: [10, 24, 0], hora: [21, 30], creador: 0, lugar: "Sushi Club", durHoras: 2.5 },
  { tipo: "casa", fecha: [11, 7, 0], hora: [22, 0], anfitrion: 4, durHoras: 5 },
  { tipo: "casa", fecha: [11, 21, 0], hora: [21, 30], anfitrion: 0, durHoras: 6 },
];

const FUTURAS: Plan[] = [
  { tipo: "casa", enDias: 1, hora: [21, 30], anfitrion: 2, cumple: [3] },
  { tipo: "cena", enDias: 8, hora: [21, 0], creador: 1, lugar: "El Preferido de Palermo", cumple: [1] },
  { tipo: "especial", enDias: 23, hora: [9, 0], subtipo: "viaje", titulo: "Año nuevo en Córdoba", creador: 0, usaQr: false, diasViaje: 6 },
];

async function main() {
  const [{ t }] = await sql<{ t: string | null }[]>`select to_regclass('public.grupos')::text as t`;
  if (!t) {
    console.error("La base no tiene la tabla de grupos: abrí la app una vez (la crea sola) o corré supabase/esquema.sql.");
    process.exit(1);
  }
  const [{ hay }] = await sql<{ hay: boolean }[]>`select exists(select 1 from users) as hay`;
  if (hay && !forzar) {
    console.error("La base ya tiene usuarios. Si querés BORRAR TODO y cargar los datos de prueba: npm run seed -- --forzar");
    process.exit(1);
  }

  const pinHash = await bcrypt.hash("1234", 10);
  const ahora = new Date();

  await sql.begin(async (tx) => {
    if (forzar) {
      const conCuentas = (await tx<{ t: string | null }[]>`select to_regclass('public.pagos')::text as t`)[0].t;
      if (conCuentas) await tx`truncate pagos, gasto_partes, gastos restart identity cascade`;
      await tx`truncate audit_log, attendance, rsvp_history, invitations, event_birthdays, events, users, grupos restart identity cascade`;
    }
    const [{ id: grupoId }] = await tx<{ id: string }[]>`
      insert into grupos (codigo, nombre) values ('TS', 'Pibardos') returning id
    `;

    const ids: string[] = [];
    for (const p of PERSONAS) {
      const [{ id }] = await tx<{ id: string }[]>`
        insert into users (grupo_id, nombre, apodo, color, telefono, cumple, pin_hash, rol)
        values (${grupoId}, ${p.nombre}, ${p.apodo}, ${p.color}, ${p.tel}, ${p.cumple}, ${pinHash}, ${p.rol})
        returning id
      `;
      ids.push(id);
    }

    const crear = async (plan: Plan, pasada: boolean) => {
      let citada: Date;
      if (plan.fecha) {
        const [mes, dia] = plan.fecha;
        citada = ar(A, mes, dia, plan.hora[0], plan.hora[1]);
      } else {
        const hoy = new TZDate(ahora.getTime(), TZ);
        const base = ar(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate(), plan.hora[0], plan.hora[1]);
        citada = new Date(base.getTime() + (plan.enDias ?? 1) * 24 * 3600_000);
      }
      const creador = plan.anfitrion ?? plan.creador ?? 0;
      const usaQr = plan.retro ? false : (plan.usaQr ?? true);
      const fechaFin = plan.diasViaje ? new Date(citada.getTime() + plan.diasViaje * 24 * 3600_000 + 10 * 3600_000) : null;
      const durMin = Math.round((plan.durHoras ?? 4) * 60 + normal(0, 20));
      const pinche = pasada && usaQr ? new Date(citada.getTime() + minutos(durMin)) : null;
      const estado = pasada ? "pinchado" : "programado";

      const [{ id: eventoId }] = await tx<{ id: string }[]>`
        insert into events (grupo_id, tipo, subtipo, titulo, lugar, hora_citada, fecha_fin, anfitrion_id, creado_por,
                            usa_qr, qr_secret, hora_pinche, pinchado_por, estado, es_retroactivo, creado_at)
        values (${grupoId}, ${plan.tipo}, ${plan.subtipo ?? null}, ${plan.titulo ?? null}, ${plan.lugar ?? null}, ${citada},
                ${fechaFin}, ${plan.anfitrion !== undefined ? ids[plan.anfitrion] : null}, ${ids[creador]},
                ${usaQr}, ${randomBytes(32).toString("hex")}, ${pinche}, ${pinche ? ids[creador] : null},
                ${estado}, ${plan.retro ?? false},
                ${new Date(Math.min(citada.getTime() - 4 * 24 * 3600_000, ahora.getTime()))})
        returning id
      `;
      for (const c of plan.cumple ?? []) {
        await tx`insert into event_birthdays (event_id, user_id) values (${eventoId}, ${ids[c]})`;
      }

      for (let i = 0; i < PERSONAS.length; i++) {
        const p = PERSONAS[i];
        const uid = ids[i];
        const esAnfitrion = plan.anfitrion === i;

        // Respuesta: algunos no responden, otros cambian a último momento
        let rsvp: "voy" | "no_voy" | "tal_vez" | null;
        if (esAnfitrion) rsvp = "voy";
        else if (azar() > p.fiable && azar() < 0.5) rsvp = null;
        else {
          const r = azar();
          rsvp = r < p.va ? "voy" : r < p.va + 0.08 ? "tal_vez" : "no_voy";
        }
        const respondio = rsvp
          ? new Date(Math.min(citada.getTime() - minutos(60 * (12 + azar() * 72)), ahora.getTime() - minutos(60 + azar() * 2000)))
          : null;
        await tx`
          insert into invitations (event_id, user_id, rsvp, respondido_at)
          values (${eventoId}, ${uid}, ${rsvp}, ${respondio})
        `;
        if (rsvp && respondio) {
          await tx`insert into rsvp_history (event_id, user_id, de, a, at) values (${eventoId}, ${uid}, null, ${rsvp}, ${respondio})`;
        }

        if (!pasada) continue;

        // ¿Fue? Los poco fiables a veces dicen que sí y no aparecen (o al revés)
        let fue: boolean;
        if (esAnfitrion) fue = true;
        else if (rsvp === "voy") fue = azar() < (p.fiable + 1) / 2;
        else if (rsvp === "tal_vez") fue = azar() < 0.5;
        else if (rsvp === "no_voy") fue = azar() < 0.07;
        else fue = azar() < 0.4;

        // Bajada de último momento: "voy" → "no voy" pocas horas antes
        if (rsvp === "voy" && !fue && azar() < 0.6) {
          const cuando = new Date(citada.getTime() - minutos(30 + azar() * 240));
          await tx`update invitations set rsvp = 'no_voy', respondido_at = ${cuando} where event_id = ${eventoId} and user_id = ${uid}`;
          await tx`insert into rsvp_history (event_id, user_id, de, a, at) values (${eventoId}, ${uid}, 'voy', 'no_voy', ${cuando})`;
        }
        if (!fue) continue;

        if (!usaQr) {
          // Retroactivas y eventos sin QR: solo "fue", a veces con horarios aproximados
          const conHorario = plan.retro && !esAnfitrion && azar() < 0.5;
          const llegada = conHorario ? new Date(citada.getTime() + minutos(Math.max(0, Math.round(normal(p.tardanza, 10) / 5) * 5))) : null;
          await tx`
            insert into attendance (event_id, user_id, llegada, origen_llegada)
            values (${eventoId}, ${uid}, ${llegada}, ${plan.retro ? "retro" : "manual"})
          `;
          continue;
        }

        if (esAnfitrion) {
          await tx`
            insert into attendance (event_id, user_id, llegada, salida, salida_automatica, origen_llegada, origen_salida)
            values (${eventoId}, ${uid}, ${citada}, ${pinche}, true, 'anfitrion', 'pinche')
          `;
          continue;
        }

        const tarde = Math.round(normal(p.tardanza, Math.max(5, p.tardanza / 2)));
        const llegada = new Date(citada.getTime() + minutos(tarde));
        let salida: Date = pinche!;
        let automatica = true;
        if (azar() < p.seVa) {
          const antes = Math.round(20 + azar() * 120);
          salida = new Date(pinche!.getTime() - minutos(antes));
          automatica = false;
        }
        if (salida.getTime() <= llegada.getTime()) salida = new Date(llegada.getTime() + minutos(60));
        await tx`
          insert into attendance (event_id, user_id, llegada, salida, salida_automatica, origen_llegada, origen_salida, ultimo_scan_at)
          values (${eventoId}, ${uid}, ${llegada}, ${salida}, ${automatica}, 'qr', ${automatica ? "pinche" : "qr"},
                  ${automatica ? llegada : salida})
        `;
      }
    };

    for (const p of PASADAS) await crear(p, true);
    for (const p of FUTURAS) await crear(p, false);

    // Alguien que pidió entrar y espera que un admin lo apruebe
    const conPedidos = (await tx`
      select 1 from information_schema.columns where table_name = 'users' and column_name = 'pendiente'
    `).length > 0;
    if (conPedidos) {
      await tx`
        insert into users (grupo_id, nombre, apodo, color, telefono, pin_hash, rol, activo, pendiente)
        values (${grupoId}, 'Patricio Sosa', 'Pato', '#0369A1', '5491134567809', ${pinHash}, 'normal', false, true)
      `;
    }

    // Cuentas compartidas (si la base ya tiene las tablas: las crea la app al abrirse)
    const conCuentas = (await tx<{ t: string | null }[]>`select to_regclass('public.pagos')::text as t`)[0].t;
    if (conCuentas) {
      await tx`update users set alias_pago = 'juan.perez.mp' where id = ${ids[0]}`;
      await tx`update users set alias_pago = 'facu.lopez.uala' where id = ${ids[2]}`;
      await tx`update users set alias_pago = 'sofi.fer.mp' where id = ${ids[5]}`;
      const pasadas = await tx<{ id: string; tipo: string; subtipo: string | null; anfitrion_id: string | null; fecha: string; fueron: string[] }[]>`
        select e.id, e.tipo, e.subtipo, e.anfitrion_id,
          to_char(e.hora_citada at time zone ${TZ}, 'YYYY-MM-DD') as fecha,
          array_agg(a.user_id::text order by a.user_id) as fueron
        from events e join attendance a on a.event_id = e.id
        where e.grupo_id = ${grupoId} and e.estado = 'pinchado'
        group by e.id order by e.hora_citada
      `;
      const cargados: GastoParaSaldos[] = [];
      const gasto = async (ev: (typeof pasadas)[number], descripcion: string, pesos: number, pagador: string) => {
        const monto = Math.round(pesos / 100) * 100 * 100; // redondeado a $100, en centavos
        const partes = repartirIgual(monto, ev.fueron);
        const [{ id }] = await tx<{ id: string }[]>`
          insert into gastos (grupo_id, event_id, descripcion, monto, pagado_por, fecha, creado_por)
          values (${grupoId}, ${ev.id}, ${descripcion}, ${monto}, ${pagador}, ${ev.fecha}, ${pagador})
          returning id
        `;
        await tx`
          insert into gasto_partes (gasto_id, user_id, monto)
          select ${id}, unnest(${partes.map((p) => p.user_id)}::uuid[]), unnest(${partes.map((p) => p.monto)}::bigint[])
        `;
        cargados.push({ pagado_por: pagador, monto, partes });
      };
      const viajes = pasadas.filter((e) => e.subtipo === "viaje" || e.subtipo === "escapada");
      const recientes = pasadas.slice(-8);
      for (const ev of [...new Set([...viajes, ...recientes])]) {
        const alguien = () => ev.fueron[Math.floor(azar() * ev.fueron.length)];
        if (ev.subtipo === "viaje" || ev.subtipo === "escapada") {
          await gasto(ev, "Alojamiento", ev.fueron.length * 65_000, alguien());
          await gasto(ev, "Nafta y peajes", 88_000, alguien());
          await gasto(ev, "Súper", 110_000 + azar() * 60_000, alguien());
        } else if (ev.tipo === "casa") {
          const anfitrion = ev.anfitrion_id && ev.fueron.includes(ev.anfitrion_id) ? ev.anfitrion_id : alguien();
          await gasto(ev, "Pizzas", ev.fueron.length * (6_000 + azar() * 3_000), anfitrion);
          if (azar() < 0.7) await gasto(ev, azar() < 0.5 ? "Birra y fernet" : "Hielo y gaseosas", 18_000 + azar() * 35_000, alguien());
        }
      }
      // Algunos ya saldaron lo suyo
      const deudas = simplificarDeudas(calcularSaldos(cargados, []));
      for (const d of deudas.slice(0, 2)) {
        await tx`
          insert into pagos (grupo_id, de, a, monto, creado_por, at)
          values (${grupoId}, ${d.de}, ${d.a}, ${d.monto}, ${d.de}, ${new Date(ahora.getTime() - 3 * 24 * 3600_000)})
        `;
      }
    }
  });

  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from events`;
  const conCuentas = (await sql<{ t: string | null }[]>`select to_regclass('public.gastos')::text as t`)[0].t;
  const g = conCuentas ? (await sql<{ g: number }[]>`select count(*)::int as g from gastos`)[0].g : 0;
  console.log(
    `Listo: grupo TS con ${PERSONAS.length} personas, ${n} eventos y ${g} gastos. PIN de todos: 1234 (Juan es admin).` +
      (conCuentas ? "" : "\nOjo: la base todavía no tiene las tablas de cuentas. Abrí la app una vez y volvé a correr el seed."),
  );
  await sql.end();
}

main().catch(async (e) => {
  console.error(e);
  await sql.end();
  process.exit(1);
});
