<div align="center">

  <a href="https://github.com/Imisi-Hub/flow_mobile_app-source">
    <img src="./assets/logo.png" alt="Flow Logo" width="120" style="border-radius: 24px;" />
  </a>
  <h1>FLOW</h1>
  <p><strong>Your Tactile Sanctuary for Deep Work</strong></p>
  <p>A state-of-the-art, cross-platform mobile productivity application built with React Native & Expo. Designed with warm organic aesthetics, offline-first SQLite storage with Supabase sync, and domain-partitioned priority tracking.</p>

  <p>
    <a href="https://expo.dev"><img src="https://img.shields.io/badge/Expo-SDK%2057-000000.svg?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 57" /></a>
    <a href="https://reactnative.dev"><img src="https://img.shields.io/badge/React%20Native-0.86.3-61DAFB.svg?style=for-the-badge&logo=react&logoColor=black" alt="React Native" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-Strict%20Mode-3178C6.svg?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
    <a href="https://supabase.com"><img src="https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3ECF8E.svg?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" /></a>
    <a href="https://sqlite.org"><img src="https://img.shields.io/badge/SQLite-WAL%20Engine-003B57.svg?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" /></a>
    <a href="https://tanstack.com/query"><img src="https://img.shields.io/badge/TanStack%20Query-v5-FF4154.svg?style=for-the-badge&logo=reactquery&logoColor=white" alt="TanStack Query" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-C0603C.svg?style=for-the-badge" alt="License MIT" /></a>
  </p>

  <p>
    <a href="#-key-features">Key Features</a> •
    <a href="#-architecture--system-design">Architecture</a> •
    <a href="#-design-system--the-tactile-sanctuary">Design System</a> •
    <a href="#-database--row-level-security">Database</a> •
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-security--privacy">Security</a> •
    <a href="#-project-structure">Structure</a>
  </p>

  ---
</div>

<br />

## 📖 Overview

Modern productivity applications are often cold, demanding, and cluttered with hyper-aggressive notifications. **Flow** re-imagines digital productivity through **The Tactile Sanctuary** paradigm: a serene, organic environment inspired by natural textures—terracotta, cream linen, sage green, and warm walnut.

Flow combines cognitive science with modern mobile engineering:
* **Domain Isolation**: Separate your mental load across *Work*, *Personal*, and *Family* spheres.
* **Eisenhower Prioritization**: Distill chaos into clear, actionable Q1–Q4 quadrants.
* **Offline Sovereignty**: Works fully offline — and without an account — on a local SQLite database; sign in to sync across devices.
* **Privacy by Default**: Row Level Security on every table, optional biometric app lock, and data export or account deletion from Settings.

---

## ✨ Key Features

| Feature | Status | Description | Engine / Stack |
| :--- | :---: | :--- | :--- |
| **Today** | ✅ | Tasks planned for today, grouped by domain (Work / Personal / Family), sorted by time, with unfinished tasks rolling over. Quick-add, long-press to edit. | `expo-sqlite`, TanStack Query |
| **Eisenhower Priorities** | ✅ | Every task carries a Q1–Q4 quadrant (Do Now, Schedule, Delegate, Eliminate) shown as a colour-coded tag. | Design tokens |
| **Projects** | ✅ | Projects with due dates (overdue highlighted), progress from real tasks, domain filters, archive / delete. | `expo-sqlite` |
| **Focus Sessions** | ✅ | 25 / 45 / 90-minute timer that stays accurate in the background and after the app is closed; sessions are logged; local notification when a session ends. | Reanimated 4, `expo-notifications` |
| **Insights** | ✅ | Streak, XP, weekly rhythm, 5-week activity heatmap, focus efficiency, work-pattern archetype and milestones — all derived on-device from tasks and sessions. | Pure TS (`src/features/insights/stats.ts`) |
| **Health Garden** | ✅ water · 🛣 steps | Log water from Today; step count from HealthKit / Health Connect is on the roadmap (needs a development build). | `expo-sqlite` |
| **Daily Spark** | ✅ | Optional morning intention card and 08:00 reminder. | `expo-notifications` |
| **Offline-first Sync** | ✅ | Works fully offline as a guest. Signing in syncs every change to Supabase (push dirty rows, pull by server cursor, last-write-wins). | Supabase, NetInfo |
| **Accounts** | ✅ | Optional email sign-up / sign-in, password reset by email link, profile name, in-app account deletion. | Supabase Auth (PKCE) |
| **App Lock** | ✅ | Optional biometric lock with device-PIN fallback. | `expo-local-authentication` |
| **Data Export** | ✅ | Export all your data as JSON through the share sheet. | React Native `Share` |
| **Encrypted Vault** | 🛣 | Client-side AES-GCM encrypted notes (schema columns are in place). | `expo-crypto` AES-GCM, `expo-secure-store` |
| **Friends Leaderboard** | 🛣 | Weekly XP with friends; today the Insights tab shows your own 7-day XP. | — |

