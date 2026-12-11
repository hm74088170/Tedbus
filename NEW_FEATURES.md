# New features – setup notes

Run `npm install` in `frontend/` and in `frontend/server/`, start the API (`npm start` in `server/`) and the app (`npm start` in `frontend/`).

## Optional server configuration (environment variables)
| Variable | Purpose |
|---|---|
| `TOMTOM_API_KEY` | Live traffic for the Route Planner. Without it routes come from OSRM with free-flow times (the UI says so). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Real email delivery. Without `SMTP_HOST` emails are logged and marked "simulated". |
| `MODERATOR_EMAILS` | Comma-separated emails treated as moderators (or set `role: "moderator"` on a customer). |
| `NOTIFY_MAX_ATTEMPTS`, `NOTIFY_BACKOFF_MS` | Retry policy for failed deliveries (default 5 attempts, 30 s exponential backoff). |

## Where things are
- Dark mode / language: navbar controls; `service/theme.service.ts`, `service/i18n.service.ts`, `i18n/{en,hi,es}.ts`. Saved in localStorage and, when logged in, in the customer profile (`PUT /preferences`).
- Reviews: bus card -> "Ratings & reviews"; "Rate this journey" box in My Trips. API `/reviews/*`.
- Community: `/community`, `/community/post/:id`, profile -> My Activity, moderation at `/moderation`. API `/community/*`, `/moderation/*`.
- Notifications: bell in navbar, `/notifications` (history + preferences). API `/notifications/*`, `/preferences`, admin triggers `/admin/notifications/{schedule-change,promo}`.
- Route planner: `/route-planner`. API `/planner/*`.

## Testing review eligibility
A review needs a completed journey. Mark a booking complete with
`PATCH /booking/:id/status` body `{ "status": "completed" }` (header `x-customer-id: <customer _id>`).
