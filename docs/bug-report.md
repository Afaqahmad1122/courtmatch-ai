# CourtMatch App — Bug Report

Date: 2026-07-28
Scope: manual review of `src/redux`, `src/services/V1`, and the home/checkin/club, profile, and leagues admin screens. Not yet covered: chats, notifications, ladders/tournaments/programs screens, matches (see "Not Yet Reviewed" at the end).

---

## Status of previously known bugs

`docs/superpowers/plans/2026-05-10-critical-bug-fixes.md` lists 9 bugs (logout state, tab navigator crash, SSO signup, token refresh race, socket reconnect churn, Redux state mutation, biometric render loop, interval leak, stale push token registration). All 9 have already been fixed in the current codebase — the plan file's checkboxes are just stale and don't reflect that. No action needed there, but worth updating the checkboxes so the doc isn't misleading.

---

## New findings

### 1. Systemic silent error swallowing across the entire API layer (High)

**File:** `src/services/V1/actions.ts` (applies to ~110 of 111 exported action functions)

Nearly every API action follows this pattern:

```ts
try {
  const response = await API.post(...);
  return response;
} catch (err) {
  Logger({data: err, code: '...'});
}
```

On failure it logs and returns `undefined` — it never re-throws or returns an error indicator. Most call sites don't check for `undefined`, so failed requests (bookings, check-ins, payments, profile updates, roster changes, etc.) fail **silently**: no toast, no retry prompt, no visible error. The user just sees nothing happen.

**Impact:** every other finding below that involves "the error is swallowed" traces back to this one root cause. Fixing this pattern centrally (e.g. a shared error toast in a wrapper, or having actions re-throw so screens handle it explicitly) would resolve a large class of bugs at once instead of patching each screen individually.

---

### 2. Unpaid "ghost" reservation on Stripe payment failure/cancel (High — money/inventory)

**File:** `src/screens/home/ReserveCourt.tsx:1225-1310`

`reserveHandler` creates the reservation on the backend first (`addReservationCourtAction`), *then* presents the Stripe payment sheet. If the user cancels the sheet or the card is declined, the code only shows an error toast — it never cancels/deletes the reservation it just created.

**Failure scenario:** user starts booking a court, reservation record is created server-side holding that time slot, then they back out of the Apple Pay / card sheet. The reservation stays on the books unpaid, potentially blocking that slot for other members. Depends on whether the backend has its own expiry for unpaid reservations — the client makes no attempt to clean up either way.

---

### 3. Guest pass purchase has the same ghost-record risk (Medium — money)

**File:** `src/screens/profile/GuestPass.tsx:220-253`

Same pattern as #2: `addUserPassHistory` creates a pass-purchase record (with a `paymentIntent`) before the Stripe sheet is shown. If payment fails/is cancelled, there's no rollback call.

---

### 4. Stripe charge can succeed while the credit record silently fails to save — and the error message actively misleads (High — money)

**File:** `src/screens/profile/Credit.tsx:111-124`

