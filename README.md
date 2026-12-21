# Juntadas

App web para registrar las juntadas de un grupo de amigos: quién pone casa, quién confirma, quién va, a qué hora llega y se va cada uno, y cuándo pincha. Con eso arma estadísticas del año. También lleva las **cuentas compartidas** (como Splitwise): quién pagó qué y quién le debe a quién. Se usa desde el celular y se puede instalar como app.

**Sirve para muchos grupos.** Cada grupo tiene un código para entrar (el de los Pibardos es **TS**) y ve solo sus personas, juntadas y números. Cualquiera puede crear un grupo nuevo desde la pantalla de entrada.

Funciona entera con los planes **gratuitos** de Supabase (la base de datos) y Vercel (donde vive la app).

## Estado

| Etapa | Qué incluye | Estado |
| --- | --- | --- |
| 1 | Personas, login con PIN, eventos, Voy / No voy / Tal vez, avisos por WhatsApp | ✅ Lista |
| 2 | QR rotativo, llegadas y salidas, pinchar, correcciones, carga de juntadas pasadas | ✅ Lista |
| 3 | Estadísticas, rankings y Resumen del año | ✅ Tabla general, premios, por persona, gráficos, cumples y "Cómo fue" de cada juntada. Falta el Resumen del año |
| 4 | App instalable (PWA) y pulido | ✅ Se instala como app (Android, iPhone y compu). Falta el Resumen del año |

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

> **¿Querés probar con datos inventados?** Hacé lo mismo con [`supabase/datos-de-prueba.sql`](supabase/datos-de-prueba.sql): carga el grupo **TS** con 8 personas y 24 juntadas de 2026. Todos tienen PIN **1234** y Juan es admin. Cuando quieras empezar de verdad, corré [`supabase/borrar-todo.sql`](supabase/borrar-todo.sql) (borra todos los grupos) y creá el tuyo desde la app.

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

1. Abrí la dirección de la app en el celular. Te pregunta **¿Cuál es tu grupo?**
2. Tocá **Crear un grupo nuevo**: ponele nombre y un código corto (de 2 a 12 letras o números, por ejemplo `TS`), y cargá tu cuenta. Vas a ser el admin.
3. En **Admin** está el código y el link directo del grupo (por ejemplo `pagina-pibardos.vercel.app/g/TS`). Tocá **Mandar el link al grupo** para pasarlo por WhatsApp.
4. Cada uno entra con el link (o escribiendo el código), toca **Pedir entrar**, carga sus datos y elige su PIN. Vos lo **aprobás** desde **Admin** (en el Inicio te aparece un aviso cuando alguien pidió entrar). Una vez aprobado, elige su nombre de la lista, pone su PIN y queda adentro (la sesión dura un año).
5. Si alguien no puede hacerlo solo, también lo podés cargar vos: **Vos → Admin → Sumar persona**.

## Varios grupos

