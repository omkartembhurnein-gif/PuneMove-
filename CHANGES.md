# Review & hardening notes

Everything below was found by a full manual read of the source (the review sandbox had no network, so
`npm install` / `next build` / Playwright could not be run there — run the verification steps at the bottom).

## Bugs fixed (behaviour)
| Area | Problem | Fix |
|---|---|---|
| Time | IST hour ignored minutes (`getUTCHours()+5.5`), so "now" was off by up to an hour; weekday used the *server's* timezone | New `src/lib/time.ts` (`istNow`), used by `live.ts` and `routing.ts` |
| Trip sharing | GPS/progress effect depended on `pos` and the re-fetched trip object, restarting its 15 s timer on every fix → location was effectively never sent | Effect now keyed on the trip code only; reads latest values via refs; sends first fix immediately |
| Maps | Every render redrew all layers and re-centred the map (closing popups, fighting the user's panning) | Redraw/re-centre only when content actually changes |
| Route planner | Radar "Cost" axis was ~0 for every option (`Math.min(..., 1)` typo); only one "★ best" badge shown when an option won several categories; stale autocomplete responses could overwrite newer ones | Fixed all three |
| Safety page | "Safest route" comparator was inverted for the daytime blend (preferred *slower* routes) | Proper score function |
| Page transitions | `AnimatePresence mode="wait"` around App Router `children` replayed the *new* page as the exit animation | Enter-only animation |
| Keyboard nav | Alt+←/→ was not `preventDefault`ed (conflicts with browser Back) and fired while typing | Fixed |
| Live page | Headway showed "7–7 min" | Shows "~7 min" / "10–15 min" |
| Report page | Charts spun forever when there were no reports; failed requests were silent | Empty states + error messages |
| 3D train | `Side` component declared inside `Car` (remounted every render, fails React lint) | Plain render helper |

## Security fixes
* **Stored XSS** — report titles/descriptions went unescaped into Leaflet popups/labels (any user could script every viewer). Popups are now escaped with only `<b> <i> <br>` re-allowed.
* **AI answer links** — markdown links from the model could break out of the `href`; URLs are now strictly validated.
* **Unauthenticated endpoints** — `/api/ai` (burned your Gemini quota), `/api/routes`, `/api/live`, `/api/nasa`, `/api/reports` now require sign-in; AI and routes are rate-limited.
* **Reports** — anyone could upvote unlimited times or "resolve" any report. Votes are now one-per-user (new `report_votes` table) and only the author can resolve.
* **Trip share links** — codes were 32-bit; now 48-bit, rate-limited lookups, owner id never exposed, and the last GPS position is hidden once a trip ends.
* **NASA proxy** — `lat/lon/dim` were pasted into the upstream URL (parameter injection); now validated numbers.
* **Gemini key** sent in a header instead of the URL; request timeout added.
* **Login** — failed-login throttling, equal-time response for unknown usernames, expired-session cleanup, display-name sanitising.
* Every JSON endpoint now returns 400 for malformed bodies instead of a 500.

## Upgrade steps
```bash
npm install            # generates package-lock.json (it was missing, so `npm ci` could never work)
npm run db:push        # creates the new report_votes table
npm run dev
```

## Verify on your machine
```bash
npm run typecheck && npm run lint && npm run build
npx playwright test tests/auth.spec.ts      # with the app running
```

## Things worth knowing (not changed)
* Traffic/crowd levels are *modelled*, and the seeded disruptions are demo data — the UI already says so.
* Auto-fare tariff, fares and PMPML numbers are hard-coded in `src/lib/metro-data.ts`; re-verify before a public launch.
* Rate limiting is in-memory (per server instance). Use Redis if you run several instances.
* Dependency versions in `package.json` (e.g. `framer-motion ^14`, `next 16.4.6`) could not be checked offline; if `npm install` rejects one, pin it to the nearest published version.