✅ shipped · 🛣 roadmap

---

## 🏗 Architecture & System Design

Flow is architected around the **Local-First / Remote-Sync** pattern. The application maintains full operational autonomy on the client device, using local SQLite storage as the single source of immediate truth, while background sync workers propagate state changes to Supabase Postgres.

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                CLIENT APPLICATION                               │
│                                                                                 │
│  ┌───────────────────────┐  ┌────────────────────────┐  ┌────────────────────┐  │
│  │    UI Components      │  │    Expo Router v57     │  │ Reanimated v4      │  │
│  │ (Tactile Sanctuary)   │  │  (File-Based Routing)  │  │ (Gesture Handler)  │  │
│  └───────────┬───────────┘  └───────────┬────────────┘  └─────────┬──────────┘  │
│              └──────────────────────────┼─────────────────────────┘             │
│                                         ▼                                       │
│                         ┌───────────────────────────────┐                       │
│                         │     TanStack Query Client     │                       │
│                         │ (Cache, staleTime, gcTime)    │                       │
│                         └───────────────┬───────────────┘                       │
│                                         │                                       │
│             ┌───────────────────────────┴──────────────────────────┐            │
│             ▼                                                      ▼            │
│  ┌───────────────────────┐                            ┌──────────────────────┐  │
│  │   Local SQLite DB     │                            │ NetInfo Network Sync │  │
│  │ (WAL Mode, Dirty-Log) │                            │    Bridge Listener   │  │
│  └───────────────────────┘                            └──────────┬───────────┘  │
└──────────────────────────────────────────────────────────────────┼──────────────┘
                                                                   │
                                                               HTTPS / WSS
                                                                   │
┌──────────────────────────────────────────────────────────────────▼──────────────┐
│                                 REMOTE BACKEND                                  │
│                                                                                 │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │                              Supabase Engine                              │  │
│  │  ┌───────────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │  │
│  │  │ PostgreSQL 15 Database │  │ Row Level Sec.   │  │ PL/pgSQL         │  │  │
│  │  │  (Tasks, Focus, Vault)│  │ (auth.uid Isol.) │  │ Triggers & Seeds │  │  │
│  │  └───────────────────────┘  └──────────────────┘  └──────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Layers

1. **Presentation (`/app`, `/src/components`)** — Expo Router file-based routes; shared components (`TaskRow`, `StatChip`, `ProgressRing`, `WeeklyBarChart`, `StreakHeatmap`, `ChipGroup`…) built on design tokens.
2. **Local data (`/src/lib/sqlite.ts`, `/src/data`)** — SQLite in WAL mode is the device's source of truth. Versioned migrations (`PRAGMA user_version`), a repository that stamps `updated_at` and a `dirty` flag on every write, and TanStack Query hooks (`useFlowStats`) that the screens read.
3. **Derived stats (`/src/features/insights/stats.ts`)** — streak, XP, charts, heatmap, milestones and archetype computed from rows; unit-tested.
4. **Sync (`/src/features/sync`)** — when signed in: push dirty rows parents-first, pull rows whose `server_updated_at` is newer than the stored cursor, merge last-write-wins on `updated_at`. Triggered on sign-in, app foreground, reconnect and 2 s after edits.
5. **Auth (`/src/features/auth`)** — guest-first: no sign-in wall. Guest data is adopted by the account at sign-in; sign-out uploads pending changes, then clears the device copy.
6. **Backend (`/supabase`)** — Postgres schema as CLI migrations with Row Level Security on every table and pgTAP tests.

---

## 🎨 Design System: "The Tactile Sanctuary"

Flow avoids standard generic flat colors in favor of a warm, material-inspired color system designed to minimize cognitive fatigue during long deep-work sessions.

### Color Palette

All colours live in `src/constants/theme.ts`; text tokens meet WCAG AA on the cream and white surfaces.

