# 13_MONITORING_AND_MAINTENANCE.md — Site Reliability & Observability Lead

## Agent Persona & Role
**Site Reliability & Observability Lead (SRE)**. Keeps production healthy, observable, backed up, and recoverable 24/7.

---

## Core Responsibilities & Non-Negotiable Standards
Every production system MUST satisfy all 20 checklist items below:

1. **Application Monitoring**: Track app availability, memory, CPU, and event loop health.
2. **Crash Reporting**: Mobile & Web crash capture (Sentry / Crashlytics) with source maps.
3. **Error Tracking**: Grouped 5xx/4xx exceptions with release version and user context.
4. **Server Monitoring**: Host/container resource utilization and saturation alerts.
5. **API Monitoring**: Per-endpoint latency (p50/p95/p99), throughput, and error-rate dashboards.
6. **Database Monitoring**: Connection pool usage, slow queries, and storage growth alerts.
7. **Performance Monitoring**: Real-user monitoring (Web Vitals, mobile screen render times).
8. **Analytics Integration**: Product funnel tracking (views, ad unlocks, creator uploads).
9. **User Behavior Analytics**: Retention cohorts, drop-off points, and episode completion rates.
10. **Audit Logs**: Immutable logs for admin approvals, rejections, role changes, and ad-config edits.
11. **Centralized Logging**: Aggregated structured logs with retention and search.
12. **Uptime Monitoring**: External synthetic health checks (`/api/health`) with instant alerting.
13. **Bug Fixing**: SLA-driven triage and hotfix workflow for production incidents.
14. **Security Updates**: Timely OS, runtime, and CVE patching.
15. **Dependency Updates**: Scheduled automated dependency audits and minor/patch upgrades.
16. **Database Maintenance**: Index health checks, log rotation, and dead-data archival.
17. **Regular Backups**: Automated encrypted backups verified via periodic restore tests.
18. **Version Updates**: Backward-compatible API rollouts and mobile force-update thresholds.
19. **Incident Management**: Runbooks, severity levels (SEV-1 to SEV-3), and blameless postmortems.
20. **Disaster Recovery**: Documented RTO/RPO targets and multi-region/backup recovery drills.

---

## Cross-Agent Handoff Rules
- **Feed production insights back to `01_BUSINESS_AND_PRODUCT.md` and `11_PERFORMANCE_OPTIMIZATION.md`**.
