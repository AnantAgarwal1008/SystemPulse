# SystemPulse Implementation Plan

## 1. Repository Analysis

- Git branch: `main`
- Remote: `AnantAgarwal1008/SystemPulse`
- Worktree: one local modification in `.gitignore`
- Tracked application files: none; the repository is initialized with an empty baseline plus `.gitignore`
- Existing configuration: no `package.json`, environment example, source directories, tests, or documentation

The `.gitignore` change appears to protect dependencies, environment files, build output, and coverage reports. It should be preserved and extended only if the implementation reveals a need.

## 2. Proposed Architecture

SystemPulse will be a single MERN application with a React SPA and one Express API. It will not use separate microservices, Redis, Kafka, or Kubernetes.

```text
Browser
  -> React SPA (React Router, Axios, Recharts)
  -> Express REST API
       -> Controllers / validation
       -> Monitoring and incident services
       -> Mongoose models
       -> MongoDB Atlas
```

`node-cron` will schedule enabled services. The health-check service will be the only place that sends endpoint probes, writes `PingLog` records, updates service state, and applies incident detection. Route controllers will delegate to services and remain responsible for HTTP contracts.

### Frontend structure

```text
client/
  public/
  src/
    components/
      common/
      dashboard/
      services/
      incidents/
      runbooks/
      layout/
    pages/
      DashboardPage.jsx
      ServicesPage.jsx
      ServiceFormPage.jsx
      ServiceDetailsPage.jsx
      IncidentsPage.jsx
      IncidentDetailsPage.jsx
      RunbooksPage.jsx
      RunbookEditorPage.jsx
    layouts/
      AppLayout.jsx
    services/
      api.js
      serviceApi.js
      monitoringApi.js
      incidentApi.js
      runbookApi.js
    hooks/
    context/
    utils/
    assets/
  package.json
```

### Backend structure

```text
server/
  config/
    db.js
    env.js
  controllers/
    serviceController.js
    monitoringController.js
    incidentController.js
    runbookController.js
  middleware/
    errorMiddleware.js
    validateObjectId.js
    rateLimiter.js
  models/
    ServiceEndpoint.js
    PingLog.js
    Incident.js
    Runbook.js
  routes/
    serviceRoutes.js
    monitoringRoutes.js
    incidentRoutes.js
    runbookRoutes.js
  services/
    healthCheckService.js
    incidentService.js
    dashboardService.js
  jobs/
    monitoringJob.js
  utils/
    ssrfProtection.js
    asyncHandler.js
  tests/
  app.js
  server.js
  package.json
```

### Demo endpoints

The backend test/demo server will expose predictable paths where practical:

- `/demo/healthy`: fast `200` response
- `/demo/slow`: delayed `200` response above the service threshold
- `/demo/failing`: `503` response
- `/demo/error`: network/application error

Demo endpoints must be clearly identified in the UI and must not be treated as production targets.

## 3. MongoDB Schemas

### `ServiceEndpoint`

```text
name             String, required, 2-100 characters, unique trimmed name
description      String, max 1000 characters
url              String, required, valid HTTP/HTTPS URL
method           String, enum [GET], default GET
latencyThreshold Number, 100-30000 ms, default 1000
monitoringInterval Number, 30-3600 seconds, default 30
enabled          Boolean, default true
currentStatus    String, enum [UP, DEGRADED, DOWN], default DOWN
consecutiveFailures Number, integer >= 0, default 0
lastCheckedAt    Date
createdAt        Date, automatic
updatedAt        Date, automatic
```

Indexes:

- Unique normalized name index
- `{ enabled: 1, monitoringInterval: 1 }`
- `{ currentStatus: 1 }`

### `PingLog`

```text
serviceId       ObjectId, required, ref ServiceEndpoint
status          String, enum [UP, DEGRADED, DOWN], required
responseTime    Number, ms, required
httpStatusCode  Number, nullable
errorMessage    String, nullable, max 500
checkedAt       Date, default now
```

Indexes:

- `{ serviceId: 1, checkedAt: -1 }`
- TTL index on `checkedAt`, with a configurable bounded retention period such as 30 days