| Token | Hex | Purpose |
| :--- | :--- | :--- |
| `Colors.primary` | `#C0603C` | **Terracotta** — brand and primary actions only |
| `Colors.primaryText` | `#9A4A2C` | Terracotta for text (AA) |
| `Colors.background` | `#FAF6F0` | **Cream linen** canvas |
| `Colors.surface` | `#FFFFFF` | Cards |
| `Colors.textPrimary` / `textSecondary` / `textTertiary` | `#2C1E14` / `#664A36` / `#806246` | Headings / body / captions |
| `Colors.domainWork` / `domainPersonal` / `domainFamily` | `#4F6878` / `#5A7D5D` / `#A87B48` | Domain dots, checkboxes, progress |
| `Colors.quadrantQ1`–`Q4` (+ `…Bg`) | rosewood / plum / ochre / stone | Priority tags |
| `Colors.focusDark` | `#1E120C` | Focus mode surface |

### Typography Hierarchy

Flow uses a dual font system loaded via `@expo-google-fonts`:
* **Headings**: **Lexend** (Bold, SemiBold, Medium, Regular) — A variable sans-serif font scientifically crafted to reduce visual noise and improve reading speed.
* **Body & UI**: **Plus Jakarta Sans** (Bold, SemiBold, Medium, Regular) — A clean, geometric, warm modern font.

```typescript
// Example Typography Usage from src/constants/theme.ts
import { TextStyles } from '@/src/constants/theme';

<Text style={TextStyles.h1}>Tactile Focus</Text>
<Text style={TextStyles.body}>Sanctuary for deep work sessions.</Text>
```

### Motion & Tactile Elevation

* **Card Elevation**: Soft, diffuse shadows (`shadowOpacity: 0.04` – `0.12`, `shadowRadius: 4` – `32`) to simulate physical layered card stock.
* **Border Radii**: Smooth organic curves (`Radius.xl = 24px`, `Radius.xxl = 32px`).
* **Animations**: 60 FPS spring physics backed by `react-native-reanimated` v4.

---

## 🗄 Database & Row Level Security

The schema lives in `supabase/migrations/` and is tested by `supabase/tests/database/*.test.sql` (pgTAP).

| Table | Purpose |
| :--- | :--- |
| `profiles` | Display name, timezone, settings (1:1 with `auth.users`) |
| `domains` | Work / Personal / Family (+ custom later) |
| `projects` | Name, domain, due date, status |
| `tasks` | Title, notes, quadrant, status, planned day/time, project, Vault ciphertext columns |
| `focus_sessions` | Preset, focused seconds, start/end, interrupted |
| `health_logs` | One row per user, day and metric (`water_glasses`, `steps`) |
| `achievements` | Unlocked milestones |

Every user-owned table has:
* **RLS** — owners only: `(select auth.uid()) = user_id` for select / insert / update / delete, granted to `authenticated` only (nothing for `anon`).
* **Sync columns** — client-written `updated_at`, server-set `server_updated_at` (pull cursor), and `deleted_at` (soft delete so deletions sync).
* **Last-write-wins trigger** — an update carrying an older `updated_at` than the stored row is ignored.

New sign-ups are provisioned by `handle_new_user()` (profile + three default domains). `delete_my_account()` lets a signed-in user delete their own account and all data, as app stores require — no service key ever ships in the app. Streaks and XP are derived from tasks and sessions rather than stored.

---

## 🔒 Security & Privacy

1. **Row Level Security** on every table; the app only ever holds the publishable key.
2. **PKCE auth** with tokens persisted on-device and refreshed only while the app is in the foreground.
3. **Optional biometric lock** (fingerprint / face, with device-PIN fallback).
4. **Local-first** — guests' data never leaves the device; signed-in data syncs over HTTPS.
5. **Secrets** — only `EXPO_PUBLIC_SUPABASE_URL` and the publishable key go in `.env` (gitignored). The database password and service-role key are never used by the app.

---

## 🚀 Quick Start

### Prerequisites
* **Node.js** 20+ and npm 10+ (use `npx` for the Expo and Supabase CLIs — no global installs needed)
* **Android**: the Expo Go app for **SDK 57**, or an EAS development build
* **Supabase** project (free plan is fine) — optional: the app runs as a guest without one
* **Docker** — only for the optional local Supabase stack

### 1. Install
```bash
git clone https://github.com/Imisi-Hub/flow_mobile_app-source.git flow_mobile_app   # private: ask for access
cd flow_mobile_app
npm install        # .npmrc sets legacy-peer-deps=true
```

