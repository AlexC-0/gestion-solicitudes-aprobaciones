# Persistencia de solicitudes y aprobaciones

## Diseño fijado antes de escribir las migraciones

PostgreSQL 18, esquema app en desarrollo. Las pruebas crean esquemas nuevos
solicitudes_test_<UUID sin guiones> exclusivamente en gestion_solicitudes_aprobaciones_test.
La aplicación HTTP no necesita una conexión para servir health o el frontend.

| Tabla | Claves y contenido |
| --- | --- |
| usuarios | UUID, nombre, correo normalizado único, password_hash Argon2id, rol excluyente y creada_en |
| tipos_solicitud | Código estable, nombre y revisor_id con FK a usuarios |
| solicitudes | UUID, autor_id, tipo_codigo, título, descripción, estado, responsable_id nullable y fechas |
| eventos_solicitud | bigint identity, solicitud_id, actor_id, acción, estados anterior/posterior, comentario y creada_en |

Todas las fechas son timestamptz. UUID se genera con gen_random_uuid() de PostgreSQL;
los datos iniciales usan UUID estables. No hay cascadas de borrado. Los tipos serán
material, software y formacion, con nombres castellanos. La migración inicial creó las tablas de negocio; la migración de autenticación añadió sesiones, descrita al final.

## Integridad SQL

- Correos en minúsculas y sin espacios exteriores, con estructura básica de correo,
  no vacíos y únicos; nombres de 1–120 caracteres y roles solicitante/revisor.
- El hash exige prefijo Argon2id; SQL no certifica por sí solo la validez criptográfica.
- Título de 3–120 caracteres, ya recortado; descripción 0–3000 en borrador y
  cancelación no enviada, 10–3000 si se ha enviado. char_length cuenta caracteres
  Unicode, no bytes; descripción y comentarios no se recortan adicionalmente en SQL.
- borrador: sin responsable, envío o finalización. pendiente: responsable/envío,
  sin finalización. aprobada/rechazada: envío y responsable previos, finalización.
  cancelada: finalización, conservando ambos datos de envío o ninguno.
- Fechas: actualización no anterior a creación; envío entre creación y actualización;
  finalización entre envío (o creación si no se envió) y actualización.
- Historial: creación NULL → borrador; envío borrador → pendiente; aprobación/rechazo
  pendiente → terminal; cancelación desde borrador o pendiente. Rechazo exige motivo
  de 10–1000 caracteres; aprobación admite comentario opcional hasta 1000.
  Creación/envío/cancelación no incluyen comentario en esta implementación.
- FK para todos los vínculos, sin CHECK con consultas a otras tablas y sin triggers.
- Índices compuestos por autor/creación/UUID, responsable/creación/UUID (no nulos),
  estado/creación/UUID y solicitud/ID de evento. Cubren listados previstos y orden
  estable del historial; no se añaden índices a cada columna indiscriminadamente.

## Reglas que SQL no implementa

El futuro servicio comprobará rol del autor/revisor, permisos y visibilidad,
asignación por tipo al enviar, prohibición de editar fuera de borrador y de reabrir
terminales, texto plano sin HTML, creación del evento junto a cada cambio y resolución
única ante concurrencia. La tabla de eventos valida cada registro, pero no comprueba
que el estado almacenado en solicitudes coincida con su historial. Tampoco impide
por sí sola editar/borrar eventos mediante SQL autorizado.

En las pruebas originales de persistencia solo se comprueba infraestructura, restricciones y transacciones. No se
acredita autenticación, autorización ni el flujo funcional completo.

## Entorno propio y herramientas

