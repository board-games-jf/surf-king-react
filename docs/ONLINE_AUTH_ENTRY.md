# Online identity entry — development integration

Issue #157; Epic #138. Auth-only development increment, following #145 / #146 and #147 / #148. Phase B #149 / #150 is still open; do not activate the alpha or expose any multiplayer endpoints. The owner delegated local environment configuration and manual validation; results are pending, not assumed passed.

## Current implementation

- `src/auth/onlineProfile.js`: cosmetic nickname and avatar defaults. Prefer verified Google identity data, with user metadata fallback; persist a distinct `surf_king_profile` metadata object only on explicit profile save. Guest profile starts with the chosen nickname and default avatar. An existing saved choice wins over provider defaults. Only HTTPS Googleusercontent avatar URLs are rendered, with no referrer; a broken/missing photo uses the default. Initial edit choices are Google photo or default, not uploads.
- `src/auth/createOnlineAuth.js`: injected Auth SDK client; server `getUser()` verifies the active subject. PKCE login, anonymous creation, profile update, refresh, sign-out and opt-in linking with expected-subject correlation. The adapter returns no JWT, refresh token, email or provider credentials. Cosmetics are never authorization. Pending/mismatched link blocks account creation, sign-out and profile mutation. No automatic account merging, seat transfer or recreation. The correlation marker is not a recovery credential or authorization decision.
- `src/auth/onlineAuthPreview.js`: restricts preview to development mode, localhost:3002, the authorized development project and publishable key. Prepares PKCE options and strips callback query/fragment before HashRouter starts.
- `src/pages/OnlineEntry`: actual reusable React login/profile screen using approved Storybook #143 setup styling, Fab, icons and artwork. Online room/match buttons remain disabled. Local routes unchanged.
- `src/auth/OnlineAuthRoute.js` and app bootstrap: actual development-only /online route, one-time root callback extraction before HashRouter starts, lazy official SDK load, one stable adapter across navigation. Without valid development configuration the route offers local play and does not initialize Auth. Production build never enables this preview.

The application pins `@supabase/supabase-js@2.119.2`, the version previously used by the local provider diagnostic. The [official release](https://github.com/supabase/supabase-js/releases/tag/v2.119.2) and tagged dependency manifests were checked. Since the execution environment cannot resolve npm or GitHub directly, the nine additional Yarn v1 records were reconstructed from matching npm-generated Dependabot lockfiles at [visual-astro 111f329](https://github.com/jan-tdy/visual-astro/blob/111f329674c8bd37b2d9a7257765ce7d80f9b4a7/package-lock.json) and [mila-nextjs cbc4934](https://github.com/stozo04/mila-nextjs/blob/cbc49345bbd76a1d9cd092f4fd498a154a9630c4/package-lock.json). The registry URLs, package versions, SHA-512 integrity values and dependency closure match across both sources; original lock records were preserved byte-for-byte. This is not a locally generated Yarn install; a frozen-lockfile install must validate the reconstructed entries. Node 22+ is required by the SDK; existing read-only validation workflows use Node 22. No CDN/vendor workaround, new service, deployment or CI secrets.

## Local integration checkpoint

On the owner's computer, use Node 22+ and the repository's existing Yarn workflow. Reconcile the branch with the current main and review #149/#150 before enabling the isolated preview. Run `yarn install --frozen-lockfile`, targeted Jest and strict build. The dependency and lockfile are already committed; no additional route code or SDK installation edits should be necessary. If the lock or compatibility fails, regenerate with normal Yarn and review the exact diff rather than silently changing the version.

Set development-only configuration in ignored `.env.development.local` (never commit a key):

```dotenv
REACT_APP_ONLINE_AUTH_PREVIEW=true
REACT_APP_SUPABASE_URL=https://eamxnvgmdnxsafpnqaiz.supabase.co
REACT_APP_SUPABASE_PUBLISHABLE_KEY=<enter publishable key locally>
REACT_APP_ONLINE_LINKING_PREVIEW=false
```

Copy `.env.development.example` to the ignored local file, fill only the publishable key, and start `HOST=localhost PORT=3002 BROWSER=none npm start`. Open http://localhost:3002/#/online. The entry and callback are wired; no additional application source changes are assigned to the owner.

1. Verify Google OAuth and Guest in the actual game, not a second diagnostic. Google name/photo should prefill; Save profile persists selected nickname/avatar, and reopening retains them. Confirm refresh and sign-out. Use disposable development identities.
2. For optional Guest-to-Google owner test only, explicitly enable manual linking in the existing dev project, set the linking preview flag true and test same subject before and after; use an unused Google identity for successful linking. Restore prior setting after testing. No public linking until real collision behavior is verified and policy reviewed.
3. Record redacted results in #157, #147 and #138. No additional standalone owner tests required. Actual room/seat/match recovery and production server authority remain separate. Keep Phase C1 incomplete until Phase B and its own acceptance/review are satisfied.

## Evidence and limits

Twelve exact-source test bodies passed in V8 with a mock SDK, mock URL parser and assertion harness; not a Jest execution. The dependency lock is structurally cross-checked; a frozen install, actual SDK, React rendering/build, native browser callback and provider linking remain to be verified by CI/local validation. React route tests and a root-callback isolation case were added for the wired entry. A development preview cannot demonstrate production seat authorization, avatar disclosure policy, nickname uniqueness or cross-device match resume. Scope is renderer and edition independent; existing gameplay code is untouched, but full regression must run after route wiring. Use one browser profile at a time for mutable auth operations; concurrent tab behavior and production abuse protection remain to validate.

References: [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [updateUser](https://supabase.com/docs/reference/javascript/auth-updateuser), [anonymous users](https://supabase.com/docs/guides/auth/auth-anonymous), [linkIdentity](https://supabase.com/docs/reference/javascript/auth-linkidentity), [Node support](https://supabase.com/changelog/45715-deprecation-notice-dropping-support-for-node-js-20).
