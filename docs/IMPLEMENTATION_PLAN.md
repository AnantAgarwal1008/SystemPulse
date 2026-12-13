# SystemPulse implementation status

SystemPulse is a React SPA backed by one Express API and MongoDB through Mongoose. This document describes the current implementation rather than a proposed future scaffold.

## Architecture

- `client/src/pages/` contains the dashboard, service, incident, and runbook screens.
- `client/src/services/api.js` is the Axios client for the Vite-proxied `/api` endpoints.
- `server/app.js` configures HTTP middleware and mounts API routes; `server/server.js` connects to MongoDB and starts the monitor.
- `server/controllers/` handles requests and validation. `server/services/` contains dashboard aggregation, incident state transitions, and health-check logic.
- `server/jobs/monitoringJob.js` runs the recurring check scheduler.
- `server/models/` defines ServiceEndpoint, PingLog, Incident, and Runbook collections and their indexes.
- `server/utils/ssrfProtection.js` validates URL protocols, screens resolved addresses, and supplies addresses for pinned health-check connections.

## Implemented behavior

- Service CRUD, enable/disable, manual health checks, bounded scheduled checks, and status history.
- `UP`, `DEGRADED`, and `DOWN` health classification from HTTP response and latency.
- One open incident after three consecutive DOWN checks; DEGRADED resets the failure counter but does not resolve an incident; UP resolves it and records duration.
- Service-owned runbooks with a nonempty list of nonblank, ordered text steps and an existing service reference.
- MongoDB-backed dashboard statistics, selected-service history, 30-second automatic refresh, and manual refresh.
- Transactional deletion of a service and its related monitoring records.

## Database and test configuration

The application reads `MONGODB_URI` from the local `.env`. Database-backed Jest tests use a separate `TEST_MONGODB_URI` and require that its database path is exactly `systempulse_test`. Tests clean only `ServiceEndpoint`, `PingLog`, `Incident`, and `Runbook` collections. When `TEST_MONGODB_URI` is unset, the integration suite reports a clear skip and makes no database connection.

Do not use the application database for integration tests. `TEST_MONGODB_URI` is intentionally blank in `.env.example`; do not commit real URIs or credentials. Mongo transactions require replica-set support. If transaction cleanup is unavailable or fails, the service deletion endpoint returns an explicit failure response.

## Security and intentional scope

Outbound checks reject private/local addresses and private DNS answers, including IPv4-mapped IPv6 private addresses. Axios uses a custom address lookup with the validated candidate while retaining the original hostname and TLS hostname verification; redirects are disabled.

Authentication and multi-user tenancy are intentionally excluded from this local assessment build. The unauthenticated API is suitable only for trusted local evaluation, not public or production exposure. A production deployment would need an authentication/authorization boundary, tenant isolation, and appropriate operational controls.

## Verification state

The user reported manually verifying Atlas connectivity and service CRUD, health checks, runbooks, and incident creation/recovery end-to-end. Code0's automated checks for this implementation are `npm test`, `npm --prefix client run lint`, and `npm run build`. The database integration tests are only exercised when the dedicated test URI is configured; a skipped suite is not evidence that Atlas-backed flows pass.

## Development activities

1. **Baseline repository analysis:** Code0 inspected actual source, architecture, API routes, models, existing behavior, tests, and documented gaps. The developer independently performed the reported end-to-end Atlas checks.
2. **Hardening and polish implementation:** Code0 implemented runbook input/reference validation, address pinning and mapped IPv6 blocking, incident lifecycle changes, transactional service deletion, dashboard refresh/selection, frontend warning fixes, integration cases, and documentation reconciliation. The local automated results are reported with the development handoff; DB integration tests are not run when `TEST_MONGODB_URI` is absent.