- **Entrar a un grupo por primera vez:** con el código o el link, **Pedir entrar**. La persona queda "esperando aprobación" (aparece aparte en la lista y todavía no puede entrar ni la invitan a nada) hasta que un admin toca **Aprobar**. **Rechazar** borra el pedido. Si alguien ya usa ese nombre o apodo en el grupo, no deja pedir de nuevo.
- Cada grupo tiene su propio código, sus personas, sus juntadas, su configuración (tolerancia, etc.) y sus números. Desde un grupo no se ve nada de otro: ni nombres, ni juntadas, ni estadísticas.
- **Entrar:** escribiendo el código (sin importar mayúsculas: `ts` también anda) o con el link `/g/CÓDIGO`. Si alguien abre el link de una juntada, la app ya sabe de qué grupo es y le muestra directamente la lista de su grupo.
- **Crear otro grupo:** desde la pantalla de entrada (**Crear un grupo nuevo**) o desde **Vos → Crear un grupo nuevo**. El que lo crea queda como admin.
- **Cambiar el código o el nombre:** el admin, desde **Admin → Configuración**. Ojo: el código y el link viejos dejan de funcionar, pero los que ya estaban adentro siguen adentro.
- **Una persona en varios grupos:** tiene un perfil en cada uno (nombre, apodo, foto, rol y puntos de ese grupo), todos vinculados. Arriba a la derecha, tocando el nombre del grupo, está **Tus grupos**: ahí se pasa de uno a otro sin volver a entrar.
  - **Sumarte a otro grupo:** en Tus grupos, escribí su código (o abrí su link). Tus datos ya vienen cargados (cambiá el apodo si ahí te dicen distinto) y podés usar el mismo PIN. Un admin de ese grupo te aprueba.
  - **Crear otro grupo:** **Tus grupos → Crear un grupo nuevo**, también con tus datos ya cargados.
  - **Si ya tenías otra cuenta en ese grupo:** **Ya estoy en ese grupo**, elegís tu nombre y ponés el PIN que usás ahí; las dos cuentas quedan juntas.
  - **PIN:** en el celular donde ya entraste a un grupo, pasar a él no pide PIN. En un celular nuevo, la primera vez pide el PIN de ese grupo. Si cambiás tu PIN desde **Vos**, se cambia también en tus otros grupos que tenían el mismo.
  - Si te mandan el link de una juntada de otro de tus grupos, la app te ofrece **Pasar a ese grupo** y te lleva a la juntada (con el QR, igual: pasás y queda anotada la llegada).
- Si escanean el QR de una juntada de otro grupo, la app avisa "Ese QR es de otro grupo" y no registra nada.

**Si ya tenías la app andando antes de esta versión:** no hay que hacer nada en Supabase. La primera vez que alguien abre la app, todo lo que ya estaba cargado (personas, juntadas, configuración) pasa solo a un grupo con código **TS**. El nombre se puede cambiar en Admin.

### Actualizaciones

Cada vez que se suben cambios a GitHub, Vercel publica la versión nueva solo, en uno o dos minutos. Si una versión nueva necesita cambios en la base, la app los hace sola la primera vez que se abre.

---

## Cómo funciona una juntada

1. **Se arma** desde Inicio o Eventos y se avisa por WhatsApp. Cada uno responde Voy / Tal vez / No voy hasta la hora citada.
2. **Llegadas con QR.** El anfitrión (o, si no hay anfitrión, el que organizó la cena o el evento) toca **Abrir QR** en la juntada. Solo él: ni los admins ni el que la creó, así nadie puede marcarse la llegada sin estar. El celular muestra un QR que cambia cada 30 segundos, así una foto no sirve para marcar desde otro lado. Los demás tocan **Escanear QR** (aparece en el Inicio y en la juntada desde 2 horas antes, hasta que llegan): se abre la cámara adentro de la app y queda marcada su llegada a esa hora. También se puede escanear con la cámara común del celular, con un mensaje ("Llegaste 23 min tarde 😅", "Puntual 👏"). El anfitrión no escanea: su llegada cuenta a la hora citada. El organizador de una cena tiene un botón **Llegué**.
3. **Salidas desde la app.** Mientras dura la juntada, en la pantalla de la juntada aparece la lista de los que están. Cualquiera puede tocar **Se fue** al lado de alguien (o **Me voy** para uno mismo). Queda registrado quién lo marcó y se puede deshacer.
4. **Pinchó.** El que abrió el QR (o un admin) toca **Pinchó la juntada**, con la hora actual o la hora en que terminó. A los que seguían ahí se les pone la salida a esa hora, sin que cuente como irse antes. Si nadie la cierra, a las 8 horas (se cambia en Admin) le aparece un aviso en el inicio para que la cierre.
5. **Correcciones.** El creador, el anfitrión, el organizador (en salidas) o un admin pueden corregir llegadas, salidas y quién fue (por ejemplo, si alguien se olvidó de escanear). Cada cambio queda registrado y marcado con ✏️.
6. **Salidas (previa y boliche).** Al armar una juntada se elige **Salida** 🪩: quién la **organiza** (por defecto, el que la crea), si **hay previa en lo de alguien** (ese pone casa y muestra el QR), a qué **boliche** van y a qué hora. La salida tiene dos partes, cada una con sus horarios:
   - **Previa.** Los que llegan escanean el QR del de la previa y se miden contra la hora de la previa. Cuando se van, alguien toca **Nos vamos al boliche 🪩** y destilda a los que no van (a esos se les marca que se fueron después de la previa).
   - **Yendo al boliche.** Al entrar, alguien toca **Llegamos al boliche**. El que va directo al boliche escanea el QR del de la previa o del organizador y se mide contra la hora del boliche.
   - **Boliche.** Se marca **Se fue** como siempre (el de la previa también). **Termina sola cuando se va el último.** Queda **Terminar la salida** por si nadie marca las salidas.

   En **Cómo fue** se ve el horario de la previa y el del boliche, quiénes fueron a cada uno y la línea de tiempo con las dos partes. En las correcciones se marca a qué parte fue cada uno (Previa / Boliche) y sus tres horarios. Si no hay previa, es solo boliche.

   **Puntos de las salidas** (se cambian en Admin, en "Salidas 🪩"): ir a la previa 4, ir al boliche 8, hacer las dos +3, poner casa para la previa 6, organizar la salida 4, cerrar el boliche 4. Van en vez de lo de ir, poner casa, organizar y quedarse hasta el final; lo demás (llegar tarde, responder, plantones) cuenta igual. Una salida de cumpleaños vale como cumpleaños.
