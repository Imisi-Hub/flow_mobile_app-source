# Flow Mobile App — Persistent AI Memory & Knowledge Base
> **CRITICAL DIRECTIVE FOR AI AGENTS (Antigravity, Cursor, Windsurf, Claude Code, Copilot, etc.)**:
> 1. **MANDATORY FIRST STEP**: You MUST read this file in its entirety before analyzing, planning, or writing any code in this repository.
> 2. **AUTO-UPDATE PROTOCOL**: Whenever you complete a feature, fix a bug, change configuration, or trigger a build, **YOU MUST AUTOMATICALLY UPDATE THIS FILE** before ending your turn.
>    - Update the **"Recent Changes & Changelog"** table with the timestamp, summary, and files touched.
>    - Update the **"Current Project State"** section if status, build links, or architecture changed.
>    - Record any newly discovered gotchas or quirks under **"Troubleshooting & Known Gotchas"**.
> 3. **NEVER DELETE OR REGRESS KNOWN FIXES**: Pay strict attention to the **"Protected Fixes & Non-Negotiable Rules"** section.

---

## 📌 1. Project Identity & Architecture

| Property | Value |
| :--- | :--- |
| **Application Name** | **Flow** |
| **Concept / Tagline** | *The Tactile Sanctuary for Deep Work* |
| **Repository** | Code: `Imisi-Hub/flow_mobile_app-source` (**private**). Public pages only: `Imisi-Hub/flow_mobile_app` (`gh-pages` branch, no code) |
| **Package / Bundle ID** | `com.imisihub.flow` |
| **Expo Account / Owner** | `ebendttl` |
| **Expo Slug** | `flow` |
| **Core Framework** | React Native `0.86.3` with Expo SDK `57` (`~57.0.31`) |
| **Routing** | Expo Router `~57.0.29` (File-based navigation) |
| **Language** | TypeScript `~6.0.3` (Strict mode) |
| **Local Storage / DB** | SQLite (`expo-sqlite` `~57.0.4`) with WAL mode |
| **State & Cache** | TanStack Query v5 (`@tanstack/react-query` `^5.102.8`) |
| **Animations & Gestures**| `react-native-reanimated` `4.5.1`, `react-native-gesture-handler` `~2.32.0` |
| **Vector Graphics** | `react-native-svg` `15.15.4` (added 2026-11-23 for `ProgressRing`, **native module**) |
| **Backend / Auth** | Supabase (`@supabase/supabase-js` `^2.109.0`), PKCE auth, guest-first |
| **Supabase project** | `flow-dev` · ref `vaxmmsvgwbhczyplfqfm` · West EU (Ireland) · Postgres 17 · Free plan |
| **Supabase CLI** | via `npx supabase` (no global install); config `supabase/config.jsonc` |
| **Tests / Lint / CI** | Jest (`jest-expo` + `@react-native/jest-preset` 0.86), ESLint 9 (`eslint-config-expo`), GitHub Actions `ci.yml` |

---

## 🗂️ 2. App Structure & Route Hierarchy

