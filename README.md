# Sistema de Reserva de Citas - Piedrazul

[![CI](https://github.com/PiedrazulSW3/ProyectoSW3/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PiedrazulSW3/ProyectoSW3/actions/workflows/ci.yml)

Proyecto de curso de Ingeniería de Software III (Universidad del Cauca).

| Carpeta | Contenido |
|---|---|
| `backend/` | API en NestJS + TypeORM, autenticación con Keycloak (JWT) |
| `frontend/` | Aplicación web en React + Vite |
| `docker/` | Configuración inicial de Postgres y realm de Keycloak |
| `.github/workflows/` | Pipeline de integración continua (GitHub Actions) |

## Requisitos

- Node.js **22**
- npm **12**: `npm install -g npm@12` (con otra versión `npm ci` falla por el lockfile)
- Docker Desktop

## Configuración local

1. Variables de entorno del backend:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Completa los valores marcados con `<...>` (se piden por privado al equipo).

2. Levantar Postgres y Keycloak:
   ```bash
   docker compose up -d
   ```

3. Crear la base de datos de pruebas (solo la primera vez):
   ```bash
   docker exec -it piedrazul-postgres psql -U piedrazul -d piedraazul_db -c "CREATE DATABASE bd_test;"
   ```

4. Ejecutar la aplicación:
   ```bash
   cd backend && npm ci && npm run start:dev     # http://localhost:3000 (Swagger en /api)
   cd frontend && npm ci && npm run dev          # http://localhost:5173
   ```

## Pruebas (pirámide)

Desde `backend/`:

| Comando | Nivel | Necesita |
|---|---|---|
| `npm test` | Unitarias y de componentes | Nada |
| `npm run test:int` | Integración | Postgres (Docker) |
| `npm run test:e2e` | End-to-end | Postgres + Keycloak (Docker) |

Antes de cada push, corre lo mismo que el CI:

```bash
cd backend  && npm ci && npm run lint && npm run build && npm test && npm run test:int && npm run test:e2e
cd frontend && npm ci && npm run lint && npm run build
```

## CI/CD

**Integración continua (GitHub Actions)**, en cada push a `main`, `Backend` o `Frontend` y en cada PR hacia `main`:

```
Backend: lint, build, unitarias ──► Integración (Postgres) ──► E2E (Postgres + Keycloak)
Frontend: lint, build
```

**Despliegue continuo (Render)**: cuando un commit llega a `main` y todos los checks del CI pasan, Render despliega automáticamente el servicio cuya carpeta cambió.

| Componente | Plataforma | Modalidad |
|---|---|---|
| Frontend | Render, Static Site | PaaS |
| Backend | Render, Web Service (Node) | PaaS |
| Keycloak | Render, Web Service (imagen Docker oficial) | Contenedor |
| Base de datos | Neon (PostgreSQL) | DBaaS |

### Flujo de trabajo

1. Trabaja en tu rama (`Backend` o `Frontend`), nunca directo en `main`.
2. Antes de subir: `git pull --rebase`.
3. `git push` y abre un **Pull Request hacia `main`**.
4. El merge se habilita solo cuando los 4 jobs del CI están en verde.
5. Al hacer merge, Render despliega solo.

### Tener en cuenta

- Si cambias una **entidad** del backend, avisa antes del merge: en producción `DB_SYNCHRONIZE=false` y el cambio en la base de datos se aplica aparte.
- Nunca subas archivos `.env` ni credenciales. Desarrollo y producción usan credenciales distintas.
- Los servicios gratuitos de Render se suspenden tras 15 minutos sin uso. La primera petición puede tardar hasta 5 minutos mientras Keycloak arranca.
