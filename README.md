# SystemPulse

SystemPulse is a local-evaluation MERN application for registering REST endpoints, recording health checks, viewing service history, and managing incidents and service runbooks.

## Demo & Screenshots
<img width="838" height="637" alt="Screenshot 2026-12-12 162645" src="https://github.com/user-attachments/assets/79926070-e324-45b2-9980-dadefcd82f19" />
<img width="831" height="507" alt="Screenshot 2026-12-12 162656" src="https://github.com/user-attachments/assets/ad64e087-7465-49a3-85e8-51e9019a5041" />
<img width="837" height="481" alt="Screenshot 2026-12-12 162704" src="https://github.com/user-attachments/assets/3acd3298-d2d0-4850-84fc-1c069e2fa61e" />
<img width="831" height="396" alt="Screenshot 2026-12-12 162710" src="https://github.com/user-attachments/assets/03563721-cd98-44d4-8bc4-76b166572a39" />

* **Walkthrough Video:** [Watch the 2-Minute SystemPulse Demo Video](https://drive.google.com/file/d/1IXaCywBfy6hByor_-yNqzsgazbBsLVXR/view?usp=sharing)

### Application Screenshots
*(Drag and drop your 4–5 screenshots right below this line)*



## Features and functionality

* **Endpoint Management:** Register, edit, toggle, or delete REST service endpoints with custom latency thresholds and polling intervals.
* **Automated & Manual Health Checks:** Scheduled `node-cron` worker ticks every 30 seconds for due services alongside an on-demand manual check endpoint.
* **Health Classification:** Classifies checks into `UP` (within latency threshold), `DEGRADED` (above latency threshold), or `DOWN` (HTTP failures and request errors).
* **Automated Incident Lifecycle:** Opens one `HIGH` severity incident after 3 consecutive `DOWN` results (enforced by a partial unique index), keeps incidents open on `DEGRADED`, and auto-resolves with duration tracking on `UP`.
* **Service Runbooks:** Create and link ordered troubleshooting runbooks to specific services for incident response.
* **Live Dashboard:** Displays service health summaries, 24-hour uptime metrics, a selectable per-service response-time history chart, and 30-second auto-refresh.
* **Outbound SSRF Protection:** Validates DNS results against private/local ranges, blocks redirects, and pins outbound socket lookups to the validated public address.

## Scope and deployment warning

This assessment build intentionally has no authentication and no multi-user tenancy. Its API allows service, runbook, and monitoring data to be read or changed without user identity. Run it only on a trusted local/development environment; do not expose it to the public internet or use it for production monitoring without first adding authentication, authorization, tenancy, and production operations controls.

## Stack and structure

* **Frontend:** React, React Router, Axios, Recharts, Vite
* **Backend:** Node.js, Express, Mongoose, Axios, `node-cron`
* **Database:** MongoDB

```text
client/src/
  components/       shared UI and application layout
  pages/            dashboard, services, incidents, and runbooks
  services/         Axios API client
server/
  config/           MongoDB connection
  controllers/      HTTP handlers and request validation
  jobs/             scheduled monitoring
  middleware/       object-id validation and error handling
  models/           ServiceEndpoint, PingLog, Incident, Runbook
  routes/           REST API route definitions
  services/         health checks, incidents, dashboard aggregation
  tests/            Jest and Supertest tests
  utils/            async wrapper and outbound URL protection
docs/               implementation status and assessment activity log


Database collections
ServiceEndpoint stores each endpoint, latency threshold, interval, enabled state, current health, and consecutive failures.
PingLog stores service-linked status, HTTP code, response time, error, and timestamp. MongoDB TTL cleanup is asynchronous.
Incident stores service-linked open/resolved status, severity, start/resolution timestamps, and duration. A partial unique index allows at most one open incident per service.
Runbook stores a service reference, title, description, and ordered troubleshooting steps.
Service deletion removes its related logs, incidents, and runbooks in one transaction. This requires MongoDB replica-set transaction support; if unavailable or cleanup fails, the API reports a deletion error rather than claiming success.


Local setup
Copy the example environment file and fill it in locally:
Copy-Item .env.example .env
Set MONGODB_URI to your development database connection string. Never commit .env or paste database credentials into source control.
Install dependencies and start both applications:
npm install
npm --prefix client install
npm run dev
The client runs at http://localhost:5173; the API listens on port 5000 by default. npm run server and npm run client can be used separately.
Environment variables
Variable	Purpose	Default/example
PORT	API listening port	5000
MONGODB_URI	Application database URI	required
CLIENT_URL	Allowed browser origin(s), comma-separated	http://localhost:5173
MONITORING_INTERVAL_SECONDS	Present in the template; the cron tick is currently fixed at 30 seconds	30
PING_HISTORY_DAYS	PingLog TTL retention	30
REQUEST_TIMEOUT_MS	Outbound health-check timeout	5000
MONITORING_CONCURRENCY	Maximum concurrent scheduled checks	5
DEMO_ALLOW_LOOPBACK	Allow localhost demo targets in development only	false
TEST_MONGODB_URI	Optional integration-test URI; must select the dedicated systempulse_test database	blank
Use an Atlas database user with limited development permissions and restrict network access to your development IP. For a local demo endpoint, explicitly set DEMO_ALLOW_LOOPBACK=true and register one of the /demo/healthy, /demo/slow, or /demo/failing paths on the local API. Never enable this exception in a public deployment.
Monitoring and incident behavior
The scheduler ticks every 30 seconds and runs checks for enabled services whose configured per-service interval is due. Concurrency is bounded and duplicate checks for the same service are guarded within a process. Checks use a timeout, reject redirects, screen DNS answers against private/local address ranges, and pin the outbound socket lookup to the validated address while keeping the URL hostname for HTTP/TLS handling.
A fast successful response is UP.
A successful response above its latency threshold is DEGRADED.
HTTP failures and request errors are DOWN.
Three consecutive DOWN results open one HIGH severity incident.
DEGRADED resets the consecutive failure counter but leaves an open incident open.
Only an UP check resolves an open incident and records its duration.
The dashboard derives its statistics from stored service and ping records, charts a selected service's response-time history, and refreshes automatically every 30 seconds. A manual refresh is also available.
API
Success responses use { "success": true, "data": ... }; errors use { "success": false, "error": { "code": ..., "message": ... } }.
Method	Path	Purpose
GET / POST	/api/services	List or register services
GET / PUT / DELETE	/api/services/:id	Read, update, or remove a service and its related records
PATCH	/api/services/:id/toggle	Enable or disable monitoring
GET	/api/monitoring/overview	Dashboard summary and service activity
GET	/api/monitoring/:serviceId/history?range=1h|24h|7d|30d	Ping history
POST	/api/monitoring/:serviceId/check	Run a manual check
GET	/api/incidents and /api/incidents/:id	List or read incidents
GET / POST	/api/runbooks	List or create runbooks
GET / PUT / DELETE	/api/runbooks/:id	Read, update, or remove a runbook
Runbooks require an existing service and at least one step containing nonblank text. Step values must be objects; malformed values are rejected rather than stringified.
Tests and build
npm test
npm --prefix client run lint
npm run build
The Jest/Supertest suite covers API basics and URL protection without needing MongoDB. Database integration tests run when TEST_MONGODB_URI is configured with the systempulse_test database, clearing the four application collections (ServiceEndpoint, PingLog, Incident, Runbook) between tests and after completion.
AI development experience (Code0)
I used Code0 inside VS Code to audit the repository against the assessment requirements, harden security and database operations, clean up frontend warnings, and add automated tests.
Specific tasks completed with Code0
Repository Baseline Audit: Inspected the local source tree against project requirements and verified test, lint, and build baselines.
SSRF & DNS Pinning Hardening: Added pinned outbound DNS socket lookup and IPv4-mapped private IPv6 address blocking in ssrfProtection.js and healthCheckService.js.
Runbook Input Validation: Tightened runbookController.js and Runbook.js to verify referenced service existence and reject empty or malformed step objects.
Incident State & Transactional Service Deletion: Refined incidentService.js so DEGRADED checks do not close open incidents prematurely, and wrapped service deletion across all four collections in a MongoDB ACID transaction in serviceController.js.
Dashboard UI Updates & Integration Tests: Added the service selector dropdown and 30-second auto-refresh on DashboardPage.jsx, removed all frontend ESLint warnings, and added MongoDB integration tests in server/tests/databaseIntegration.test.js (20/20 tests passing).
