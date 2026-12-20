# Enquiry submission controls

Public form handler: `POST /api/contact`. The deployed Contact component sends name, email, company, message, honeypot website and service. `POST /api/admin/leads` is authenticated manual entry and sets source `manual`; the public handler sets `website`.

Retained existing controls: exact Origin / cross-site checks, JSON-only requests, field validation, honeypot and 6 attempts per IP per 10 minutes. Added 12 new submissions per email per hour and 24-hour same-email/message deduplication (Unicode/whitespace normalized; recognizes old-format exact keys). Repeated accepted enquiries return the original ID rather than adding a record. No blanket domain, country, language, free-mail, keyword or link rejection was introduced.

Proxy IP resolution now also recognizes the configured private Unix-socket transport when TRUST_PROXY=1. PHP strips incoming X-Forwarded-For and supplies REMOTE_ADDR; the backend validates it as an IP. This avoids treating every proxied visitor as `unknown`. Public TCP callers cannot override their IP using this header. The Unix socket must remain in the account-owned application directory; this is not permission to trust arbitrary public forwarding headers.

Review flags are advisory. The three domains identified in the 20 December identity review, clear promotional patterns and messages containing more than four URLs receive a private CRM note. The enquiry stays unarchived and does not change pipeline stage. Flags are not a fraud verdict and can have false positives. This does not prevent all human or distributed spam; review remains necessary.

New `enquiry_submissions` table records lead ID, request ID, endpoint, same-origin Referrer pathname (without query or fragment), request Origin, capped User-Agent, advisory flags and timestamp. No IP address or message is copied into this table. Page/Origin/User-Agent are client declarations, not authenticated identity or SEO channel evidence. Missing Referrer does not block a submission. A corresponding private enquiry note makes endpoint/page and review flags visible in the existing dashboard. Historic records are not backfilled with guessed source pages.

Lead creation, attribution and note are committed atomically. No email settings change. Email notification still follows existing enabled setting; it must remain disabled while the SMTP hold is active. No CAPTCHA account or external data-sharing service was added.

Run `node --test server/tests/*.test.mjs`. Tests use temporary databases and cover normal Unicode/free-mail enquiries, suspicious retention, source sanitization, normalized duplicates, honeypot, cross-origin rejection and existing IP throttling with no email events.
