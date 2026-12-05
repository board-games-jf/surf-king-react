# Legacy online UX review (#140)

Historical comparison only. The current UX/UI reference is [the current Storybook catalog](README.md), with unified Play, direct Google/Guest entry and the private room.

Open **Legacy / Online** in the existing local Storybook (`npm run storybook` after installing the existing dependencies). This catalog is independent of the production route and the playable local match stories.

The 16 stories cover Google/Guest entry, nickname and retained-browser warning, online menu with/without unfinished matches, private friends entry, shared Friends and solo match setup, host/member/host-changed lobby, resume (multiple/empty/Guest), reconnecting, reauthentication and unavailable guest session.

## Presentation boundary

The previews use the actual MatchSetup artwork and CSS, shared Fab and homepage icons, MUI fields, existing seat colors and bot difficulty names. They use no new design tokens, gameplay logic, network calls, storage or identity SDK. The layout, sample copy and illustrative four-seat lobby are review candidates, not approved server contracts. Friends and solo previews mount the production MatchSetup and PlayerControllerPicker. Local defaults remain unchanged; online previews lock the first human seat, and solo allows only bot opponents. Friends can review the configured lobby and return to edit it; human seats are invitations, not membership or authentication. No duplicate setup rules or room authorization contract.

Navigation only switches preview panels. Typing a nickname or selecting a bot difficulty modifies ephemeral story state only. Actions requiring a service are disabled; no successful login, room creation, matchmaking, match start or recovery is simulated. The fixture identity, nicknames and match names are illustrative; no real invites, credentials, IDs or game snapshots.

| Presentation field/action | Intended actor and visibility | Preview behavior |
| --- | --- | --- |
| Google / Guest, nickname | Current visitor; own identity only | Nickname input only; authentication disabled |
| Play with Friends / Play vs Bots | Authenticated visitor (future); no public room discovery | Navigate to review panels; create/join/start disabled |
| Resume Game | Only matches authorized for current identity (future) | Illustrative labels, no IDs or seat claim; disabled resume |
| Quick Play | Visible to visitor | Disabled, Coming Soon |
| Private lobby participant labels | Authorized room members only (future) | Illustrative human/bot roles, no invitation secret |
| Bot management / invitation / start | Host only (future) | Host-only setup/difficulty controls; service buttons disabled |
| Host changed | Authorized room members (future) | Static illustrative human successor, no selection algorithm |
| Reconnect / reauthenticate | Current authorized seat (future) | Stale warning and disabled actions; no automatic retry |

No backend authorization or privacy is proven by UI visibility; actual gates remain in #138. Nickname uniqueness, guest linking, host succession timing, room readiness and exact recovery policies remain gated.

## Validation

The existing local Storybook pull-request workflow runs `online-smoke.cjs` as a separate check alongside the unchanged gameplay smoke script. It indexes all 16 online stories and exercises 320×568, 780×320 and 1440×900 viewports, controls, role distinctions, unavailable actions, external-request absence, and retains 48 initial-state screenshots for review. Both scripts run even if one fails. No deployment.

Prior combined Storybook CI run 46490771310 passed on the synchronized branch before this setup increment. Run 46492318684 passed all 15 focused MatchSetup Jest tests, the static build and existing local gameplay smoke; the online smoke stopped on an ambiguous seven-player locator. This increment scopes exact count locators and checks neutral preset-action styling in Friends and solo. New combined CI and visual acceptance remain pending. No local dependency-enabled run has been verified. Existing eight edition/view gameplay stories are unchanged; the shared setup is renderer-independent and covers all existing edition choices. Previous runs passed; the new setup unit/browser checks require CI.
