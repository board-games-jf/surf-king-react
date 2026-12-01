# Online identity entry — development integration

Issue #157; Epic #138. Auth-only preparatory increment, following #145 / #146 and #147 / #148. Phase B #149 / #150 is still open; do not activate C1 or expose any multiplayer endpoints.

## Current implementation

- `src/auth/onlineProfile.js`: cosmetic nickname and avatar defaults. Prefer verified Google identity data, with user metadata fallback; persist a distinct `surf_king_profile` metadata object only on explicit profile save. Guest profile starts with the chosen nickname and default avatar. An existing saved choice wins over provider defaults. Only HTTPS Googleusercontent avatar URLs are rendered, with no referrer; a broken/missing photo uses the default. Initial edit choices are Google photo or default, not uploads.
- `src/auth/createOnlineAuth.js`: injected Auth SDK client; server `getUser()` verifies the active subject. PKCE login, anonymous creation, profile update, refresh, sign-out and opt-in linking with expected-subject correlation. The adapter returns no JWT, refresh token, email or provider credentials. Cosmetics are never authorization. Pending/mismatched link blocks account creation, sign-out and profile mutation. No automatic account merging, seat transfer or recreation. The correlation marker is not a recovery credential or authorization decision.
- `src/auth/onlineAuthPreview.js`: restricts preview to development mode, localhost:3002, the authorized development project and publishable key. Prepares PKCE options and strips callback query/fragment before HashRouter starts.
- `src/pages/OnlineEntry`: actual reusable React login/profile screen using approved Storybook #143 setup styling, Fab, icons and artwork. Online room/match buttons remain disabled. Local routes unchanged.

No runtime SDK import, dependency/lockfile update or route activation is included yet: the execution environment cannot resolve GitHub or npm. Do not copy SDK bundles or use a CDN to bypass dependency review. The previous standalone diagnostic used @supabase/supabase-js 2.119.2 successfully on the owner's machine; verify this exact version and current advisory compatibility before installing it.

## Local integration checkpoint

On the owner's computer, use Node 22+ and the repository's existing Yarn workflow. Reconcile the branch with the current main and review #149/#150 before enabling the isolated preview. Install the pinned SDK using `yarn add --exact @supabase/supabase-js@2.119.2`, commit the generated yarn.lock and package.json together, and run frozen-lockfile install, targeted Jest and strict build. If the registry/version is unavailable or compatibility fails, stop and report rather than silently choose another version.

Set development-only configuration in ignored `.env.development.local` (never commit a key):

```dotenv
REACT_APP_ONLINE_AUTH_PREVIEW=true
REACT_APP_SUPABASE_URL=https://eamxnvgmdnxsafpnqaiz.supabase.co
REACT_APP_SUPABASE_PUBLISHABLE_KEY=<enter publishable key locally>
REACT_APP_ONLINE_LINKING_PREVIEW=false
```

Wire the installed SDK and the actual /online route using the provided helpers:
1. Before HashRouter initializes, only if `isOnlineAuthPreviewEnabled(process.env, window.location)` is true, call `takeOnlineCallback(window)` once and hold the returned callback in memory. It replaces the callback URL with /#/online. Never log the callback or store its code.
2. On /online mount, create one stable adapter with `createConfiguredOnlineAuth({ createClient, env: process.env, browser: window })`; use the official SDK import. Pass the adapter and the consumed one-time callback to OnlineEntry. Do not instantiate the SDK on local play; no other existing route changes. Without the explicit development flag/config, leave online disabled. Do not enable the preview on ngrok or a production origin.
3. Verify Google OAuth and Guest in the actual game, not a second diagnostic. Google name/photo should prefill; Save profile persists selected nickname/avatar, and reopening retains them. Confirm refresh and sign-out. Use disposable development identities. For optional Guest-to-Google owner test only, explicitly enable manual linking in the existing dev project, set the linking preview flag true and test same subject before and after; use an unused Google identity for successful linking. Restore prior setting after testing. No public linking until real collision behavior is verified and policy reviewed.
4. Record redacted results in #157, #147 and #138. No additional standalone owner tests required. Actual room/seat/match recovery and production server authority remain separate.

## Evidence and limits

Twelve exact-source test bodies passed in V8 with a mock SDK, mock URL parser and assertion harness; not a Jest execution. Real SDK, native browser URL behavior, React rendering/build, dependency lock, actual callback and provider linking remain unverified. A development preview cannot demonstrate production seat authorization, avatar disclosure policy, nickname uniqueness or cross-device match resume. Scope is renderer and edition independent; existing gameplay code is untouched, but full regression must run after route wiring. Use one browser profile at a time for mutable auth operations; concurrent tab behavior and production abuse protection remain to validate.

References: [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [updateUser](https://supabase.com/docs/reference/javascript/auth-updateuser), [anonymous users](https://supabase.com/docs/guides/auth/auth-anonymous), [linkIdentity](https://supabase.com/docs/reference/javascript/auth-linkidentity), [Node support](https://supabase.com/changelog/45715-deprecation-notice-dropping-support-for-node-js-20).
