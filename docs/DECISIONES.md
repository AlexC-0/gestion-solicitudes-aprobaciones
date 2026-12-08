# Decisiones de solicitudes y aprobaciones

Las reglas funcionales del [PROJECT_BRIEF](PROJECT_BRIEF.md) se conservan.
La definición inicial fue documental; su actualización está publicada en `5ef10e5`.
La persistencia quedó cerrada en ff60200 con CI 43199015562 SUCCESS. Los apartados
por operación conservan su contexto histórico; el estado vigente se recoge en STATUS.
Los apartados de construcción siguientes son históricos, incluidos sus pendientes
de aquel momento. Los nombres de workspaces se expresan con la denominación vigente.
La aceptación final se registra en [ACEPTACION-V1](ACEPTACION-V1.md).

## Definido

| Decisión | Motivo | Límite |
| --- | --- | --- |
| Aplicación independiente, una organización ficticia | Mantener alcance y datos propios | Sin copiar código, bases, configuración ni scripts operativos |
| Roles excluyentes y permisos por relación | Separar solicitud y revisión | Sin administración de usuarios ni roles acumulados |
| Revisor por tipo, fijado al enviar | Asignación determinista controlada por backend | Sin elección arbitraria ni reasignación |
| Cinco estados y transiciones explícitas | Evitar resoluciones ambiguas | Terminales sin reapertura; contenido editable solo en borrador |
| Historial de creación y transiciones | Trazabilidad de decisiones | Sin versiones completas de ediciones ni modificación desde la aplicación |
| Transición y evento en una transacción | Consistencia y una resolución bajo concurrencia | El mecanismo SQL concreto queda pendiente |
| Sesión de ocho horas absolutas | Acotar la duración de acceso | Invalidación al salir y regeneración al acceder |
| Backend como autoridad | Evitar manipulación e impedir acceso ajeno | Sesión para identidad/rol; 404 fuera de ámbito |
| Sin reintentos automáticos de escrituras | Evitar repetir acciones sin confirmación | No se promete idempotencia no definida |

## Arquitectura de la base fullstack — histórico

- npm workspaces con @gestion-solicitudes/api y @gestion-solicitudes/web; raíz y workspaces privados.
  Un único lockfile raíz. .npmrc exige engines y guarda versiones exactas.
- Node.js >=24.13.0 <25 y npm >=11 <12. La API usa TypeScript estricto con NodeNext,
  imports .js y aplicación separada del arranque. Vite usa Bundler y JSX de React;
  no se fuerza la misma resolución de módulos en ambos workspaces.
- API_PORT=3000 y WEB_PORT=5173 por defecto; valores configurables por entorno,
  solo loopback. Vite rechaza puertos ocupados con strictPort.
- En desarrollo, /api se envía por proxy de Vite a Express. El frontend usa URLs
  relativas; no hay CORS abierto ni configuración con secretos.
- En compilado, npm start activa --serve-web y Express sirve apps/web/dist,
  resuelto respecto al módulo del servidor, no al directorio de trabajo.
  La API se resuelve antes de estáticos/fallback. /assets y archivos inexistentes
  son 404 JSON; el fallback solo admite navegación GET/HEAD que acepte HTML,
  sin extensión ni segmentos ocultos. Sintaxis Express 5: /{*path}.
- createServer(app) abre el puerto y registra disponibilidad solo si escucha.
  SIGINT/SIGTERM cierran el servidor y dan hasta cinco segundos a las conexiones;
  agotado el plazo se cierran las restantes y se indica fallo.
- concurrently coordina dev con --kill-others y comandos Node directos, evitando
  procesos npm por lotes anidados en Windows. Vite y tsx son herramientas de raíz.
  La API se ejecuta con tsx sin watch:
  la prueba con puerto ocupado mostró que el watcher mantenía vivo el proceso
  pese al fallo. Se prioriza un fallo claro y cierre conjunto; para editar backend
  se reinicia dev. Vite mantiene su recarga del frontend.
- TanStack Query realiza la consulta health con retry=false, sin refetch por foco
  o reconexión, y botón explícito. Se valida el JSON recibido; ni HTTP no exitoso
  ni contrato incorrecto se presentan como conexión correcta.
- Router tiene solo inicio y página no encontrada. Texto castellano, estados
  accesibles, foco visible y CSS adaptable. Health no significa disponibilidad total.
