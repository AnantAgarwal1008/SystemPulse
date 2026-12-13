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

I used **Code0** directly inside VS Code as an AI coding assistant throughout development to review the project, catch security and data-handling edge cases, polish the dashboard, and build automated tests.

### Specific development activities with Code0

1. **Project Review & Finding Missing Edge Cases**
   * **How Code0 helped:** Reviewed the entire frontend and backend codebase against the project requirements and pointed out where user inputs needed stricter checks, along with minor React lint warnings.
   * **What I independently verified:** Tested adding, editing, and checking services directly in the browser against my live MongoDB Atlas database to confirm everything worked end-to-end.
   * **Final outcome:** Created a clear action plan and cleaned up all frontend warnings before making deeper improvements.

2. **Blocking Unsafe URLs (SSRF Protection)**
   * **How Code0 helped:** Updated the URL validation and health-check logic so the server blocks local/private network addresses (like `localhost` or internal IPs), ignores automatic redirects, and connects only to verified public IP addresses.
   * **What I independently verified:** Tried adding `http://localhost:5000/demo/failing` in the UI with loopback mode disabled to confirm it was blocked, and tested real public websites like GitHub and Wikipedia to ensure normal checks still succeeded.
   * **Final outcome:** Prevented users from accidentally or maliciously pinging internal local addresses while keeping public website checks fast and reliable.

3. **Runbook Validation & Preventing Broken Links**
   * **How Code0 helped:** Added checks in the backend so a troubleshooting runbook can only be saved if it points to an existing service and includes valid, non-empty recovery steps.
   * **What I independently verified:** Tested creating and editing runbooks through the UI and API with missing fields or invalid service IDs to make sure helpful error messages appeared instead of saving broken data.
   * **Final outcome:** Ensured every runbook stays properly connected to a real service with clear, readable steps.

4. **Accurate Incident Tracking & Clean Service Deletion**
   * **How Code0 helped:** Refined the alert rules so a slow (`DEGRADED`) response does not falsely close an active outage—only a healthy (`UP`) response resolves it. Also grouped service deletion into a single database transaction so deleting a service removes all its ping logs, incidents, and runbooks together.
   * **What I independently verified:** Simulated failing, slow, and healthy endpoints in the app, then checked my MongoDB Atlas collections (`serviceendpoints`, `pinglogs`, `incidents`, `runbooks`) to verify that no duplicate incidents were created and no leftover records remained after deleting a service.
   * **Final outcome:** Reliable alert lifecycles without duplicate incidents and clean, complete data cleanup whenever a service is removed.

5. **Dashboard Usability Upgrades & Automated Testing**
   * **How Code0 helped:** Added a service dropdown selector and 30-second auto-refresh to the main dashboard chart, and helped write an automated test suite (`server/tests/databaseIntegration.test.js`) covering service CRUD, incident lifecycles, and database rollbacks.
   * **What I independently verified:** Connected a separate `systempulse_test` database and ran `npm test` and `npm run build` in my terminal.
   * **Final outcome:** All 20/20 automated unit and database tests pass, and the frontend builds cleanly for production.
