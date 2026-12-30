# Critical Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 9 bugs spanning auth logout, tab navigator crash, SSO signup, token refresh race, socket stability, Redux mutation, biometric render loop, interval leak, and push token registration.

**Architecture:** Fixes are isolated and ordered by severity — each task is independent and safe to commit separately. No new abstractions introduced; fixes use patterns already established in the codebase.

**Tech Stack:** React Native, Redux Toolkit + redux-persist, Socket.IO, Axios, Stripe React Native, React Navigation

---

## Files Modified

| File | Tasks |
|------|-------|
| `src/redux/slice/userSlice.ts` | Task 1 |
| `src/redux/actions/userActions.ts` | Task 1 |
| `src/navigation/index.tsx` | Task 2, 5, 6 |
| `src/screens/auth/Signup.tsx` | Task 3 |
| `src/services/V1/axios.ts` | Task 4 |
| `src/screens/auth/Login.tsx` | Task 7, 9 |
| `src/screens/home/ReserveInfo.tsx` | Task 8 |

---

## Task 1: Fix Logout — LOG_OUT resets full user state and clears isLogin

**Bugs fixed:** BUG-10 (tokens only cleared, user stuck in authenticated UI), BUG-11 (isLogin never set false)

**Files:**
- Modify: `src/redux/slice/userSlice.ts:114-118`
- Modify: `src/redux/actions/userActions.ts:32-34`

- [ ] **Step 1: Update LOG_OUT reducer to reset to initialState**

In `src/redux/slice/userSlice.ts`, replace the `LOG_OUT` reducer body:

```typescript
LOG_OUT: () => {
  return initialState;
},
```

This replaces the previous partial clear (only tokens) with a full reset to `initialState`, which sets `userInfo`, `userClubs`, `userMemberships`, `saved_password`, and all tokens back to their default undefined values.

- [ ] **Step 2: Update setLogOut action to also clear isLogin**

In `src/redux/actions/userActions.ts`, add the `setIsLogin` import and update `setLogOut`:

```typescript
import {appDispatch} from '../store';
import {
  LOG_OUT,
  SET_SAVED_PASSWORD,
  SET_TOKEN,
  SET_USER_CLUBS,
  SET_USER_INFO,
  SET_USER_MEMBERSHIPS,
  Token,
} from '../slice/userSlice';
import {SET_IS_LOGIN} from '../slice/generalSlice';

export const setUserInfo = (data: any) => {
  appDispatch(SET_USER_INFO(data));
};

export const setUserClubs = (data: any) => {
  appDispatch(SET_USER_CLUBS(data));
};

export const setUserMemberships = (data: any) => {
  appDispatch(SET_USER_MEMBERSHIPS(data));
};

export const setToken = (data: Token) => {
  appDispatch(SET_TOKEN(data));
};

export const setSavePassword = (val: string) => {
  appDispatch(SET_SAVED_PASSWORD(val));
};

export const setLogOut = () => {
  appDispatch(LOG_OUT());
  appDispatch(SET_IS_LOGIN(false));
};
```

- [ ] **Step 3: Verify manually**

Launch the app, log in, then trigger a logout (or kill the auth token manually). Confirm the app redirects to the login screen and does not stay on the authenticated UI.

- [ ] **Step 4: Commit**

```bash
git add src/redux/slice/userSlice.ts src/redux/actions/userActions.ts
git commit -m "fix: LOG_OUT resets full user state and clears isLogin"
```

---

## Task 2: Fix tab navigator crash on undefined userClubs

**Bug fixed:** BUG-02 — `userClubs.find(...).admin` throws when `userClubs` is undefined or the entry doesn't exist for the current club

**Files:**
- Modify: `src/navigation/index.tsx:114`

- [ ] **Step 1: Add safe optional chaining to isAdmin derivation**

In `src/navigation/index.tsx`, replace line 114:

```typescript
// BEFORE:
const isAdmin = userClubs.find(x => x.facilityId == clubInfo.id).admin && [4, 8].includes(userClubs.find(x => x.facilityId == clubInfo.id).roleId);

// AFTER:
const clubEntry = userClubs?.find(x => x.facilityId == clubInfo?.id);
const isAdmin = !!(clubEntry?.admin && [4, 8].includes(clubEntry?.roleId));
```

- [ ] **Step 2: Verify manually**

Log in with SSO or a fresh account where `userClubs` may be empty. Confirm the tab bar renders without crashing.

- [ ] **Step 3: Commit**

```bash
git add src/navigation/index.tsx
git commit -m "fix: guard against undefined userClubs in tab navigator isAdmin check"
```

---

## Task 3: Fix SSO signup — fetch all user data after OAuth callback

**Bug fixed:** BUG-09 — SSO signup on Signup.tsx only fetches `userProfileAction()`, missing clubs/memberships. Combined with Task 2's fix, this stops the immediate crash after SSO signup.

