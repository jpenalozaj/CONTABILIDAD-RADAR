# RADAR — backlog y decisiones del proyecto

Notas persistentes para retomar el trabajo entre sesiones. RADAR es un SaaS
contable/tributario chileno (React + Vite + Supabase, todo en `src/App.jsx`).

## Principio de arquitectura (no renegociable)

Ninguna clave/credencial real del usuario (Clave Tributaria del SII, llaves
de API de terceros como Fintoc) toca un servidor de RADAR ni de Supabase.
Todo pasa por un puente local (`tools/*-local-server.mjs`) que el propio
usuario corre en su máquina — ver `tools/README.md`. Cualquier diseño nuevo
que implique guardar una clave "cifrada en el servidor" (como hace Nubox con
su Integración SII) se descarta por defecto a menos que el usuario decida
explícitamente lo contrario.

## Plan: RADAR como app full stack propia (servidor + base SaaS)

Pedido del usuario (2026-11-20): "haz un plan para convertirla en una app
full stack". Aclarado con el usuario qué significa esto acá — confirmó
**"Servidor/API propia"** + **"Base para venderla como SaaS"** (no eligió
"puesta en producción real" como foco, aunque varias etapas de abajo la
requieren como prerequisito práctico).

**Diagnóstico de dónde está parada hoy, antes de planificar**: RADAR ya
tiene un backend real (Supabase: Postgres + Auth + RLS) — técnicamente ya
es "full stack" en el sentido mínimo. Lo que falta es una **capa de
servidor de confianza** entre el navegador y la base de datos. Hoy el
patrón es 100% "cliente habla directo con Postgres": `src/lib/sync.js`
hace `upsert`/`delete` directo contra una sola tabla genérica
(`radar_data`: `user_id`+`collection`+`row_id`+`payload jsonb`, ver
`supabase/schema.sql`) usando la `anon key`, y la única barrera de
seguridad es RLS (`auth.uid() = user_id`). Eso alcanza para aislar los
datos de cada cuenta entre sí, pero **no alcanza** para nada que requiera
un secreto o una regla que un usuario no deba poder saltarse editando el
request a mano: hoy no existe ningún `.env` server-side (`.env.example`
solo tiene las 2 variables públicas de Supabase) — cero secretos en
ningún lado todavía.

**Decisión de infraestructura para el servidor nuevo**: **Supabase Edge
Functions** (Deno), no un servidor Node/Express aparte. Razón: reutiliza
el proyecto de Supabase que ya existe (un solo dashboard, una sola cuenta,
nada nuevo que Jonas tenga que aprender a administrar además de lo que ya
usa) y resuelve los 3 casos reales de abajo sin necesitar un servidor
corriendo 24/7. El frontend (Vite/React) se despliega aparte en Vercel
como sitio estático — eso ya estaba planificado de una conversación
anterior (dominio `radarconsultores.cl`), sigue siendo el plan.

### Etapa 0 — Decisiones que solo puede tomar el usuario (bloquean las etapas de SaaS, no las de servidor)

- **Pasarela de pago**: Stripe (soporta Chile, mejor documentación/soporte,
  cobra en USD salvo que se configure CLP) vs. **Flow.cl** o Webpay
  (Transbank) — pasarelas chilenas, más naturales para cobrar en CLP a
  otros contadores y punto importante: **la suscripción de RADAR también
  necesita emitir boleta/factura electrónica al cliente** (un contador
  exige su propio comprobante tributario) — Flow ya resuelve esto
  nativo, Stripe no. Recomendación: Flow.cl, pero es la decisión del
  usuario, no se elige por defecto.
- **Modelo de cuenta**: ¿"1 login de Supabase Auth = 1 estudio contable"
  (como funciona hoy, cada fila ya vive bajo un solo `user_id`, cero
  migración) o necesita desde ya que 2+ personas del mismo estudio
  compartan las mismas empresas? Recomendación: arrancar con el modelo de
  hoy (más simple, ya funciona) y dejar "multi-usuario por estudio" como
  fase futura solo si un cliente real lo pide — migrar `radar_data` de
  `user_id` a un `estudio_id` compartido es una migración de datos real,
  no se hace especulativamente.
- **Planes y límites**: cuántos tiers (ej. Prueba/Básico/Pro), qué limita
  cada uno (n° de empresas, n° de trabajadores, uso de IA) y precio —
  nada de esto se inventa, lo define el usuario.

### Etapa 1 — Primer caso de uso real: "Generar Informe IA" por Edge Function [x] hecho

Ya identificado en una auditoría anterior (`security-review`): las 4
llamadas a `api.anthropic.com` (botones "Generar Informe IA" de las
evaluaciones F22/Tributario/Financiero/360, `src/App.jsx` líneas ~1155,
4429, 4618, 4671) nunca tuvieron API key — siempre caen al informe local
de respaldo sin avisar. Es el candidato ideal para la primera Edge
Function: bajo riesgo (no toca el modelo de datos ni RLS), beneficio
inmediato y visible, y sirve de plantilla para las siguientes.
- Una función `supabase/functions/generar-informe/index.ts`: recibe las
  respuestas de la evaluación + tipo (F22/Tributario/Financiero/360),
  arma el prompt (ya existe, hoy vive duplicado 4 veces en el cliente),
  llama a la API de Anthropic con la key guardada como secreto de Supabase
  (`supabase secrets set ANTHROPIC_API_KEY=...`, nunca en `.env` del
  frontend), devuelve el texto.
  - Nota (2026-11, misma sesión que el re-tema): los IDs de modelo que ya
    usa el código (`claude-sonnet-4-6`) hay que revisarlos contra los
    vigentes al momento de implementar esto — no asumir que siguen
    sirviendo.
- Las 4 llamadas del cliente cambian de `fetch("https://api.anthropic.com/v1/messages",...)`
  a `supabase.functions.invoke("generar-informe",{body:{...}})` —
  mismo *fallback* a informe local si falla, ya existe el patrón.
- Verificación posible en este sandbox: solo sintaxis/build — una Edge
  Function real requiere `supabase functions deploy` y un secreto real,
  no se puede probar end-to-end sin que el usuario la despliegue a su
  proyecto.

**Hecho (commit pendiente al cerrar esta sesión).** Un ajuste deliberado
sobre el diseño de arriba, decidido durante la implementación: la Edge
Function **no** arma el prompt ni recibe `{respuestas,tipo}` — recibe
directo `{prompt}` ya armado por el cliente, y solo hace la llamada HTTP
con el secreto. Razón: los 4 prompts (F22 itera años AT, los otros 3
iteran secciones/preguntas) son lo bastante distintos que duplicarlos en
TypeScript dentro de la función sería portar lógica de negocio a un
segundo lenguaje sin necesidad real — la única parte que *tiene* que vivir
en el servidor es la que toca el secreto, no la que arma el texto. Esto es
más simple que el diseño original de esta misma entrada y no cambia el
resultado para el usuario, así que se implementó así en vez de preguntar.
- `supabase/functions/generar-informe/index.ts`: recibe `{prompt}`,
  valida que exista, llama a Anthropic con `ANTHROPIC_API_KEY` (secreto de
  Supabase, nunca en el repo), devuelve `{text}` o `{error}`. CORS +
  manejo de `OPTIONS` (patrón estándar de Supabase Edge Functions). La
  verificación de JWT la hace la plataforma antes de que el request
  llegue al código (default de Edge Functions, no se desactivó) — solo un
  usuario ya logueado en RADAR puede gastar la cuota de Anthropic.
- Las 4 llamadas en `src/App.jsx` (F22V, TribV, FinV, R360V) cambiaron de
  `fetch("https://api.anthropic.com/v1/messages",...)` a
  `supabase.functions.invoke("generar-informe",{body:{prompt}})` — 3 de
  las 4 (Tributario/Financiero/360) resultaron ser un bloque byte-idéntico
  repetido, reemplazadas en una sola edición. El *fallback* a informe
  local si falla (`catch`→`genLocal()`) no se tocó, sigue igual.
- Verificado con `esbuild` (App.jsx completo + el `.ts` de la función por
  separado, Deno no está disponible en este sandbox) — no se pudo probar
  end-to-end: requiere que el usuario corra `supabase functions deploy
  generar-informe` y `supabase secrets set ANTHROPIC_API_KEY=...` contra
  su proyecto real antes de que el botón "Generar Informe IA" funcione de
  verdad (hasta entonces sigue cayendo al informe local, igual que antes).

### Etapa 2 — Modelo de datos de suscripción (tabla separada, nunca en `radar_data`)

Punto de seguridad clave: el estado de la suscripción **no puede** vivir
como una colección más dentro de `radar_data`, porque esa tabla es
escribible por el propio usuario vía RLS — cualquiera podría escribirse
a sí mismo `{"plan":"pro"}` con la `anon key` y su JWT válido. Necesita
una tabla nueva.

**Actualizado 2026-12 (Etapa 5 se adelantó, ver más abajo)**: la clave
primaria pasa de `user_id` a `estudio_id` — ahora quien paga/tiene un
plan es el estudio completo (compartido por todos sus miembros), no una
cuenta individual. `radar_data` y `portal_links` ya usan `estudio_id`
desde la migración de la Etapa 5; esta tabla todavía no está construida,
pero su diseño queda actualizado acá para cuando se construya:
```sql
create table suscripciones(
  estudio_id uuid primary key references estudios(id) on delete cascade,
  plan text not null default 'prueba',
  estado text not null default 'activa', -- activa|vencida|cancelada
  proveedor_customer_id text, proveedor_subscription_id text,
  periodo_fin timestamptz, updated_at timestamptz not null default now()
);
-- RLS: cualquier miembro del estudio SOLO puede leer esta fila (igual
-- que miembros_estudio/radar_data: membership, no ownership directo).
-- Ninguna policy de insert/update/delete para 'authenticated' -- solo la
-- Edge Function, con la service_role key (que ignora RLS), puede
-- escribir acá.
```
- Una segunda Edge Function `webhook-pago` recibe los webhooks del
  proveedor elegido en la Etapa 0 (pago exitoso/fallido/cancelación),
  valida la firma del webhook, y es la única que escribe en
  `suscripciones` (con la `service_role key`, guardada como secreto,
  igual que la de Anthropic — nunca en el cliente).