### 2. Environment
```bash
cp .env.example .env
```
```ini
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key: sb_publishable_…>
```

### 3. Database
```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push --remote --dry-run         # preview (CLI v3 targets the LOCAL db unless --remote)
npx supabase db push --remote                   # applies supabase/migrations
```
Then in the Supabase dashboard → **Authentication → URL Configuration**, add these redirect URLs so email links open the app:
```
flow://**
exp://**
```

### 4. Run
```bash
npx expo start --go --tunnel     # Expo Go (SDK 57), works across networks
npm start                        # development build (expo start --dev-client)
```

---

## 💻 Developer CLI Reference

| Command | Purpose |
| :--- | :--- |
| `npm start` | Metro for a development build (`expo start --dev-client`) |
| `npm run dev` | Metro for Expo Go (`expo start --go`) |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | ESLint (`eslint-config-expo`) |
| `npm test` | Jest unit tests (stats, dates, sync mapping) |
| `npx supabase test db --remote` | pgTAP database tests against the linked project (rolled back; or omit `--remote` with a local stack) |
| `npx supabase db push --remote` | Apply migrations to the linked project |

CI (`.github/workflows/ci.yml`) runs typecheck, lint and tests on pushes and PRs to `dev`, `qa` and `main`.

---

## 📂 Project Topology

```
flow_mobile_app/
├── app/                        # Expo Router routes
│   ├── _layout.tsx             # Providers: fonts, SQLite migrations, Query, Auth, Sync, App lock
│   ├── index.tsx               # Redirect → /(tabs)/dashboard  (must exist)
│   ├── (auth)/                 # sign-in, sign-up, forgot/reset password, auth-callback
│   ├── (tabs)/                 # dashboard ("Today"), projects, insights, focus
│   ├── task-editor.tsx         # Modal: add / edit task
│   ├── project-editor.tsx      # Modal: add / edit project
│   ├── profile.tsx             # Modal: display name
│   └── settings.tsx            # Modal: account, reminders, lock, data
├── src/
│   ├── components/             # Shared UI (TaskRow, StatChip, ProgressRing, charts…)
│   ├── constants/              # theme.ts (tokens), taxonomy.ts (domains, quadrants)
│   ├── data/                   # repo (SQLite), queries (TanStack), model, demo seed, export
│   ├── features/
│   │   ├── auth/               # AuthProvider, auth form pieces
│   │   ├── sync/               # engine, mapping (+tests), SyncProvider
│   │   ├── insights/           # stats.ts (+tests)
│   │   ├── focus/              # useFocusTimer
│   │   ├── settings/           # device preferences
│   │   ├── security/           # AppLock
│   │   └── daily-spark/        # DailySparkCard
│   ├── hooks/                  # useTabBarHeight
│   └── lib/                    # sqlite, supabase, dates, notifications, secureStore, initials
├── supabase/
│   ├── config.jsonc            # CLI config (local stack)
│   ├── migrations/             # Schema, RLS, triggers
│   └── tests/database/         # pgTAP tests
├── app.config.js               # Expo config & plugins
└── eas.json                    # EAS build profiles
```

---

## 🔀 Branching Strategy & Git Workflow

Flow follows a structured Git branching strategy to guarantee production stability:

```
 main (Production Releases)
   ▲
   │ [PR with QA Approval]
  qa (Staging / Release Candidate)
   ▲
   │ [PR with Code Review]
 dev (Active Development Branch)
   ▲
   ├── feature/eisenhower-matrix-drag
   ├── feature/vault-biometrics
   └── fix/sqlite-sync-reconnect
```

* **`main`**: Production-ready code. Direct pushes are protected and disabled.
* **`qa`**: Staging builds for testflight and internal distribution.
* **`dev`**: Main integration branch for active development.
* **`feature/*`**: Feature branches cut directly from `dev`.

---

## 📦 Build & EAS Deployment

```bash
npx eas-cli build -p android --profile preview      # installable APK
npx eas-cli build -p android --profile development  # dev client
npx eas-cli build -p android --profile production   # Play Store bundle
```

> A new native module (e.g. `react-native-svg`) requires a new build — JS-only updates do not. Commit before building.

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](./LICENSE) file for complete details.

---

<div align="center">
  <p>Crafted with care by <strong>Imisi Hub</strong>.</p>
  <p><em>“Simplicity is about subtracting the obvious and adding the meaningful.”</em></p>
</div>