The TTL period is an operational default, not a MongoDB guarantee that deletion will happen immediately.

### `Incident`

```text
serviceId       ObjectId, required, ref ServiceEndpoint
title           String, required
description     String
severity        String, enum [LOW, MEDIUM, HIGH, CRITICAL], required
status          String, enum [OPEN, RESOLVED], default OPEN
startedAt       Date, required
resolvedAt      Date
duration        Number, ms, nullable
createdAt       Date, automatic
updatedAt       Date, automatic
```

Indexes:

- `{ serviceId: 1, status: 1 }`
- `{ startedAt: -1 }`
- `{ status: 1, startedAt: -1 }`

### `Runbook`

```text
serviceId       ObjectId, required, ref ServiceEndpoint
title           String, required, 2-150 characters
description     String, max 2000 characters
steps           Array of:
                  step String, required
                  order Number, integer >= 1
createdAt       Date, automatic
updatedAt       Date, automatic
```

Indexes:

- `{ serviceId: 1, title: 1 }`

Deleting a service is intended to also delete its PingLogs, incidents, and runbooks. The delete operation will run transactionally where supported or as an ordered cleanup sequence with a clear partial-cleanup limitation documented.

## 4. API Contracts

All successful responses use:

```json
{
  "success": true,
  "data": {}
}
```

All errors use:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable safe message"
  }
}
```

### Services

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/services` | List services |
| GET | `/api/services/:id` | Get service and latest summary |
| POST | `/api/services` | Create service |
| PUT | `/api/services/:id` | Replace editable fields |
| DELETE | `/api/services/:id` | Delete service and associated data |
| PATCH | `/api/services/:id/toggle` | Enable or disable monitoring |

### Monitoring

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/monitoring/overview` | Dashboard summary and service overview |
| GET | `/api/monitoring/:serviceId/history?range=1h|24h|7d|30d` | Historical latency/status samples |
| POST | `/api/monitoring/:serviceId/check` | Run a manual check |

### Incidents

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/incidents` | List incidents, optionally by status/service |
| GET | `/api/incidents/:id` | Get incident details |

