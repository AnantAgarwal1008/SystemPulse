# SystemPulse development checklist

## Application features

- [x] Service endpoint CRUD, monitoring toggle, and manual checks
- [x] Scheduled health checks, bounded concurrency, request timeouts, and history
- [x] UP / DEGRADED / DOWN status classification
- [x] Incident creation after three consecutive DOWN checks and duplicate-open prevention
- [x] Incident recovery only on UP; DEGRADED leaves an open incident unresolved
- [x] Service-associated runbook CRUD and validated nonempty troubleshooting steps
- [x] Dashboard statistics from MongoDB records, selectable history, and refresh controls
- [x] Transactional deletion of a service and its related records
- [x] SSRF URL/DNS screening, IPv4-mapped IPv6 private-address rejection, pinned outbound lookup
- [x] Authentication and tenancy documented as intentionally out of scope for local evaluation

## Verification

- [x] Backend unit/API and SSRF tests pass locally
- [x] Frontend lint passes without warnings
- [ ] MongoDB integration suite passes against the dedicated `systempulse_test` replica-set database
- [x] Production frontend build passes
- [ ] Re-run the Atlas integration suite after setting local `TEST_MONGODB_URI`

The database integration suite is deliberately skipped when `TEST_MONGODB_URI` is unset. When configured, it validates that the URI database is exactly `systempulse_test` and clears only the four application collections before/after use. Never point it at the application database or commit the URI.

The user reported manually checking Atlas connectivity and service CRUD, health checks, runbooks, and incident creation/recovery end-to-end. Those manual checks are attributed to the user; Code0 has not independently connected to their Atlas instance.

## Code0 activity log

1. **Repository baseline analysis — completed.** Code0 traced the local project structure, API, models, monitor, incident/runbook behavior, frontend integration, and tests. The developer independently verified the reported Atlas end-to-end flows.
2. **Backend hardening and frontend polish — implementation and local verification completed.** Code0 tightened runbook validation, DNS pinning and private IPv4-mapped IPv6 checks, incident recovery rules, service deletion transactions, dashboard refresh/selection, and effect warning fixes. Added database integration tests for CRUD, runbooks, incident transitions, and transactional deletion. The final `npm test` run passed 15 runnable tests; 5 database-backed cases were skipped because `TEST_MONGODB_URI` is unset. `npm --prefix client run lint` passed without warnings, and `npm run build` succeeded. The user must configure a dedicated `systempulse_test` replica-set URI to execute the skipped cases.