```
app/
├── _layout.tsx           # GestureRoot > ThemeProvider > AppShell(AppLock > SafeArea > Query > Auth > Sync > Tour > QuickCapture > Stack + ToastHost)
├── index.tsx             # ROOT ENTRY POINT (never delete): /onboarding on first launch, else /(tabs)/dashboard
├── onboarding.tsx        # 3-step setup (energy peak, first task, hints) -- replaced the 7-card tour autostart
├── settings.tsx          # account, Appearance (theme), Today (water goal/reminders, workday end, calendar), focus, notifications, security, export (json/csv/md)
├── task-editor.tsx       # add/edit task: when (+date picker), time picker, estimate, priority, domain, project, milestone, repeat, checklist, link, notes
├── project-editor.tsx    # add/edit project; custom due date; "what next?" sheet after create
├── project/[id].tsx      # project detail: progress, milestones, inline add, tasks
├── brain-dump.tsx        # many tasks at once (AI via API when signed in, local organiser otherwise)
├── triage.tsx            # rolled-over tasks: Today / Schedule / Delegate / Drop
├── briefing.tsx          # morning ritual; shutdown.tsx = evening ritual
├── profile.tsx           # name + photo (Google)
├── (auth)/               # sign-in/sign-up (Google/Apple first), forgot/reset password, auth-callback
└── (tabs)/               # dashboard ("Today": list/timeline/matrix), projects, insights, focus

src/
├── constants/            # theme.ts (Light + Dark palettes, Colors proxy, setActiveScheme), taxonomy.ts (theme-aware getters)
├── components/           # TaskRow (swipe), Toast, Sheet/OptionSheet, DateTimeField, TextField, Avatar, charts, ChipGroup...
├── data/                 # repo.ts, queries.ts, model.ts, actions.ts, demoSeed.ts, export.ts (json/csv/markdown)
├── features/
│   ├── theme/            # ThemeProvider + useTheme(makeStyles) -- every screen builds styles from the palette
│   ├── capture/          # QuickCaptureProvider + CaptureButton (FAB)
│   ├── today/            # TodayCards (readiness, up next, triage, capacity, view switcher), TimelineView, capacity.ts, useCalendarEvents
│   ├── matrix/           # MatrixView (swipeable quadrants)
│   ├── rituals/          # state.ts (briefing/shutdown kv, protectedTasks), anchor.ts, RitualCard
│   ├── focus/            # useFocusTimer (task-aware, ongoing notification), useBreak
│   ├── ai/organise.ts    # brain dump: API first, local fallback
│   ├── onboarding/       # needsOnboarding / finishOnboarding
│   ├── widget/           # Android "Today" home-screen widget (headless handler registered in index.js), useWidgetSync
│   ├── auth/ sync/ insights/ settings/ security/ tour/
├── hooks/                # useTabBarHeight
└── lib/                  # sqlite.ts (migrations v1-v2, kv), supabase.ts (+OAuth), api.ts, validation.ts, quickAdd.ts,
                          # brainDump.ts, recurrence.ts, calendar.ts, haptics.ts, dates.ts, notifications.ts
supabase/
├── migrations/           # core_schema, task_depth (20261128), security_audit_rate_limits (20261130)
├── functions/api/        # Flow API v1 (Deno): index.ts, ai.ts, contract.ts (shared with app + Jest), deno.json
└── tests/database/       # core_schema.test.sql, security.test.sql (pgTAP; also run in CI)
```

---

## 🛡️ 3. Protected Fixes & Non-Negotiable Rules (DO NOT BREAK)

These are battle-tested fixes resolved during EAS build and launch debugging. **Any regression will break builds or cause 404 crashes:**

### 1. `app/index.tsx` Must Always Exist
* **Why**: Expo Router defaults to root route `/` (`flow:///`) on app startup. Without `app/index.tsx`, the app crashes into an **"Unmatched Route: Page could not be found (flow:///)"** error screen.
* **Current Implementation**: Contains `<Redirect href="/(tabs)/dashboard" />` to immediately guide the user into the active dashboard.

### 2. Package Dependency Overrides in `package.json`
* **Why**: `expo-router@57.0.29` bundles its own internal `react-native-screens@4.27.0`. If the root `package.json` specifies a conflicting version (e.g. `~4.26.0`), `expo-doctor` fails with duplicate native module errors.
* **Rule**: Keep `"react-native-screens": "4.27.0"` pinned in both `dependencies` and the `overrides` block of `package.json`.

### 3. `.npmrc` Must Include `legacy-peer-deps=true`
* **Why**: Prevents npm v10+ ERESOLVE dependency tree clashes during EAS cloud build container initialization.

### 4. `newArchEnabled` Forbidden in `app.json` / `app.config.js`
* **Why**: `newArchEnabled` is a Gradle/Android property, not an Expo config property. Putting it inside `app.json` causes `npx expo-doctor` and EAS build pre-validation to fail.

### 5. `assets/notification-icon.png` Must Exist
* **Why**: Configured in `app.config.js` under Android notification plugins. If deleted or missing, Android prebuild crashes with `ENOENT: no such file or directory, open './assets/notification-icon.png'`.

---

## 🚀 4. Build, Distribution & Testing Runbook

