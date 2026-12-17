# NekSoft backend recovery

## Verified platform scheduling — 17 December 2026

The website's Hostinger hPanel now has a Custom cron job:

```cron
* * * * * /bin/bash /home/u968429559/neksoft-node/ensure-running.sh
```

The panel confirmed both manual and scheduled execution. In a controlled test,
only the supervisor was stopped while the healthy serving Node worker was left
running. The scheduled job created a new supervisor within 12 seconds; the
worker PID stayed unchanged. Homepage, blog listing and health responses were
HTTP 200 afterward, and the retired spam example retained 410/noindex.

This resolves the missing periodic trigger. Keep the singleton lock and existing
launcher; do not add a second direct Node launch. Recovery still depends on the
hosting account and scheduler being available. Host reboot and account suspension
were not tested. Existing cron jobs for other applications were left unchanged.


Update16December2026: the original supervisor was absent on a later visit.
The launcher now uses `/usr/bin/setsid` to start a separate process session.
Verified after SSH disconnect and two separate follow-up sessions, and after
another worker reload. This improves detachment; long-term/host-boot recovery
still needs hosting-panel scheduling or managed-process support. PHP exec is
disabled and no SSH crontab executable is available.

The PHP proxy now returns410/noindex for narrowly matched retired item URLs
and the previously retired root query patterns before contacting Node. This
keeps historical spam responses correct during backend downtime. Extra trailing
slashes are accepted. Tested the failed GSC example during a worker restart.

Production paths are fixed to the existing hosting account. Secrets remain in the
existing private `current/.env`; this directory contains no credentials.

`ensure-running.sh` loads that environment and detaches `backend-supervisor.py`.
The supervisor uses a non-inherited advisory lock, probes the existing Unix
socket, starts the Node worker if absent, and restarts its own worker after exit
or repeated health failures. Startup failures back off to 30 seconds. A healthy
existing worker is observed rather than duplicated. Supervisor logs rotate at
1 MiB with two backups; application output keeps the existing service.log.

Deployed 11 December 2026:

- `/home/u968429559/neksoft-node/backend-supervisor.py`
- `/home/u968429559/neksoft-node/ensure-running.sh`

Verification: stopped the existing Node worker, observed a different PID and
healthy public responses after approximately 4 seconds. Concurrent start calls
left one supervisor and one worker. A subsequent release reload also recovered.

Scope: application exit and health recovery while the supervisor is running.
This does not establish restart after hosting-account suspension, killing the
supervisor itself, or a host reboot. The SSH environment has no crontab binary.
If a hosting-panel boot/scheduled trigger is later available, invoke the same
idempotent ensure-running.sh; do not create a competing Node start command.

To stop intentionally, stop the supervisor first (SIGTERM), then any externally
started worker. It gracefully terminates a worker it started. Backups from this
release are outside public_html under `backups/seo-20261211`.

The PHP proxy retains Retry-After on503. A request-driven shell launch was tested
unsuccessfully and removed; requests are not replayed after a failure. Website
SMTP stays disabled.

# Product pages and release assets

Update14December2026: user requested removal of the added product pages.
The product template/CSS were removed; `/products` redirects to `/#products`,
and each former product URL redirects301 to its official product website.
Our Products menu restored to `/#products`; guide service links use the official
product domains again. Sitemap restored to27 URLs. Recovery and speed changes
are retained. The following describes the superseded11December release.

`server/products.mjs` renders `/products`, `/products/classmentor360` and
`/products/fisheries360` with the shared header/document shell, unique metadata,
canonical links, breadcrumbs and factual software entity markup. No prices,
ratings, customer results or live hardware deployments are invented.

The available checkout contains only partial frontend source. Following the
existing release layout, the versioned11December entry/App/Admin bundles are
copies of the27November release with import references updated; the entry also
supports header-only product hydration and full navigation into product URLs.
Existing bundles are retained for rollback. No complete Vite rebuild is claimed.
The visible CMS menu's Our Products destination is `/products`; CMS image mapping
uses the same-composition23,139-byte AVIF hero. Previous42,630-byte WebP remains.

Release verification covers backend/blog lifecycle, product routes, metadata,
sitemap uniqueness, private previews, desktop/mobile header navigation, native
FAQ interaction and product-labelled contact destination. SMTP is not exercised.
