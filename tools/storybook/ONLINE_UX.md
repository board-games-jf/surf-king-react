# Online UX review (#140)

Open **Online / UX Preview** in the existing local Storybook (`npm run storybook` after installing the existing dependencies). This catalog is independent of the production route and the playable local match stories.

The 15 stories cover Google/Guest entry, nickname and retained-browser warning, online menu with/without unfinished matches, private friends entry, solo bot difficulty, host/member/host-changed lobby, resume (multiple/empty/Guest), reconnecting, reauthentication and unavailable guest session.

## Presentation boundary

The previews use the actual MatchSetup artwork and CSS, shared Fab and homepage icons, MUI fields, existing seat colors and bot difficulty names. They use no new design tokens, gameplay logic, network calls, storage or identity SDK. The layout, sample copy and illustrative four-seat lobby are review candidates, not approved server contracts. Existing MatchSetup remains the authority for edition/count/start configuration; its local controller picker can assign arbitrary humans/bots and is deliberately not reused as a room authorization control. No duplicate game setup rules.

Navigation only switches preview panels. Typing a nickname or selecting a bot difficulty modifies ephemeral story state only. Actions requiring a service are disabled; no successful login, room creation, matchmaking, match start or recovery is simulated. The fixture identity, nicknames and match names are illustrative; no real invites, credentials, IDs or game snapshots.

| Presentation field/action | Intended actor and visibility | Preview behavior |
| --- | --- | --- |
| Google / Guest, nickname | Current visitor; own identity only | Nickname input only; authentication disabled |
| Play with Friends / Play vs Bots | Authenticated visitor (future); no public room discovery | Navigate to review panels; create/join/start disabled |
| Resume Game | Only matches authorized for current identity (future) | Illustrative labels, no IDs or seat claim; disabled resume |
| Quick Play | Visible to visitor | Disabled, Coming Soon |
| Private lobby participant labels | Authorized room members only (future) | Illustrative human/bot roles, no invitation secret |
| Bot management / invitation / start | Host only (future) | Host-only preview difficulty field; service buttons disabled |
| Host changed | Authorized room members (future) | Static illustrative human successor, no selection algorithm |
| Reconnect / reauthenticate | Current authorized seat (future) | Stale warning and disabled actions; no automatic retry |

No backend authorization or privacy is proven by UI visibility; actual gates remain in #138. Nickname uniqueness, guest linking, host succession timing, room readiness and exact recovery policies remain gated.

## Validation

The existing local Storybook pull-request workflow runs `online-smoke.cjs` as a separate check alongside the unchanged gameplay smoke script. It indexes all 15 online stories and exercises 320×568, 780×320 and 1440×900 viewports, controls, role distinctions, unavailable actions, external-request absence, and retains 45 initial-state screenshots for review. Both scripts run even if one fails. No deployment.

Local checkout is blocked by GitHub DNS and there is no installed React/Storybook browser environment. The smoke script parsed in V8 and source-level assertions passed; actual build, Chromium, gameplay regression and visual acceptance are pending CI/owner review. Existing eight edition/view gameplay stories are unchanged; online entry screens precede edition/renderer selection.
