# SystemPulse Development Checklist

## Planning

- [x] Review this repository analysis
- [x] Approve architecture and folder structure
- [x] Approve MongoDB schemas
- [x] Approve API contracts
- [x] Approve monitoring and incident workflow
- [x] Approve the eight implementation phases

## Phase 1: Repository and scaffolding

- [x] Initialise React client
- [x] Initialise Express server
- [x] Add environment examples
- [x] Add database and central error configuration
- [ ] Verify local startup with MongoDB credentials
- [x] Preserve existing Git remote and `.gitignore`

## Phase 2: Data and service management

- [x] Implement Mongoose models
- [ ] Connect MongoDB Atlas
- [x] Implement service CRUD
- [x] Implement enable/disable toggle
- [x] Validate URLs, intervals, thresholds, and duplicate names

## Phase 3: Health monitoring

- [x] Implement Axios health checks
- [x] Measure latency and HTTP status
- [x] Implement UP/DEGRADED/DOWN classification
- [x] Add timeout/network error handling
- [x] Add cron scheduling and overlap prevention
- [x] Add bounded concurrency and PingLog retention

## Phase 4: Incident management

- [x] Implement consecutive failure counter
- [x] Create incident after three failures
- [x] Prevent duplicate active incidents
- [x] Resolve incidents on recovery
- [x] Persist resolution time and duration
- [x] Implement incident APIs

## Phase 5: Dashboard and analytics

- [x] Build dark responsive layout
- [x] Build dashboard summary cards
- [x] Build service overview
- [x] Build Recharts latency history
- [x] Add time-range filters
- [x] Build service pages and forms

## Phase 6: Runbooks and incident details

- [x] Implement runbook CRUD
- [x] Implement ordered troubleshooting steps
- [x] Build runbook editor
- [x] Build incident details
- [x] Show relevant runbooks and monitoring history

## Phase 7: Testing and security

- [ ] Test service CRUD and manual checks against MongoDB
- [ ] Test healthy, slow, and failing endpoints against live server
- [ ] Test incident creation and resolution
- [ ] Test runbook CRUD
- [x] Test invalid inputs and SSRF protections
- [ ] Test rate limiting and CORS
- [ ] Fix integration failures

## Phase 8: Documentation and release

- [ ] Complete README
- [ ] Document architecture, schemas, and APIs
- [ ] Add installation and environment instructions
- [ ] Add screenshots or demo evidence
- [ ] Document testing and known limitations
- [ ] Review staged diff and commit meaningful phases
