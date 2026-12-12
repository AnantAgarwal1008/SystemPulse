# SystemPulse

SystemPulse is a MERN-stack microservice health monitoring and incident management platform built as a Software Developer Intern assessment project.

## Features

- Register, edit, enable, disable, and delete service endpoints
- Scheduled health checks with configurable thresholds and intervals
- UP, DEGRADED, and DOWN classification
- PingLog history with bounded retention
- Automatic incidents after three consecutive failures
- Incident recovery and duration tracking
- Service runbooks with ordered troubleshooting steps
- Recharts dashboard and service analytics
- SSRF protection, DNS validation, CORS, Helmet, and API rate limiting

## Stack

React, React Router, Axios, Recharts, Node.js, Express, Mongoose, MongoDB Atlas, node-cron.

## Structure

```text
client/
  src/components/
  src/pages/
  src/services/
server/
  config/
  controllers/
  models/
  routes/
  middleware/
  services/
  jobs/
  utils/
  tests/
docs/
```

## Environment

Copy `.env.example` to `.env` and provide a MongoDB Atlas URI:

```text
PORT=5000
MONGODB_URI=mongodb+srv://...
CLIENT_URL=http://localhost:5173
MONITORING_INTERVAL_SECONDS=30
PING_HISTORY_DAYS=30
REQUEST_TIMEOUT_MS=5000
MONITORING_CONCURRENCY=5
DEMO_ALLOW_LOOPBACK=false
```

Never commit `.env` or credentials.

## Run locally

```powershell
npm install
npm --prefix client install
npm run dev
```

Open `http://localhost:5173`. The API listens on `http://localhost:5000`.

For local demo endpoints, set `DEMO_ALLOW_LOOPBACK=true` and register:

- `http://localhost:5000/demo/healthy`
- `http://localhost:5000/demo/slow`
- `http://localhost:5000/demo/failing`

Loopback monitoring is disabled by default and should not be enabled in production.

## API

### Services

- `GET /api/services`
- `GET /api/services/:id`
- `POST /api/services`
- `PUT /api/services/:id`
- `PATCH /api/services/:id/toggle`
- `DELETE /api/services/:id`

### Monitoring

- `GET /api/monitoring/overview`
- `GET /api/monitoring/:serviceId/history?range=1h|24h|7d|30d`
- `POST /api/monitoring/:serviceId/check`

### Incidents

- `GET /api/incidents`
- `GET /api/incidents/:id`

### Runbooks

- `GET /api/runbooks`
- `GET /api/runbooks/:id`
- `POST /api/runbooks`
- `PUT /api/runbooks/:id`
- `DELETE /api/runbooks/:id`

Successful responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "error": { "code": ..., "message": ... } }`.

## Monitoring behavior

The cron worker runs every 30 seconds and selects enabled services whose configured interval is due. Checks are concurrency-controlled and use a per-service overlap guard. Each result is stored as a PingLog. Successful non-degraded checks reset the consecutive failure count and resolve active incidents. A DOWN status increments failures and creates one active incident after the third consecutive failure.

## Testing

```powershell
npm test
npm run build
```

Tests cover health/demo routes, JSON 404 behavior, invalid IDs, and SSRF URL protections.

## Known limitations

- There is no authentication or multi-user tenancy layer.
- Cross-collection service deletion is ordered rather than an Atlas transaction.
- PingLog TTL deletion is delegated to MongoDB TTL maintenance.
- Scheduled monitoring checks persist in-memory overlap state only; a multi-process deployment would require distributed locking.
- A service DNS name is resolved before the Axios request but does not pin the resolved address, so DNS rebinding is not fully eliminated. Production deployments should use an outbound proxy or dedicated network policy where stronger guarantees are required.