7. **Juntadas pasadas.** Si creás una juntada con una fecha que ya pasó, se carga sin QR y te lleva a marcar quién fue (los horarios son opcionales). Lo mismo para los eventos sin QR, como los viajes.

**iPhone:** la cámara abre el link del QR en Safari. Si alguien nunca entró a la app desde Safari, la primera vez le va a pedir el PIN (después queda guardado un año). La llegada se registra igual con la hora del escaneo, aunque tarde en poner el PIN.

## Puntos y estadísticas

- **Puntos editables:** en **Admin → Puntos de la tabla**, cada admin puede cambiar cuánto suma o resta cada cosa (ir, poner casa, llegar tarde, plantón…). Números enteros entre −100 y 100; lo de llegar tarde va en negativo. Al guardar se recalcula toda la tabla, también con las juntadas pasadas. **Volver a los puntos de siempre** deja los de fábrica. En Números, "Cómo se calculan los puntos" muestra los del grupo.
- **Períodos:** en **Números** se elige qué contar: un **año**, un **mes** de ese año, **Histórico** (todo desde la primera juntada) o **Desde el reinicio**. Se puede combinar con el tipo (en casa, cenas, salidas, especiales) y vale para la tabla, los premios, por persona y los gráficos.
- **Reiniciar el conteo:** en **Admin → Reiniciar el conteo**. Arranca una tabla nueva desde ese momento (por ejemplo, una temporada nueva) y Números pasa a mostrar "Desde el reinicio". **No se borra nada:** lo de antes sigue en cada mes, cada año y en Histórico. Se puede sacar el reinicio.

## Instalarla como app

La página **también** es una app: se instala desde el navegador, queda con su ícono en el celular y se abre a pantalla completa, sin la barra del navegador. No pasa por ninguna tienda y la página sigue andando igual para el que no la instale (es la misma: lo que cambies en una se ve en la otra, y cada actualización llega sola).

- **Android:** abrila en Chrome y tocá **Instalar la app** (aparece en el Inicio y en **Vos**), o menú ⋮ → **Instalar app**.
- **iPhone:** abrila en **Safari** (no desde adentro de WhatsApp: "Abrir en Safari"), tocá **Compartir** y **Agregar a inicio**.
- **Compu:** en Chrome o Edge, el ícono de instalar a la derecha de la barra de direcciones.

Si no hay internet, muestra un aviso de "Sin conexión" en vez de un error del navegador. Las notificaciones push y las tiendas (Google Play / App Store) no están: Play Store es posible más adelante empaquetando esta misma app (cuenta de desarrollador de USD 25, una vez).

## Cuentas compartidas

Funciona como Splitwise, dentro de la app (sección **Cuentas** abajo, o **+ Agregar gasto** en cada juntada).