### Etapa 3 — Límites de plan

Una vez que existe `suscripciones`, hacer cumplir los límites del plan
(ej. "Prueba = máx. 1 empresa") con un trigger de Postgres `BEFORE INSERT`
sobre `radar_data` cuando `collection='empresas'`, que cuenta cuántas
empresas tiene ya ese `estudio_id` (antes `user_id` — ver Etapa 5) y lo
compara contra su plan — vive en la base de datos, no se puede saltar
desde el cliente aunque alguien edite el request a mano. Qué limita cada
plan es parte de la decisión de la Etapa 0.

### Etapa 4 — Onboarding de un nuevo estudio contable

Flujo real para vender a un contador distinto de Jonas: crear cuenta
(`AuthScreen`, ya existe, incluido login con Google desde la Etapa 5) →
primer login crea su `estudio` automático vía `bootstrap_estudio()` (ya
existe, Etapa 5) → fila en `suscripciones` con plan "prueba" por defecto
(trigger `on auth.users insert`, o la primera acción post-login) → plan
de cuentas IFRS por defecto ya existe como plantilla client-side,
confirmar que se siembra igual para cualquier cuenta nueva, no solo la de
Jonas → wizard de primera empresa (ya existe, `openNewE`/similar).

### Etapa 5 — Multi-usuario por estudio [x] hecho, adelantada

