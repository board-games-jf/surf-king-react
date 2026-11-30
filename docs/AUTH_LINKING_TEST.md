# Guest-to-Google identity linking — provider preflight

Issue #147; parent #138; follows #145 / PR #146. This is a local provider experiment under SK-DEC-090, not the C1 application integration or an approved account collision policy.

## Preconditions

- Use the existing `surf-king-dev` project only. The owner must temporarily enable Allow manual linking in its Auth configuration, record the previous setting and restore it after the experiment. Manual linking is beta. Do not modify other Auth settings, Google projects, redirect URLs, billing, schemas or users administratively.
- Use only disposable development Guests and Google accounts the owner controls and authorizes for testing. A Google account already used in #145 is a collision fixture; successful conversion needs a different Google identity not previously registered in this project. If unavailable, mark success/cross-profile tests blocked; do not delete, unlink or create accounts to force a pass.
- Node 22+, npm, port 3002 available; use a dedicated worktree and a normal foreground terminal that stays open throughout browser consent. Never terminate unrelated processes or expose the server. Enter only the publishable key locally. Use independent browser profiles, not two tabs sharing storage. Do not share URLs containing OAuth codes, secrets, UUIDs, screenshots with identifying data or tokens.
- The script uses a separate storage namespace in linking mode. Its local expected-subject marker is a diagnostic correlation value, not authorization or a recovery credential. The server-verified user from getUser determines the observed identity.

## Run

```bash
node --test scripts/auth-link-outcome.test.cjs
bash -n scripts/surf-king-auth-check.sh
bash scripts/surf-king-auth-check.sh --linking
```

Open http://localhost:3002/. The normal invocation without `--linking` does not expose the linking controls.

## Manual test matrix

| Case | Procedure | Required observation |
| --- | --- | --- |
| Disabled setting | With manual linking disabled, create disposable Guest and explicitly click Link Google. | Request denied; original Guest retained if server verification succeeds; no conversion declared. |
| Cancellation | Enable manual linking temporarily. In profile A create Guest G1, verify subject locally, click Link Google; cancel consent. | Original G1 still anonymous, no Google identity; provider rejection and subject preservation reported, or pending until abandoned consent is closed and verified. |
| Interruption | Repeat with G1; close consent without finishing, then return to the diagnostic. Use Check abandoned attempt only after closing the old consent page. | No automatic retry or new guest; server re-verifies G1 before reporting preservation. A missing or different subject blocks further sign-in/exit operations in that profile. |
| Collision | Verify existing Google account P in a separate profile. In profile A link G1 to that same Google identity. | No transfer; G1 remains anonymous and P retains its original subject in the other profile. Record actual provider error code if supplied. Any identity switch or mutation is a blocker; stop, do not attempt a repair or account merge. |
| Successful linking | In a disposable Guest profile, verify G2 and explicitly link a Google identity not registered in the project. | Same verified subject G2, is_anonymous false, Google identity present. A redirect or a successful link request alone is insufficient. |
| Recovery | Reload and refresh in the linked profile; sign in using the linked Google identity in a fresh browser profile (or another device with an approved local test origin). | Same G2 permanent identity in each check; cross-profile verification is not proof of actual match recovery or another physical device. |
| Failure | During testing, if verification fails or the expected subject changes, stop and retain the evidence. | No conversion or ownership transfer declared. No automatic account recreation. |

## Results and teardown

Record only pass/fail/blocked, comparison booleans (same subject / distinct subjects), account type, sanitized error code and environment in #147 and #138. Keep exact identities local. Do not delete test users; obtain separate approval for cleanup. Close diagnostic with Ctrl+C and restore the prior manual-linking setting. Report any lifecycle interruption, failed test or unexpected behavior. Do not claim real account linking or cross-device recovery from stubs.

A proposed collision policy for review is to reject conversion without transferring ownership, retain the original Guest whenever verified, and leave the existing account unchanged. This is not an accepted decision or permission to offer linking in the app. A/B gates, app HashRouter integration, nickname policy, abuse protection, server identity verification and match recovery remain separate.

Official references checked 2026-11-30: [anonymous users](https://supabase.com/docs/guides/auth/auth-anonymous), [identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking), [linkIdentity](https://supabase.com/docs/reference/javascript/auth-linkidentity), [Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes), [changelog](https://supabase.com/changelog.md).