1. **Cargar un gasto:** qué se pagó, cuánto, quién pagó y entre quiénes. Si es de una juntada, se marcan solos los que fueron. Se divide en partes iguales (en pesos redondos, sin centavos) o con un monto distinto para cada uno; en ese caso la app avisa si no da justo.
2. **Para quedar a mano:** la app junta todas las deudas y propone la menor cantidad de transferencias (si Tomi le debe a Juan y Juan le debe a Facu, Tomi le paga directo a Facu).
3. **Pagar:** el que debe ve el alias del otro (con botón **Copiar**) y, cuando transfiere, toca **Ya le pagué**. El que cobra puede tocar **Ya me pagó** o **Recordarle por WhatsApp**. Si fue una parte nomás, se cambia el monto. **Anotar otro pago** sirve para pagos sueltos ("Yo le pagué a…" / "Me pagaron").
4. **Tu alias:** cada uno carga el suyo al final de Cuentas (Mercado Pago, Ualá, banco…).
5. Un gasto lo editan o borran quien lo cargó, quien pagó o un admin. Un pago lo anotan o deshacen los dos involucrados o un admin. En el Inicio aparece cuánto debés o te deben.

Las tablas nuevas se crean solas la primera vez que se abre la app: no hay que tocar Supabase.

## Cosas para saber

**Juntadas de antes de la app.** En una juntada ya cerrada, el que la armó, el anfitrión o un admin puede tocar **"¿Era de antes de la app? Que no cuenten las respuestas"** (abajo de Respuestas): nadie suma ni resta por voy / no voy / no respondió, y sigue contando quién fue y los horarios. Se puede deshacer. Las cargadas para atrás ya funcionan así.

**Cancelar.** Una juntada que viene o está en curso la puede cancelar el que la armó, el anfitrión, el organizador o un admin (abajo de todo en la juntada: **Cancelar evento**). Una que **ya terminó** solo la cancela un admin: deja de contar para la tabla y las estadísticas, pero las llegadas y salidas quedan guardadas. Con **Volver a contarla** (solo admins) vuelve a sumar como antes.

**El que arma la juntada ya va.** Al crearla, queda con "Voy" sin tener que confirmar (si al final no puede, lo cambia como cualquiera). No aplica a las cargadas para atrás.

**Borrar juntadas canceladas (admins).** En **Eventos**, deslizá una juntada cancelada hacia la izquierda: aparece un tachito; tocalo y confirmá con **¿Borrar?**. También desde la juntada: **Borrar del todo**. Se borra con sus respuestas; si tenía gastos, quedan en Cuentas sin juntada. Solo se pueden borrar las canceladas.

**Salir.** Arriba de todo dice **Juntadas**: al tocarlo se cierra la sesión (de todos tus grupos en ese celular) y vuelve a la pantalla principal (¿Cuál es tu grupo?). A la derecha está el nombre del grupo, que lleva a **Tus grupos**, y tu foto, que lleva a tu perfil.

**Supabase gratis pausa la base si no se usa.** Si pasa una semana sin actividad, Supabase la pone en pausa. Para evitarlo, Vercel llama una vez por día a `/api/keepalive`, que hace una consulta mínima (está configurado en `vercel.json`). Si igual se pausa, entrá a Supabase y tocá **Resume project**: los datos no se pierden.

**WhatsApp.** El botón **Mandar al grupo de WhatsApp** abre WhatsApp con el mensaje armado y vos elegís el grupo. También se puede mandar uno por uno, o recordarles solo a los que no respondieron. El envío 100% automático (sin tocar nada) necesita una cuenta de WhatsApp Business de Meta con plantillas aprobadas; quedó preparado en `src/lib/whatsapp/notifier.ts` pero no está activado.

**Fotos de perfil.** Cada uno sube la suya desde **Vos** (o el admin desde Admin). Se recortan cuadradas y se achican en el celular antes de subirlas (quedan en unos 30 KB), y se guardan en la misma base de Supabase: no hace falta configurar nada más. Igual que los nombres, las fotos se ven en la pantalla de entrada del grupo, o sea que las puede ver cualquiera que tenga el código o el link del grupo.

