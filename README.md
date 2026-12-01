# Pibardos: las juntadas del grupo

App web para registrar las juntadas: quién pone casa, quién confirma, quién va, a qué hora llega y se va cada uno, y cuándo pincha. Con eso arma estadísticas del año. Se usa desde el celular y se puede instalar como app.

Funciona entera con los planes **gratuitos** de Supabase (la base de datos) y Vercel (donde vive la app).

## Estado

| Etapa | Qué incluye | Estado |
| --- | --- | --- |
| 1 | Personas, login con PIN, eventos, Voy / No voy / Tal vez, avisos por WhatsApp | ✅ Lista |
| 2 | QR rotativo, llegadas y salidas, pinchar, correcciones, carga de juntadas pasadas | ✅ Lista |
| 3 | Estadísticas, rankings y Resumen del año | ✅ Tabla general, premios, por persona, gráficos, cumples y "Cómo fue" de cada juntada. Falta el Resumen del año |
| 4 | App instalable (PWA) y pulido | Pendiente |

---

## Cómo ponerla en internet (paso a paso)

Vas a necesitar unos 20 minutos. No hace falta instalar nada en tu compu.

### 1. Crear la base de datos en Supabase

1. Entrá a [supabase.com](https://supabase.com) y creá una cuenta (podés entrar con GitHub).
2. Tocá **New project**.
   - **Name:** `pibardos` (o el que quieras).
   - **Database Password:** inventá una contraseña larga y **guardala**, la vas a necesitar en el paso 3.
   - **Region:** South America (São Paulo), que es la más cercana.
   - Plan: Free.
3. Esperá un par de minutos a que termine de crearse.

### 2. Crear las tablas

1. En el menú de la izquierda, entrá a **SQL Editor**.
2. Tocá **New query** (o el botón **+**).
3. Abrí el archivo [`supabase/esquema.sql`](supabase/esquema.sql) de este repo, copiá **todo** el contenido y pegalo en el editor.
4. Tocá **Run**. Tiene que decir algo como *Success. No rows returned*.

Esto se hace **una sola vez**.

> **¿Querés probar con datos inventados?** Hacé lo mismo con [`supabase/datos-de-prueba.sql`](supabase/datos-de-prueba.sql): carga 8 personas y 24 juntadas de 2026. Todos tienen PIN **1234** y Juan es admin. Cuando quieras empezar de verdad, corré [`supabase/borrar-todo.sql`](supabase/borrar-todo.sql) y la app te va a pedir crear tu cuenta.

### 3. Copiar la dirección de la base

1. Arriba de todo en Supabase tocá el botón **Connect**.
2. Buscá la opción **Transaction pooler** (la que usa el puerto **6543**) y copiá la dirección (URI). Se ve así:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
   ```
3. Reemplazá `[YOUR-PASSWORD]` (con los corchetes incluidos) por la contraseña que guardaste en el paso 1.

Guardá esa dirección completa: es tu `DATABASE_URL`.

### 4. Subir la app a Vercel

1. Entrá a [vercel.com](https://vercel.com) y creá una cuenta **con tu GitHub**.
2. Tocá **Add New… → Project**.
3. En la lista de repos, buscá **Pagina-pibardos** y tocá **Import**. (Si no aparece, tocá *Adjust GitHub App Permissions* y dale acceso a ese repo.)
4. Abrí **Environment Variables** y cargá:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | la dirección del paso 3 |

   Opcional, pero recomendado: `SESSION_SECRET` con 40 o más letras y números al azar (apretá teclas sin pensar). Firma las sesiones; si no lo ponés, la app usa una clave derivada de `DATABASE_URL`.

5. Tocá **Deploy** y esperá 1 o 2 minutos.
6. Cuando termine, Vercel te muestra la dirección de la app (algo como `pagina-pibardos.vercel.app`). Para cambiarla por una más linda: **Settings → Domains** en el proyecto de Vercel.

### 5. Primer ingreso

1. Abrí la dirección de la app en el celular.
2. Como todavía no hay nadie, te pide **crear tu cuenta**: vas a ser el admin.
3. Entrá a **Vos → Admin → Sumar persona** y cargá al resto del grupo, cada uno con su PIN de 4 números (después cada uno lo puede cambiar desde su perfil).
4. Pasales la dirección por el grupo. Cada uno elige su nombre, pone su PIN y queda adentro (la sesión dura un año).

### Actualizaciones

Cada vez que se suben cambios a GitHub, Vercel publica la versión nueva solo, en uno o dos minutos. Si una etapa nueva trae cambios en la base, va a venir un archivo `supabase/` nuevo y te lo voy a avisar.

---

## Cómo funciona una juntada

1. **Se arma** desde Inicio o Eventos y se avisa por WhatsApp. Cada uno responde Voy / Tal vez / No voy hasta la hora citada.
2. **Llegadas con QR.** El anfitrión (o el que organizó la cena o el evento) toca **Abrir QR** en la juntada. El celular muestra un QR que cambia cada 30 segundos, así una foto no sirve para marcar desde otro lado. Cada uno lo escanea con la cámara de su celular y queda marcada su llegada a esa hora, con un mensaje ("Llegaste 23 min tarde 😅", "Puntual 👏"). El anfitrión no escanea: su llegada cuenta a la hora citada. El organizador de una cena tiene un botón **Llegué**.
3. **Salidas desde la app.** Mientras dura la juntada, en la pantalla de la juntada aparece la lista de los que están. Cualquiera puede tocar **Se fue** al lado de alguien (o **Me voy** para uno mismo). Queda registrado quién lo marcó y se puede deshacer.
4. **Pinchó.** El que abrió el QR (o un admin) toca **Pinchó la juntada**, con la hora actual o la hora en que terminó. A los que seguían ahí se les pone la salida a esa hora, sin que cuente como irse antes. Si nadie la cierra, a las 8 horas (se cambia en Admin) le aparece un aviso en el inicio para que la cierre.
5. **Correcciones.** El creador, el anfitrión o un admin pueden corregir llegadas, salidas y quién fue (por ejemplo, si alguien se olvidó de escanear). Cada cambio queda registrado y marcado con ✏️.
6. **Juntadas pasadas.** Si creás una juntada con una fecha que ya pasó, se carga sin QR y te lleva a marcar quién fue (los horarios son opcionales). Lo mismo para los eventos sin QR, como los viajes.

**iPhone:** la cámara abre el link del QR en Safari. Si alguien nunca entró a la app desde Safari, la primera vez le va a pedir el PIN (después queda guardado un año). La llegada se registra igual con la hora del escaneo, aunque tarde en poner el PIN.

## Cosas para saber

**Supabase gratis pausa la base si no se usa.** Si pasa una semana sin actividad, Supabase la pone en pausa. Para evitarlo, Vercel llama una vez por día a `/api/keepalive`, que hace una consulta mínima (está configurado en `vercel.json`). Si igual se pausa, entrá a Supabase y tocá **Resume project**: los datos no se pierden.

**WhatsApp.** El botón **Mandar al grupo de WhatsApp** abre WhatsApp con el mensaje armado y vos elegís el grupo. También se puede mandar uno por uno, o recordarles solo a los que no respondieron. El envío 100% automático (sin tocar nada) necesita una cuenta de WhatsApp Business de Meta con plantillas aprobadas; quedó preparado en `src/lib/whatsapp/notifier.ts` pero no está activado.

**Fotos de perfil.** Cada uno sube la suya desde **Vos** (o el admin desde Admin). Se recortan cuadradas y se achican en el celular antes de subirlas (quedan en unos 30 KB), y se guardan en la misma base de Supabase: no hace falta configurar nada más. Igual que los nombres, las fotos se ven en la pantalla de entrada, o sea que las puede ver cualquiera que tenga el link de la app.

**Teléfonos.** Van en el formato de wa.me: 549 + característica sin el 0 + número sin el 15. Ej: `11 15 2345-6789` se carga como `5491123456789`. La app acepta varias formas de escribirlo y lo corrige sola.

**Si alguien se olvida el PIN:** el admin se lo cambia desde **Vos → Admin → (la persona) → Cambiarle el PIN**. Después de 5 intentos fallidos, la cuenta se bloquea 15 minutos.

**Si el admin se olvida su PIN:** en Supabase, SQL Editor, corré esto cambiando el nombre. Deja el PIN en `0000`:

```sql
update users
set pin_hash = '$2b$10$IEjYOL2DxoBxSbrHFH84rOdx1CL/6eDCUZndTfjg6l3NLGAOSbPt.',
    intentos_fallidos = 0, bloqueado_hasta = null
where nombre = 'Tu Nombre';
```

**Seguridad.** La base solo se usa desde el servidor de la app: todas las tablas tienen Row Level Security activado y sin permisos públicos, así que la clave pública de Supabase no sirve para leer nada. Los PIN se guardan cifrados (bcrypt) y los permisos (quién edita, quién cancela) se chequean en el servidor en cada acción.

---

## Para programadores

```bash
npm install
cp .env.example .env.local   # completar DATABASE_URL y SESSION_SECRET
npm run dev                  # http://localhost:3000
npm test                     # tests de fechas, teléfonos, mensajes y permisos
npm run seed                 # datos de prueba (solo si la base está vacía)
npm run seed -- --forzar     # BORRA TODO y vuelve a cargar los datos de prueba
```

- **Stack:** Next.js 16 (App Router, Cache Components), TypeScript, Tailwind 4, Postgres (Supabase) con [`postgres`](https://github.com/porsager/postgres) v4, sesiones firmadas con `jose`.
- **Fechas:** todo `timestamptz` en UTC. Toda conversión a hora argentina pasa por `src/lib/time.ts`. Los tests corren con `TZ=Asia/Tokyo` a propósito, para garantizar que nada dependa de la zona de la máquina.
- **Puntos de la tabla general:** se ajustan en `src/lib/calculos/puntos.ts` (constante `PUNTOS`). Las reglas por persona y evento (tardanza, irse antes, plantones…) están en `src/lib/calculos/reglas.ts` y las estadísticas (por persona, premios, asistencia por mes, mapa de calor) en `src/lib/calculos/estadisticas.ts`, todo con tests.
- **Estructura:**
  - `src/lib/datos/`: consultas a la base (solo servidor).
  - `src/app/acciones/`: Server Actions; cada una vuelve a verificar sesión y permisos.
  - `src/lib/permisos.ts`, `src/lib/rsvp.ts`, `src/lib/whatsapp/mensajes.ts`: reglas puras con tests.
  - `supabase/esquema.sql`: el esquema completo.
