# SystemPulse

SystemPulse is a local-evaluation MERN application for registering REST endpoints, recording health checks, viewing service history, and managing incidents and service runbooks.

## Scope and deployment warning

This assessment build intentionally has **no authentication and no multi-user tenancy**. Its API allows service, runbook, and monitoring data to be read or changed without user identity. Run it only on a trusted local/development environment; do not expose it to the public internet or use it for production monitoring without first adding authentication, authorization, tenancy, and production operations controls.

## Stack and structure

- Frontend: React, React Router, Axios, Recharts, Vite
- Backend: Node.js, Express, Mongoose, Axios, node-cron
- Database: MongoDB

```text
client/src/
  components/       shared UI and application layout
  pages/            dashboard, services, incidents, and runbooks
  services/          Axios API client
server/
  config/            MongoDB connection
  controllers/       HTTP handlers and request validation
  jobs/              scheduled monitoring
  middleware/        object-id validation and error handling
  models/            ServiceEndpoint, PingLog, Incident, Runbook
  routes/            REST API route definitions
  services/          health checks, incidents, dashboard aggregation
  tests/             Jest and Supertest tests
  utils/             async wrapper and outbound URL protection
docs/                 implementation status and assessment activity log
```

## Database collections

- **ServiceEndpoint** stores each endpoint, latency threshold, interval, enabled state, current health, and consecutive failures.
- **PingLog** stores service-linked status, HTTP code, response time, error and timestamp. MongoDB TTL cleanup is asynchronous.
- **Incident** stores service-linked open/resolved status, severity, start/resolution timestamps and duration. A partial unique index allows at most one open incident per service.
- **Runbook** stores a service reference, title, description, and ordered troubleshooting steps.

Service deletion removes its related logs, incidents, and runbooks in one transaction. This requires MongoDB replica-set transaction support; if unavailable or cleanup fails, the API reports a deletion error rather than claiming success.

## Local setup

1. Copy the example environment file and fill it in locally:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set `MONGODB_URI` to your development database connection string. Never commit `.env` or paste database credentials into source control.
3. Install dependencies and start both applications:

   ```powershell
   npm install
   npm --prefix client install
   npm run dev
   ```

The client runs at `http://localhost:5173`; the API listens on port `5000` by default. `npm run server` and `npm run client` can be used separately.

### Environment variables

| Variable | Purpose | Default/example |
|---|---|---|
| `PORT` | API listening port | `5000` |
| `MONGODB_URI` | Application database URI | required |
| `CLIENT_URL` | Allowed browser origin(s), comma-separated | `http://localhost:5173` |
| `MONITORING_INTERVAL_SECONDS` | Present in the template; the cron tick is currently fixed at 30 seconds | `30` |
| `PING_HISTORY_DAYS` | PingLog TTL retention | `30` |
| `REQUEST_TIMEOUT_MS` | Outbound health-check timeout | `5000` |
| `MONITORING_CONCURRENCY` | Maximum concurrent scheduled checks | `5` |
| `DEMO_ALLOW_LOOPBACK` | Allow localhost demo targets in development only | `false` |
| `TEST_MONGODB_URI` | Optional integration-test URI; must select the dedicated `systempulse_test` database | blank |

Use an Atlas database user with limited development permissions and restrict network access to your development IP. For a local demo endpoint, explicitly set `DEMO_ALLOW_LOOPBACK=true` and register one of the `/demo/healthy`, `/demo/slow`, or `/demo/failing` paths on the local API. Never enable this exception in a public deployment.

## Monitoring and incident behavior

The scheduler ticks every 30 seconds and runs checks for enabled services whose configured per-service interval is due. Concurrency is bounded and duplicate checks for the same service are guarded within a process. Checks use a timeout, reject redirects, screen DNS answers against private/local address ranges, and pin the outbound socket lookup to the validated address while keeping the URL hostname for HTTP/TLS handling.

- A fast successful response is `UP`.
- A successful response above its latency threshold is `DEGRADED`.
- HTTP failures and request errors are `DOWN`.
- Three consecutive `DOWN` results open one `HIGH` severity incident.
- `DEGRADED` resets the consecutive failure counter but leaves an open incident open.
- Only an `UP` check resolves an open incident and records its duration.

The dashboard derives its statistics from stored service and ping records, charts a selected service's response-time history, and refreshes automatically every 30 seconds. A manual refresh is also available.

## API

Success responses use `{ "success": true, "data": ... }`; errors use `{ "success": false, "error": { "code": ..., "message": ... } }`.

| Method | Path | Purpose |
|---|---|---|
| `GET` / `POST` | `/api/services` | List or register services |
| `GET` / `PUT` / `DELETE` | `/api/services/:id` | Read, update, or remove a service and its related records |
| `PATCH` | `/api/services/:id/toggle` | Enable or disable monitoring |
| `GET` | `/api/monitoring/overview` | Dashboard summary and service activity |
| `GET` | `/api/monitoring/:serviceId/history?range=1h\|24h\|7d\|30d` | Ping history |
| `POST` | `/api/monitoring/:serviceId/check` | Run a manual check |
| `GET` | `/api/incidents` and `/api/incidents/:id` | List or read incidents |
| `GET` / `POST` | `/api/runbooks` | List or create runbooks |
| `GET` / `PUT` / `DELETE` | `/api/runbooks/:id` | Read, update, or remove a runbook |

Runbooks require an existing service and at least one step containing nonblank text. Step values must be objects; malformed values are rejected rather than stringified.

## Tests and build

```powershell
npm test
npm --prefix client run lint
npm run build
```

The Jest/Supertest suite covers API basics and URL protection without needing MongoDB. Database integration tests run only when `TEST_MONGODB_URI` is configured with the `systempulse_test` database. The suite clears its four application collections (`ServiceEndpoint`, `PingLog`, `Incident`, `Runbook`) between tests and after completion; use a dedicated test database, never the application database. If the variable is blank, those tests are visibly skipped and do not connect to MongoDB.

## Known limitations

- Authentication and multi-user tenancy are intentionally out of scope for this local assessment build; it is not safe to expose publicly.
- DNS results are validated and the connection lookup is pinned for the outbound check. Redirect following is disabled.
- Transactions require a replica set, such as Atlas or a local replica-set configuration.
- Scheduled overlap state is process-local; a multi-process production deployment needs distributed coordination.
- MongoDB's TTL monitor removes expired records asynchronously.
- The Atlas test suite was not run in this environment when `TEST_MONGODB_URI` was unset; the developer reported separately that manual Atlas and end-to-end flows work.

## Code0 development activity log

1. **Repository baseline analysis (completed).** Code0 inspected the local source tree, compared the implementation with the project requirements, and checked tests/build/lint. The developer independently confirmed the configured Atlas and application CRUD, health-check, runbook, and incident flows end-to-end. The initial analysis distinguished the local project files from the then-current GitHub commit.
2. **Validation, monitoring security, incident, deletion, and UI improvements (completed in code; automated verification recorded for this change).** Code0 tightened runbook validation, added pinned DNS lookup and IPv4-mapped address handling, clarified incident state transitions, added transactional service cleanup, added dashboard selection/refresh, and removed existing frontend lint warnings. MongoDB-backed tests were added for CRUD, runbooks, incident transitions, and transaction rollback. In the present environment those database tests are skipped because `TEST_MONGODB_URI` is not configured; they require a dedicated `systempulse_test` replica-set database to run.