Distribución Windows de EDB enlazada desde
[PostgreSQL oficial](https://www.postgresql.org/download/windows/), archivo
[PostgreSQL 18.6-1 x64](https://get.enterprisedb.com/postgresql/postgresql-18.6-1-windows-x64-binaries.zip).
Binarios, cluster, logs y metadatos privados bajo .local/postgres; puerto inicial
55433 y escucha exclusiva 127.0.0.1. Sin servicio Windows ni cambios de PATH.
SCRAM-SHA-256 desde initdb, nunca trust persistente. Los comandos no reinicializan datos.

Roles propios: p02_admin solo para preparar el entorno; p02_dev y p02_test sin
superusuario, CREATEDB o CREATEROLE, propietarios únicamente de sus respectivas
bases. Se revoca CONNECT de PUBLIC y se limita pg_hba por rol/base/loopback.
La credencial administrativa no se usa en DATABASE_URL o TEST_DATABASE_URL.

pg 8.23.1 aporta Pool y SQL parametrizado. node-pg-migrate 9.0.0 registra migraciones
SQL en pgmigrations, usa advisory lock y transacción; se elige una herramienta
mantenida en lugar de crear un framework propio. argon2 0.45.2 genera hashes
Argon2id con memoria 65536 KiB, tiempo 3, paralelismo 1 y salida de 32 bytes,
con salt aleatorio por hash. No se implementa login.

Las migraciones y seed son comandos explícitos, nunca parte del arranque HTTP.

## Preparación y configuración

Requisitos: Windows, Node 24 (probado 24.13.0), npm 11.19.1 temporal (npx), PowerShell,
icacls y salida HTTPS a EDB/npm para la primera instalación. Desde la raíz:

```powershell
npx --yes --package=npm@11.19.1 npm ci
npx --yes --package=npm@11.19.1 npm run db:local -- status
npx --yes --package=npm@11.19.1 npm run db:local -- prepare
npx --yes --package=npm@11.19.1 npm run db:local -- start
npx --yes --package=npm@11.19.1 npm run db:check
npx --yes --package=npm@11.19.1 npm run db:migrate
npx --yes --package=npm@11.19.1 npm run db:seed
npx --yes --package=npm@11.19.1 npm run db:check:test
npx --yes --package=npm@11.19.1 npm run db:migrate:test
npx --yes --package=npm@11.19.1 npm run test:integration
npx --yes --package=npm@11.19.1 npm run db:local -- stop
npx --yes --package=npm@11.19.1 npm run db:local -- status
```

prepare arranca tras crear el cluster; repetirlo no cambia datos ni contraseñas.
start y stop son repetibles. Si todavía no está preparado y 55433 está ocupado,
puede elegirse `npx --yes --package=npm@11.19.1 npm run db:local -- prepare --port=55434`. No se detiene al ocupante.
Si ya existe .env, datos o una preparación incompleta, el comando conserva todo y
pide revisar el estado: no borres metadatos ni reinicialices para sortear el aviso.
Una interrupción de preparación requiere diagnóstico; no hay reset automático.

La descarga y extracción inicial pueden tardar varios minutos. El ZIP EDB incluye
herramientas adicionales que no se arrancan ni instalan como servicios. Hash SHA-256
observado del ZIP usado (registro local, no firma ni checksum publicado por EDB):
`fbe23da234ee31547bf8a36d29dfd81e82b849df2d2b78d2eecb43d360252f8c`.
Procedencia, versión y puerto también se registran en instance.json privado.

Archivos privados excluidos: .env; .local/postgres/ con binarios, cluster,
postgresql.log, instance.json y admin-password; .local/seed-credentials.json.
Los archivos con secretos restringen ACL al usuario actual y SYSTEM en Windows;
.local/postgres restringe herencia. En otros sistemas el seed usa modo 0600;
el comando de preparar PostgreSQL es exclusivamente Windows. No muestres estos
archivos ni copies sus contenidos a incidencias, capturas o documentación.

.env.example solo ofrece placeholders. DATABASE_URL apunta a desarrollo con p02_dev;
TEST_DATABASE_URL a la base terminada en _test con p02_test. Los scripts raíz de
persistencia/integración cargan .env mediante Node; las variables del entorno tienen
prioridad. La API y Vite no cargan credenciales ni dependen de esos comandos.

El pool tiene máximo 5 conexiones, 5 s para conectar, 10 s de inactividad y 10 s por
sentencia. Search path controlado: app (o esquema de prueba) y pg_catalog; no se
admiten options en la URL que alteren ese ámbito. Los errores de scripts y conexiones
inactivas son genéricos, sin URLs, SQL sensible ni contraseñas.

## Migraciones, seed e integración

La migración 202611120001_initial.sql crea las cuatro tablas y sus índices.
node-pg-migrate registra su ejecución en app.pgmigrations; volver a ejecutar aplica
cero cambios. La migración transaccional fallida revierte DDL y registro. No se ofrece
comando down ni reset destructivo de desarrollo. Las siguientes evoluciones deberán
ser nuevas migraciones, no edición de las ya publicadas.

Seed genera credenciales aleatorias de 24 bytes por usuario en el archivo privado.
Crea dos solicitantes y dos revisores con correos example.com y UUID estables.
material y software corresponden al primer revisor; formacion al segundo.
Verifica hash/contraseña, identidad, nombre, rol y asignaciones ya existentes.
Un conflicto aborta toda la transacción; no modifica o borra filas existentes.
Si se pierde el archivo privado teniendo usuarios, se detiene en lugar de regenerarlo.
El bloqueo de tablas serializa seeds; no es una solución de concurrencia de solicitudes.

La persistencia aportó 15 pruebas sin base: 10 API y 5 frontend, conservadas en autenticación.
Las 16 pruebas originales de persistencia y las nuevas de autenticación crean esquemas solicitudes_test_<UUID> propios,
conectadas como p02_test. Se consulta current_database antes de preparación/limpieza;
solo se elimina el esquema cuya creación confirmó esa ejecución. El app de prueba
creado por db:migrate:test se conserva. DATABASE_URL se requiere además para probar
que una URL alternativa de desarrollo se rechaza sin crear esquemas.

Las pruebas cubren migraciones y rollback de DDL, estados/campos/longitudes, correo,
roles, FKs sin cascadas, eventos, lectura, transacción de dos escrituras, rollback
SQL y de aplicación, repetición/conflictos del seed y protección de esquemas ajenos.
No equivalen a autorización, negocio completo ni resolución concurrente.

Con PostgreSQL detenido o TEST_DATABASE_URL ausente/incorrecta, integración debe
salir con error. Vitest puede añadir «No test files found» al fallo de globalSetup;
el mensaje de preflight explica que no se prepararon esquemas. No es un éxito ni
una suite que haya pasado con casos omitidos.

## CI y comprobaciones

GitHub Actions prepara postgres:18.6 en el runner, espera pg_isready y crea dos
bases con roles ordinarios mediante scripts/ci-database.mjs. No lee .env local.
El script exige CI=true y configuración CI explícita. Credenciales desechables
exclusivas del runner; administrador solo para bootstrap. Ejecuta migraciones dos
veces, integración y los controles existentes. La primera ejecución de 0850ddc
(43197088648) inicializó el contenedor pero falló en npm ci; no ejecutó bootstrap SQL
ni los controles posteriores. La reparación ff60200 cerró persistencia con CI
43199015562 SUCCESS y fijó Node 24.22.2/npm 11.19.1. La autenticación nueva requiere
publicación y ejecución remota propias.

Resultados locales y limitación de tres avisos moderados en la cadena de herramientas
de migración: [STATUS](STATUS.md) y [DECISIONES](DECISIONES.md). No se ha repetido una
revisión visual completa porque no cambió el frontend. Al terminar, PostgreSQL y
HTTP temporales quedan detenidos y los datos se conservan.

Para verificar la reparación sobre el entorno existente se usa start, no prepare;
no se regeneran datos ni credenciales. Las instrucciones prepare anteriores se
reservan para la primera preparación de una copia nueva. El arreglo del lockfile
no altera esquema, migraciones, seed ni garantías de aislamiento.

## Sesiones — migración de autenticación

202611120002_sessions.sql añade sesiones(sid varchar PRIMARY KEY, sess json NOT NULL,
expire timestamp(6) NOT NULL), con índice expire. La representación de expire sin
zona coincide con el adaptador connect-pg-simple; los tiempos absolutos en sess y
la API son epoch/ISO UTC. No se cambia la migración inicial ni las cuatro tablas de negocio.
El adaptador usa pool y schemaName explícitos, tableName sesiones y
createTableIfMissing:false. Nunca se migra automáticamente en el arranque HTTP.

El store usa cookie.expires para persistir expire, con redondeo hasta un segundo;
el control de expiresAt en servidor evita que ese redondeo extienda el acceso.
disableTouch:true y touch fijo conservan el vencimiento. Limpieza de caducadas cada
60 segundos con la variación del adaptador; no se confía en la limpieza para denegar
acceso. close detiene su temporizador antes de cerrar pool o eliminar esquema de test.

La base de desarrollo conserva las credenciales existentes y añade únicamente la
tabla de sesiones; los recorridos HTTP/navegador crean sesiones reales temporales.
No se borran sesiones de procedencia desconocida para limpiar comprobaciones.
Las pruebas automatizadas crean sus propios usuarios/credenciales dentro del esquema
_test y no leen el archivo privado del seed de desarrollo.

SESSION_SECRET estable y orígenes se añaden a .env mediante auth:configure sin
sobrescribir variables. Solo server.ts carga ese archivo; no se transmite a Vite.
Consúltese [AUTENTICACION](AUTENTICACION.md) para contrato y expiración.

La persistencia quedó cerrada en ff60200/CI 43199015562 SUCCESS. La migración de
sesiones y su autenticación se verificaron en 36806c8/CI 43202926347 SUCCESS.

## Operaciones de borrador

No se cambia ni añade ninguna migración: las tablas, FKs e índices existentes
cubren el contrato de [SOLICITUDES](SOLICITUDES.md). INSERT de solicitud y evento
usan transaction y la misma conexión. PATCH bloquea la fila propia con FOR UPDATE,
comprueba estado y aplica los campos recibidos, usando clock_timestamp para que
el instante no quede anterior a una edición confirmada mientras esperaba el bloqueo.
Ediciones concurrentes preservan campos disjuntos y prevalece la última escritura
en campos coincidentes; no hay versiones ni eventos de edición. El listado obtiene
filas/total en una sentencia y conserva orden creada_en DESC, id DESC.

Integración añade esquemas propios _test y fallos controlados de evento/tablas,
sin tocar app. El recorrido de navegador crea borradores ficticios de desarrollo
que se conservan; no se limpian datos de procedencia ajena.
La migración de sesiones de autenticación quedó publicada en 36806c8, CI 43202926347
SUCCESS; las referencias anteriores a publicación pendiente son históricas.
## Transición y lectura coherentes

Se conservan ambas migraciones publicadas; el esquema e índices existentes cubren
envío/cancelación y filtro. Solicitud/evento se confirman en transaction con el
mismo cliente. FOR UPDATE sobre la fila propia precede a la validación del estado,
contenido y fecha. La asignación consulta el tipo guardado y protege con FOR SHARE
el tipo y su revisor, verificando rol antes del UPDATE.

Cada transición genera un único clock_timestamp después del bloqueo y el evento
copia actualizada_en desde SQL, sin perder microsegundos en conversiones JS. Las
cancelaciones conservan responsable/envío y completan finalización. Todo fallo
de evento revierte también los metadatos. No hay reapertura, borrado o reasignación.

Detalle e historial usan una sentencia con agregación de eventos y nombres mínimos,
por lo que comparten instantánea incluso bajo transiciones concurrentes.
Los tests nuevos recorren pg_blocking_pids desde su conexión de bloqueo y comprueban
que ambos competidores esperan (directamente o en su cola) antes de liberarla.
No cuentan bloqueos ajenos ni llaman «concurrentes» a peticiones secuenciales.
Los esquemas aleatorios propios _test se eliminan con la protección existente de
current_database. Los datos app y las credenciales se conservan.

## Resolución terminal

Aprobar y rechazar reutilizan el esquema publicado. Bloquean la fila por id,
responsable guardado, rol revisor, envío no nulo y estado distinto de borrador;
comprueban pendiente después del bloqueo. UPDATE conserva contenido, autor,
tipo, responsable y enviada_en. Una CTE materializada genera clock_timestamp;
finalizada_en y actualizada_en comparten ese instante y el INSERT del evento
copia actualizada_en desde SQL, conservando precisión. El motivo de rechazo
se almacena en comentario del evento, sin duplicación en solicitudes.

COMMIT precede a la respuesta 200. Fallar el evento revierte estado y metadatos.
Las decisiones y la cancelación compiten por el mismo bloqueo: una terminal,
un evento y comentario de la ganadora; las restantes reciben 409.
La lectura de expediente e historial conserva una sola instantánea SQL.

La integración de esta implementación comprueba doble aprobación, doble rechazo,
aprobación/rechazo y ambas resoluciones/cancelación en ambos órdenes relevantes,
con esperas reales identificadas por pg_blocking_pids desde la conexión propia.
Son 80 pruebas de integración en total, incluidas las anteriores. Cada ejecución
verifica current_database antes de crear/eliminar su esquema nuevo en _test.
No se ejecutaron prepare, reset, initdb, seed ni nuevas migraciones.

## Compatibilidad de identificadores

Los roles persistidos p02_admin, p02_dev y p02_test se conservan junto con las URLs,
credenciales, propietarios y reglas de acceso de las instalaciones existentes.
El script de preparación y .env.example mantienen esos nombres de forma coherente.
Un cambio requiere una operación específica sobre roles, permisos y configuración;
no se resuelve reinicializando el cluster ni ejecutando migraciones de negocio.

Los roles solicitudes_ci_admin, solicitudes_ci_dev y solicitudes_ci_test son
efímeros y exclusivos del runner. Los esquemas solicitudes_test_<32 hexadecimales>
son nuevos y desechables: se valida el nombre completo y current_database antes
de preparar o limpiar. Solo se elimina el esquema cuya creación confirmó la
ejecución actual. Los recuentos históricos de STATUS conservan el prefijo usado
en aquellas verificaciones; no autorizan la limpieza de esquemas antiguos.
