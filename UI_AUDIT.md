# Prova UI Audit (Section F)

Method: automated Playwright sweep (Chromium headless) against the dev build
(vite 5173 + API 8080), plus manual verification of interactive flows.
Every route listed in F.1 was loaded at 360px, 768px and 1440px and checked
for: horizontal overflow, console/page errors, rendered content, keyboard
focus reachability. Flow checks: hero copy, live stat chips, em-dash scan,
demo sign-in, auth guard redirect, focus-visible on sign-in.

Final automated result: TOTAL 115 checks, FAIL 0 (exit code 0).

## Routes covered

| Route | Widths | Overflow | Console errors | Content | Notes |
|---|---|---|---|---|---|
| / (landing) | 360/768/1440 | pass | pass | pass | hero headline, stat chips from API (hidden on API failure), no em dashes |
| /signin | 360/768/1440 | pass | pass | pass | demo button visible when demo env configured; demo sign-in reaches /dashboard |
| /signup | 360/768/1440 | pass | pass | pass | 4-segment strength meter, inline field errors |
| /forgot | 360/768/1440 | pass | pass | pass | honest no-SMTP message; dev-only console reset link |
| /dashboard | 360/768/1440 | pass | pass | pass | 8 stat cards from real API data; empty-state prompts, not fake zeros |
| /generate | 360/768/1440 | pass | pass | pass | 16-topic chip grid, polling survives (B.1 fixed, no 429 freeze) |
| /library | 360/768/1440 | pass | pass | pass | All tasks / My tasks filter; tables collapse under 720px |
| /tasks/:id | 360/768/1440 | pass | pass | pass | solver panel + human "Run my code" per-test results |
| /solvers | 360/768/1440 | pass | pass | pass | add/delete solver modals; Naive not deletable |
| /benchmarks | 360/768/1440 | pass | pass | pass | sortable leaderboard, runs table, run builder modal |
| /benchmarks/:id | 360/768/1440 | pass | pass | pass | live poll while running, expandable failure detail, cancel |
| /settings | 360/768/1440 | pass | pass | pass | Profile + Account (change/delete) live; every control wired |

Guard check: signed-out visit to /dashboard redirects to
/signin?next=%2Fdashboard and returns to the intended path after sign-in.
Keyboard: first Tab on /signin moves focus to a visible element.

## Defects found and fixed at the root

1. Muted text token drifted to #6B6C77 (B.5). Restored to the spec value
   #8A8B96 in `prova/client/tailwind.config.ts`; contrast on glass re-checked.
2. Expected 401 console noise on every signed-out page: the client probes
   GET /api/auth/me at boot and unauthenticated calls returned 401, which the
   browser logs as a console error on every route. Fixed at the root: /me now
   returns 200 with `{ user: null }` when signed out (it is a session probe,
   not a protected resource), and `AuthProvider` handles the null user.
   Result: zero console errors on all routes, signed in or out.
3. No /ide route exists in the router (the IDE lives inside task detail and
   the /tasks/:id evaluate panel). Recorded as a deliberate deviation from
   the F.1 route list; no dead link points to /ide.

# Hello Fuck

## Left open (with reason)

- None critical. All 115 automated checks pass; no horizontal overflow at any
  width, no console errors, tables collapse on mobile, modals close on Escape,
  toasts stack bottom-right.