**Files:**
- Modify: `src/screens/auth/Signup.tsx:98-129`

- [ ] **Step 1: Identify current imports in Signup.tsx**

The file already imports `setUserInfo` and `setIsLogin`. Confirm the following are also imported (add any missing):

```typescript
import {
  userProfileAction,
  userClubsAction,
  userMembershipsAction,
  getSportsAction,
  getSportsLevelAction,
  getFacilityAction,
  loginGoogleSSOAction,
} from '../../services/V1/actions';
import {
  setUserInfo,
  setUserClubs,
  setUserMemberships,
  setToken,
} from '../../redux/actions/userActions';
import {setIsLogin} from '../../redux/actions/generalActions';
import {setSports, setSportsLevel, setClubInfo} from '../../redux/actions/appActions';
```

- [ ] **Step 2: Replace the SSO callback handler in the deep link useEffect**

Find the `handleDeepLink` function inside the `useEffect` in `src/screens/auth/Signup.tsx` (around line 98). Replace the entire async handler body with the same pattern used in `Login.tsx`:

```typescript
const handleDeepLink = async ({url}: {url: string}) => {
  const code = url?.split('?code=')[1];
  if (code) {
    setIsLoading(true);
    try {
      const res = await loginGoogleSSOAction(code);
      if (res) {
        setToken({
          id_token: res.id_token,
          refresh_token: res.refresh_token,
          access_token: res.access_token,
        });

        const [memberships, clubs, sports, profile, levels] = await Promise.all([
          userMembershipsAction(),
          userClubsAction(),
          getSportsAction(),
          userProfileAction(),
          getSportsLevelAction(),
        ]);

        if (clubs && clubs.filter((x: any) => x.confirmed == 1).length == 1) {
          const fid = clubs.find((x: any) => x.confirmed == 1).facilityId;
          const facility = await getFacilityAction(fid);
          setClubInfo(facility);
        }

        setUserMemberships(memberships);
        setUserClubs(clubs);
        setUserInfo(profile);
        setSports(sports);
        setSportsLevel(levels);
        setIsLogin(true);
      }
    } finally {
      setIsLoading(false);
    }
  }
};
```

- [ ] **Step 3: Verify manually**

Tap Google/Apple SSO on the Signup screen, complete OAuth, confirm you land on the home tab without crashing and that `userClubs` is populated in Redux DevTools (or via a `console.log` in the tab navigator).

- [ ] **Step 4: Commit**

```bash
git add src/screens/auth/Signup.tsx
git commit -m "fix: SSO signup fetches all user data (clubs, memberships, sports) after OAuth"
```

---

## Task 4: Fix token refresh race condition — add mutex

**Bug fixed:** BUG-13 — concurrent 401 responses each independently trigger a refresh, invalidating the first refresh token on the second use

**Files:**
- Modify: `src/services/V1/axios.ts:75-97`

- [ ] **Step 1: Add a refresh lock at the top of the interceptor setup block**

In `src/services/V1/axios.ts`, add the lock variables immediately before `instance.interceptors.response.use(...)`:

```typescript
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const subscribeTokenRefresh = (cb: (token: string) => void) => {
  refreshSubscribers.push(cb);
};

const onRefreshed = (token: string) => {
  refreshSubscribers.forEach(cb => cb(token));
  refreshSubscribers = [];
};
```

- [ ] **Step 2: Update the 401 handler inside the response interceptor**

Replace the existing `async error => { ... }` handler (lines ~75–96):

```typescript
async error => {
  const originalRequest = error.config;
  if (error.response?.status === 401 && !originalRequest._retry) {
    if (isRefreshing) {
      return new Promise(resolve => {
        subscribeTokenRefresh((token: string) => {
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          resolve(instance(originalRequest));
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const response = await refreshAccessToken();
      setToken(response);
      onRefreshed(response.id_token);
      originalRequest.headers['Authorization'] = `Bearer ${response.id_token}`;
      return instance(originalRequest);
    } catch (err) {
      refreshSubscribers = [];
      return Promise.reject(err);
    } finally {
      isRefreshing = false;
    }
  }

  return Promise.reject(error.response?.data);
},
```

- [ ] **Step 3: Verify manually**

Trigger simultaneous API calls with an expired token (or manually set `id_token` to an invalid value in AsyncStorage). Confirm only one refresh call is made and all pending requests succeed with the new token.

- [ ] **Step 4: Commit**

```bash
git add src/services/V1/axios.ts
git commit -m "fix: add mutex to token refresh to prevent concurrent 401 refresh race"
```

---

## Task 5: Fix socket reconnecting on every chat message

**Bug fixed:** BUG-03 — `chatMessages` and `chatId` in socket effect deps tear down and rebuild the socket on every incoming message

