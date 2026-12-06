# Online identity entry — environment configuration

Issue #157; Epic #138. Auth-only increment, following #145 / #146 and #147 / #148. Phase B #149 / #150 is still open; do not activate the alpha or expose any multiplayer endpoints. The owner confirmed manual Guest and Google sign-in locally. Hosted capability is approved by SK-DEC-095; no hosted environment is configured or deployed by this change. Linking remains gated under SK-DEC-094.

## Current implementation

- `src/auth/onlineProfile.js`: cosmetic nickname and avatar defaults. Prefer verified Google identity data, with user metadata fallback; persist a distinct `surf_king_profile` metadata object only on explicit profile save. Guest profile starts with the chosen nickname and default avatar. An existing saved choice wins over provider defaults. Only HTTPS Googleusercontent avatar URLs are rendered, with no referrer; a broken/missing photo uses the default. Initial edit choices are Google photo or default, not uploads.
- `src/auth/createOnlineAuth.js`: injected Auth SDK client; server `getUser()` verifies the active subject. PKCE login, anonymous creation, profile update, refresh, sign-out and explicit Guest-to-Google linking with expected-subject correlation. The adapter returns no JWT, refresh token, email or provider credentials. Cosmetics are never authorization. Pending/mismatched link blocks account creation, sign-out and profile mutation. No automatic account merging, seat transfer or recreation. The correlation marker is not a recovery credential or authorization decision.
- `src/auth/onlineAuthPreview.js`: validates explicit environment enablement, a canonical HTTPS Supabase project URL, publishable key and an exact same-origin application callback URL (HTTPS except loopback). Retains the existing localhost:3002 development configuration and session namespace. Hosted sessions and OAuth markers are scoped by project and app path; linking is allowed only in the existing local development entry. Prepares PKCE options and strips callback query/fragment before HashRouter starts.
- `src/pages/OnlineEntry`: actual reusable React login/profile screen using approved Storybook #143 setup styling, Fab, icons and artwork. Online room/match buttons remain disabled. Local routes unchanged.
- `src/auth/OnlineAuthRoute.js` and app bootstrap: actual /online route, one-time configured application-base callback extraction before HashRouter starts, lazy official SDK load, one stable adapter across navigation. Without valid explicit configuration (or the existing legacy local preview), the route offers local play and does not initialize Auth. Hosted builds are disabled by default; enabling sign-in does not enable rooms or linking. The UI presents account information, not technical subjects.

