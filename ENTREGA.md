# Entrega — FlowState

## URLs públicas

| Componente | URL |
|---|---|
| Aplicación web | https://flowstate-web-umber.vercel.app |
| API Go | https://flowstate-api-sczg.onrender.com |
| Salud de la API | https://flowstate-api-sczg.onrender.com/healthz |
| Swagger | https://flowstate-api-sczg.onrender.com/swagger/index.html |

La web usa la API real en producción (`NEXT_PUBLIC_USE_REAL_API=true` y
`NEXT_PUBLIC_API_URL=https://flowstate-api-sczg.onrender.com/api/v1`).

## Arquitectura desplegada

- **Repositorio:** https://github.com/rodr1go258/flowstate-backend (rama `main`).
- **Frontend:** Vercel, proyecto `flowstate-web`, Root Directory `apps/web`.
- **API:** Render, servicio Go `srv-dc8f5pfavr4c73bie2r0`.
- **Base de datos:** Render PostgreSQL.
- **Correo:** Gmail con contraseña de aplicación, invocado desde
  `apps/web/app/api/auth/send-code/route.ts`.

### Flujo de verificación por correo

1. El usuario se registra en la web (`POST /api/v1/auth/register`).
2. La API genera un código de 6 dígitos, guarda solo su hash bcrypt en
   `email_verifications` y responde `requires_verification`.
3. La API envía el código por HTTPS a `/api/auth/send-code` de la web usando el
   secreto compartido `AUTH_EMAIL_SECRET` (Render bloquea SMTP saliente).
4. Vercel entrega el correo con Gmail/nodemailer.
5. El usuario introduce el código y la API lo valida contra la base de datos
   (`POST /api/v1/auth/verify-email`).

Los códigos caducan a los 5 minutos y admiten un máximo de 5 intentos.

## Variables de entorno

Nunca se versionan valores reales. Configurar en los paneles de Render y Vercel.

### API (Render)

- `DATABASE_URL`
- `JWT_SECRET`
- `CORS_ORIGINS=https://flowstate-web-umber.vercel.app`
- `AUTH_EMAIL_URL=https://flowstate-web-umber.vercel.app/api/auth/send-code`
- `AUTH_EMAIL_SECRET` (mismo valor que en Vercel)
- `PORT` (lo define Render)

### Web (Vercel)

- `NEXT_PUBLIC_USE_REAL_API=true`
- `NEXT_PUBLIC_API_URL=https://flowstate-api-sczg.onrender.com/api/v1`
- `AUTH_EMAIL_SECRET` (mismo valor que en Render)
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`
- `AUTH_EMAIL_FROM`
- `RESEND_API_KEY` (opcional; solo si se usa Resend)

### Docker local

Ver la sección 4 de [TESTING.md](TESTING.md). El stack usa la API real y las
mismas variables de correo; sin ellas el registro falla al enviar el código.

## Cuentas de prueba

Contraseña común de las cuentas de prueba: se entrega por separado, no se
versiona.

| Correo | Estado | Uso |
|---|---|---|
| `rodrigozeballos521+fs1203e@gmail.com` | Verificada | Miembro invitado |
| `rodrigozeballos521+fs1203f@gmail.com` | Verificada | Owner del equipo QA |
| `rodrigozeballos521+fs1203a@gmail.com` | No verificada | Registro pendiente |
| `rodrigozeballos521+fs1203b@gmail.com` | No verificada | Registro pendiente |

## Pruebas ejecutadas

El detalle y los comandos están en [TESTING.md](TESTING.md).

- Unitarias Go: `go build`, `go vet` y `go test ./...` en verde.
- Unitarias web: Vitest, 7 pruebas en verde.
- API: smoke de 38 comprobaciones, 38/38 en local y 38/38 en producción.
- E2E: Playwright en Chromium, Firefox, WebKit y iPhone 13 (8 escenarios × 4
  proyectos).
- Rendimiento: carga inicial < 5 s.
- Responsive: sin desbordamiento horizontal en las pantallas principales.
- CI: workflows `CI`, `Docker CI` y `CodeQL` en success para el commit
  `7643989`.
- Docker: `db`, `migrate`, `api` y `web` levantan con healthchecks y el registro
  con Gmail real se validó de extremo a extremo (código recibido, verificado y
  login correcto).

Quedan **fuera de alcance** las pruebas de **Seguridad** y **Regresión**, según
lo acordado.

## Operación

- La API de Render puede tardar ~50 s en el primer arranque (plan gratuito).
- La base PostgreSQL gratuita de Render expira el 2027-01-02.
- Para redesplegar: `git push origin main`; Render y Vercel reconstruyen desde
  GitHub. Los workflows de CI validan el commit antes de la entrega.