**Files:**
- Modify: `src/navigation/index.tsx:629`

- [ ] **Step 1: Remove chatMessages and chatId from the socket effect dependency array**

In `src/navigation/index.tsx`, find the closing of the socket `useEffect` (line ~629). The socket handlers that read `chatMessages` and `chatId` need to use refs so the effect doesn't need them as reactive dependencies.

First, add refs near the top of the component where `chatMessages` and `chatId` are selected from Redux:

```typescript
const chatMessagesRef = useRef(chatMessages);
const chatIdRef = useRef(chatId);

useEffect(() => {
  chatMessagesRef.current = chatMessages;
}, [chatMessages]);

useEffect(() => {
  chatIdRef.current = chatId;
}, [chatId]);
```

- [ ] **Step 2: Update socket handler to read from refs instead of captured closure values**

Inside the socket effect's `chat` event handler, replace all reads of `chatMessages` with `chatMessagesRef.current` and `chatId` with `chatIdRef.current`. For example:

```typescript
// BEFORE:
if (chatId == data.id) {
  let item = chatMessages?.find(x => x._id == data.mid);
  ...
}

// AFTER:
if (chatIdRef.current == data.id) {
  let item = chatMessagesRef.current?.find(x => x._id == data.mid);
  ...
}
```

Apply this replacement to every occurrence of `chatMessages` and `chatId` inside the socket effect body.

- [ ] **Step 3: Update the effect dependency array**

```typescript
// BEFORE:
}, [userInfo, chatMessages, chatId]);

// AFTER:
}, [userInfo]);
```

- [ ] **Step 4: Verify manually**

Open a chat, send several messages rapidly. Confirm the socket does not disconnect and reconnect between messages (you can log `socket.id` in `onConnect` to verify it stays constant).

- [ ] **Step 5: Commit**

```bash
git add src/navigation/index.tsx
git commit -m "fix: use refs in socket effect to prevent reconnect on every chat message"
```

---

## Task 6: Fix direct Redux state mutation in socket reaction handlers

**Bug fixed:** BUG-18 — `chatMessages[itemIndex].reactions = r` mutates frozen Redux state, throws in dev, silently breaks re-render in prod

**Files:**
- Modify: `src/navigation/index.tsx:496-537`

- [ ] **Step 1: Replace edit_reaction handler with immutable update**

Find the `edit_reaction` block (around line 496). Replace the direct mutation with an immutable copy dispatched via `setChatMessages`:

```typescript
if (data && data.type === 'message' && data.category === 'edit_reaction') {
  if (chatIdRef.current == data.id) {
    const messages = chatMessagesRef.current;
    const itemIndex = messages?.findIndex(x => x._id == data.mid);
    if (itemIndex == null || itemIndex === -1) return;

    const oldReactions: any[] = messages[itemIndex].reactions ?? [];
    const ri = oldReactions.findIndex(x => x.userId == data.senderId);
    const newReactions =
      ri !== -1
        ? oldReactions.map((r, i) =>
            i === ri ? {...r, reactId: data.body} : r,
          )
        : [...oldReactions, {userId: data.senderId, reactId: data.body}];

    const updated = messages.map((msg: any, i: number) =>
      i === itemIndex ? {...msg, reactions: newReactions} : msg,
    );
    setChatMessages(updated);
  }
}
```

- [ ] **Step 2: Replace delete_reaction handler with immutable update**

Find the `delete_reaction` block (around line 517). Replace with:

```typescript
if (data && data.type === 'message' && data.category === 'delete_reaction') {
  if (chatIdRef.current == data.id) {
    const messages = chatMessagesRef.current;
    const itemIndex = messages?.findIndex(x => x._id == data.mid);
    if (itemIndex == null || itemIndex === -1) return;

    const newReactions = (messages[itemIndex].reactions ?? []).filter(
      (x: any) => x.userId != data?.senderId,
    );

    const updated = messages.map((msg: any, i: number) =>
      i === itemIndex ? {...msg, reactions: newReactions} : msg,
    );
    setChatMessages(updated);
  }
}
```

- [ ] **Step 3: Verify manually**

In a chat with reactions, add and remove a reaction. Confirm the UI updates immediately and no "Cannot assign to read only property" errors appear in the Metro logs.

- [ ] **Step 4: Commit**

```bash
git add src/navigation/index.tsx
git commit -m "fix: replace direct Redux state mutation in reaction handlers with immutable updates"
```

---

## Task 7: Fix biometric sensor query called on every render

**Bug fixed:** BUG-07 — `rnBiometrics.isSensorAvailable()` is in the component body, fires on every state change including keystrokes

**Files:**
- Modify: `src/screens/auth/Login.tsx:62-76`

- [ ] **Step 1: Move isSensorAvailable call into a useEffect**

