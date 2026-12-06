# Usage analytics (PostHog)

Sixpence sends usage events to PostHog so we can see how the app is used. It is off unless
`POSTHOG_PROJECT_TOKEN` and `POSTHOG_HOST` are set. Both are read at request time, so the same
Docker image runs with or without analytics; set them in the container's environment.

## Privacy rule

The app holds a couple's real wedding: guests, money, vendors, documents. **None of that goes to PostHog.**

- Event properties are ids, kinds, counts and flags only. Never names, amounts, notes, addresses,
  emails, or anything a person typed. The activity `diff` is never sent.
- People are identified by their Supabase user id only (no email or name).
- The browser SDK masks all on-screen text and element attributes (autocapture and session replay),
  masks all inputs, drops query strings from URLs and does not record console logs.
- Public guest pages (`/rsvp/*`) are never tracked or recorded. RSVPs are counted anonymously
  (guest and attending counts only).

## How it is wired

| Piece | File |
| --- | --- |
| Runtime config | `src/lib/analytics/config.ts` |
| Browser SDK start (root layout, request time) | `src/components/analytics/posthog-boot.tsx`, `posthog-init.tsx` |
| Identify signed-in person, tag wedding and role | `src/components/analytics/identify.tsx` (wedding shell) |
| Browser events, queue until ready, reset on sign-out | `src/lib/analytics/client.ts` |
| Server events | `src/lib/analytics/server.ts` (`track`, `trackAnonymous`) |
| First-party proxy so blockers don't drop events | `src/app/ingest/[...path]/route.ts` (excluded from `src/proxy.ts`) |

Every event carries `app: "sixpence"` and `app_env`, so Sixpence data can be filtered apart in a
shared PostHog project. Browser events also carry `wedding_id`, `wedding_role` and `is_sample_wedding`.

## Events

**Automatic (browser):** `$pageview`, `$pageleave`, `$autocapture` (text masked), `$exception`, session replay.

**Every logged change (server):** `logActivity()` in `src/lib/actions.ts` sends one event named after
the activity, with `area`, `entity_type` and `wedding_id`. So a new server action that logs activity is
tracked with no extra code. Current names: `task.added`, `task.completed`, `task.updated`,
`budget.total_changed`, `budget.category_changed`, `budget.category_added`, `guests.estimate_changed`,
`contribution.added`, `payment.added`, `household.added`, `household.updated`, `vendor.added`,
`vendor.updated`, `vendor.contacted`, `quote.added`, `document.added`, `document.updated`,
`document.removed`, `timeline.changed`, `table_design.saved`, `table_design.removed`,
`studio_draft.updated`, `attire.added_to_plan`, `board.saved`, `board.removed`, `invite.created`,
`wedding.updated`, `wedding.palette`.

**Other server events:** `wedding.created` (onboarding finished), `invite.accepted`, `invite.revoked`,
`vendor.booked`, `payment.marked_paid`, `timeline.event_removed`, `document.item_confirmed`,
`document.items_confirmed_all`, `document.items_discarded`, `rsvp.submitted` (anonymous).

**Browser events:** `studio.started`, `studio.step_opened` (`studio`: table or attire, `step`),
`studio.picture_saved`.

Use `track()` / `capture()` for anything new, following the privacy rule above.
