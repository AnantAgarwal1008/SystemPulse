# SystemPulse

SystemPulse is a local-evaluation MERN application for registering REST endpoints, recording automated health checks, visualizing latency history, and managing outage incidents alongside service recovery runbooks. 

Designed around **Frigga Cloud’s** DevOps and observability ecosystem, SystemPulse brings three core operational workflows together into a single lightweight dashboard:
* **Live Service Observability (inspired by Vörr):** Continuous endpoint health polling, response-time history charts, and 24-hour uptime tracking.
* **Automated Incident Management (inspired by Shankh):** Alert deduplication via a 3-failure threshold, strict `OPEN` to `RESOLVED` lifecycle tracking, and outage duration logging.
* **Structured Remediation Playbooks (inspired by Runes):** Service-linked, step-by-step troubleshooting runbooks surfaced directly during active incidents to speed up recovery.


## Demo & Screenshots
* **Walkthrough Video:** [Watch the SystemPulse Demo Video](https://drive.google.com/file/d/1IXaCywBfy6hByor_-yNqzsgazbBsLVXR/view?usp=sharing)
### Application Screenshots
<img width="478" height="307" alt="Screenshot 2026-12-12 162645" src="https://github.com/user-attachments/assets/79926070-e324-45b2-9980-dadefcd82f19" />
<img width="471" height="307" alt="Screenshot 2026-12-12 162656" src="https://github.com/user-attachments/assets/ad64e087-7465-49a3-85e8-51e9019a5041" />
<img width="477" height="301" alt="Screenshot 2026-12-12 162704" src="https://github.com/user-attachments/assets/3acd3298-d2d0-4850-84fc-1c069e2fa61e" />
<img width="471" height="306" alt="Screenshot 2026-12-12 162710" src="https://github.com/user-attachments/assets/03563721-cd98-44d4-8bc4-76b166572a39" />









## Features and functionality

* **Endpoint Management:** Register, edit, toggle, or delete REST service endpoints with custom latency thresholds and polling intervals.
* **Automated & Manual Health Checks:** Scheduled `node-cron` worker ticks every 30 seconds for due services alongside an on-demand manual check endpoint.
* **Health Classification:** Classifies checks into `UP` (within latency threshold), `DEGRADED` (above latency threshold), or `DOWN` (HTTP failures and request errors).
* **Automated Incident Lifecycle:** Opens one `HIGH` severity incident after 3 consecutive `DOWN` results (enforced by a partial unique index), keeps incidents open on `DEGRADED`, and auto-resolves with duration tracking on `UP`.
* **Service Runbooks:** Create and link ordered troubleshooting runbooks to specific services for incident response.
* **Live Dashboard:** Displays service health summaries, 24-hour uptime metrics, a selectable per-service response-time history chart, and 30-second auto-refresh.
* **Outbound SSRF Protection:** Validates DNS results against private/local ranges, blocks redirects, and pins outbound socket lookups to the validated public address.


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
```

## Database collections
ServiceEndpoint stores each endpoint, latency threshold, interval, enabled state, current health, and consecutive failures.

PingLog stores service-linked status, HTTP code, response time, error, and timestamp. MongoDB TTL cleanup is asynchronous.

Incident stores service-linked open/resolved status, severity, start/resolution timestamps, and duration. A partial unique index allows at most one open incident per service.

Runbook stores a service reference, title, description, and ordered troubleshooting steps.

Service deletion removes its related logs, incidents, and runbooks in one transaction. This requires MongoDB replica-set transaction support; if unavailable or cleanup fails, the API reports a deletion error rather than claiming success.


## Local setup
Copy the example environment file and fill it in locally:

```Copy-Item .env.example .env```

Set MONGODB_URI to your development database connection string. Never commit .env or paste database credentials into source control.

Install dependencies and start both applications:

```
npm install
npm --prefix client install
npm run dev
```

The client runs at http://localhost:5173; the API listens on port 5000 by default. npm run server and npm run client can be used separately.




## AI development experience (Code0)


I used Code0 inside VS Code to audit the repository against the assessment requirements, harden security and database operations, clean up frontend warnings, and add automated tests.
### Specific tasks completed with Code0
Repository Baseline Audit: Inspected the local source tree against project requirements and verified test, lint, and build baselines.

SSRF & DNS Pinning Hardening: Added pinned outbound DNS socket lookup and IPv4-mapped private IPv6 address blocking in ssrfProtection.js and healthCheckService.js.

Runbook Input Validation: Tightened runbookController.js and Runbook.js to verify referenced service existence and reject empty or malformed step objects.

Incident State & Transactional Service Deletion: Refined incidentService.js so DEGRADED checks do not close open incidents prematurely, and wrapped service deletion across all four collections in a MongoDB ACID transaction in serviceController.js.

Dashboard UI Updates & Integration Tests: Added the service selector dropdown and 30-second auto-refresh on DashboardPage.jsx, removed all frontend ESLint warnings, and added MongoDB integration tests in server/tests/databaseIntegration.test.js (20/20 tests passing).