**Adelantada a esta etapa** (2026-12, misma sesión que el re-plan):
originalmente esta etapa decía "futura, no ahora, solo si algún cliente
real lo pide". El usuario, al resolver las 2 decisiones pendientes de la
Etapa 0, pidió explícitamente multi-usuario desde ya ("sera multiusuarios
pero cada uno se debe validar con una cuenta de google o correo
personal") — lo opuesto a la recomendación original. Dado el alcance real
(reescribe RLS existente, toca el único punto de origen de `userId` en
`Dashboard` y las 48 llamadas `loadCollection`/`saveCollection` que
dependen de él), se re-planificó formalmente en modo plan antes de tocar
código — plan completo en el historial de sesión, resumen de lo
implementado abajo.

- **Modelo**: `estudios` (tenant) + `miembros_estudio` (`user_id`+`rol`
  `owner`/`miembro`+`acceso_cartera_restringido`) + `invitaciones_estudio`
  (códigos de un solo uso para sumar un colega, mismo patrón que
  `portal_links`). `radar_data.user_id` y `portal_links.user_id` pasan a
  `estudio_id` — cualquier miembro del estudio lee/escribe todo, igual de
  amplio que antes podía el contador dueño único.
- **Funciones SECURITY DEFINER** (mismo patrón que `canjear_codigo_portal()`):
  `bootstrap_estudio()` (reemplaza `const userId=session.user.id` —
  primer login crea el estudio+membresía owner, login siguiente devuelve
  el existente), `canjear_invitacion_estudio()`, `listar_miembros_estudio()`
  (expone `email` vía `auth.users`, que no es accesible directo desde la
  API de datos — solo del estudio del propio llamador).
- **Permiso nuevo, pedido por el usuario a mitad del plan y no visto antes
  en el resto del proyecto**: un `owner` puede restringir a un `miembro` a
  ver solo ciertos **clientes de la Cartera** ("Mis Clientes" —
  confirmado con el usuario que se refería a ese módulo, no a las
  Empresas/libros contables). Tabla `miembro_clientes_cartera` (lista
  blanca por cliente) + flag `acceso_cartera_restringido` en
  `miembros_estudio` + función `tiene_acceso_cartera_cliente()`, aplicada
  dentro de las 4 policies de `radar_data` pero **solo** cuando
  `collection` es una de las 6 de Cartera (`cartera_clientes`/`cartera_iva`/
  `cartera_imposiciones`/`cartera_renta`/`cartera_honorarios`/
  `cartera_tramites`) — el resto de colecciones no se evalúa contra esto.
  Restricción todo-o-nada por cliente (no por pestaña dentro de un
  cliente), y nunca sobre Empresas (alcance confirmado explícitamente con
  el usuario, quedaría para una fase aparte si hiciera falta).
- **Módulo propio y aislado "Mi Estudio"** (nueva pestaña de nav global,
  componente `EstudioP`) — pedido explícito del usuario: la
  administración de usuarios no debe mezclarse con ninguna otra pantalla,
  para que un `miembro` no tenga ninguna vía (ni de UI ni de API) de
  cambiar permisos de otro. Un `owner` ve la lista completa con controles
  (invitar, eliminar, restringir Cartera); un `miembro` ve la misma lista
  de solo lectura, sin ningún botón — la protección real vive en las
  policies (owner-only), no en esconder botones.
- **Login con Google** en `AuthScreen` vía `signInWithOAuth` — requiere
  que el usuario habilite el provider en su Dashboard de Supabase
  (Authentication > Providers > Google, Client ID/Secret de Google Cloud
  Console), paso manual suyo, no se puede hacer desde acá.
- **3 archivos SQL**: `schema.sql`/`portal_trabajador.sql` quedan
  editados in-place (un proyecto nuevo del SaaS crea la forma final
  directo); `supabase/estudios.sql` (nuevo) es la migración real para la
  base ya existente de Jonas — backfill sin pérdida (`estudios.id` =
  `user_id` viejo, ninguna fila de `radar_data` cambia de valor) + rename
  de columna + retarget de FK + reinstalación de policies, todo
  idempotente. **El usuario debe correr `supabase/estudios.sql` una vez
  en su proyecto real** antes de que nada de esto funcione — no se pudo
  ejecutar ni probar contra una base real en este sandbox (sin
  credenciales Supabase ni `psql`), solo revisión manual de las policies.
- **Fuera de alcance de esta pasada, anotado a propósito**: sin permisos
  granulares dentro del estudio más allá de lo de arriba; `aLog()` (el
  log de actividad) sigue sin registrar **qué miembro específico** hizo
  cada acción, solo que fue alguien del estudio — mejora futura barata
  (agregar `actorUserId`/`actorEmail` a cada entrada de `log`), no
  bloqueante; un usuario con 2+ membresías (perteneciente a 2 estudios)
  no se soporta, `bootstrap_estudio()` asume una sola membresía por
  usuario — fase aparte (selector de estudio al iniciar sesión) si hace
  falta.

### Lo que esto NO cambia

- El principio de arquitectura de arriba (ninguna clave real del usuario
  del SII/Previred/Fintoc toca un servidor) sigue intacto — las Edge
  Functions nuevas son para *secretos de RADAR* (API key de Anthropic,
  credenciales del proveedor de pago), nunca para credenciales del
  usuario. Los puentes locales (`tools/*-local-server.mjs`) no se tocan.
- El patrón `radar_data` + RLS para las ~20 colecciones de negocio
  (empresas, asientos, remuneraciones, plan de cuentas, etc.) **no se
  reescribe** — sigue siendo client-directo-a-Postgres, que es correcto
  para datos que ya están bien aislados (antes por `user_id`, ahora por
  `estudio_id` — Etapa 5). El servidor nuevo es solo para lo que
  genuinamente necesita un secreto o una regla que no se le puede
  confiar al cliente (IA, pagos, límites de plan).

### Orden de ejecución

Etapa 1 y Etapa 5 son independientes de la Etapa 0 y ya se ejecutaron
(Etapa 5 adelantada — ver su propia entrada arriba). Las Etapas 2-4
siguen bloqueadas por las decisiones de la Etapa 0 (proveedor de pago,
planes/precios), y ahora dependen además de `estudio_id` en vez de
`user_id` (diseño ya actualizado en la Etapa 2). Cada etapa se
implementa, verifica y commitea por separado, mismo ritmo que el resto
del proyecto.

## Fases pendientes (identificadas, no todas diseñadas en detalle)

**Revisión de diseño/correctitud (sesión del 2026-10-06)**
- [x] Fase A — Asiento de Remuneraciones con cuentas reales (no inventadas), desglosado en subcuentas, un asiento por centro de costo; Score del Portal Cliente calculado automático (A-D) desde Liquidez/Endeudamiento/Resultado en vez de depender de una pregunta manual — hecho, commit `ef2621e`.
- [x] Fase B — Nuevo componente `Sw` (toggle lima) reemplaza los 3 checkboxes binarios nativos del navegador; `accent-color` global para los checkboxes de selección en tablas; tarjetas de KPI del Portal Cliente con fuente adaptable + monospace + word-break (ya no se desbordan) — hecho, commit `59e1c7f`.
- [x] Fase C — Nav de Contabilidad: cada grupo (Resumen/Registro/Procesos/Libros/Reportes/Configuración) es ahora su propio menú desplegable (`CONTAB_TAB_GROUPS`, componente `ContabP`), se abre el grupo de la pestaña activa automáticamente. Asientos: filtro por mes/tipo de comprobante/origen, campo `tipo` (Ingreso/Egreso/Traspaso) elegido como segmented-control al crear un asiento manual, campo `origen` (manual/centralizacion/sii/csv/conciliacion/depreciacion/recurrente) tageado en los 6 puntos donde RADAR genera asientos automáticos — hecho, commit `6c7a20c`.
- Principio del usuario: usar Buk/Nubox como referencia *funcional*, no visual — RADAR debe verse distintivo y propio (lima/verde oscuro/`rd-tilt`/garabato/JetBrains Mono), nunca "improvisado" ni inconsistente entre pantallas.
- [x] Revisión completa contra la skill `apple-design` — ya estaba bien resuelto de antes: `button:active{scale(.97)}` (feedback instantáneo al presionar) y una regla global `@media(prefers-reduced-motion:reduce){*{...}}` que ya neutraliza toda animación/transición de la app. Hallazgo grande corregido: 23 `confirm()`/`alert()` nativos del navegador reemplazados por `DialogHost`/`rdConfirm()`/`rdAlert()` (modal propio, "materializa" con scale-in, destructivo en rojo) — hecho, commit `fcf3933`. De paso, el menú desplegable de Contabilidad (Fase C) ahora "crece" desde arriba al abrirse en vez de aparecer de golpe (clase `.rd-pop-in`, consistencia espacial).
- Nota para el futuro: `rdConfirm()`/`rdAlert()` son las funciones a usar para cualquier confirmación o aviso nuevo — nunca volver a usar `confirm()`/`alert()` nativos.

**Remuneraciones**
- [x] Fase 1 — separar Trabajador (ficha) de Liquidación (histórico) — hecho, commit `ff6ad3c`.
- [x] Fase 3 — Historial por trabajador (vista `vw==="historial"` en `RemP`, botón "Historial" en la ficha) — hecho.
- [x] Fase "panel" — rediseño del panel principal (período vigente, UF/UTM como variable, accesos como tarjetas, liquidaciones agrupadas por período) y lista de Trabajadores con stats — hecho, commit `70eadc5`.
- [x] Fase "ficha completa" (1/5) — Historial fusionado en la Ficha de Trabajador con pestañas Resumen/Liquidaciones/Documentos("Próximamente")/Vacaciones("Próximamente") — hecho, commit `7f476fd`.
- [x] Fase "estilo Buk" — header tipo banner en la ficha (gradiente lima + avatar + badge Activo/Inactivo), pestañas con el subrayado garabato de la nav de Contabilidad, tarjetas de período clicables en el panel principal — hecho, commit `06fe6e6`.
- [x] Fase 2 — Proceso de cierre de mes: colección `procesos_rem` (estado Iniciado/En Revisión/Pagado por período), vista `vw==="proceso"` (como "Procesos de Septiembre" de Buk) con checklist de entregables — Liquidaciones generadas y Centralizado son reales, Liquidaciones PDF/Previred/Libro Electrónico quedan "Próximamente" hasta que existan esos generadores. De paso se corrigió un bug real: `genAsiento` sumaba TODAS las liquidaciones de todos los períodos en un solo asiento (y las duplicaba si centralizabas dos veces) — ahora centraliza un período a la vez — hecho, commit `d3c4299`.
- [x] Fase "ficha completa" (2/5) — Buscador por nombre/RUT (normalizado) en las listas de Trabajadores y Liquidaciones, oculta períodos sin coincidencias — hecho, commit `8a58855`.
- [x] Fase "ficha completa" (3/5) — Vista `vw==="comprobante"` en `RemP`: clickear una liquidación en cualquier lista (panel principal, Proceso de cierre, Liquidaciones de la ficha) abre un comprobante de solo lectura imprimible (Haberes/Descuentos/Líquido/Costo empresa, `ReportHeader` + clase `report`) en vez de ir directo al formulario; "Editar" queda como botón explícito aparte — hecho, commit `76eb745`.
- [x] Fase "ficha completa" (4/5) — Wizard de 3 pasos (componente `WizSteps`) para Nuevo Trabajador (Datos básicos → Previsionales → Contrato) y para Nueva Liquidación (Trabajador → Variables del mes → Vista previa de cálculo). Solo aplica a la creación — editar una ficha o liquidación existente sigue siendo una sola pantalla con todo visible, no se tocó ese flujo — hecho, commit `999d379`.
- [x] Fase 1b — Portal del trabajador: cuenta Supabase Auth propia por trabajador (decisión del usuario, no link-sin-cuenta), vinculada por código de invitación de un solo uso. Nueva tabla `portal_links` + policy RLS adicional de solo lectura sobre `radar_data` (se combina con la del contador, nunca la reemplaza) + función `canjear_codigo_portal()` con `SECURITY DEFINER` para que el canje se valide 100% server-side (ver `supabase/portal_trabajador.sql`, requiere correrlo a mano en el SQL Editor — no se pudo probar contra una base de datos real en esta sesión, sandbox sin credenciales Supabase). Se entra agregando `#portal` a la URL de RADAR — app separada (`PortalTrabajador` en `App.jsx`) con su propio login/activación por código/lista de liquidaciones/comprobante (reusa `LiquidacionComprobanteCard`, extraído como componente compartido). Visibilidad controlada por el contador: solo ve liquidaciones de períodos que ya están "Pagado" en `procesos_rem` — hecho, commit `fba81cf`.
- [x] Fase 4 (parcial) — Documentos del cierre: Libro de Remuneraciones XLSX corporativo (una fila por trabajador, fila de totales, descargable desde Proceso de cierre — es un registro interno sin formato oficial fijo, sin riesgo de inventar nada) y Nómina Bancaria XLSX en formato genérico (RUT/Nombre/Banco/Tipo de Cuenta/N° Cuenta/Monto, para adaptar a la plantilla del banco del usuario — nuevos campos Banco/Tipo de Cuenta/N° Cuenta en la ficha del trabajador). "Archivo de pago Previred" y "Libro Electrónico (LRE)" NO se implementaron — movidos a Bloqueadas, mismo criterio que DJ 1887/1879: ambos tienen un formato oficial fijo que no se puede fabricar sin la especificación exacta. De paso se corrigió un bug real preexistente: `labelPeriodo` estaba declarado después del branch `vw==="proceso"` que ya lo usaba, causando "Cannot access before initialization" al abrir esa vista (TDZ) — hecho, commit `2c327e4`.

- [x] Comprobante de centralización de Remuneraciones: AFP + Salud + Seguro de Cesantía quedaban desglosados en 3 cuentas de pasivo distintas (`AFP por Pagar`/`Salud por Pagar`/`Seg Cesantia por Pagar`) — no refleja la realidad, se pagan todas juntas en una sola planilla a Previred. Ahora `genAsiento` suma las tres en una sola línea contra la nueva cuenta leaf `2.1.03.006 Imposiciones por Pagar` (migración aditiva). El Impuesto Único y el Líquido siguen separados (van a acreedores distintos: SII y el trabajador). Las cuentas granulares viejas quedan en el plan de cuentas sin usar por ningún generador automático — hecho, commit `385ff2b`. Nota: Inmobiliaria Cruzero es un cliente real del usuario, hoy usado para pruebas — tratar sus datos con el mismo cuidado que producción.
- [x] Reforma de Pensiones (Ley 21.735) en `calcRem` — 3 cotizaciones nuevas, **100% de cargo del empleador** (nunca se descuentan del trabajador ni restan del líquido): `reformaCuentaObligatoria` (0,1%, se declara junto a la cotización obligatoria AFP), `expectativaVida` (NO es tasa fija — es lo que falta para llegar al tope combinado Expectativa de Vida + SIS = 2,5%, una vez descontado el SIS real de la AFP del trabajador), `rentabilidadProtegida` (0,9% desde agosto 2026, sube a 1,5% en agosto 2027). Verificado campo por campo contra una planilla real pagada de Previred (Inmobiliaria Cruzero, agosto 2026) + el layout oficial `FormatoLargoVariablePorSeparador.pdf` + el PPT oficial "Cambios Reforma Agosto 2026" — todo concilia exacto. Las 3 suman a `costoEmpresa` y a la cuenta "Imposiciones por Pagar" del asiento de centralización. Tasas editables en el panel de Remuneraciones (detalle "Parámetros de la Reforma Previsional") porque no tienen fuente de auto-fetch y la ley las sube en tramos — mismo criterio que la tasa de Honorarios — hecho, commit `8c7de1c`.
  - [x] Seguro de Accidentes del Trabajo (Ley 16.744) en `calcRem` — a diferencia del SIS (tasa nacional única), esta SÍ depende de la empresa (ISL básica 0,93% vs. Mutual privada o recargo por siniestralidad), así que vive como campo editable por empresa (`eObj.tasaMutual`, nueva sección "Previsional" en la ficha de Empresa) con default legal 0,93% para empresas nuevas — instrucción explícita del usuario: "para Cruzero utiliza el del archivo, para las empresas nuevas usa el criterio legal" (coinciden: la planilla real de Cruzero confirma exactamente 0,93%, sin recargo). Verificado al peso: $8.282 sobre $890.495 imponible, exacto contra la planilla pagada del ISL. 100% de cargo del empleador, suma a costoEmpresa y a "Imposiciones por Pagar" — hecho, commit `d298ea6`.
  - [x] Corregido: el SIS **no depende de la AFP** — confirmado con fuente oficial (Superintendencia de Pensiones, oficio trimestral) y con la liquidación real de Mitzy Seguel: es una tasa única nacional (1,78% para agosto-octubre 2026), antes vivía duplicada 7 veces dentro de `params.afp[k].sis` — modelo de datos incorrecto, no solo un valor desactualizado. Ahora `params.sis` vive aparte, se auto-actualiza con el mismo puente local de Previred que las tasas AFP (`tools/previred-core.mjs` ya extraía un solo valor de SIS y lo duplicaba sin sentido — corregido para devolverlo una vez), editable a mano en "Parámetros de la Reforma Previsional" si el puente no está corriendo. Verificado byte-exacto contra la liquidación real de Mitzy + la planilla pagada: afpMonto $101.962, sisMonto $15.851, reformaCuentaObligatoria $890, expectativaVida $6.412, rentabilidadProtegida $8.014 — los 5 calzan al peso — hecho, commit `c942fe2`.
  - **Archivo de pago Previred — layout confirmado completo** (105 campos, formato variable por separador ";" — docs oficiales `FormatoLargoVariablePorSeparador.pdf`, `FormatoLargoFijoPorPosicion.pdf`, `PPT-Cambios-Reforma-Agosto-2026.pdf`, todos provistos por el usuario). Tabla de códigos AFP confirmada: Cuprum=03, Habitat=05, Provida=08, PlanVital=29, Capital=33, Modelo=34, Uno=35. Generador del archivo (.txt) **aún no construido** — siguiente paso de esta fase, bloqueado solo por la pregunta del ISL de arriba para no tocar el motor de cálculo dos veces. Ya NO está en Bloqueadas (se desbloqueó con los documentos reales que pasó el usuario) — mover de vuelta a Bloqueadas solo si el usuario lo pide.

**Honorarios**
- [x] Módulo completo — componente `HonorariosP` (3 vistas: Boletas/Libro de Retención/Certificado Anual), nueva cuenta leaf `2.1.01.004 Honorarios por Pagar` (con migración aditiva para empresas ya creadas), cada boleta genera su asiento automático (Gasto Honorarios 5.2.02.001 / Retención Honorarios 2.1.02.002 / Honorarios por Pagar 2.1.01.004) al guardarla. La tasa de retención (`HONORARIOS_TASA_DEFAULT=15.25`) es un campo editable por boleta, no un parámetro de sistema de solo lectura — a diferencia de UF/UTM/Previred, cada boleta debe conservar la tasa vigente al momento de emitirse porque la ley la sube en tramos hasta 17% hacia 2028 — hecho, commit `c59c5c7`.

**Contabilidad / SII**
- [x] Resumen IVA Ventas/Compras — tab nuevo en Reportes, Neto/Exento/IVA/Total por período para Ventas y Compras + IVA Determinado (a pagar/remanente). Suma las Notas de Crédito/Débito con su signo correcto (`signoDocTributario`) — hecho, commit `72ceeae`.
  - ⚠️ Hallazgo sin corregir (fuera de alcance de este commit): el Libro de Compras/Ventas (`LibroCV`, `todosGrupos`) suma neto/exento/iva/total de TODOS los documentos con el mismo signo, incluidas las Notas de Crédito — que en el SII reducen el total, no lo aumentan. Si una empresa tiene NC en un período, el total que muestra el Libro de Compras/Ventas (y por lo tanto la comparación "¿coincide con el RCV oficial del SII?") queda sobrestimado. No se corrigió ahí directamente en esta sesión porque tocar esa lógica compartida sin poder verificar contra un RCV real del SII (sandbox sin acceso a sii.cl) es arriesgado — confirmar con el usuario antes de aplicar el mismo `signoDocTributario` en `LibroCV`.
- [x] Libro de Caja / Libro de Ingresos y Egresos (régimen Pro Pyme Transparente) — libro en base caja, solo movimientos que tocan cuentas 1.1.01.x (Disponible), saldo acumulado real sobre todo el historial, Ingresos/Egresos/Resultado del período (= base tributaria de ese régimen). Filtros cuenta/año/mes, CSV — hecho, commit `77d2822`.
- [x] Asistente de Centralización general — tab en Procesos que junta depreciación de Activos Fijos pendiente + asientos recurrentes pendientes del mes, "Generar todo" o uno por uno. Se extrajo `calcularDepreciacionActivo()` y `generarCentralizacionPendientes()` como funciones de módulo compartidas (antes la lógica vivía duplicada dentro de `ActivosFijos` y `Asientos`); el generador usa un solo contador de número de asiento para ambos tipos juntos para que no se dupliquen números — hecho, commit `4b299b8`. Remuneraciones mantiene su propio asistente dedicado (Proceso de cierre), no se tocó.
- [x] Importación SII v2 — wizard de 3 pasos (periodo → traer documentos automatico/CSV → revisión por pestaña Compras/Ventas), asignación de cuenta por documento (select por fila + aplicar en lote a seleccionados), modal de "Cuadratura de documentos" (Ajustar al Neto/Ajustar al Total/No ajustar — esta última absorbe la diferencia en la nueva cuenta leaf `5.2.03.005 Diferencias de Cuadratura SII`, con migración aditiva), "Confirmar e importar" crea todos los asientos de compras+ventas revisadas de una sola vez (creación en lote real), nueva colección `importaciones_sii` con Historial por período/tipo/fuente y botón "Actualizar" (re-trae ese período desde el puente local para revisar antes de reemplazar). Fuera de este alcance, documentado explícitamente: la pestaña "Honorarios" dentro del wizard (`tools/sii-local-server.mjs` no expone boletas de honorarios, solo compras/ventas — no se fabricó esa fuente) y la separación estructural "movimientos vs. Centralización" (exigiría un estado "borrador" en el modelo de asientos que hoy no existe; los reportes de Contabilidad leen `entries` ya posteados directamente) — hecho, commit `457c064`.
- [x] Conciliación Bancaria v2 — panel de Cuentas Bancarias (saldo contable + fecha de última cartola por cuenta, reemplaza el `<select>` ciego), nueva colección `cartolas` con Historial de Cartolas (totalMovs/contabilizados/generados/pendientes por archivo subido), conciliación en lote (seleccionar varios pendientes y aplicar la misma contracuenta), y panel de "Reglas de conciliación por palabra clave" administrable directamente en la pantalla (reusa `reglas_categorizacion`, que ya comparte con "Por Clasificar"). El matching lado a lado sigue siendo la tabla inline con sugerencia (exacta/parcial/ambigua/regla/sin match) que ya existía, ahora con las etiquetas "Coincidencia exacta/parcial" explícitas — no se rediseñó como panel de dos columnas — hecho, commit `cbb74f0`.
**RRHH** (usuario confirmó: "sí, todas las funciones")
- [x] Control de Asistencia v1 — colección `asistencia` (ausencia injustificada, licencia médica, permiso con/sin goce), CRUD en pestaña "Asistencia" de la ficha del trabajador, y **el cálculo de la liquidación (`calcRem`) ya descuenta el sueldo base automáticamente** en proporción a los días sin goce + días de licencia médica del período (permisos con goce no descuentan nada). Se precarga solo al elegir trabajador/período en Nueva Liquidación, queda editable. Licencia médica: se excluye del sueldo que paga la empresa pero el monto del subsidio Isapre/Fonasa/Mutual NO se calcula (fuera de alcance, se gestiona aparte) — hecho, commit `9be7624`.
  - Pendiente dentro de esta misma fase si se necesita más adelante: registro de asistencia diaria real (marcaje entrada/salida) — integración con hardware/app de marcaje queda fuera de alcance de RADAR, esto es solo el registro de eventos tipo ausencia/licencia/permiso por rango de fechas.
- [x] **Multi-faena en Remuneraciones (Etapa 1 de 3, plan "modernizar Remuneraciones")** — pedido explícito del usuario: RADAR se vende como producto, no solo lo usa Jonas, y un trabajador puede estar en más de una faena/obra/contrato el mismo mes (típico en construcción/minería) — confirmó que la mecánica de reparto "depende del cliente/rubro, no hay una sola regla", así que el modelo tenía que ser flexible, no un switch rígido. Antes de implementar se planificó formalmente (modo plan, plan guardado y aprobado) en 3 etapas; esta es la primera.
  - `Liquidación` gana `asignaciones:[{centroCostoId,dias,monto}]` (`emptyF`) — reemplaza `centroCosto` como fuente de verdad para el reparto contable, pero `centroCosto` se mantiene sincronizado con la primera asignación (compatibilidad: el comprobante y cualquier vista vieja lo siguen leyendo igual).
  - Formulario de Liquidación: el selector de Centro de Costo de siempre sigue funcionando igual con 1 sola faena (cero fricción nueva para el caso simple); un link "+ Repartir en más de una faena" lo expande a filas editables (centro de costo + días), con "+ Agregar faena" y una `x` para quitar.
  - `genAsiento` (la centralización contable) ya no agrupa la liquidación COMPLETA por un solo centro de costo — nueva función `asignacionesDe(r)` calcula, para cada liquidación, qué fracción de su gasto le corresponde a cada centro de costo (por días, o por monto si se edita a mano), y cada componente del asiento (sueldos, imposiciones, líquido, etc.) se reparte proporcionalmente. Liquidaciones viejas sin `asignaciones` guardado (o con una sola) caen en el caso simple -- una fracción de 1, comportamiento idéntico a antes, sin necesidad de migrar datos.
  - El comprobante de liquidación (`vw==="comprobante"`) ahora muestra todos los centros de costo involucrados (unidos con "/") si la liquidación quedó repartida, en vez de solo el primero.
  - **Alcance deliberadamente acotado en esta primera pasada**: el reparto solo se calcula por días (proporcional); el campo `monto` por asignación existe en el modelo de datos para una edición manual futura, pero el formulario todavía no expone un input de monto editable por fila — se decidió así para no multiplicar la complejidad de la primera versión (¿qué pasa si se edita monto pero no días, etc.?) antes de confirmar que el mecanismo de días solo ya cubre el caso real.
  - Verificado: `esbuild` limpio + un script Node aislado con datos sintéticos (trabajador repartido 12/18 días entre 2 faenas + un trabajador simple sin repartir) confirmando que la suma de los asientos generados por centro de costo da exactamente el mismo total que sin repartir (conservación del monto, sin diferencia de redondeo en el caso probado) + maqueta HTML de los 2 estados del bloque nuevo del formulario — no se pudo probar centralizando una liquidación real dentro de la app (sandbox sin Supabase, mismo límite de siempre).
- [x] **Control de Habilitación (Etapa 2 de 3, plan "modernizar Remuneraciones")** — para contratistas mineros (y potencialmente otros rubros) que necesitan controlar cursos/certificados/licencias antes de entrar a una faena, con seguimiento de en qué paso está cada proceso, no solo un check sí/no. Sigue el mismo patrón ya probado de `asistencia` (colección estándar prevIds/loadCollection/saveCollection, pestaña nueva en la ficha del trabajador).
  - Nueva colección `habilitaciones`: `{id,empresaId,trabajadorId,nombre,pasos:[{id,nombre,estado,responsable,vencimiento,notas}]}`. **No se hardcodeó ninguna plantilla de pasos de minería** — el usuario arma los pasos de cada habilitación a mano, porque confirmó que varía por cliente/rubro y no hay una especificación oficial única que fabricar (mismo criterio que DJ 1887/Previred).
  - Nueva pestaña "Habilitación" en la ficha del trabajador, junto a Resumen/Liquidaciones/Asistencia/Documentos/Vacaciones (el stub "Documentos" sigue siendo otro alcance, sin tocar).
  - A diferencia de Asistencia (solo alta/baja), acá sí hace falta editar: "Editar" reabre el formulario completo (nombre + pasos con estado/responsable/vencimiento, agregar/quitar filas), y cada paso además tiene un botón de toggle rápido "Marcar completo" en la lista, sin reabrir el formulario.
  - Alertas de vencimiento: un paso con vencimiento vencido se resalta en rojo, uno a 30 días en ámbar — puramente visual dentro de la app (RADAR no tiene infraestructura de envío de correos/notificaciones en ningún módulo, igual que los recordatorios de F29 o Cartera). Un banner en el panel principal de Remuneraciones ("N habilitaciones vencidas · N por vencer") avisa sin tener que entrar a cada ficha.
  - Verificado con `esbuild` limpio + maqueta HTML del bloque completo (banner + tarjeta con 3 pasos: completo/vencido/próximo) — no se pudo probar dentro de la app real (sandbox sin Supabase, mismo límite de siempre).
- [x] **Piloto visual en Remuneraciones (Etapa 3 de 3, plan "modernizar Remuneraciones")** — después de que las dos etapas funcionales de arriba quedaron listas, se ejecutó el piloto visual acotado que el usuario pidió (interfaz "anticuada", probar primero en un solo módulo antes de propagar — mismo criterio que el efecto vidrio en Portal Cliente).
  - **Jerarquía visual (listas densas → lista contenida)**: las 6 listas de `RemP` que repetían el mismo patrón "cada fila es su propia tarjeta con sombra+borde apilada con 8px de separación" (Trabajadores, Liquidaciones por año en la ficha, Asistencia, Entregables del cierre, Liquidaciones del Proceso, Liquidaciones agrupadas por período del panel principal) pasaron a un patrón de **una sola tarjeta contenedora con filas separadas por hairline** (mismo patrón que ya usaba Habilitación desde la Etapa 2, ahora generalizado) — nueva clase `.rd-row-hover` (tinte de fondo `var(--sf2)` al pasar el mouse sobre la fila, sin lift/sombra individual) en vez de que cada fila compita visualmente con sombra propia. Resultado: menos ruido visual apilado, más aire real entre grupos (año/período), sin agregar scroll extra.
  - **Interacción en línea nueva**: la lista de Trabajadores ganó un toggle `Sw` de Activo/Inactivo directo en la fila (antes había que abrir la ficha completa, bajar hasta el switch, y guardar solo para marcar a alguien inactivo) — nueva función `toggleActivoT`, mismo patrón de toggle inmediato que ya usa `toggleEstadoPaso` de Habilitación.
  - **Navegación interna revisada, sin cambios**: se revisaron los 6 estados de `vw` de `RemP` (`list`/`form`/`comprobante`/`trabajadorForm`/`trabajadores`/`proceso`) buscando si se podían aplanar — ya están consolidados de fases anteriores (la ficha unificada de "ficha completa" fusionó alta/edición/historial en un solo `trabajadorForm`, el comprobante de solo lectura ya es una vista aparte del formulario a propósito) y cada uno cubre un propósito real y distinto; no se encontró nada que aplanar sin perder una distinción ya decidida, así que se dejó intacta.
  - **Alcance deliberado**: solo `RemP` (Remuneraciones) — no se propaga a otros módulos hasta que el usuario confirme viéndolo en la app real, mismo criterio que el efecto vidrio.
  - Verificado con `esbuild` limpio + maqueta HTML/Playwright comparando el patrón antes/después de la lista de Trabajadores (tarjetas apiladas vs. lista contenida + toggle) — no se pudo probar dentro de la app real (sandbox sin Supabase, mismo límite de siempre).
- [ ] Vacaciones.
- [ ] Documentos y Firma.

**Cartera de Clientes (privado del contador — distinto del Portal Cliente)**
- [x] Módulo completo v1 — nav global nuevo "Mis Clientes" (`CarteraP`/`CarteraClienteDetalle`, mismo patrón que "Inicio"/"Empresas": no depende de la empresa activa). Reemplaza la planilla `Control_Contable_Clientes.xlsx` que el usuario usaba para su propia gestión de cartera — nunca lo ve ningún cliente, es sólo para Jonas. 5 colecciones nuevas (`cartera_clientes`, `cartera_iva`, `cartera_imposiciones`, `cartera_renta`, `cartera_honorarios`, `cartera_tramites`) siguiendo el patrón estándar de colección (prevIds/loadCollection/saveCollection). Lista de clientes con dashboard (clientes activos, IVA/Imposiciones pendientes del mes, honorarios por cobrar) + buscador por nombre/RUT (usa `normRut` de `lib/rut.js`); ficha por cliente con banner "estilo Buk" + 6 pestañas (Resumen/IVA Mensual/Imposiciones/Renta Anual/Honorarios/Trámites), tablas editables en línea (sin modal de "agregar" por fila — se agrega un período nuevo y se edita directo en la celda) para IVA/Imposiciones/Renta/Honorarios, lista de tarjetas para Trámites Puntuales (no son periódicos). **Decisión de seguridad deliberada**: la hoja "Imposiciones" de la planilla original traía columnas Usuario/Clave de Previred en texto plano — se descartaron a propósito, nunca se replicaron en RADAR/Supabase (viola el principio no-negociable del proyecto). Semilla única al primer uso: los 16 clientes reales de la hoja "Resumen Clientes" (RUT, nombre, tipo, responsable, qué servicios le aplican) — sólo el registro, nunca el historial mensual de 2026 que traía la planilla (eso lo va llenando el usuario desde ahora; dijo explícitamente que empezaría a usarlo ya con datos reales de Imposiciones del mes en curso) — hecho, pendiente de commit en esta sesión.
  - Nota para el futuro: si se pide reportes/exportables de esta sección (ej. XLSX de la cartera completa, recordatorios de vencimiento), seguir el mismo criterio que Remuneraciones/Honorarios — sólo generar formatos sin especificación oficial fija (este módulo es 100% interno, no hay riesgo de "inventar" un formato del SII aquí).
- [x] Selector de mes (flechas ‹ mes › arriba de la lista, todo se recalcula para el período elegido) + las tarjetas "IVA pendiente"/"Imposiciones pendientes" del dashboard ahora son botones que filtran la lista a esos clientes — hecho.
- [x] Estados de IVA/Imposiciones reemplazados por el flujo real del usuario (antes era un "En Proceso" genérico que no significaba nada concreto): **Pendiente → Monto Enviado a Cliente → Completado**, con **DNP** ("Declarada y no pagada" — el cliente avisa que no tiene fondos, queda pendiente de pago durante el mes, mismo término que usa el usuario) como estado paralelo, y **No Aplica** sin cambios. Confirmado explícitamente por el usuario que IVA sigue el mismo flujo que Imposiciones (declarar F29 → avisar monto a pagar → cliente transfiere), así que comparten los mismos 5 estados y la pestaña IVA ganó un campo "Monto $" igual al de Imposiciones (antes solo tenía Vencimiento/Notas) — hecho.
  - Flujo real documentado por el usuario (Imposiciones): descarga el archivo desde Buk → revisa y borra los trabajadores con imponible $0 → carga el archivo a Previred → avisa el monto al cliente para que transfiera (estado pasa a "Monto Enviado a Cliente") → si el cliente no tiene fondos queda en "DNP" (lo paga más adelante en el mes) → al recibir la transferencia paga en Previred y pasa a "Completado". Los estados de Renta Anual (`CARTERA_RESULTADOS_RENTA`) y Trámites (`CARTERA_ESTADOS_TRAMITE`) NO se tocaron — son flujos distintos, no se preguntó por ellos.
- [x] **IVA e Imposiciones se pagan contra mes vencido** — instrucción explícita del usuario. En octubre se gestiona/paga lo devengado en septiembre, nunca el mes calendario en curso (ese se paga recién el mes siguiente). Nuevo helper `periodoVencidoCartera()` (`shiftPeriodoCartera(periodoActualCartera(),-1)`): el selector de mes del dashboard de `CarteraP` ahora parte ahí por defecto (no en el mes de hoy — en el mes de hoy casi nunca hay nada que mostrar todavía), botón "Volver al período vigente" apunta al mismo lugar, y los botones "+ Periodo" de las pestañas IVA/Imposiciones en la ficha del cliente (`addIva`/`addImp`) usan el mes vencido en vez del actual. Renta Anual (es por año tributario) y Honorarios (cobro propio del usuario) NO siguen esta lógica — se dejaron con el mes/año calendario real a propósito, no se preguntó por ellos — hecho.

**Portal Cliente**
- [x] Resumen Tributario (PPM/Renta/IVA/Utilidad) — nueva sección propia en `PortalP` (separada de la grilla de KPIs Activos/Pasivos/etc., decisión explícita del usuario), con su propio disclaimer ("Estimado... no reemplaza la declaración oficial F29/F22"). Decisiones confirmadas con el usuario antes de implementar:
  - **Tasa PPM**: campo nuevo `eObj.tasaPPM` (default 1%), editable en Empresa > Tributario, mismo patrón que `tasaMutual` — el SII la fija por empresa según su historial, no es un número nacional único.
  - **Tasa IDPC / Impuesto a la Renta**: campo nuevo `eObj.tasaIdpc` (default **12,5%**, no 25%). Antes de hardcodear busqué la tasa vigente y los resultados eran contradictorios (tasa histórica 25% vs. rebaja transitoria Ley 21.755 a 12,5% para años comerciales 2025-2027, con un proyecto de reconstrucción nacional en trámite que podría volver a cambiarla) — el usuario confirmó explícitamente usar 12,5%. El Impuesto a la Renta estimado **solo se calcula para régimen "Pro Pyme General (14 D N°3)"** (confirmado con el usuario, es el régimen por el que se empezó); para cualquier otro régimen la tarjeta muestra "No disponible para régimen X" en vez de inventar una fórmula no verificada (Transparente no paga IDPC a nivel empresa, por ejemplo).
  - **Fórmulas**: `Utilidad {año}` = ingresos−gastos del año en curso (igual que el "Resultado" de arriba pero acotado al año, no todo el historial). `PPM {año} (estimado)` = ingresos del año × tasaPPM. `Impuesto a la Renta estimado` = max(0,Utilidad)×tasaIdpc − PPM del año (positivo = falta pagar en la Operación Renta de abril, negativo = a favor). `IVA {periodo}` reusa `signoDocTributario` (el mismo motor que ya usa "Resumen IVA Ventas/Compras" en Contabilidad, para no generar un segundo número inconsistente) sobre el período más reciente con documentos SII importados.
  - Verificado con esbuild (sintaxis) + maqueta HTML estática con datos de ejemplo — mismo límite que el resto de esta sesión: no se pudo abrir dentro de la app real (sandbox sin Supabase). El usuario sí pudo probar el piloto de vidrio contra datos reales (Cruzero) en un mensaje anterior; falta que haga lo mismo con este Resumen Tributario antes de darlo por verificado del todo.

**Efecto vidrio**
- [x] Piloto en Portal Cliente, **confirmado por el usuario con datos reales** (probó contra Inmobiliaria Cruzero, mandó captura de la app real -- no solo la maqueta) — pedido explícito del usuario a partir de una captura de un panel suyo distinto ("MQ") con estilo "Cristal": fondo con degradado difuso + tarjetas blancas translúcidas con blur flotando encima. Decisiones confirmadas con el usuario: (1) la paleta del degradado es la propia de RADAR (lima/oliva diluido), NO los morados/rosas de MQ — para no verse "MQ con otro logo"; (2) se probó primero en Portal Cliente antes de propagarlo al resto de la app.
  - Implementado: 2 clases CSS nuevas junto a `.rd-glass` (que antes solo vivía en sidebar/header) — `.rd-mesh-bg` (fondo con 3 `radial-gradient` en tonos lima/oliva medio sobre `var(--bg)` -- sin el oliva mas oscuro/pardo, se saco por feedback de "se ve sucio"; fallback a `var(--bg)` sólido si `prefers-reduced-transparency`) y `.rd-glass-card` (`background:rgba(250,249,240,.65)` + `backdrop-filter:blur(22px) saturate(150%)` + filo superior más claro que el resto del borde — principio de materiales de Apple Design: la luz "pegando" en el vidrio real — con fallback a tarjeta sólida `var(--sf)` en el mismo media query). Aplicadas al banner, las 6 tarjetas KPI y los 3 paneles de `PortalP`. Iteración de intensidad: v1 muy debil -> v2 "se ve sucio, le falta menos solidez" -> v3 (bajar todo) quedo muy debil de nuevo -> v4 (sacar el oliva oscuro, opacidad .65, saturate 150%) **aprobada**.
  - Pendiente (no se ha pedido todavia): decidir a que otras pantallas propagar `.rd-mesh-bg`/`.rd-glass-card` -- Cartera de Clientes fue la alternativa que se habia propuesto si no se usaba Portal Cliente como piloto.

**Mantenimiento / limpieza de código**
- [x] Skill `unslop` instalada en `.claude/skills/unslop/` (pedido explícito del usuario: "busca la skill unslop en GitHub y aplícala a ese proyecto") — adaptada desde [onmax/claude-config](https://github.com/onmax/claude-config/tree/HEAD/skills/unslop) (ese original es para Vue/Nuxt/Tailwind; se reescribió para el stack real de RADAR: React, un solo archivo, estilos inline, sin Tailwind). Se aplicó una primera pasada real sobre `src/App.jsx`:
  - **Comentarios**: ninguno que sacar — ya seguían la regla "solo por qué, nunca qué" de antes.
  - **Código muerto confirmado y eliminado** (cada uno verificado manualmente contra el rango exacto de líneas de su función, no solo un grep del archivo completo — un ESLint ad hoc sin `eslint-plugin-react` da ~80 falsos positivos por no entender que `<Componente/>` en JSX es una referencia real): 2 imports sin uso (`decodeRutFromGlosa`, `buscarReglaPorPalabra`), la constante `AFP_RATES` (nunca referenciada, quedó de antes del refactor del SIS), 3 variables locales muertas (`isDeb` en `B8Col`, `nombreCta` duplicado en `CSVSII`, `lr` en el informe IA de `F22V`, el índice `si` de un `.map()` en `TribV`), y **9 props destructuradas nunca usadas** repartidas en 8 componentes (`HomeP.eObj`, `Asientos.entries`, `CSVSII.entries`, `ConciliacionP.entries`, `RemP.rems/procesosRem/entries/leafAccts`, `DocsP.docs` + un estado `[vw,setVw]` completamente huérfano, `PlanP.tareas`, `PortalP.accts`) — patrón repetido: el componente recibía la colección cruda Y su versión ya filtrada por empresa (`empX`), y solo la filtrada se usaba.
  - Verificado con `esbuild --bundle=false` (sintaxis) + re-corrida del ESLint ad hoc confirmando que bajó exactamente de 95 a 75 avisos (los 20 reales encontrados) sin avisos nuevos — no se pudo probar en la app real (sandbox sin Supabase, mismo límite de siempre).
- [x] Skills `security-review`, `react-patterns`, `postgres-patterns`, `frontend-patterns` instaladas en `.claude/skills/` (pedido explícito del usuario: "usa ECC de GitHub y aplícalo al software" — ECC/`affaan-m/ECC` es un repo de 311 skills genéricos; se instalaron verbatim solo los 4 que de verdad aplican a este stack React+Vite+Supabase, no los 311 — la mayoría son para otros lenguajes/frameworks que RADAR no usa). Primera auditoría real aplicando esos 4:
  - **Bug real corregido — orden de hooks de React**: 4 componentes (`Balance`, `EERR`, `B8Col`, `PortalP`) tenían un `useMemo` declarado *después* de un `return` condicional temprano (`if(!empEntries.length)return<Ey.../>` o `if(!eObj)return<Ey.../>`) — viola la regla de React de llamar siempre los mismos hooks en el mismo orden; se dispara si la condición pasa de "vacío" a "con datos" sin que el componente se desmonte (ej. agregar el primer asiento de una empresa mientras esa pantalla sigue abierta). Se movieron los hooks (y en `EERR`/`PortalP`, las funciones de las que dependen) a antes del return; en `PortalP` los accesos a `eObj.*` que quedaron antes del return ahora usan `?.` porque `eObj` puede ser `null` en ese punto. De los otros ~9 candidatos que el patrón de búsqueda encontró, todos resultaron ser falsos positivos (el `if(...)return` estaba dentro de un callback de `.map()/.forEach()` o un manejador de evento, no en el cuerpo de render del componente) — verificado leyendo cada uno a mano, no solo por el patrón de texto.
  - **Optimización real de RLS en Supabase** (`postgres-patterns`, acreditado al propio equipo de Supabase): las 7 policies de `supabase/schema.sql` y `supabase/portal_trabajador.sql` comparaban `auth.uid() = user_id` sin envolver — Postgres re-evalúa esa llamada fila por fila en vez de cachearla una sola vez por query. Se envolvió en `(select auth.uid())` en las 7 (nunca dentro de la función `canjear_codigo_portal()`, que es un `UPDATE` suelto, no una policy — ahí no aplica el mismo mecanismo). Mismo resultado de seguridad exacto, mejor plan de ejecución a medida que crece `radar_data`.
  - **Dependencias**: `npm audit` encontró 2 vulnerabilidades "high" (`source-map-js`, `vite`) — ambas con fix compatible con los rangos `^` ya declarados en `package.json` (no tocó `package.json`, solo `package-lock.json`). `npm audit fix` aplicado, quedó en 0 vulnerabilidades. Verificado que `vite` sigue arrancando (`npx vite --version`, dev server respondiendo 200) después del bump.
  - **Hallazgo sin corregir, pendiente de decisión del usuario**: las 4 llamadas a `fetch("https://api.anthropic.com/v1/messages",...)` (los botones "Generar Informe IA" de las 4 evaluaciones RADAR — F22/Tributario/Financiero/360) nunca incluyeron un header `x-api-key` ni `Authorization` — Anthropic siempre va a responder 401, así que esas 4 llamadas caen directo al `catch` y usan el informe local (`genLocal()`/plantilla) de respaldo, sin avisarle al usuario que la IA nunca respondió. **No se agregó ninguna clave ahí** -- poner una API key de Anthropic en código que corre en el navegador la expondría a cualquiera que abra las herramientas de desarrollador (viola el mismo principio no-negociable del proyecto de nunca exponer credenciales reales). Falta que el usuario decida: ¿se saca el intento de llamada a la IA y el botón pasa a generar siempre el informe local (sin pretender ser "IA")?, ¿o se arma un puente local nuevo (`tools/anthropic-local-server.mjs`, mismo patrón que SII/Previred) para quien sí quiera usar su propia API key?
  - **Hallazgo de menor prioridad, no corregido**: varios `.map((x,i)=>...key={i})` usan el índice del array como `key` de React. Es inofensivo en listas que solo se recalculan desde cero cada vez (la mayoría de los reportes contables), pero es un anti-patrón real en listas donde el usuario agrega/borra un ítem del medio -- ej. `fm.lines.map((ln,i)=>...key={i})` en el formulario de líneas de un asiento (`src/App.jsx` línea ~1455). No se tocó por alcance/tiempo: son decenas de `.map()` repartidos por el archivo y cada uno necesita verificarse a mano (mismo criterio que los hooks de arriba) antes de tocarlo.
- [x] Skill `ui-ux-pro-max` instalada en `.claude/skills/ui-ux-pro-max/` (pedido explícito del usuario: "UI/UX Pro Max en git hub, aplícala y sácale el máximo potencial" — adaptada desde [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): el original es sobre todo un generador de sistema de diseño nuevo (`search.py --design-system`, con CSV de 80 estilos/192 paletas) — **no se instaló ese script ni sus datos**, porque la identidad visual de RADAR ya está decidida y protegida (ver "Restricciones ya decididas" más abajo); solo se instaló el checklist estático de 120 reglas (`references/quick-reference.md`) como lente de auditoría contra la UI ya construida). Primera auditoría real, categoría 1 (Accesibilidad, prioridad CRÍTICA) contra `src/App.jsx`:
  - **`focus-states`**: no existía ningún `:focus-visible` en toda la hoja de estilos global — agregado `button:focus-visible{outline:2px solid var(--cy);outline-offset:2px}`.
  - **`aria-labels`**: 10 botones "solo ícono" (`>x</button>`, cancelar/eliminar una fila) sin nombre accesible, repartidos en Plan de Cuentas, Asientos, Asistencia, Trabajadores, 2 listas de Remuneraciones (proceso de cierre y lista general — verificadas por separado porque tenían markup idéntico) Documentos y Tareas — se agregó un `aria-label` específico a cada uno.
  - **`form-labels`**: los componentes compartidos `Fi` (input) y `Se` (select), usados en cientos de formularios de toda la app, tenían un `<label>` sin asociación programática a su campo — corregido con `useId()` de React (`htmlFor`/`id`). `TdInp` no tiene label propio, no aplicaba.
  - Verificado con `esbuild --bundle=false` (sintaxis) — no se pudo probar en la app real (sandbox sin Supabase, mismo límite de siempre).
  - **Hallazgos sin corregir, pendientes de decisión del usuario** (requieren tocar la paleta/el layout ya decididos, no son arreglos acotados): (1) `color-contrast` — calculado el ratio WCAG real: `--tx3:#817C5F` (texto secundario, la mayoría de las etiquetas) da 3.49:1 sobre `--bg` y 3.85:1 sobre `--sf`, `--gn:#0D8A5F` (montos en verde) da 3.61-3.99:1 — ambos por debajo del mínimo AA de 4.5:1 para texto normal; (2) `touch-target-size` — los mismos 10 botones "x" tienen un área clickeable bastante menor al mínimo recomendado 44×44pt/48×48dp, agrandarlos tocaría el espaciado de filas en listas densas de toda la app.
  - **Generador de paletas, a pedido explícito posterior del usuario** ("Igual aplica el generador de paletas", luego "Máximo potencial" cuando se le preguntó qué hacer con el resultado): se instaló también `scripts/search.py` + el subset de `data/*.csv` que necesita `--design-system` (no el resto del dataset original — RADAR no usa los dominios `ux`/`icons`/`chart`/`google-fonts` de esa skill). Corrido con dos queries genéricas primero (dio "Enterprise Gateway" + Dark Mode OLED navy/verde con Fira Code, y luego "Product Demo" + Flat Design teal/naranja claro con Plus Jakarta Sans — ninguna cercana a RADAR) y una tercera más ajustada ("B2B professional financial service accounting... trust", dials variance 3/motion 3/density 8) que dio el mejor resultado disponible: estilo "Minimalism & Swiss Style", paleta navy/azul/gris (`#0F172A`/`#0369A1`/`#F8FAFC`), tipografía IBM Plex Sans — persistido como referencia en `design-system/radar/MASTER.md` (`--persist`, no destructivo). El dataset del generador no tiene una categoría real para "software contable chileno", así que ninguno de los 3 resultados es un match exacto, solo la aproximación más cercana disponible (B2B Service/Productivity Tool genéricos). **No se aplicó a `src/App.jsx`** — contradice directamente la paleta lima/crema/verde-oscuro ya decidida y recién reafirmada (incluye el efecto vidrio `.rd-mesh-bg`/`.rd-glass-card`, afinado específicamente para lima/oliva), y reemplazarla tocaría cientos de `style={{...}}` en un archivo único, un cambio de alcance total y difícil de revertir. Se le preguntó al usuario explícitamente qué hacer con el resultado (solo mostrarlo / reemplazar la paleta real / afinar otra consulta) y su respuesta ("Máximo potencial") se interpretó como "sácale el máximo jugo a la herramienta misma" (correr con dials, persistir el mejor resultado como documento) — no como autorización para sobrescribir los colores reales de la app sin una confirmación nueva y explícita sobre el resultado concreto. Documentado en `.claude/skills/ui-ux-pro-max/SKILL.md` como regla permanente: el generador queda disponible para correrlo y persistir resultados de referencia, pero nunca se aplica a `src/App.jsx` sin que el usuario confirme sobre el output específico generado.
  - **Re-tema de la app — confirmado explícitamente paso a paso, no fue un "aplica el output tal cual"**: el usuario pidió imágenes comparativas (generé mockups HTML renderizados a PNG con Playwright, no la app real, para no tocar código sin aprobación) y fue decidiendo por partes: "combínalas ambas" → diseñé una combinación propia (header/nav navy de la generada + identidad RADAR: fondo crema, lima, JetBrains Mono) y la mostré; "no me gusta el crema de fondo" → generé 3 alternativas de fondo (blanco puro/gris azulado/gris neutro); "la tipografía me gusta más la propuesta por la skill" → IBM Plex Sans; "el segundo" → gris azulado `#F8FAFC` (el fondo exacto de la paleta generada). Recién con las 4 decisiones ya tomadas pregunté explícitamente "¿aplico esto ahora al código real?" y el usuario confirmó "Sí, aplícalo a toda la app ahora". Cambios reales en `src/App.jsx`:
    - `:root`: `--bg` `#EDEAD9`→`#F8FAFC`, `--sf` `#F7F5EA`→`#FFFFFF`, `--sf2` `#FBF9EF`→`#F1F5F9`, `--bd` `#D9D4BE`→`#E2E8F0`, `--bd2` `#C5BFA2`→`#CBD5E1`, `--tx3` `#817C5F`→`#64748B`. Nuevos tokens `--navy:#0F172A` y `--on-navy:#CBD5E1` (para el sidebar) y `--blue:#0369A1` (acento secundario, disponible para uso futuro, no retrofiteado sobre ningún monto/KPI existente — cambiar el significado de rojo/verde en reportes financieros no estaba aprobado y es demasiado riesgoso para hacerlo por inferencia). `--tx`/`--tx2`/`--cy`/`--cy2`/`--cy-fill`/`--gn`/`--am`/`--rd`/`--pu` quedaron intactos (lima, verde oscuro y colores de estado semánticos se preservan, tal como se mostró en los mockups aprobados). `--glass` `rgba(250,249,240,.72)`→`rgba(255,255,255,.72)` (el vidrio de sidebar/header ya no debía quedar con tinte cálido sobre el fondo frío nuevo).
    - Tipografía: import de Google Fonts e `Inter`→`IBM Plex Sans` en `body`. `Fraunces` (solo para el wordmark "RADAR") y `JetBrains Mono` (solo montos) sin cambios — no estaban en discusión.
    - Sidebar (`<aside className="rsb rd-glass">`): fondo pasa a `var(--navy)`. Como esto rompía la legibilidad de varios textos internos que usaban colores pensados para fondo claro (`var(--tx2)` para el ítem de nav por defecto, `var(--cy)` para el logo/ítem activo — ambos casi invisibles sobre navy), se ajustaron puntualmente: ítem de nav activo y logo/wordmark pasan de `var(--cy)` a `var(--cy-fill)` (lima brillante, visible sobre navy), ítem de nav por defecto pasa de `var(--tx2)` a `var(--on-navy)`, subtítulo "INTELIGENCIA EMPRESARIAL" y label "Empresa Activa" usan `var(--on-navy)` con opacidad reducida. El header superior (`<header className="rd-glass">`) se dejó como vidrio claro (no navy) a propósito — la combinación aprobada en los mockups era "nav estructural oscuro + contenido claro", y el header forma parte visual del área de contenido, no de la barra de navegación.
    - 2 pantallas de pre-montaje (antes de que `<style>{ST}</style>` exista en el DOM, así que usan hex literal en vez de `var()`) y el color por defecto de `ySt()` (badge "Sin evaluar") tenían hardcodeado el crema/tx3 viejo (`#EDEAD9`/`#7A7868`/`#817C5F`) — actualizados a juego con los tokens nuevos. La flechita del `<select>` (SVG data-URI con el stroke hardcodeado) también se actualizó de `#7A7868` a `#64748B`.
    - **No se tocó**: `.rd-mesh-bg`/`.rd-glass-card` (el efecto vidrio piloto de Portal Cliente, con blobs lima/oliva hardcodeados y un tinte de vidrio cálido `rgba(250,249,240,.65)`) — nunca estuvo en los mockups de esta conversación y es una feature aparte, ya aprobada por el usuario con datos reales en una sesión anterior; cambiar el fondo global sin querer puede hacer que esos blobs lima se vean distintos ahí (fondo detrás del vidrio ahora es gris azulado, no crema) — **pendiente de que el usuario lo revise en Portal Cliente y diga si hay que re-afinar esa pantalla específica**, no se asumió nada.
    - Verificado: `esbuild --bundle=false` limpio, y además corrida real con `npx vite` (sandbox sin credenciales Supabase reales, así que se usaron credenciales placeholder temporales solo para pasar de la pantalla "Falta configurar Supabase" a `AuthScreen` y confirmar visualmente fondo/tarjeta/tipografía/botón — `.env` nunca se commiteó, está en `.gitignore`, se borró al terminar). El sidebar navy en sí (dentro del `Dashboard`, que exige sesión autenticada) no se pudo ver en la app real por el mismo límite de siempre (sin Supabase real) — se verificó con una réplica HTML fiel 1:1 de ese bloque de JSX, renderizada con Playwright.
- [x] Skill `hallmark` instalada en `.claude/skills/hallmark/` (pedido explícito del usuario: "mejora la web de radar con hallmark de github... debe ser la pagina principal antes de entrar a la app" — adaptada desde [nutlope/hallmark](https://github.com/Nutlope/hallmark), skill de diseño "anti-slop" para landing pages. Su instalador `npx skills add` quedó **bloqueado por el clasificador de seguridad del harness** ("Undermining Oversight" — instala/ejecuta un paquete de terceros a ciegas); se trajeron a mano, vía `raw.githubusercontent.com`, solo los archivos de referencia realmente usados — no los 50 temas completos ni los scripts `theme.mjs`/`sloplint.mjs`, aplicando su checklist "Floor" (16 reglas no negociables) manualmente en vez de ejecutar su herramienta de lint). Construido `LandingP` en `src/App.jsx` — nueva página pública que se ve antes de entrar a la app (`App()` ahora tiene `showLanding`, y solo pasa a `AuthScreen` cuando el visitante clickea "Comenzar gratis"):
  - **Tema**: Dusk — el único de los 50 temas del catálogo cuyas keywords calzan con contabilidad (`accounting, reconciliation, ledger, close, month end, bookkeeping, payroll`); su propio ejemplo oficial es literalmente "Closewise, bank reconciliation". Paleta oscura periwinkle/apricot + tipografía Wix Madefor, **deliberadamente distinta** de la paleta lima/navy/IBM Plex Sans de la app interna (un sitio de marketing no tiene por qué verse igual que el dashboard) — la identidad de la app real no se tocó.
  - **Job**: "sign up" — acción "Comenzar gratis" en nav + hero, producto mostrado como momentos reales (lista de cuentas, cierre de mes noche a noche), nunca tabla de precios inventada (no se conoce un precio real todavía, se omitió en vez de inventar una cifra), FAQ con hechos reales ya documentados (claves del SII nunca tocan un servidor, etc.).
  - **Honestidad**: ningún cliente real de Jonas aparece en la página; el panel de cuentas y el cierre de mes están rotulados explícitamente "Datos de ejemplo"/"Ejemplo de un cierre de mes" — nunca presentados como métricas reales.
  - Fotografía real del hero: CC BY 3.0 de Thomas Bresson vía Wikimedia Commons, enlazada directo (no copiada al repo, mismo patrón que la librería de fotos original de la skill), acreditada en el pie de página.
  - Verificado con `esbuild` + corrida real de `vite` (credenciales Supabase placeholder solo para preview, nunca commiteadas) + capturas con Playwright en desktop y mobile + click real del botón confirmando que lleva a `AuthScreen`. **Límite de este sandbox, no de la página real**: el proxy de salida de esta sesión bloquea `upload.wikimedia.org` (policy denial), así que la foto del hero no se pudo ver en las capturas de esta sesión — Wikimedia sí permite hotlinking normal a visitantes reales; falta que el usuario confirme que carga bien en producción.

- [x] Modo oscuro de la app (opcional, toggle) — pedido del usuario tras construir la landing con Hallmark: "ahora aplica este mismo diseño a la aplicacion para que sea concordante". Se le preguntó explícitamente el alcance antes de tocar nada (tema oscuro total / solo alinear tipografía-acentos / toggle opcional) y eligió **"Agregar modo oscuro como opción, no reemplazo"** — el tema claro sigue siendo el default, nada de lo ya decidido se tocó. Implementado:
  - Toggle `Sw` en el pie del sidebar ("Modo oscuro"), estado `tema` en `App()` (persistido en `localStorage["radar-theme"]`, aplicado vía `document.documentElement.setAttribute("data-theme",tema)`). `LandingP` usa su propio sistema de tokens `--lp-*` scopeado a `.rdlp`, completamente independiente — el toggle de la app NUNCA afecta la landing (verificado: forzar `radar-theme=dark` en localStorage y recargar la landing la deja intacta).
  - Paleta oscura (`:root[data-theme="dark"]`) tomada del tema Dusk de la landing para que se sienta de la misma familia: fondo casi negro, texto crema, acento periwinkle reemplazando la lima (`--cy`/`--cy-fill`), verde/rojo/ámbar más claros para contraste sobre fondo oscuro. El sidebar navy (`--navy`) no cambia entre modos — ya era oscuro en el modo claro, sigue sirviendo de separación visual contra el contenido.
  - **Hallazgo real antes de implementar**: 47 ocurrencias de `color:"#1B4D2E"`/`color:"#4A4836"` hardcodeadas (no vía `var()`) en vez de token — el toggle se habría visto roto en esos puntos (texto oscuro invisible sobre fondo oscuro) si no se corregían. Clasificadas a mano una por una (no con un solo find-replace ciego, hay 2 semánticas distintas): 24 en botones/banners con fondo de acento (lima/periwinkle, siempre claro en ambos modos) → nuevo token `--on-accent` (mismo valor en los 2 modos, el acento siempre es claro); 2 en círculos-avatar con fondo `var(--sf)` (si cambia a oscuro) → `var(--tx)`; 4 subtítulos de banner → nuevo token `--on-accent-2`. También se tokenizó el gradiente de los 3 banners "estilo Buk" (Ficha de Trabajador, Proceso de cierre, Ficha de Cliente en Cartera) que mezclaba `var(--cy-fill)` con un extremo pálido hardcodeado (`#F2F6D9`) — nuevo token `--grad-banner`, con extremo oscuro propio en modo oscuro. `.rd-glass-card` (efecto vidrio de Portal Cliente) también tokenizado (`--glass-card`) para no quedar con un tinte cálido claro sobre fondo oscuro. Las 2 pantallas de pre-montaje (antes de que exista `<style>{ST}</style>`) ahora leen la preferencia guardada directo de `localStorage` para no mostrar un flash del tema contrario. Los colores de categoría fijos (`SVCS`, `ETYPES`, `tpC`, `ySt()` — badges de tipo de servicio/evaluación/cuenta) se dejaron intactos a propósito: son códigos de color propios de cada categoría, no dependen del tema de la página.
  - Verificado con `esbuild` + corrida real de `vite` (con y sin `localStorage["radar-theme"]="dark"`) confirmando que: la landing no cambia, `AuthScreen` se ve correctamente oscuro, y una réplica HTML fiel del shell completo (sidebar+header+KPIs+banner "estilo Buk") confirma legibilidad en los 2 modos — no se pudo loguear en el `Dashboard` real por el límite de siempre (sandbox sin Supabase).
  - **No verificado, pendiente de que el usuario lo revise**: `.rd-mesh-bg` (los 3 blobs lima del efecto vidrio de Portal Cliente) no se tocó — son radial-gradients lima hardcodeados sobre `var(--bg)`, debería seguir viéndose bien (blobs brillantes sobre fondo oscuro es un look común), pero no se generó una captura específica de esa pantalla en modo oscuro.

**Bloqueadas — necesitan algo del usuario antes de poder avanzar**
- DJ 1887 / DJ 1879: falta que el usuario pase la Resolución 116 del SII (o instructivo equivalente) con el formato exacto de archivo. No fabricar el formato.
- Integración Fintoc: requiere que el usuario cree una cuenta paga en Fintoc primero. Diseño de arquitectura ya resuelto (puente local `tools/fintoc-local-server.mjs`, igual que el de SII).
- Libro Electrónico de Remuneraciones (LRE, Fase 4 de Remuneraciones): el SII exige un formato específico (XML/Resolución SII) — falta que el usuario pase la especificación oficial exacta. No fabricar el formato.

**Ideas de menor prioridad (solo mencionadas, sin diseño)**
Importador universal de cartolas con IA, preguntas en lenguaje natural sobre los datos, insights/narrativa automática, portal de autoservicio para clientes, importación automática de ventas e-commerce, conciliación de pagos parciales/múltiples facturas, OCR de boletas, Balance General Consolidado, constructor de Tablas de Parámetros genérico.
- Reemplazar el backlog de este archivo (`CLAUDE.md`) por [Paperclip](https://github.com/paperclipai/paperclip) (orquestación open-source de tareas/agentes, self-hosted, no pide cuenta) — pedido explícitamente por el usuario, luego pospuesto él mismo al confirmar la implicancia: Paperclip corre como servidor Node.js + Postgres propio, así que para que el backlog persista entre sesiones tendría que correr en infraestructura del usuario (mismo patrón que `tools/*-local-server.mjs`), no dentro del sandbox efímero de una sesión. Retomar cuando el usuario decida dónde lo va a alojar.

## Restricciones ya decididas (de sesiones anteriores, no reabrir sin que el usuario lo pida)

- Nada de flujos de aprobación de asientos por celular.
- Tipografía monoespaciada para montos es intencional (JetBrains Mono, webfont — no depender de fuentes locales del sistema).
- Tema claro, acento lima, texto principal verde oscuro (`--tx:#1B4D2E`), tarjetas con borde y `rd-tilt` para composición "grid roto". **Actualizado 2026-11-14**: el fondo/superficies ya NO son crema — ver entrada de "Re-tema" en Mantenimiento más abajo para la paleta vigente (`--bg`/`--sf`/`--tx3` gris azulado, sidebar navy, tipografía IBM Plex Sans). El resto (lima, verde oscuro, `rd-tilt`, JetBrains Mono en montos) sigue igual. **Actualizado 2026-11-20**: el tema claro sigue siendo el default — ahora existe además un modo oscuro opcional (toggle en el pie del sidebar, ver entrada "Modo oscuro de la app" en Mantenimiento), nunca reemplazó nada de lo anterior.
- Parámetros Previsionales (UF/UTM/tasas AFP) son de solo lectura en la UI y se actualizan solos en segundo plano (una vez al día, mindicador.cl + puente local Previred). Nunca mostrar el error técnico de la fuente al usuario ni volver a agregar inputs editables ahí — son valores legales nacionales, un numero mal escrito a mano descuadraría todas las liquidaciones de todas las empresas.
