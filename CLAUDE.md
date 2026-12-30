# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

React Native (iOS + Android) member-facing mobile app for the CourtMatch / Tennisland platform. Talks to the NestJS backend at [tennisland-api](../tennisland-api). The admin web counterpart is [court-reservation-web](../court-reservation-web); this app also handles some admin flows on mobile (management screens nested per feature under each domain's `admin/` folder).

## Stack

- **Framework:** React Native 0.85.3 / React 19.2.3, TypeScript.
- **State:** Redux Toolkit + Redux Persist (`appReducer`/`userReducer`/`clubReducer` persisted, `generalReducer`/`apiReducer` intentionally transient). Jotai is used in exactly one place (a local home-screen toggle) — not a general state layer.
- **Navigation:** React Navigation (stack + bottom tabs), route params typed in `src/navigation/types.ts`.
- **HTTP:** single Axios instance in `src/services/V1/axios.ts`; most API calls live in `src/services/V1/actions.ts` (~217 `*Action` functions) and are called directly from screens — there is no thin per-screen data layer.
- **Data fetching:** mostly plain `useEffect` + `*Action()` calls; a small RTK Query slice (`src/services/V1/apiSlice.ts`) covers only 3 endpoints and is not the default pattern.
- **Realtime:** `socket.io-client` singleton (`src/services/socket.ts`) for chat and waitlist events.
- **Payments:** Stripe (`@stripe/stripe-react-native`), configured in `App.tsx`.
- **OTA updates:** CodePush (`@code-push-next/react-native-code-push`), `CodePush.sync()` with `InstallMode.IMMEDIATE` in `App.tsx`.
- **i18n:** i18next / react-i18next, resources in `src/translation/lang/` (`en.json` is the complete/primary locale, `da.json` is partial).
- **Styling:** `StyleSheet.create` + a `normalize()` scaling helper is the default; NativeWind (Tailwind) is configured but only used in a handful of screens — follow whatever the surrounding screen already does, don't convert wholesale.
- **Package manager:** Yarn (also works with `npm install` per README); no path aliases — imports are relative.

## Commands

```bash
yarn start                     # Metro bundler
yarn ios                       # react-native run-ios
yarn ios15                     # run-ios on iPhone 15 Pro simulator
yarn android                   # react-native run-android
yarn android:apk / android:aab # release builds
yarn build                     # cd android && ./gradlew assembleRelease
yarn bundle                    # cd android && ./gradlew bundleRelease
yarn build:ios:dev / build:ios:prod       # NODE_ENV-scoped run-ios
yarn build:android:dev / build:android:prod

yarn test                      # Jest (__tests__/*.test.tsx)
yarn test -- path/to/file
yarn test -- -t "test name"
yarn lint                      # eslint .
```

For native iOS dependency/config changes:

```bash
bundle install
bundle exec pod install        # always via bundler, never a bare `pod install`
```

TestFlight builds: GitHub Actions → **Deploy To Test Flight** (`.github/workflows/deploy-to-testflight.yml`). It builds any branch you pick, with optional version and build-number overrides. The build number defaults to the UTC date and time (`YYYYMMDDHHmm`).

- **Signing** needs only the App Store Connect API key (Admin role). Each run, `.github/scripts/asc-signing.rb` creates a temporary Apple Distribution certificate and App Store profile, and both are revoked/deleted at the end of the run. They're applied only to the `CourtMatch` target's Release config on the runner; nothing is committed.
- **Secrets:** the three required repository secrets are listed at the top of the workflow file.

## Repo layout

```
src/
  screens/           # Route screens (React Navigation), feature-grouped: home/, profile/, tournaments/, leagues/,
                      # ladders/, matches/, programs/, checkins/, club/, auth/, admin/, notifications/, splash/,
                      # waivers/, Chats/ — admin-only screens usually live in a nested admin/ folder per feature.
  components/        # Shared + screen-specific components
  navigation/        # Stack/tab navigators, route param types (types.ts)
  redux/             # Store + reducers/slices (appReducer, userReducer, clubReducer, generalReducer, apiReducer)
  services/
    V1/              # axios.ts (shared client), actions.ts (most API calls), apiSlice.ts (RTK Query, limited use), Chat/ (chat API)
  sheets/            # Bottom sheet components (react-native-actions-sheet), registered in root sheets.tsx
  utils/             # Helpers (functions.ts/Logger, responsive.tsx, useFacilityPermission.ts, tournamentUtils.ts, etc.)
  constants/         # golobalStyle.ts, theme.ts, font.style.ts, data.tsx
  translation/       # i18next setup + lang/ locale files
  hooks/             # Custom hooks
  types/             # Shared/ambient TS types (@env, *.svg)
  assets/            # fonts/, icons/ (svg components), images/, lottie/
App.tsx              # Root component: provider tree, CodePush, Stripe
index.js             # Entry point, background notification handling
sheets.tsx           # Sheet registration + typed payloads
```

### Where things live

| Domain | Screens | Key components |
| --- | --- | --- |
| Home / reservations / lessons | `src/screens/home/*` | `BookingCalendar`, `BookingCard`, `HomeCalendarView`, `HomeListView` |
| Chat | `src/screens/Chats/*` | `ChatItem`, `Composer`, `MyBubble`/`UserBubble`, `SharedItemCard`, `CommentsSheet` |
| Tournaments | `src/screens/tournaments/*` (admin under `tournaments/admin/`) | `EliminationBracket`, `RoundColumns`, `MatchDetailModal`, `ScoreModal`, `TournamentTeams` |
| Leagues | `src/screens/leagues/*` (admin under `leagues/admin/`) | `LeagueCard`, `LeagueScheduleTab`, `LeagueEventCard` |
| Ladders | `src/screens/ladders/*` (admin under `ladders/admin/`) | `LadderChallengesPanel` |
| Programs | `src/screens/programs/*` (admin under `programs/admin/`) | `ProgramCard`, `ProgramOccurrencePicker`, `ProgramDetailBottomSheet` |
| Matches (open play) | `src/screens/matches/*` | `MatchCard` (the real one is `src/components/MatchCard.tsx` — `src/screens/matches/MatchCard.tsx` is dead/empty) |
| Check-ins | `src/screens/checkins/*` | `GuestCard`, `SignWaiverModal` |
| Profile / account / instructing | `src/screens/profile/*` | `MembershipCard`, `PaymentMethodSelector` |
| Auth | `src/screens/auth/*` | shared `auth/style.ts` |
| Admin settings (notifications, instructors) | `src/screens/admin/settings/*` | `useAdminNotificationSettings`, `useInstructorRankings` |
| AI Coach (video technique analysis) | `src/screens/aiCoach/*` (entry: Profile menu → `AiCoach`, `AiCoachAnalysis`, `AiCoachProgress`) | `AiCoachEngine` (on-device pose WebView), `AiCoachVideoPlayer`, `HomeSections`, `ResultSections`, `ProgressCharts`; API in `src/services/V1/aiCoach.ts` |

## File index

`FILES.md` at the repo root lists every file under `src/` (plus root bootstrap files and `__tests__/`) with a one-line description — purpose, key props/exports, and which Redux/API calls it makes. Before exploring an unfamiliar area or deciding which file to open/edit, check `FILES.md` first instead of grepping cold.

## Codebase graph (RAG)

`graphify-out/` exists at the repo root (2137 nodes, 6731 edges, built from commit `ffad91a`). Before broad "where is X" / "how does Y connect to Z" exploration, check `graphify-out/GRAPH_REPORT.md` and `graphify-out/graph.json` rather than grepping cold — see the god nodes below and query with `graphify query "<question>"`. Rebuild after major changes with `graphify update src/ && rm -rf graphify-out && mv src/graphify-out graphify-out` (never `graphify update .`).

God nodes (highest fan-in): `normalize()` (389 edges — responsive sizing util), `Logger()` (265), `myColors` (216 — theme color tokens), `useGlobalStyles()` (156), `useLanguageStyles()` (90), `ScreenProp` (41), `AppDispatch` (32), `lightTheme` (30), `useFacilityPermission()` (29), `DropdownItem` (29).

## Conventions

- **API access.** Screens call `*Action()` functions from `src/services/V1/actions.ts` directly — there's no wrapper hook layer to route through. `API` (the axios wrapper, `src/services/V1/axios.ts`) only resolves on HTTP 200/201; anything else logs via `Logger` and resolves `undefined` rather than throwing. New code must handle an `undefined` return explicitly — don't assume every action either succeeds or throws.
- **Redux dispatch outside components.** Action creators (`src/redux/actions/*`) may call `appDispatch` (the store's own `dispatch`, exported from `store.ts`) directly, so Redux updates can happen from non-React code (interceptors, socket handlers). Don't assume `useAppDispatch()` is the only path to a state update.
- **Auth/session state.** `userReducer.token`, `userReducer.userClubs`, and `clubReducer.clubInfo` drive almost everything — the axios request interceptor reads `tenant_id`/`facility_id`/`Authorization`/`impersonate` from Redux on every request. `generalReducer.isLogin` (`undefined`→Splash, `true`→main app, `false`→auth stack) is intentionally non-persisted; don't persist it.
- **401 handling.** The axios response interceptor queues concurrent 401s behind a single `refreshAccessToken()` call and retries; don't add a second parallel refresh path.
- **Permissions.** `src/utils/hasPermission.ts` (`FacilityCapability` codes mirror the backend's `PermissionEnum`) + `useFacilityPermission()` hook gate admin-only UI; Club Admin (`roleId === 4`) always passes. Separately, `isAdmin` for bottom-tab visibility in `navigation/index.tsx` requires `clubEntry.admin && [4, 8].includes(clubEntry.roleId)` — these are two different checks, don't conflate them.
- **i18n.** New user-facing text goes through `i18next` (`useTranslation`) unless the surrounding screen already uses static text; update both `en.json` and `da.json` when adding keys (`da.json` is a partial translation, not every key needs a real Danish string, but the key must exist).
- **Styling.** Default to `StyleSheet.create` + `normalize()` (from `src/utils/responsive.tsx`) for consistent scaling across device sizes; only reach for NativeWind (`className`) in files that already use it.
- **Search before adding.** Check `src/components/`, `src/services/V1/actions.ts`, `src/utils/`, and `src/translation/lang/en.json` for existing components/actions/helpers/keys before creating new ones — several near-duplicate patterns already exist (e.g. `Counter.tsx`/`Quantity.tsx`, multiple date/time pickers) from not doing this.

## Known trouble spots

- **Provider order in `App.tsx` is load-bearing:** `GestureHandlerRootView` → `SafeAreaProvider` → `SheetProvider` → `StripeProvider` → `PaperProvider` → Redux `Provider` → `PersistGate` → `BottomSheetModalProvider` → `StackNavigator`. Don't reorder without a specific reason.
- **`BASE_URL` is hardcoded** in `src/services/V1/axios.ts` (not read from `@env`), while Stripe keys and a few other values *are* read from `@env` — don't assume all config comes from one place.
- **Dead/orphaned files exist and are easy to mistake for live code:** `src/screens/Chats/Header/*` and `src/screens/Chats/Messages/Index2.tsx` import from paths that don't exist anywhere in this repo (`components/shared/*`, `context/theme/*`, mobx `userStore`) — leftovers from a different app template, not wired into navigation. `src/screens/Chats/Messages/VoiceBubble.tsx` is similarly dead (only referenced from a commented-out JSX block). `src/screens/matches/MatchCard.tsx` is a 0-byte empty file — the real `MatchCard` is `src/components/MatchCard.tsx`. Check `FILES.md` before assuming a file is in active use.
- **Several screens are wired-up-looking but not actually functional yet:** e.g. `src/screens/home/ClubAddGuests.tsx`'s final "Check In" button, `src/screens/profile/AddMembers.tsx`'s submit, and `src/screens/programs/admin/AddWaiver.tsx`'s Save are no-ops (`onPress={() => {}}` or similar); `src/screens/profile/NotificationSetting.tsx` and `src/screens/notifications/index.tsx` render hardcoded/static data, not real API data. Verify a screen actually persists before assuming it does.
- **AI Coach engine is generated.** `src/screens/aiCoach/engine/engineHtml.generated.ts` is built from `ai-coach-engine/` (code vendored from courtmatch-web's `src/components/AiCoach/`) with `node ai-coach-engine/build.mjs` — edit the sources and rebuild, never the generated file. `ai-coach-engine/` is DOM code and is excluded from the app's `tsconfig.json`; check it with `npx tsc -p ai-coach-engine`. Unlike `actions.ts`, the AI Coach actions throw on errors (the flow needs the server's 400/422 status and message). See `ai-coach-engine/README.md`.
- **CodePush runs with `InstallMode.IMMEDIATE`** in `App.tsx` — an update applies (and restarts the app) as soon as it's downloaded, with no staged rollout in this codebase.

## Security note

`.env` is tracked in git (not gitignored) and contains a **live Stripe secret key** (`SECRET_KEY=sk_live_...`) in plaintext, alongside the publishable keys — committed in history. `SECRET_KEY` isn't currently imported anywhere in `src/` (only declared in `src/types/env.d.ts`), so it's likely not inlined into the JS bundle by `react-native-dotenv` — but it's still exposed in plaintext to anyone with repo access via git. Treat it as compromised: rotate it, don't add new secrets to `.env`, and don't assume a fresh clone doesn't have it.