**Teléfonos.** Van en el formato de wa.me: 549 + característica sin el 0 + número sin el 15. Ej: `11 15 2345-6789` se carga como `5491123456789`. La app acepta varias formas de escribirlo y lo corrige sola.

**Si alguien se olvida el PIN:**
1. En la pantalla del PIN toca **Me olvidé el PIN** → **Pedírselo por WhatsApp**. Se arma un mensaje para el admin con un link directo.
2. El admin abre el link, pone un PIN nuevo en el recuadro "se olvidó el PIN" y se lo pasa.
3. Con ese PIN entra (y si quiere lo cambia desde **Vos**). Poner un PIN nuevo también desbloquea la cuenta si quedó bloqueada (se bloquea 15 minutos después de 5 intentos mal).

También se puede hacer a mano: **Vos → Admin → (la persona) → Cambiarle el PIN**. Conviene que cada grupo tenga **al menos dos admins**, así si uno se olvida el suyo el otro se lo cambia (la app avisa en Admin cuando hay uno solo).

**Si el único admin se olvida su PIN:** en Supabase, SQL Editor, corré esto cambiando el nombre y el código del grupo. Deja el PIN en `0000`:

```sql
update users
set pin_hash = '$2b$10$IEjYOL2DxoBxSbrHFH84rOdx1CL/6eDCUZndTfjg6l3NLGAOSbPt.',
    intentos_fallidos = 0, bloqueado_hasta = null
where nombre = 'Tu Nombre'
  and grupo_id = (select id from grupos where codigo = 'TS');
```

**Seguridad.** La base solo se usa desde el servidor de la app: todas las tablas tienen Row Level Security activado y sin permisos públicos, así que la clave pública de Supabase no sirve para leer nada. Los PIN se guardan cifrados (bcrypt) y los permisos (quién edita, quién cancela) se chequean en el servidor en cada acción. Cada consulta filtra por el grupo de la persona que entró, así que un grupo no puede leer ni tocar datos de otro.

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
- **Cuentas:** tablas `gastos`, `gasto_partes` y `pagos`, montos en centavos (`bigint`). Los cálculos (repartir, saldos, simplificar deudas, leer montos escritos a mano) están en `src/lib/cuentas.ts`, con tests.
- **App instalable:** `src/app/manifest.ts` (nombre, íconos, colores), íconos en `public/iconos/` y `src/app/icon.svg` / `apple-icon.png`, service worker mínimo en `public/sw.js` (no guarda datos en caché: solo muestra `offline.html` sin conexión). El botón de instalar está en `src/components/InstalarApp.tsx`.
- **Varios grupos por persona:** `users.cuenta_id` vincula los perfiles de una misma persona (uno por grupo). La cookie firmada `pib_perfiles` recuerda qué perfiles ya entraron en ese celular (con su `session_version`), para pasar de grupo sin PIN; si un admin le cierra las sesiones a un perfil, vuelve a pedirlo. Acciones en `src/app/acciones/grupos.ts`.
- **Grupos:** tabla `grupos` (código, nombre y configuración); `users` y `events` tienen `grupo_id`, y todo lo demás cuelga de ellos. Las funciones de `src/lib/datos/` reciben el `grupoId` del usuario de la sesión. La cookie `pib_grupo` recuerda el grupo en la pantalla de entrada. `asegurarEsquema()` en `src/lib/db.ts` migra sola una base vieja (sin grupos) al grupo `TS`.
- **Puntos de la tabla general:** se ajustan en `src/lib/calculos/puntos.ts` (constante `PUNTOS`). Las reglas por persona y evento (tardanza, irse antes, plantones…) están en `src/lib/calculos/reglas.ts` y las estadísticas (por persona, premios, asistencia por mes, mapa de calor) en `src/lib/calculos/estadisticas.ts`, todo con tests.
- **Estructura:**
  - `src/lib/datos/`: consultas a la base (solo servidor).
  - `src/app/acciones/`: Server Actions; cada una vuelve a verificar sesión y permisos.
  - `src/lib/permisos.ts`, `src/lib/rsvp.ts`, `src/lib/whatsapp/mensajes.ts`: reglas puras con tests.
  - `supabase/esquema.sql`: el esquema completo.
