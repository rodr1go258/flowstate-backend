# Pruebas — FlowState

Este documento describe cómo reproducir las pruebas del proyecto y resume la
evidencia obtenida para la entrega. El alcance acordado incluye pruebas
unitarias, de API, E2E, compatibilidad, rendimiento y usabilidad/responsive.
**Seguridad y regresión quedan fuera de este alcance.**

## Resumen de la estrategia

| Nivel | Herramienta | Qué cubre |
|---|---|---|
| Unitarias API | `go test` | Configuración, auth, metas, wikilinks |
| Unitarias web | Vitest | API mock: auth, notas, metas, tareas, equipos |
| API | `scripts/api-smoke.mjs` | 38 comprobaciones sobre la API real |
| E2E | Playwright | Login, registro/verificación, notas, equipos |
| Compatibilidad | Playwright projects | Chromium, Firefox, WebKit y iPhone 13 |
| Rendimiento | Playwright | Carga inicial < 5 s |
| Usabilidad/responsive | Playwright | Sin desbordamiento horizontal en escritorio y móvil |
| Stack completo | Docker Compose | db + migración + API Go + web Next.js |

## 1. Pruebas unitarias

### API Go

```bash
cd apps/api
go build ./...
go vet ./...
go test ./...
```

Cobertura de los tests añadidos:

- `internal/config/config_test.go`: orígenes CORS por defecto, listas separadas
  por coma y validación de variables obligatorias.
- `internal/service/auth_service_test.go`: códigos de 6 dígitos y rechazo de
  códigos mal formados antes de consultar la base de datos.
- `internal/service/goal_service_test.go`: progreso válido, rechazo al superar
  la meta, metas de otro usuario y recurso inexistente.
- `internal/service/wiki_test.go`: extracción, deduplicación y limpieza de
  wikilinks.
- `internal/handler/health_test.go`: endpoint `/healthz`.

### Web

```bash
cd apps/web
npm run test
npx tsc --noEmit
```

`src/__tests__/mock-api.test.ts` cubre: registro no verificado → verificación,
login inválido, creación/edición/borrado de notas con wikilinks, progreso de
metas topado al objetivo, borrado en cascada de tareas, tareas completadas que
avanzan su meta e invitación de miembros con nombre y correo.

## 2. Pruebas de API (smoke)

El script no requiere dependencias externas (Node 20+). Usa una cuenta ya
verificada porque leer el código real exige acceso al buzón.

```bash
cd <raíz-del-repo>

# API local (Docker o go run)
API_URL=http://localhost:8080 \
SMOKE_EMAIL=rodrigozeballos521+fs1203f@gmail.com \
SMOKE_PASSWORD='Flowstate2026!' \
SMOKE_INVITE_EMAIL=rodrigozeballos521+fs1203e@gmail.com \
node scripts/api-smoke.mjs
```

En PowerShell:

```powershell
$env:API_URL='http://localhost:8080'
$env:SMOKE_EMAIL='rodrigozeballos521+fs1203f@gmail.com'
$env:SMOKE_PASSWORD='Flowstate2026!'
$env:SMOKE_INVITE_EMAIL='rodrigozeballos521+fs1203e@gmail.com'
node scripts/api-smoke.mjs
```

Comprueba: salud, guards de autenticación, validaciones, login, refresh,
`auth/me`, notas y wikilinks (incluido el caso de columnas nulas), equipos e
invitaciones, metas y progreso, tareas, grafo, notificaciones y limpieza.

Resultado: **38/38 comprobaciones PASS** contra la API local y contra
producción (`https://flowstate-api-sczg.onrender.com`). En una base Docker
recién migrada solo existe un usuario, así que la invitación se omite con
`SMOKE_SKIP_INVITE=1` y el resultado es **36/36 PASS**.

## 3. Pruebas E2E (Playwright)

```bash
cd apps/web
npx playwright install   # solo la primera vez
npx playwright test
```

La configuración levanta Next.js en `http://localhost:3100` con el backend mock
(`NEXT_PUBLIC_USE_REAL_API=false` de `.env.local`) y ejecuta los mismos
escenarios en cuatro proyectos: `chromium`, `firefox`, `webkit` y `mobile`
(iPhone 13).

Escenarios:

- `login.spec.ts`: login con el usuario demo.
- `auth-verify.spec.ts`: registro → pantalla de código → verificación → `/today`;
  además, el botón permanece deshabilitado con menos de 6 dígitos.
- `knowledge-team.spec.ts`: crear una nota, conservarla tras recargar, crear un
  equipo e invitar a un miembro.
- `performance.spec.ts`: la carga inicial de `/welcome` termina en menos de 5 s.
- `responsive.spec.ts`: sin desbordamiento horizontal en `/welcome`, `/today`,
  `/knowledge` y `/team` con el viewport de cada proyecto.

## 4. Stack Docker

Requisitos: Docker Engine/Desktop con Compose v2.

Variables necesarias para el flujo real de correo (no se versionan):

```bash
export GMAIL_USER=rodrigozeballos521@gmail.com
export GMAIL_APP_PASSWORD='<app-password>'
export AUTH_EMAIL_FROM=rodrigozeballos521@gmail.com
export AUTH_EMAIL_SECRET='<secreto-compartido>'
export AUTH_EMAIL_URL=http://web:3000/api/auth/send-code
```

```bash
docker compose up -d --build
docker compose ps
```

Servicios:

- `db`: PostgreSQL 16 con volumen `pgdata` y healthcheck.
- `migrate`: aplica `migrations/20260623172511_flowstate-init.sql` una sola vez.
- `api`: API Go en `http://localhost:8080` (healthcheck `/healthz`).
- `web`: Next.js en `http://localhost:3000` (usa la API real del stack).

Verificación rápida:

```bash
curl http://localhost:8080/healthz
curl -I http://localhost:3000/welcome
```

El registro en Docker envía el código de 6 dígitos por Gmail a través de
`/api/auth/send-code`; sin las variables de correo el registro falla al enviar
el código, pero el resto de endpoints sigue operativo. El flujo completo se
verificó en el stack local: registro `201`, lectura del código desde Gmail por
IMAP, `POST /auth/verify-email` `200` y login `200` con token.

## 5. Evidencia de la entrega

| Prueba | Comando | Resultado |
|---|---|---|
| Unitarias Go | `go test ./...` | PASS |
| Vet Go | `go vet ./...` | PASS |
| Build Go | `go build ./...` | PASS |
| Unitarias web | `npm run test` | 7 tests PASS |
| TypeScript | `npx tsc --noEmit` | PASS |
| API local | `node scripts/api-smoke.mjs` | 38/38 PASS |
| API producción | idem con `API_URL=https://flowstate-api-sczg.onrender.com` | 38/38 PASS |
| API Docker | idem con `SMOKE_SKIP_INVITE=1` | 36/36 PASS |
| Auth Docker real | registro + código Gmail por IMAP + verificación + login | PASS |
| E2E Playwright | `npx playwright test` | 8 escenarios × 4 proyectos PASS |
| CI GitHub | Actions `CI`, `Docker CI`, `CodeQL` | success |
| Docker Compose | `docker compose up -d --build` | db/migrate/api/web OK |

## 6. Exclusions

- **Seguridad**: pruebas de penetración, análisis de vulnerabilidades y RLS no
  forman parte de esta entrega.
- **Regresión**: no se ejecuta una suite de regresión histórica; el smoke de API
  y los E2E cubren los flujos críticos actuales.