`handleCharge` calls `presentPaymentSheet()` — which actually charges the card — and only *after* that succeeds calls `addCreditAction()` to record the credit server-side. If `addCreditAction` fails (per finding #1, it fails silently and control falls into the `catch` block), the user is shown **"Failed to charge credit."** But the card was already charged. The user has no reason not to retry, risking a double charge for a credit balance that was never actually added the first time.

---

### 5. Crash on Membership screen if club/user data isn't loaded yet (Medium — crash)

**File:** `src/screens/profile/Membership.tsx:126`

```ts
const club = userClubs.find(x => x.facilityId == clubInfo.id);
```

No optional chaining on `userClubs` or `clubInfo`, and it runs directly in the component body (not a guarded handler). If either is `undefined`/`null` when this screen renders, it crashes with `Cannot read property 'find' of undefined`.

This is the same bug class as the already-fixed tab-navigator crash (`userClubs.find(...).admin`) — the fix just wasn't applied here too. Worth grepping the rest of the screens for the same unguarded `userClubs.find(...)` / `clubInfo.id` pattern.

---

### 6. League roster capacity check is a client-side race, not atomic (Low/Medium — business logic)

**File:** `src/screens/leagues/admin/ManageLeaguePlayers.tsx:184-200`

`canAdd()` decides whether an admin can enroll a player by comparing a locally cached `enrolled.length` against `capacity`. Two admins managing the same roster concurrently could each see "1 spot left," both add a player, and the roster ends up over capacity — there's no server-side re-check at submit time visible from the client.

**Caveat:** this is only an actual bug if the backend doesn't also enforce the cap — worth a quick check with backend before prioritizing.

---

### 7. Unguarded `userInfo.blocked`/`.blockers` access crashes the 1:1 chat screen (High — crash)

**File:** `src/screens/Chats/Messages/Index.tsx:527-531`

```ts
const blocked = userInfo.blocked.flat();
const blocker = userInfo.blockers.flat();
const blockedUser = blocked.find(x => x.userId == user?.id) ? true : false;
const blockerUser = blocker.find(x => x.userId == user?.id) ? true : false;
```

This runs unconditionally in the component body — no optional chaining on `userInfo`, `.blocked`, or `.blockers`. The sibling `ChatItem.tsx:57` defends the same field with `userStore?.blocked?.flat()`, confirming this is a missed guard rather than an intentional invariant.

**Failure scenario:** if `userInfo.blocked`/`blockers` isn't populated at the moment this screen renders (a profile shape missing these fields, or a race where the chat screen mounts with a still-partial `userInfo` right after login/block/unblock), the app crashes with `Cannot read property 'flat' of undefined` as soon as any 1:1 chat is opened.

---

### 8. Program enrollment creates a paid registration/credit record before the Stripe sheet is shown, with no rollback on cancel/decline (High — money)

**File:** `src/screens/programs/ProgramDetail.tsx:384-429`

Same ghost-record class as findings #2 and #3. In the full-payment branch, `updatePaymentAction` (a `PUT /payment` carrying the enrollment's `userIds`/`eventId`) runs *before* `presentPaymentSheet()`; if the sheet is cancelled or the card is declined, the code only shows a toast — there's no call to `removeUserFromProgramAction` (already used elsewhere for the "leave program" flow) to undo it. The split-payment branch above it has the same shape: club credit can be consumed by `initiateSplitPaymentAction` before the remaining Stripe portion is confirmed, with no rollback if the sheet then fails.

**Failure scenario:** a member starts enrolling in a paid program, the payment/enrollment record is created server-side (or credit is deducted), then they back out of the payment sheet. The enrollment is left behind unpaid — or the member's credit balance is silently reduced for a program they never completed paying for.

---

### 9. Optimistic chat delete/reaction updates have no rollback on failure (Medium — state integrity)

**File:** `src/screens/Chats/Messages/Index.tsx:542-605`

```ts
const setDelete = async () => {
  ...
  let o = [...chatMessages];
  o = o.filter(x => x._id != mid);
  setChatMessages(o);           // applied immediately
  await deleteMessage(payload); // not wrapped in try/catch
};

const reactMessageBtn = async code => {
  ...
  setChatMessages(o);           // optimistic update, applied immediately
  reactMessage({ chatId: id, id: activeMessage._id, code }).then(res => {
    // no .catch(), no revert on failure
  });
};
```

Unlike most of `services/V1/actions.ts` (finding #1), `services/V1/Chat/index.tsx`'s `deleteMessage`/`reactMessage` don't swallow errors — they return the raw promise, which can reject. Here that rejection is never caught, so there's no revert path.

**Failure scenario:** on a flaky connection or server error, a message is instantly removed from the sender's local view (or a reaction is applied) while the server-side call actually fails silently — no toast, no retry. The message reappears for the sender on next reload while having stayed visible to the other participant the whole time, i.e. local and server state diverge with no indication anything went wrong.

---

### 10. Matches list "load more" is permanently broken past the first page (Medium — logic bug)

**File:** `src/screens/matches/index.tsx:95, 162-223, 287-291`

```ts
if (reset) {
  setData(result || []);
  setTotal(events?.data?.length || 0);   // set from this page's size, not a real server total
} else {
  setData([...data, ...(processedData || [])]);
  // total is never updated here
}
...
const loadMore = () => {
  if (!isLoadingMore && total >= limit && data.length < total) {
    setPage(page + 1);
  }
};
```

`total` is set once, on the initial load, to the size of page 0 — and `data.length` equals that exact same value at that moment. `loadMore`'s guard `data.length < total` can therefore never become true afterward (data only grows), so `setPage` is never called again and the pagination `useEffect` on `page` never fires.

**Failure scenario:** if a club has more matches for a given day/filter than the page size (`limit = 50`), the user permanently sees only the first 50 — scrolling to the bottom silently does nothing, with no error and no indication more matches exist.

---

### 11. Crash on Programs tab if `clubInfo` isn't loaded yet (Medium — crash)

**File:** `src/screens/programs/index.tsx:68-72`

```ts
useFocusEffect(
  useCallback(() => {
    getData();
  }, [clubInfo.id]),
);
```

`clubInfo` is typed `GetClubsResType | undefined` and initializes to `undefined` in `clubSlice.ts`. Same bug class as finding #5 (`Membership.tsx`) — the sibling screen `matches/index.tsx` guards the identical dependency-array access with `clubInfo?.id`, confirming this is a missed guard.

**Failure scenario:** if the Programs tab renders or refocuses before `clubInfo` is populated (during a club switch, a fresh session, or any transient state where the selected club hasn't loaded), evaluating `clubInfo.id` in the dependency array throws `Cannot read property 'id' of undefined` and crashes the screen.

---

### 12. `Appearance` change listener leaks on every swipeable chat row (Low/Medium — resource leak)

**File:** `src/screens/Chats/Messages/AppleStyleSwipeableRow.tsx:28-32`

```ts
componentDidMount(): void {
  Appearance.addChangeListener(e => {
    this.setState({activeTheme: e.colorScheme});
  });
}
```

No reference to the subscription is kept, and there's no `componentWillUnmount` to remove it. This component is instantiated once per row inside `ChatItem`, rendered by a `FlatList`.

**Failure scenario:** every time the chat list mounts/remounts (navigating to Chats, or `FlatList` recycling rows during scroll) a new `Appearance` listener is registered and never released. Over a session with a non-trivial chat list this accumulates many leaked subscriptions, each firing a `setState` on every OS theme change — wasted work at best, "can't perform a state update on an unmounted component" warnings at worst.

---

## Not yet reviewed

`src/screens/ladders/`, `src/screens/tournaments/` (including `admin/`), and `src/redux/slice/clubSlice.ts` / `appSlice.ts` / `src/services/V1/apiSlice.ts` were audited in this pass and came back clean of high-confidence bugs — no findings added for those areas. `src/screens/Chats/Messages/Index2.tsx`, `VoiceBubble.tsx`, `WaveForms.tsx`, and `Chats/Header/Index.tsx` / `Header/Search.tsx` were confirmed to be dead code (not imported anywhere in `src/navigation`), so they weren't reviewed for bugs. `src/screens/notifications/index.tsx` is currently a static stub (hardcoded data, not wired to a live source) rather than a bug in the usual sense.