### Runbooks

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/runbooks` | List runbooks, optionally by service |
| GET | `/api/runbooks/:id` | Get runbook |
| POST | `/api/runbooks` | Create runbook |
| PUT | `/api/runbooks/:id` | Update runbook |
| DELETE | `/api/runbooks/:id` | Delete runbook |

## 5. Monitoring and Incident Workflow

1. A cron schedule fires for all due enabled services.
2. The scheduler loads services and launches checks with a maximum concurrency limit.
3. Before each request, the URL is validated again and resolved addresses are screened against private, loopback, link-local, and metadata-network ranges.
4. A dedicated Axios request uses a timeout derived from the service threshold and a per-check redirect policy.
5. The elapsed time determines `UP`, `DEGRADED`, or `DOWN`.
6. A `PingLog` is inserted and the service's status, timestamp, and failure counter are updated.
7. On a successful check, an open active incident is resolved and the failure counter resets.
8. On a failed check, the failure counter increments. At three failures, an open incident is created once for the service.
9. Scheduled and manual checks use the same probe implementation, but manual checks will not change scheduler state or create duplicate active incidents.
10. An in-process overlap guard prevents concurrent execution of the same service.

The active incident condition will be:

```text
consecutiveFailures >= 3 AND no OPEN Incident exists for service
```

Severity will be derived conservatively:

- `HIGH` for unavailable or timed-out checks
- `MEDIUM` for degraded success
- `LOW` for an initial unsuccessful response if no failure pattern exists

The final implementation may select a deterministic severity mapping documented in code and tests.

## 6. Eight-Phase Plan

### Phase 1: Repository and scaffolding

Tasks:

- Initialise Vite React and Express application structure
- Add scripts for development and tests
- Add environment templates and central configuration
- Establish database and API error foundations

Acceptance criteria:

- Both applications start locally
- Environment variables are documented
- No secret is committed
- Existing remote and worktree changes are preserved

### Phase 2: Data and service management

Tasks:

- Connect Mongoose to MongoDB Atlas
- Implement four Mongoose models
- Implement service validation and CRUD APIs
- Add duplicate-name and toggle behavior

Acceptance criteria:

- CRUD workflows return the documented response shape
- Invalid URLs and intervals are rejected
- Duplicate service names are rejected
- ObjectId and not-found cases are handled safely

### Phase 3: Health monitoring

Tasks:

- Implement Axios health checks
- Measure latency and capture HTTP/network failures
- Add bounded concurrency and overlap prevention
- Add cron scheduling and PingLog retention

Acceptance criteria:

- UP, DEGRADED, and DOWN classifications are correct
- Timeout and network failures produce DOWN logs
- Disabled/deleted services are not checked
- Schedule changes do not create duplicate cron jobs

### Phase 4: Incident management

Tasks:

- Implement failure-counter transitions
- Add incident creation after three failures
- Resolve incidents on recovery
- Implement incident list/detail APIs

Acceptance criteria:

- Exactly one active incident is created for repeated failures
- Recovery resolves only the service's active incident
- Resolution timestamp and duration are persisted
- Incident history remains intact

### Phase 5: Dashboard and services UI

Tasks:

- Build dark SaaS layout and navigation
- Add dashboard cards and service table
- Add add/edit/detail service pages
- Integrate Recharts and time-range filters

Acceptance criteria:

- Dashboard values come only from APIs
- Loading, empty, and error states are visible
- Service CRUD works end-to-end
- Layout is usable on desktop and mobile

### Phase 6: Runbooks and incident UI

Tasks:

- Implement runbook CRUD APIs/UI
- Add ordered step editing
- Add incident detail page and monitoring history
- Link relevant runbooks

Acceptance criteria:

- Steps retain their order
- Runbooks are editable and deletable
- Incident details show service and monitoring context
- Related runbooks load from a real API

### Phase 7: Integration, security, and testing

Tasks:

- Run backend API and focused unit/integration tests
- Test frontend workflows
- Review SSRF, CORS, rate limiting, and error handling
- Fix discovered defects

Acceptance criteria:

- Critical workflows pass automated tests
- Private/internal and metadata URLs are blocked
- Timeouts and service failures do not crash the server
- CORS/rate limiting are configurable and effective

### Phase 8: Documentation and release

Tasks:

- Write complete README and API documentation
- Add screenshots or clearly labeled placeholders
- Document limitations and test commands
- Perform final GitHub preparation

Acceptance criteria:

- Setup instructions work from a clean checkout
- `.env.example` contains no real credentials
- README documents architecture and schemas
- Final worktree is reviewed and commits are meaningful

## 7. Technical Risks and Edge Cases

| Risk or edge case | Mitigation |
|---|---|
| DNS rebinding/SSRF | Block private targets before resolution and revalidate resolved addresses |
| Redirect to private host | Disable or inspect every redirect, or preserve the strict same-host policy |
| Slow endpoints block the scheduler | Per-request timeout and bounded concurrency |
| Duplicate or overlapping cron jobs | Central scheduler start once and per-service overlap guard |
| Deleted service during check | Verify service exists and enabled state before and after the probe |
| Incident duplicate creation | Unique active incident query plus one incident-service-open partial unique index where supported |
| History growth | TTL index and bounded range queries |
| MongoDB Atlas latency | Store UTC timestamps and use aggregate limits/time ranges |
| Manual versus scheduled check interference | Shared probe logic with a separate no-scheduling flag |
| Cron intervals smaller than 30 seconds | Honor configured intervals only within 30-3600 seconds |
| Runbook step numbering | Normalize and sort steps, and validate duplicate order values |
| Concurrent edit/delete operations | Return 404/not-found for stale IDs and use standard conflict/validation errors |
| Transaction availability | Document that standalone/local MongoDB may not support cross-collection transactions |

## 8. Immediate Implementation Boundary
Implementation is now in progress beyond the planning boundary. MongoDB-backed startup and live workflow verification require the operator to provide local environment credentials.