In `src/screens/auth/Login.tsx`, find the `rnBiometrics.isSensorAvailable().then(...)` call in the component body (lines 63–76) and remove it. Then add this `useEffect` immediately after the state declarations:

```typescript
useEffect(() => {
  rnBiometrics.isSensorAvailable().then(resultObject => {
    const {available, biometryType} = resultObject;
    setBiometricType(biometryType);
    if (
      available &&
      (biometryType === BiometryTypes.TouchID ||
        biometryType === BiometryTypes.FaceID ||
        biometryType === BiometryTypes.Biometrics)
    ) {
      setBiometric(true);
    } else {
      setBiometric(false);
    }
  });
}, []);
```

- [ ] **Step 2: Verify**

Open the login screen and type in the email field. Confirm Metro logs show `isSensorAvailable` is called only once (on mount), not on each keystroke.

- [ ] **Step 3: Commit**

```bash
git add src/screens/auth/Login.tsx
git commit -m "fix: move isSensorAvailable into useEffect to run once on mount only"
```

---

## Task 8: Fix setInterval leak in ReserveInfo

**Bug fixed:** BUG-15 — `setInterval` in `ReserveInfo` is never cleared, updates state after unmount, stale closure over `item`

**Files:**
- Modify: `src/screens/home/ReserveInfo.tsx:254-258`

- [ ] **Step 1: Capture interval ID and return a cleanup function**

Replace the current `useEffect` (lines 254–258):

```typescript
// BEFORE:
useEffect(() => {
  setInterval(() => {
    setTimeLeft(timeDifferenceWithMoment(item?.startTime, graceTime));
  }, 1000);
}, []);

// AFTER:
useEffect(() => {
  const id = setInterval(() => {
    setTimeLeft(timeDifferenceWithMoment(item?.startTime, graceTime));
  }, 1000);
  return () => clearInterval(id);
}, [item?.startTime, graceTime]);
```

Adding `item?.startTime` and `graceTime` to the deps ensures the interval is recreated if these values change (e.g. after a refetch), and the stale closure is avoided.

- [ ] **Step 2: Verify**

Navigate to a reservation detail screen, then navigate back. Confirm no "Can't perform a React state update on an unmounted component" warning appears in Metro.

- [ ] **Step 3: Commit**

```bash
git add src/screens/home/ReserveInfo.tsx
git commit -m "fix: clear countdown interval on ReserveInfo unmount and fix stale closure"
```

---

## Task 9: Fix saveTokenToDatabase reading stale/undefined userInfo

**Bug fixed:** BUG-08 — `saveTokenToDatabase` reads `userInfo.userId` from closure where `userInfo` may be `undefined` (fresh install) or from a prior session (account switch)

**Files:**
- Modify: `src/screens/auth/Login.tsx:93-98, 168-176`

- [ ] **Step 1: Move push registration after userProfileAction resolves and pass userId directly**

In `src/screens/auth/Login.tsx`, the `login()` function fires `messaging().getToken()` immediately after `logInAction` (line 170), before the user profile is fetched. The fix is to await the token and register push inside the `Promise.all` block after `profile` is available.

Replace lines 169–176 (the unguarded `messaging().getToken().then(...)` call) — delete those lines entirely. Then, inside the block where `profile` is resolved (after line 202 where `setUserInfo(profile)` is called), add:

```typescript
// After: setUserInfo(profile);
try {
  const fcmToken = await messaging().getToken();
  if (profile?.userId) {
    await registerPushAction({
      userId: profile.userId,
      token: fcmToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
  }
} catch (pushErr) {
  Logger({data: pushErr, code: 'push registration'});
}
```

Also remove the now-unused `saveTokenToDatabase` function (lines 93–99) since it's replaced by the inline call above.

- [ ] **Step 2: Verify**

Log in on a fresh install (or clear AsyncStorage). Confirm no crash occurs and the FCM push token is registered successfully (check backend logs or add a `console.log` before `registerPushAction`).

- [ ] **Step 3: Commit**

```bash
git add src/screens/auth/Login.tsx
git commit -m "fix: register FCM push token using freshly-fetched profile userId, not stale userInfo"
```

---

## Summary

| Task | Bugs Fixed | Risk |
|------|-----------|------|
| 1 — Logout reset | BUG-10, BUG-11 | Low |
| 2 — Tab navigator guard | BUG-02 | Low |
| 3 — SSO signup data fetch | BUG-09 | Low |
| 4 — Refresh mutex | BUG-13 | Medium (test concurrent 401s) |
| 5 — Socket deps via refs | BUG-03 | Medium (test chat stability) |
| 6 — Immutable reaction updates | BUG-18 | Low |
| 7 — Biometric in useEffect | BUG-07 | Low |
| 8 — Interval cleanup | BUG-15 | Low |
| 9 — FCM push registration | BUG-08 | Low |