- CI mínima en ubuntu-latest/Node.js 24: npm ci, typecheck, test y build.
  contents: read, credenciales de checkout no persistidas y acciones fijadas por SHA.
  No hay bases, secretos, despliegues o jobs vacíos.

## Versiones de la base fullstack — histórico

Consulta al registro oficial npm, instalación y npm ls sin conflictos de peers.
Node.js 24.13.0 y npm 11.6.2 se comprobaron de nuevo en esta implementación. El lockfile fija
también las versiones transitivas; no se usan --force o --legacy-peer-deps.

| Paquete | Versión |
| --- | --- |
| React / React DOM | 19.3.1 |
| React Router | 8.5.1 |
| TanStack React Query | 5.107.1 |
| Express | 5.3.0 |
| Vite / plugin React | 8.3.8 / 6.3.0 |
| TypeScript | 7.0.2 |
| Vitest | 4.1.12 |
| Supertest | 7.3.2 |
| Testing Library React / DOM | 16.3.3 / 10.4.2 |
| jest-dom / user-event | 7.0.1 / 14.6.10 |
| jsdom | 29.1.1 |
| tsx / concurrently | 4.23.15 / 10.0.7 |
| @types/node / @types/express | 24.19.2 / 5.0.6 |
| @types/react / @types/react-dom | 19.3.0 / 19.3.0 |
| @types/supertest | 7.2.1 |

Compatibilidad demostrada y ajustes:

- jsdom 30/31 exige Node 24.15 o superior dentro de la línea 24; se seleccionó
  jsdom 29.1.1, cuyo engine acepta 24.13.0. No se modifica Node.js del sistema.
- Vitest 5.1.0 y jest-dom 7.0.1 declaraban peers instalables pero chocaron en la
  extensión de tipos Assertion (TS2428). Se seleccionó Vitest 4.1.12, compatible
  con Vite 8 y Node 24; typecheck y pruebas pasan sin skipLibCheck ni parches de tipos.
- No se instalan pg, adaptador de sesiones, Argon2id, Zod ni Playwright: todavía no
  tienen uso en esta implementación. PostgreSQL y demás decisiones funcionales siguen pendientes.

Acciones verificadas en sus releases oficiales:

- [checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1):
  `3d3c42e5aac5ba805825da76410c181273ba90b1`.