### Android Standalone Distribution (Current Working Build)
* **Latest APK Build ID**: `02a4b9f5-8bce-4a23-9491-7e03d2437203` (preview, 2026-11-28 real date) — Flow brand icons + everything below
* **APK download (share THIS with testers — no login needed)**:
  👉 `https://expo.dev/artifacts/eas/agFZYyrOjYm-lWQIN6hpItglT_gIj7MskUJIc42OEMk.apk`
  Get it for any build with `npx eas-cli build:view <id> --json` → `artifacts.buildUrl`.
* **Build page (owner only, NOT for testers)**: `https://expo.dev/accounts/ebendttl/projects/flow/builds/02a4b9f5-8bce-4a23-9491-7e03d2437203`
* **Previous preview build**: `9c08f508-e87f-4c62-9806-0aefcab40a8c` — backend, sync, product tour (Expo template launcher icon)
* **EAS env vars** (`preview` + `production`): `EXPO_PUBLIC_SUPABASE_URL` (plaintext), `EXPO_PUBLIC_SUPABASE_ANON_KEY` (sensitive). `.env` is gitignored and is NOT uploaded to EAS — keep these in sync with it.
* **iOS**: needs an Apple Developer Program account → EAS iOS build + TestFlight. App Store Expo Go is SDK 58, so iPhones can't open this SDK 57 project in Expo Go.
* **Previous APK Build ID**: `99f65feb-c285-4de5-a95b-4dde11fdef5d` (pre-backend; outdated)
* **Client test guide (public)**: `https://imisi-hub.github.io/flow_mobile_app/` — GitHub Pages from the `gh-pages` branch of the separate **public** repo `Imisi-Hub/flow_mobile_app` (`index.html`, `.nojekyll` and `demo/`; no app code; the code lives in the private `flow_mobile_app-source`). Publish page changes with `git push https://github.com/Imisi-Hub/flow_mobile_app.git <commit>:refs/heads/gh-pages`. Never push code there. Private copy: `https://claude.ai/artifact/Y2VUH5EWov2YZD5W3JMGYr`. Update by committing a new `index.html` to `gh-pages`; never merge it into `dev`. Update its Android link after each new preview build.
* **Mirror (for networks that can't reach `*.github.io`, e.g. `ERR_CONNECTION_TIMED_OUT`)**: guide `https://raw.githack.com/Imisi-Hub/flow_mobile_app/gh-pages/index.html`, video page `https://raw.githack.com/Imisi-Hub/flow_mobile_app/gh-pages/demo/index.html`. Serves the same `gh-pages` branch of the public pages repo (cache refreshes within minutes). That's why the pages link each other by `…/index.html`, not by folder.
* **Flow API v1**: `https://vaxmmsvgwbhczyplfqfm.supabase.co/functions/v1/api/v1` (`GET /health` is public; other routes need the user's JWT). Deploy: `npx supabase db push --remote` then `npx supabase functions deploy api --no-verify-jwt`; secret `ANTHROPIC_API_KEY` turns on AI (`CLAUDE_MODEL` optional, default `claude-opus-5-5`).
* **Walkthrough video (public)**: `https://imisi-hub.github.io/flow_mobile_app/demo/` — `gh-pages:demo/` holds `index.html` (chapter buttons that seek to each of the 16 steps), `flow-explainer.mp4` (1:54, 720p, ~13 MB: the Motion film exported and then compressed with ffmpeg crf 24 + faststart) and `poster.jpg`. The guide links to it from its header. Source film: `https://claude.ai/artifact/EXg4jjE37PCnybiganYRRk`. If the film changes, re-export it, re-compress it, and update the chapter times.
* **Permanent EAS Build Web Page**:  
  👉 `https://expo.dev/accounts/ebendttl/projects/flow/builds/99f65feb-c285-4de5-a95b-4dde11fdef5d`
* **Direct APK Download URL (old build `99f65feb`, outdated)**:  
  👉 `https://expo.dev/artifacts/eas/rQq-yACN0pZbVpp90CEAZK_GBqBQ_KaxS3Y7UT5KzD4.apk`
* **How Client Installs on Android**:
  The client opens the build link in any mobile browser (Chrome/Samsung), taps **Download**, and taps the downloaded APK to install. **No Expo Go or EAS app is needed on Android.**

> ✅ Resolved by build `9c08f508` (react-native-svg now included). Historical note — **Rebuild required (2026-11-23)**: `react-native-svg` is a native module added after build `99f65feb`. That APK (and any old dev client) does **not** contain it — loading the current JS on it crashes when `ProgressRing` renders. Create a new dev-client / EAS preview build before testing on Android. Expo Go already ships `react-native-svg`, so the iOS tunnel workflow keeps working.

### Triggering a New Android Preview Build
Always ensure changes are committed to Git before triggering EAS:
```bash
git add -A && git commit -m "your message"
npx eas-cli build -p android --profile preview
```

### iOS Testing Protocol (No Apple Developer Account Needed)
Because Apple strictly blocks downloading standalone `.apk` or unsigned `.ipa` files from web links:
* **Workflow**: Client installs the free **Expo Go** app from the iOS App Store.
* **How to run the session**:
  1. Developer starts the cloud tunnel on workstation:
     ```bash
     npx expo start --tunnel
     ```
  2. Developer provides the live `exp://...` link or QR code to the client.
  3. Client opens it inside Expo Go. Works seamlessly across different cities/states via ngrok cloud tunneling.

---

## 🩺 5. Troubleshooting & Known Gotchas

| Issue / Symptom | Root Cause | Resolution |
| :--- | :--- | :--- |
| Home-screen widget shows nothing / doesn't update | Widgets need a native build (not Expo Go); the headless handler runs without the UI | `package.json` `main` is `index.js`, which registers the handler; the handler runs `initializeDatabase()` + `restoreOwner()` (owner persisted in kv `owner.current`). The app refreshes it via `useWidgetSync` on every local change |
| PostHog events missing | `EXPO_PUBLIC_POSTHOG_KEY` not set for the build, or the person switched sharing off | Add the key as an EAS env var (preview + production) and rebuild; analytics is a no-op without it |
| tsc: `Type '"/new-route"' is not assignable` after adding a screen | Expo Router typed routes regenerate only while Metro runs | Start Metro briefly (`npx expo start --offline`) until `.expo/types/router.d.ts` lists the route, then stop it **by PID** (never `pkill -f "expo start"`, it kills the calling shell) |
| A screen doesn't change colour when switching theme | Static `StyleSheet.create` or module-level `Colors` use | Use `const makeStyles = (Colors: Palette) => StyleSheet.create(...)` + `const { Colors, styles } = useTheme(makeStyles)`; module-level colour tables must be functions of the palette |
| `deno check`: "Could not find npm package ... newer than the minimum dependency date" | Deno 2.9 refuses packages published < 24 h ago | Pin versions that are at least a day old in `supabase/functions/api/deno.json` |
| App `tsc` errors on `npm:` imports / `Deno` in Edge Functions | Root tsconfig includes `**/*.ts` | `index.ts` and `ai.ts` are excluded in tsconfig + eslint; `contract.ts` stays plain TS so the app and Jest import it |
| Sync push fails with "column ... does not exist" | App build newer than the server schema | Run `npx supabase db push --remote` **before** shipping a build that adds columns |
| Google/Apple button says "isn't switched on yet" | Provider not enabled in Supabase Auth | Enable it in Supabase → Authentication → Providers (Google needs a Google Cloud OAuth client; Apple needs the Apple Developer account) |
| `git push` / `ls-remote` returns **HTTP 403** on the private code repo | The old PAT embedded in the remote URL had no access to private repos | The remote is now the plain URL `https://github.com/Imisi-Hub/flow_mobile_app-source.git`, and the `gh auth git-credential` helper supplies the login (`gh` token has `repo` scope). Don't put tokens in remote URLs. |
| `imisi-hub.github.io` shows `ERR_CONNECTION_TIMED_OUT` while githubstatus shows Pages operational | The user's network/ISP drops traffic to the GitHub Pages IPs (`185.199.108–111.153`), so every `*.github.io` site fails, while `raw.githubusercontent.com` still works | **Fixed on 2026-11-28 by reconnecting**: turn the phone hotspot off, toggle airplane mode, turn the hotspot back on, and restart the laptop, which gives a fresh carrier route. In the meantime, use the raw.githack mirror links (Section 4). |
| Test guide / demo links (`imisi-hub.github.io/flow_mobile_app/…`) stop opening | The `Imisi-Hub` org is on GitHub **Free**, which serves Pages only from public repos. Making the repo private unpublishes Pages, and making it public again does **not** turn Pages back on | Keep the repo public, or move the Pages content to a separate public repo. To restore: `gh api -X POST repos/Imisi-Hub/flow_mobile_app/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'` (or Settings → Pages → branch `gh-pages`, `/`). |
| Tester opens the install link and sees **"Account not found / Project not found"** on expo.dev | EAS build pages (`expo.dev/accounts/…/builds/<id>`) are visible only to members of the owning account (`ebendttl`) | Share the direct APK URL (`expo.dev/artifacts/eas/….apk`, from `eas build:view <id> --json`), which downloads without login. The guide and demo pages use it. |
| **"Project is incompatible with this version of Expo Go" (SDK 58)** | Play Store auto-updated Expo Go to SDK 58; project is SDK 57. | Install Expo Go 57.0.9 APK: `https://github.com/expo/expo-go-releases/releases/download/Expo-Go-57.0.9/Expo-Go-57.0.9.apk` (uninstall newer first) and turn off its auto-update. |
| **`npm` / `expo` / `supabase` ETIMEDOUT from WSL** | DNS returns IPv6 first; WSL often has no IPv6 route. | Prefix with `NODE_OPTIONS=--dns-result-order=ipv4first`; for npm also `npm_config_fetch_retries=6`. |
| **`npx supabase start` hangs pulling `supabase/postgres`** | Large ECR image, flaky connection (one layer retried 200+ times). | Exclude unused services (`-x studio,imgproxy,...`) or test against the linked project. Needs Docker in WSL. |
| **`expo-doctor` wants `react-native-screens ~4.26.0`** | Mandatory 4.27.0 pin (Section 3). | `package.json → expo.install.exclude: ["react-native-screens"]`. Remaining Expo patch bumps: run `npx expo install --fix` on a stable connection. |
| **React Compiler lint: "This value cannot be modified" on `sv.value =`** | `eslint-config-expo` React Compiler rules. | Use Reanimated 4 `sharedValue.set(...)`. Don't `setState` synchronously in effects -- schedule or derive. |
| **App shows empty screens after install** | Real data layer: new installs start empty. | Settings → Data → **Load demo data** (only into an empty app). |
| **`supabase db push` fails: `connect ECONNREFUSED 127.0.0.1:54322`** | Supabase CLI v3 targets the **local** stack by default. | Use `npx supabase db push --remote` (and `test db --remote`, `db query --remote`). Agents need the user's consent (`--yes`) for remote writes; `--read-only` for queries. |
| **pgTAP `function plan(integer) does not exist` on `test db --remote`** | CLI runs tests as temporary `cli_login_postgres`, which lacks USAGE on the `extensions` schema. | Test files start with `begin; set local role postgres;` and return with `set local role postgres` (never `reset role`). |
| **Red screen: `Unable to resolve module @expo/log-box/src/LogBox`** (dev bundle only) | `node_modules` was reinstalled while Metro was running; Metro's WSL file watcher missed the re-created files, so its file map is stale. | Restart Metro with a cleared cache: `npx expo start --go --tunnel --clear`. Always restart Metro after `npm install`. |
| **`pkill`/`pgrep -f "expo start"` kills the calling shell** | The pattern also matches the shell's own command line. | List with `ps -eo pid,args \| grep "[e]xpo start"` (the `[e]` trick can't match itself) and `kill` that PID. |

| **Unmatched Route: `flow:///`** | Missing `app/index.tsx` entry file. | Ensure `app/index.tsx` redirects to `/(tabs)/dashboard`. |
| **Tapping "Sitemap" does nothing** | In production/preview builds, developer sitemap modal is disabled by Expo. | Normal behavior in standalone APK. Fix the routing via `app/index.tsx`. |
| **`expo doctor` fails on duplicate screens** | `expo-router` internal node_modules has a different screens version. | Match `package.json` dependency and `overrides` to `react-native-screens@4.27.0`. |
| **Prebuild fails on notification icon** | Missing `./assets/notification-icon.png`. | Ensure notification icon file is in `assets/`. |
| **System nav bar covers the tab bar / content hidden behind it** | SDK 57 Android is edge-to-edge; a fixed `tabBarStyle.height` disables React Navigation's own inset handling. | Size the tab bar with `useTabBarHeight()` (base + `insets.bottom`) and pad every tab ScrollView with `contentPaddingBottom`. Never hardcode tab bar height/paddingBottom. |
| **Tab labels truncate ("Da…")** | Custom label rendered inside `tabBarIcon`, whose slot is ~31pt wide. | `tabBarIconStyle: { width: "100%" }` (see `app/(tabs)/_layout.tsx`). Keep labels short ("Today"). |
| **Progress rings draw wrong arcs** | Old two-half-circle border/rotate trick in pure RN. | `ProgressRing` now uses `react-native-svg` `Circle` + `strokeDasharray`/`strokeDashoffset`, rotated -90°. Don't revert to the View technique. |
| **Numbers disagree between screens** | Each screen had its own hardcoded arrays. | All mock data comes from `src/lib/sampleData.ts` (`useSampleStats`, `useTasks`, `toggleTask`). Add sample values there, never inline in screens. |
| **`expo-doctor` "packages match versions" check fails** | Pre-existing: `react-native-screens` 4.27.0 pin (expected ~4.26.0, pin is mandatory -- see Section 3) plus 8 Expo patch releases newer than the lockfile (expo 57.0.33, expo-router 57.0.31, ...). | Not caused by `react-native-svg`. Upgrading patches is a separate decision; re-verify the screens pin/override afterwards. |
| **`CommandError: Must specify "expo-platform" header`** | Opening Metro root or `/_expo/loading` in desktop browser without platform param. | Append `?platform=android` or `?platform=ios` to `/_expo/loading`, or open directly inside mobile Expo Go. |

---

## 📝 6. Recent Changes & Changelog

| Date | Author | Change | Files Touched |
| :--- | :--- | :--- | :--- |
| **2026-09-20** | Flow Scaffold | `build(eas): configure EAS build profiles and npm legacy peer deps` — Configured eas.json and `.npmrc` for EAS cloud container builds. | `.npmrc`, `eas.json` |
| **2026-09-21** | Flow Scaffold | `fix(deps): deduplicate react-native-screens to 4.27.0 via overrides` — Resolved dual screens version between root and expo-router. | `package.json`, `package-lock.json` |
| **2026-09-22** | Flow Scaffold | `fix(android): sanitize app config and resolve notification icon asset` — Removed invalid newArchEnabled and resolved missing notification icon. | `app.json`, `app.config.js`, `assets/notification-icon.png` |
| **2026-09-23** | Flow Scaffold | `feat(routing): add index redirect to dashboard and establish agent memory` — Added `app/index.tsx` root redirect, registered `index` in stack, and established `MEMORY.md` + `AGENTS.md`. | `app/index.tsx`, `app/_layout.tsx`, `MEMORY.md`, `AGENTS.md` |
| **2026-11-20** | Dev Environment | `docs(troubleshooting): document expo loading platform query param requirement` — Restored node_modules, started Expo Go cloud tunnel, and documented Metro platform parameter behavior. | `MEMORY.md` |
| **2026-10-20** | Claude Code | `chore(deps)`, `chore(lint)`, `test(lib)`, `ci` — Phase 0: Jest (jest-expo), ESLint 9 flat config, GitHub Actions CI. | `package.json`, `eslint.config.js`, `.github/workflows/ci.yml`, `src/lib/__tests__` |
| **2026-10-23** | Claude Code | `feat(db)`, `test(db)` — Phase 1: Supabase CLI config, core schema migration (RLS, LWW, provisioning, `delete_my_account`), pgTAP tests; draft `schema.sql` retired. Applied to `flow-dev` on 2026-11-27 (real date) via `db push --remote`. | `supabase/**` |
| **2026-10-30** | Claude Code | `feat(auth)` — Phase 2: guest-first AuthProvider, PKCE email links, forgot/reset password, callback route, sign-up name. | `src/features/auth`, `app/(auth)/*`, `src/lib/supabase.ts` |
| **2026-11-02** | Claude Code | `feat(data)`, `feat(sync)` — Phases 3–4: SQLite v1 migrations, repo, query hooks, real-data stats; sync engine + SyncProvider; screens off sample data; demo data loader. | `src/data`, `src/features/{insights,sync}`, `app/(tabs)/*`, `app/settings.tsx` |
| **2026-11-08** | Claude Code | `feat(tasks/projects/focus/settings)` — Phase 5: task & project editors, persistent focus timer + session logging + end alert, reminders, biometric lock, profile, export, Daily Spark. | `app/*-editor.tsx`, `app/profile.tsx`, `src/features/*`, `src/lib/notifications.ts` |
| **2026-11-19** | Claude Code | `build(eas)` — New preview APK `9c08f508` (backend, sync, tour, notifications); EAS env vars added by user. | `MEMORY.md` |
| **2026-11-14** | Claude Code | `fix(db)` — Migration applied to `flow-dev`; pgTAP suite passes remotely (16/16) after running tests as `postgres`. Docs: CLI v3 `--remote`. | `supabase/tests/database/core_schema.test.sql`, `README.md`, `MEMORY.md` |
| **2026-11-10** | Claude Code | `docs(readme)`, `chore(deps)` — Phase 6 (part): README rewritten to match the code; screens pin excluded from Expo validation. Expo patch bumps pending (network). | `README.md`, `package.json` |
| **2026-11-23** | Claude Code | `fix(ui)` + `feat(data)` + `feat(ui)` — UI audit polish pass: inset-aware tab bar ("Today" label, dark on Focus), SVG `ProgressRing` (**new native dep `react-native-svg` → rebuild required**), chart/subtitle spacing, tab-bar bottom padding, centralized date-aware sample data, shared TaskRow/StatChip/QuadrantTag/SectionHeader/ProgressBar, real due dates + overdue style, AA-tuned tokens (text, quadrant, slate Work domain, focus text). No EAS build triggered. | `app/(tabs)/*`, `app/settings.tsx`, `src/components/*`, `src/constants/theme.ts`, `src/constants/taxonomy.ts`, `src/hooks/*`, `src/lib/dates.ts`, `src/lib/sampleData.ts`, `package.json`, `package-lock.json`, `MEMORY.md` |
| **2026-11-23** | Claude Code | `docs(pages)` — Walkthrough video published to GitHub Pages at `/demo/` (MP4 + poster + chapter page) and linked from the client test guide header (public and private copies). | `gh-pages:demo/*`, `gh-pages:index.html`, `MEMORY.md` |
| **2026-11-24** | Claude Code | `fix(pages)` — The tester install link now points to the public APK download; the Expo build page showed "Account not found" to anyone outside `ebendttl`. Updated the guide (Pages + private copy) and the demo page. | `gh-pages:index.html`, `gh-pages:demo/index.html`, `MEMORY.md` |
| **2026-11-25** | Claude Code | `docs(memory)` — Pages was unpublished when the repo was briefly made private (Free plan); re-enabled from `gh-pages` (deployment succeeded). Gotcha documented. | `MEMORY.md` |
| **2026-11-26** | Claude Code | `docs(pages)` — Added the raw.githack mirror for networks that block github.io; the pages now link each other by `index.html`. | `gh-pages:index.html`, `gh-pages:demo/index.html`, `MEMORY.md` |
| **2026-11-28** | Claude Code | `chore(repo)` — Code repo renamed to `flow_mobile_app-source` and made **private**. New public repo `flow_mobile_app` holds only `gh-pages`, so the github.io and raw.githack links are unchanged. Token removed from the `origin` URL. README clone URL updated. | `README.md`, `MEMORY.md` |
| **2026-11-28** | Claude Code | `chore(repo)` — Deleted the stale `gh-pages` branch from the private `flow_mobile_app-source`. Its content was identical to the public repo's `gh-pages`, which is now the only copy. | `MEMORY.md` |
| **2026-11-28** | Claude Code | `docs(memory)` — The github.io timeout was the hotspot/carrier connection. Reconnecting fixed it, and the pages load from the new public repo. | `MEMORY.md` |
| **2026-11-27** | Claude Code | `feat(theme)`, `feat(ui)` — System-synced dark mode on every screen (ThemeProvider, palette-built styles), Appearance setting, version 0.1.0; toasts, bottom sheets, native date/time fields, haptics, shared validation. | `src/constants/theme.ts`, `src/features/theme`, `src/components/*`, `src/lib/validation.ts`, all screens |
| **2026-11-28** | Claude Code | `feat(tasks)`, `feat(capture)` — Estimates, checklists, links, repeat rules, milestones (SQLite v2 + migration); project detail + next-step sheet; NL quick capture FAB, brain dump, swipe/tap task rows. | `app/task-editor.tsx`, `app/project/[id].tsx`, `src/lib/{quickAdd,recurrence,brainDump}.ts`, `supabase/migrations/20261128090000_task_depth.sql` |
| **2026-11-29** | Claude Code | `feat(today)`, `feat(focus)` — Up next hero, readiness strip (1-tap hydration + undo + goal), triage instead of silent rollover, capacity check, calendar timeline, priority matrix; task-linked focus, custom length, hold-to-end, breaks, ongoing notification. | `app/(tabs)/{dashboard,focus}.tsx`, `src/features/{today,matrix,focus}`, `app/triage.tsx` |
| **2026-11-30** | Claude Code | `feat(auth)`, `feat(api)`, `feat(onboarding)` — Google/Apple OAuth + profile photo + inline validation; Flow API v1 (JWT, rate limits, audit log, uniform errors, AI via Claude), CSV/Markdown export, DB + Deno CI jobs; 3-step onboarding. | `app/(auth)/*`, `supabase/functions/api/*`, `supabase/migrations/20261130090000_*`, `.github/workflows/ci.yml`, `app/onboarding.tsx` |
| **2026-12-01** | Claude Code | `feat(rituals)`, `feat(insights)`, `docs` — Morning briefing, evening shutdown, tomorrow's anchor; sustainability insights + shareable milestones (Vault merged into Insights). Migrations + `api` deployed 2026-12-01. **Pending: ANTHROPIC_API_KEY, Apple provider, new EAS build.** | `app/{briefing,shutdown}.tsx`, `src/features/rituals`, `src/features/insights/stats.ts`, `README.md`, `MEMORY.md` |
| **2026-12-01** | Claude Code | `feat(widget)`, `feat(today)`, `feat(analytics)` — Phase 1 completion: Android "Today" home-screen widget (tick tasks, + capture via `flow://capture`), drag-to-reorder on Today (sort_order), calendar "Block this time" in the task editor, PostHog analytics (privacy-first, Settings toggle). PostHog: EU Cloud, org Imisi Hub, project Flow (id 377207), IP discarding on; `EXPO_PUBLIC_POSTHOG_KEY` / `EXPO_PUBLIC_POSTHOG_HOST` set as EAS env vars (preview + production). Google sign-in enabled on flow-dev (Testing mode, 6 test users). | `index.js`, `package.json` (main), `app.config.js`, `src/features/widget/*`, `app/capture.tsx`, `app/(tabs)/dashboard.tsx`, `src/lib/analytics.ts`, `app/task-editor.tsx` |

---

## 🔄 7. Protocol for Auto-Updating this Memory File

**Every AI Agent reading this prompt MUST adhere to the following workflow on every turn:**
1. **At Session Start**: Read `MEMORY.md` to recall build links, gotchas, and architectural decisions.
2. **During the Session**: Cross-verify any new configuration or dependencies against the *Protected Fixes* in Section 3.
3. **Before Concluding the Turn**:
   - Add a new row to the table in **Section 6 (Recent Changes & Changelog)**.
   - If any new builds, routes, or dependencies were created, update Sections 1, 2, or 4 accordingly.
   - If any errors were encountered and resolved, document them in Section 5.