The application pins `@supabase/supabase-js@2.119.2`, the version previously used by the local provider diagnostic. The [official release](https://github.com/supabase/supabase-js/releases/tag/v2.119.2) and tagged dependency manifests were checked. Since the execution environment cannot resolve npm or GitHub directly, the nine additional Yarn v1 records were reconstructed from matching npm-generated Dependabot lockfiles at [visual-astro 111f329](https://github.com/jan-tdy/visual-astro/blob/111f329674c8bd37b2d9a7257765ce7d80f9b4a7/package-lock.json) and [mila-nextjs cbc4934](https://github.com/stozo04/mila-nextjs/blob/cbc49345bbd76a1d9cd092f4fd498a154a9630c4/package-lock.json). The registry URLs, package versions, SHA-512 integrity values and dependency closure match across both sources; original lock records were preserved byte-for-byte. This is not a locally generated Yarn install; a frozen-lockfile install subsequently validated the reconstructed entries (CI and owner computer). Node 22+ is required by the SDK; existing read-only validation workflows use Node 22. No CDN/vendor workaround, new service, deployment or CI secrets.

## Local integration checkpoint

On the owner's computer, use Node 22+ and the repository's existing Yarn workflow. Reconcile the branch with the current main and review #149/#150 before enabling the isolated preview. Run `yarn install --frozen-lockfile`, targeted Jest and strict build. The dependency and lockfile are already committed; no additional route code or SDK installation edits should be necessary. If the lock or compatibility fails, regenerate with normal Yarn and review the exact diff rather than silently changing the version.

Set development-only configuration in ignored `.env.development.local` (never commit a key):

```dotenv
REACT_APP_ONLINE_AUTH_PREVIEW=true
REACT_APP_SUPABASE_URL=https://eamxnvgmdnxsafpnqaiz.supabase.co
REACT_APP_SUPABASE_PUBLISHABLE_KEY=<enter publishable key locally>
```

Copy `.env.development.example` to the ignored local file, fill only the publishable key, and start `HOST=localhost PORT=3002 BROWSER=none npm start`. Open http://localhost:3002/#/online. The entry and callback are wired; no additional application source changes are assigned to the owner.

1. Verify Google OAuth and Guest in the actual game, not a second diagnostic. Google name/photo should prefill; Save profile persists selected nickname/avatar, and reopening retains them. Confirm refresh and sign-out. Use disposable development identities.
2. Guest-to-Google linking is available by default in the development entry when manual linking is enabled in the existing Supabase project. Verify that successful linking retains the same subject and that an already-associated Google account leaves the Guest intact. No silent transfer or account merging is permitted; provider and collision behavior still require complete validation before production exposure.
3. Record redacted results in #157, #147 and #138. No additional standalone owner tests required. Actual room/seat/match recovery and production server authority remain separate. Keep Phase C1 incomplete until Phase B and its own acceptance/review are satisfied.

## Hosted configuration (no deployment authorized)

For an explicitly approved environment, use the ignored `.env.production.local` or the host's build environment. The committed `.env.production.example` defaults to disabled and contains no credentials.

```dotenv
REACT_APP_ONLINE_AUTH_ENABLED=true
REACT_APP_ONLINE_AUTH_REDIRECT_URL=https://your-approved-host.example/surf-king/
REACT_APP_SUPABASE_URL=https://your-project-ref.supabase.co
REACT_APP_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

These are illustrative placeholders, not actual infrastructure. The redirect URL must match the served SPA base exactly (root or a trailing-slash subpath), with the same origin and no query, fragment, credentials or wildcard. HTTPS is required outside loopback; an explicit local production build can use a loopback HTTP URL for testing. The app extracts OAuth callbacks only at that configured base, clears the query/fragment and keeps the code in memory before HashRouter navigates to `#/online`. Do not reuse the development project for public exposure without review. The previous local `REACT_APP_ONLINE_AUTH_PREVIEW=true` remains compatible only on the already authorized localhost development setup. An explicit `REACT_APP_ONLINE_AUTH_ENABLED=false` overrides that legacy flag.

Before authorizing public exposure:
- Configure the chosen provider and Google consent client; add the exact application redirect URL in Supabase's allowlist and the Supabase callback in Google. No wildcard production redirect.
- Confirm appropriate provider-side abuse prevention/rate limits for anonymous sign-in. Integrate and validate CAPTCHA/Turnstile token handling if enabled; this increment does not implement CAPTCHA or production anti-abuse infrastructure. See [Supabase anonymous sign-in guidance](https://supabase.com/docs/guides/auth/auth-anonymous#abuse-prevention-and-rate-limits) and [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
- Validate actual HTTPS Google/Guest entry, profile persistence, reload/refresh, sign-out and private data handling. Hosted linking stays unavailable until collision and identity-preservation review; the provider must also enforce the approved linking policy, not merely hide a client button.
- Obtain separate authorization for provider changes, merge and deployment. Phase B/C1 acceptance and multiplayer gates remain separate. No live environment, provider setting, infrastructure or release has been changed here.

## Evidence and limits

The owner reported successful Guest and Google sign-in and approved linking by default following manual review. Frozen install, Jest and production build evidence is recorded in HANDOFF; complete provider collision and identity-preservation validation remains pending. Local and fixture tests cannot demonstrate production seat authorization, avatar disclosure policy, nickname uniqueness or cross-device match resume. Scope is renderer and edition independent; existing gameplay code is untouched, but full regression must run after route wiring. Use one browser profile at a time for mutable auth operations; concurrent tab behavior and production abuse protection remain to validate.

References: [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [updateUser](https://supabase.com/docs/reference/javascript/auth-updateuser), [anonymous users](https://supabase.com/docs/guides/auth/auth-anonymous), [linkIdentity](https://supabase.com/docs/reference/javascript/auth-linkidentity), [Node support](https://supabase.com/changelog/45715-deprecation-notice-dropping-support-for-node-js-20).


## Canonical Surf King hosted domain (#272)

The owner approved `https://surfking.com.br/` as the canonical public application root, using the existing Render service. `www.surfking.com.br` should redirect to the apex at Render. Keep one exact configured origin; the original Render HTTPS root remains supported for rollback, not as a simultaneous authenticated origin. Configure the custom domain and DNS using the Render dashboard's current instructions; verify TLS. Add the exact new root to the Supabase redirect allowlist and update Site URL at cutover. Retain the existing Supabase OAuth callback in Google; review Google authorized domains and branding/legal URLs. Change the build/runtime `REACT_APP_ONLINE_AUTH_REDIRECT_URL` to `https://surfking.com.br/` only with an explicitly authorized deployment of the validated change. Old-origin browser sessions do not automatically migrate; players must sign in again on the new origin (unlinked guest identity cannot be recovered by nickname). Verify signed-in recovery, invitations, Guest and Google flows, same-origin API, both devices, and www redirect. Do not remove the old redirect allowlist or disable the Render subdomain until rollback and migration are reviewed. No external configuration or deployment is implied by this candidate.