- [setup-node v7.1.0](https://github.com/actions/setup-node/releases/tag/v7.1.0):
  `949feb2413d6458794dcd2491c4babbbce0c15c1`.

Referencias técnicas consultadas: [rutas Express 5](https://expressjs.com/en/guide/migrating-5/),
[proxy y strictPort de Vite](https://vite.dev/config/server-options) y
[opciones predeterminadas de Query](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults).
Las declaraciones de engines y peers se consultaron en el registro oficial npm;
la instalación estricta y la compilación validan la combinación elegida localmente.

## Pendientes registrados al cerrar la base fullstack — histórico

- Modelo de datos, IDs, restricciones, migraciones y bases propias separadas de
  desarrollo/pruebas; concretar representación del evento inicial y concurrencia.
- Adaptador de sesiones, paquete/parámetros Argon2id, estrategia CSRF incluido login,
  SameSite, límite de intentos y limpieza de sesiones/caché al cambiar de cuenta.
- Contratos HTTP de negocio y errores de transiciones, conservando el 404 fuera
  del ámbito visible y la prohibición de reintentos automáticos de escrituras.
- Conteo Unicode y tratamiento de espacios/HTML sin cambiar los límites definidos.
- Sentido de orden y contrato de paginación, conservando fecha/identificador,
  20 por defecto y máximo 100.
- Datos iniciales ficticios y provisión de credenciales sin versionarlas;
  respuesta ante ausencia de revisor válido para un tipo.
- Pruebas de persistencia, permisos y recorridos E2E cuando existan esas funciones.

Estos pendientes corresponden al cierre de la base fullstack.

## Git y publicaciones

El repositorio público y su documentación inicial están publicados en
`c79177f`; la actualización documental posterior está publicada en
`5ef10e52dcaf1c5229eb4cc3fb87fc6a186f25e7`.

La base fullstack se publicó en b45c3f1, con CI 43191106078 SUCCESS.
La primera CI de persistencia (0850ddc) falló en npm ci. La reparación ff60200 ya está
publicada con CI 43199015562 SUCCESS. No hay despliegue.
Resultados de cada operación en [STATUS](STATUS.md).

## Persistencia PostgreSQL — histórico

Se conserva PROJECT_BRIEF.md. El modelo concretado antes de las migraciones está
estrechamente limitado a usuarios, tipos, solicitudes y eventos; las sesiones
esperan al adaptador de autenticación. SQL garantiza integridad de filas y relaciones,
no permisos ni continuidad de transiciones. Detalles en [PERSISTENCIA](PERSISTENCIA.md).

- PostgreSQL 18.6 EDB, cluster privado en .local/postgres, loopback 55433, SCRAM,
  bases y roles de desarrollo/pruebas independientes. Administración solo al preparar.
- pg 8.23.1 y @types/pg 8.23.1: pool pequeño, SQL parametrizado y transacciones con
  una conexión. Sin ORM ni repositorios genéricos anticipados.
- node-pg-migrate 9.0.0: herramienta mantenida, migraciones SQL versionadas,
  registro, bloqueo y ejecución transaccional. Se desactiva glob y se fija directorio.
- argon2 0.45.2: Argon2id con memoria 65536 KiB, tiempo 3, paralelismo 1 y hash 32
  bytes. Credenciales aleatorias en archivo privado; seed transaccional que comprueba
  los valores existentes sin modificarlos. Biblioteca nativa compatible con Node 24.
- Scripts raíz usan --env-file-if-exists=.env, sin fallback de test a desarrollo.
  El pool nunca se importa desde el arranque HTTP; health conserva su contrato.
- Integración consulta current_database antes de CREATE y DROP. Cada ejecución
  limpia únicamente sus esquemas aleatorios; no limpia app ni esquemas desconocidos.
- CI usa postgres:18.6 con readiness y roles no superusuario en bases del runner.
  Sus credenciales desechables son exclusivas de CI, no secretos locales reutilizados.

La instalación informa de 3 avisos moderados: node-pg-migrate y su cadena glob/minimatch
(GHSA-3g3m-2fjr-6pw4 y GHSA-g3hv-75wg-m249). Afectan a procesamiento de patrones;
el ejecutor usa useGlob:false, directorio fijo y ningún patrón procedente de HTTP.
Se documentan como limitación, sin afirmar ausencia de vulnerabilidades ni aplicar
npm audit fix --force o un downgrade incompatible. Revisar actualizaciones compatibles.

Estas decisiones sustituyen los pendientes de modelo, biblioteca Argon2id, provisión
de seed y pruebas de persistencia de la base fullstack. Siguen pendientes autenticación,
adaptador de sesiones, CSRF, permisos, negocio, concurrencia de resoluciones y E2E.

## Reparación de instalación posterior a 0850ddc — publicada en ff60200

La copia publicada omitía @emnapi/core y @emnapi/runtime 2.0.0-beta.2. La rama
opcional de Vite → rolldown → @rolldown/binding-wasm32-wasi exige ambos; también son
peers de @napi-rs/wasm-runtime 1.2.6. @emnapi/core exige @emnapi/wasi-threads 2.2.0:
el antiguo aviso extraneous era un indicio del árbol incompleto, no razón para
borrar esa entrada. La exclusión del binario wasm32 en Windows no autoriza omitir
del lockfile las dependencias que el resolutor valida.

Con Node 24.13.0 y Windows constantes, copias limpias del mismo lockfile:
npm 11.6.2 acepta la instalación; npm 11.19.1 reproduce exactamente los dos Missing
observados en CI. El código instalado de npm ci también difiere: 11.6.2 reutiliza
Arborist al cargar el árbol virtual y construir el ideal; 11.19.1 separa ambas
instancias para validar el inventario. La causa operativa confirmada es el lockfile
incompleto y la diferencia de resolución/validación, no PostgreSQL ni Argon2.
No se atribuye el fallo exclusivamente a Linux ni a una incidencia externa concreta.

Se reparó una copia sin node_modules mediante npm 11.19.1 install --package-lock-only.
Ese npm añadió las dos entradas con resolved/integrity obtenidos del registro y
normalizó 12 indicadores peer. No cambió ninguna versión o integridad preexistente,
no se añadieron dependencias directas/overrides ni se excluyeron opcionales.
La instalación limpia corregida y Argon2id hash/verify se comprobaron realmente.

packageManager fija npm@11.19.1 y CI comprueba su concordancia con NPM_VERSION;
todos los comandos npm del workflow ejecutan esa versión mediante npx. Node de CI
queda fijado a 24.22.2, igual al runner fallido, manteniendo compatibilidad local
con 24.13.0. No se sustituye npm global. Instrucciones locales en README.

Se conserva npm ci: valida la sincronización y no reescribe el lockfile, según la
[documentación oficial de npm](https://docs.npmjs.com/cli/v11/commands/npm-ci/).
Los tres avisos moderados continúan, separados del EUSAGE corregido. npm 11.19.1
además avisa de allowScripts para argon2/esbuild; la instalación no falló y ambos
funcionaron en las comprobaciones. No se desactivaron scripts ni se aprobó todo
indiscriminadamente para ocultar un error.

La validación nueva es Windows con Node 24.13.0/npm 11.19.1. WSL no pudo iniciar
por servicio deshabilitado y Docker no tenía daemon disponible; no se instaló ni
habilitó infraestructura. Linux/Node 24.22.2 y el bootstrap de CI requieren el nuevo
run remoto tras publicar; la persistencia no se declara cerrada antes de su SUCCESS.

## Autenticación

El contrato se escribió en [AUTENTICACION](AUTENTICACION.md) antes del código.
La sesión PostgreSQL identifica al usuario y consulta su rol actual; no implementa
la futura autorización por relación con solicitudes. No se añaden endpoints de negocio.

| Dependencia nueva | Versión | Uso |
| --- | --- | --- |
| express-session | 1.19.0 | Cookie firmada y ciclo de vida de sesión |
| connect-pg-simple | 10.0.0 | Store PostgreSQL explícito, sin crear tabla automáticamente |
| csrf-sync | 4.2.1 | Synchronizer token almacenado en sesión |
| zod | 4.6.7 | Entrada de login estricta |
| rate-limiter-flexible | 11.4.1 | Contadores de login/fallos con expiración |
| @types/express-session | 1.19.0 | Tipos estrictos |
| @types/connect-pg-simple | 7.0.3 | Tipos del adaptador |

Versiones/engines consultados en npm e instalación con npm 11.19.1. Node local
24.13.0; CI conserva Node 24.22.2. Sin actualizaciones masivas ni flags de omisión.
Los tres avisos moderados anteriores no se declaran resueltos. Se conserva el aviso
allowScripts de Argon2/esbuild; las comprobaciones nativas y build funcionan.

- Nueva migración sesiones; primera migración intacta. Store y pool explícitos,
  resave/saveUninitialized/rolling falsos, disableTouch verdadero. Cierre de timers
  del store/limitadores antes de pool. Sin fallback a memoria.
- Expiración absoluta: expiresAt en servidor, cookie y expire del store. Se ajusta
  touch de cada sesión para que express-session no restablezca maxAge deslizante;
  GET csrf con token existente no vuelve a guardar ni prolonga la sesión.
- Login regenera SID y token y espera save. Logout espera destroy. Un error impide
  autoguardados posteriores y devuelve 503 genérico; no aparenta credenciales erróneas.
- Cookie Lax/HttpOnly/Path=/ sin Domain. Secure con origen HTTPS; HTTP solo en
  loopback de desarrollo autorizado, sin trust proxy. Validación de origen exacto
  configurado, fallback Referer únicamente si Origin falta.
- csrf-sync recibe X-CSRF-Token y usa estado de sesión; Zod rechaza campos extras.
  Hash ficticio aleatorio Argon2id por proceso para correo desconocido con el mismo
  coste de la semilla. No se afirma igualdad perfecta de tiempos de extremo a extremo.
- Límite IP anterior a cargar sesiones; límite IP/correo independiente de SID.
  Capacidad acotada sin expulsar claves activas. Solo contadores en memoria: reiniciar
  API reinicia límites, no sesiones. Escalado multiproceso requeriría otra decisión.
- Cliente con estados explícitos, AbortController y número de generación para
  descartar respuestas tardías. Las futuras consultas privadas deben usar claves
  que empiecen por private para cancelar/eliminar su caché al cambiar sesión.
  BroadcastChannel solo envía changed; revalidación al foco/visibilidad y expiración.
- La página técnica queda fuera del proveedor de autenticación; conserva sus cinco
  pruebas y health no pasa por middleware de sesiones. Vite no recibe .env Backend.

Referencias oficiales consultadas: [express-session](https://github.com/expressjs/session),
[connect-pg-simple](https://github.com/voxpelli/node-connect-pg-simple),
[csrf-sync](https://github.com/Psifi-Solutions/csrf-sync) y
[rate-limiter-flexible](https://github.com/animir/node-rate-limiter-flexible).
Se contrastó también el código/tipos de las versiones instaladas para cookie,
expiración, limpieza y cierre de timers. La revisión de seguridad comprobó
SameSite=Lax y synchronizer token. No es una auditoría externa ni autorización
para desplegar.

Pendiente: autorización de borradores propios y flujos de solicitudes, concurrencia
de resoluciones, TLS/proxy de un despliegue y CI remota de esta implementación.
No se implementan registro, recuperación, OAuth, MFA o administración.

## Borradores propios

Contrato definido en [SOLICITUDES](SOLICITUDES.md) antes de implementar API y
pantallas. La autenticación quedó cerrada en 36806c8, CI 43202926347 SUCCESS
(64 pruebas); ese resultado no se atribuye a esta implementación.

- Cinco endpoints, objetos/query estrictos; paginación por desplazamiento de 20,
  máximo 100 y desempate por UUID descendente. Sin filtros en esta implementación.
- Ámbito SQL común para lista/detalle conforme al brief; revisor nunca ve borradores.
  No se construye bandeja de revisores. Editar exige autor y borrador dentro del bloqueo.
- Sin dependencias ni migraciones nuevas. Evento y creación atómicos; editar no
  añade historial de versiones. Concurrencia documentada como última escritura.
- Unicode por puntos de código, sin NFC/NFD; título trim y descripción literal,
  rechazo de NUL/surrogates aislados/etiquetas. React nunca interpreta HTML.
- Factoría de router privado comparte todo el ciclo de sesión existente. Health
  y estáticos independientes. Errores seguros y no-store.
- Generación de datos privados separada de la revalidación de identidad; foco de
  la misma sesión conserva formularios. Cambio/expiración/salida cancela caché,
  desmonta formularios y descarta respuestas y mutaciones antiguas.
- Error de red tras creación se presenta como guardado no confirmado, con acceso
  al listado antes de repetir; no hay idempotencia nueva ni reintentos automáticos.

Los avisos moderados/allowScripts ya documentados se conservan. No se amplían
dependencias ni infraestructura. Sin envío, asignación, cancelación, resolución,
administración ni despliegue. Resultados locales y límites reales en STATUS.
## Envío, cancelación y consulta del revisor

Contrato ampliado en SOLICITUDES antes del código.
Borradores propios publicados en 7571f83 / CI 43207099040 SUCCESS (88 pruebas).
Ese resultado es histórico; la implementación de envío y cancelación exige publicación manual y CI propias.

- Acciones POST explícitas con {} o sin cuerpo. Sin query/campos controlados
  por el cliente. Autoría/rol y estado se comprueban con bloqueo en la transacción.
  El revisor recibe 404 al intentar una acción, incluso sobre una enviada que lee,
  conservando el ámbito de acciones del autor y la ausencia de filtraciones.
- Envío valida el contenido guardado, exige descripción de 10–3000 puntos de
  código y resuelve el revisor del tipo guardado. FOR SHARE protege configuración
  y rol mientras se confirma. Configuración inválida: 409 sin cambios.
- Cancelar borrador no asigna responsable; cancelar pendiente conserva envío y
  responsable. Terminales/repeticiones: 409, sin nuevo evento.
- Una fecha SQL generada tras el bloqueo se usa para transición y evento,
  conservando microsegundos y coherencia después de esperas. No se usan fechas
  del cliente ni now de inicio de transacción para las nuevas transiciones.
- Detalle, nombres mínimos e historial se obtienen en una sentencia MVCC.
  Filtro de estado y total comparten ámbito; no hay API paralela del revisor.
- Bandeja inicialmente pendiente, filtros con reinicio de página, historial con
  nombres, confirmación de cancelación y recuperación explícita ante conflicto/red.
  Mismos controles de sesión, cancelación y descarte de respuestas antiguas.
- Sin cambios de migraciones, dependencias o infraestructura. Sin aprobación,
  rechazo, administración ni despliegue. Resultados reales en STATUS.

## Aprobación y rechazo

Envío y cancelación publicados en f1a10a7 y CI 43210342557 SUCCESS (115 pruebas).
Se amplió SOLICITUDES antes del código. La CI anterior no acredita esta entrega.

- POST aprobar/rechazar separados; cuerpo JSON estricto. Comentario opcional de
  aprobación y motivo obligatorio de rechazo recortados con trim de ECMAScript,
  medidos por puntos de código, sin normalizar NFC/NFD. Vacío de aprobación: null.
- Autorización por rol y responsable guardado dentro del SELECT FOR UPDATE.
  Borradores y canceladas sin envío permanecen ocultos. Fuera de ámbito: 404;
  asignadas terminales: 409 sin tocar fechas, comentario o historial.
- Estado, finalización y evento comparten transacción y fecha SQL posterior al
  bloqueo. Comentario/motivo reside solo en el evento. No cambia contenido,
  asignación o envío; se conservan ambas migraciones publicadas.
- Reutilización del helper de bloqueo de envío y cancelación para demostrar espera real de
  dos competidores; ninguna infraestructura genérica de workflows/idempotencia.
- Formularios específicos en ReviewActions: confirmación definitiva, validación,
  foco y retorno, bloqueo durante escritura, resultado incierto sin reintento
  automático y recuperación explícita. Historial escapa texto y conserva líneas.
- Se reutilizan AuthClient y claves de usuario/generación sin modificarlos.
  Cambio de sesión desmonta formularios y descarta respuestas tardías.
- Se actualiza únicamente la expectativa antigua de ausencia de botones del
  revisor pendiente; permisos del autor y de revisores ajenos se conservan.

Sin dependencias nuevas, administración, reasignación ni despliegue. Las evidencias
locales y A01–A13 se relacionan en STATUS; V1 no se declara cerrada.

## Candidata V1 y navegador reproducible

Base 78404615d5ecb87c14ec20e43caf4c033e08970b con CI 43215189948 SUCCESS,
144 pruebas. El fallo anterior de fecha es histórico. La verificación incorpora aceptación
local y E2E, sin ampliar producto ni cambiar migraciones.

- Playwright Test 1.65.0 fijado tras comprobar engines >=20 y compatibilidad con
  Node 24. Solo Chromium; un worker, cero retries, forbidOnly y tiempo global acotado.
- Fixtures importan factorías compiladas de API y sirven web compilada. Reutilizan
  withTestSchema y sus controles current_database; un esquema nuevo por caso,
  migraciones repetidas y credenciales/secreto efímeros. Sin endpoints alternativos.
- Un HTTP propio por caso en loopback con puerto asignado por el SO; origen real
  explícito. Negocio y sesiones comparten el esquema exclusivo. Contextos separados
  para sesiones simultáneas y cierre ordenado antes de eliminar el esquema.
- Recorridos UI representativos; la matriz exhaustiva de permisos/Unicode y las
  carreras precisas permanecen en integración. Espera de identidad visible tras
  login (el encabezado Tu cuenta también existe durante la comprobación de sesión).
- Reporter restringido, sin logs de argumentos/cuerpos; sanea error-context.md que
  Playwright puede generar automáticamente. Sin storageState, trazas de login,
  vídeos o capturas automáticas de fallos; capturas explícitas solo tras login.
- CI añade instalación de Chromium/dependencias y E2E después del build. Conserva
  npm 11.19.1, permisos y timeout de diez minutos; no hay evidencia para ampliarlo.
- README consolidado por ciclo de vida; PRUEBAS documenta la reproducción y
  ACEPTACION-V1 relaciona A01–A13. Los históricos permanecen en STATUS.
- Audit revisado una vez: tres moderados transitivos de node-pg-migrate/glob/
  minimatch. Glob ~13.0.0 impide aplicar el major corregido sin forzar rangos;
  npm propone downgrade mayor de node-pg-migrate. Se documentan y no se aplican
  force, overrides incompatibles o actualizaciones masivas.

La aceptación remota final requiere publicación manual y CI del nuevo commit.
Sin tags, releases ni despliegue.

## Identidad de la aplicación y compatibilidad

La interfaz utiliza Gestión de solicitudes y aprobaciones como título único.
La cabecera conserva la navegación y el pie no incorpora lemas del proceso de
aprendizaje. Formación continúa siendo un tipo funcional de solicitud.

Los workspaces privados se llaman @gestion-solicitudes/api y
@gestion-solicitudes/web. Sus consumidores se limitan a manifiestos, enlaces del
lockfile, comandos de workspaces y documentación de este repositorio; no hay
paquetes publicados ni imports de esos nombres en la aplicación. Se actualizan
las cuatro referencias del lockfile sin variar dependencias, versiones o integridades.

Los nombres efímeros de CI y esquemas de pruebas se actualizan con sus consumidores
y validaciones estrictas. Los roles PostgreSQL persistidos y los identificadores
de cookie y sincronización entre pestañas se conservan para mantener compatibilidad.
Contratos en [PERSISTENCIA](PERSISTENCIA.md) y [AUTENTICACION](AUTENTICACION.md).
