# Graph Report - src  (2026-09-24)

## Corpus Check
- 383 files · ~468,383 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2137 nodes · 6731 edges · 114 communities (105 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ffad91a1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 16|Community 16]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]
- [[_COMMUNITY_Community 47|Community 47]]
- [[_COMMUNITY_Community 48|Community 48]]
- [[_COMMUNITY_Community 49|Community 49]]
- [[_COMMUNITY_Community 50|Community 50]]
- [[_COMMUNITY_Community 51|Community 51]]
- [[_COMMUNITY_Community 52|Community 52]]
- [[_COMMUNITY_Community 53|Community 53]]
- [[_COMMUNITY_Community 54|Community 54]]
- [[_COMMUNITY_Community 55|Community 55]]
- [[_COMMUNITY_Community 56|Community 56]]
- [[_COMMUNITY_Community 57|Community 57]]
- [[_COMMUNITY_Community 58|Community 58]]
- [[_COMMUNITY_Community 59|Community 59]]
- [[_COMMUNITY_Community 60|Community 60]]
- [[_COMMUNITY_Community 61|Community 61]]
- [[_COMMUNITY_Community 62|Community 62]]
- [[_COMMUNITY_Community 63|Community 63]]
- [[_COMMUNITY_Community 64|Community 64]]
- [[_COMMUNITY_Community 65|Community 65]]
- [[_COMMUNITY_Community 66|Community 66]]
- [[_COMMUNITY_Community 67|Community 67]]
- [[_COMMUNITY_Community 68|Community 68]]
- [[_COMMUNITY_Community 69|Community 69]]
- [[_COMMUNITY_Community 70|Community 70]]
- [[_COMMUNITY_Community 72|Community 72]]
- [[_COMMUNITY_Community 73|Community 73]]
- [[_COMMUNITY_Community 74|Community 74]]
- [[_COMMUNITY_Community 75|Community 75]]
- [[_COMMUNITY_Community 76|Community 76]]
- [[_COMMUNITY_Community 77|Community 77]]
- [[_COMMUNITY_Community 78|Community 78]]
- [[_COMMUNITY_Community 79|Community 79]]
- [[_COMMUNITY_Community 80|Community 80]]
- [[_COMMUNITY_Community 81|Community 81]]
- [[_COMMUNITY_Community 82|Community 82]]
- [[_COMMUNITY_Community 83|Community 83]]
- [[_COMMUNITY_Community 84|Community 84]]
- [[_COMMUNITY_Community 85|Community 85]]
- [[_COMMUNITY_Community 86|Community 86]]
- [[_COMMUNITY_Community 87|Community 87]]
- [[_COMMUNITY_Community 88|Community 88]]
- [[_COMMUNITY_Community 89|Community 89]]
- [[_COMMUNITY_Community 90|Community 90]]
- [[_COMMUNITY_Community 91|Community 91]]
- [[_COMMUNITY_Community 92|Community 92]]
- [[_COMMUNITY_Community 93|Community 93]]
- [[_COMMUNITY_Community 94|Community 94]]
- [[_COMMUNITY_Community 95|Community 95]]
- [[_COMMUNITY_Community 96|Community 96]]
- [[_COMMUNITY_Community 97|Community 97]]
- [[_COMMUNITY_Community 98|Community 98]]
- [[_COMMUNITY_Community 99|Community 99]]
- [[_COMMUNITY_Community 100|Community 100]]
- [[_COMMUNITY_Community 101|Community 101]]
- [[_COMMUNITY_Community 102|Community 102]]
- [[_COMMUNITY_Community 103|Community 103]]
- [[_COMMUNITY_Community 104|Community 104]]
- [[_COMMUNITY_Community 105|Community 105]]
- [[_COMMUNITY_Community 106|Community 106]]
- [[_COMMUNITY_Community 107|Community 107]]
- [[_COMMUNITY_Community 108|Community 108]]

## God Nodes (most connected - your core abstractions)
1. `normalize()` - 389 edges
2. `Logger()` - 265 edges
3. `myColors` - 216 edges
4. `useGlobalStyles()` - 156 edges
5. `useLanguageStyles()` - 90 edges
6. `ScreenProp` - 41 edges
7. `AppDispatch` - 32 edges
8. `lightTheme` - 30 edges
9. `useFacilityPermission()` - 29 edges
10. `DropdownItem` - 29 edges

## Surprising Connections (you probably didn't know these)
- `ReserveForSheet()` --calls--> `normalize()`  [EXTRACTED]
  sheets/ReserveForSheet.tsx → utils/responsive.tsx
- `EditFamilyMemberSheet()` --calls--> `useLanguageStyles()`  [EXTRACTED]
  sheets/EditFamilyMemberSheet.tsx → constants/golobalStyle.ts
- `LadderManageTeams()` --calls--> `useGlobalStyles()`  [EXTRACTED]
  screens/ladders/admin/LadderManageTeams.tsx → constants/golobalStyle.ts
- `HomeListView()` --calls--> `useGlobalStyles()`  [EXTRACTED]
  screens/home/HomeListView.tsx → constants/golobalStyle.ts
- `LeaguesSection()` --calls--> `useGlobalStyles()`  [EXTRACTED]
  screens/profile/MemberDetail.tsx → constants/golobalStyle.ts

## Communities (114 total, 9 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.03
Nodes (111): styles, Logger(), acceptFromWaitlistAction(), acceptResourceWaitlistAction(), addCreditAction(), addFamilyMemberAction(), addGameAction(), addLadderAction() (+103 more)

### Community 1 - "Community 1"
Cohesion: 0.04
Nodes (65): Props, styles, Props, styles, courtCache, courtPending, Props, styles (+57 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (40): AddProgram(), buildRecurrenceRule(), CLASSIFICATION_OPTIONS, emptyLunchForm, emptySessionForm, flagEnabled(), isEndAfterStart(), ordinalOfDateInMonth() (+32 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (25): demoStyles, cardStyles, Choice, wedgeStyles, {width: SCREEN_W}, styles, Props, styles (+17 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (43): AddEditLeague(), FloatingInput(), floatStyles, NormalizedTeam, RANK_MEDALS, ringStyles, RosterPlayer, StandingRow (+35 more)

### Community 5 - "Community 5"
Cohesion: 0.05
Nodes (35): RentalsData, avatarColors, formatInstructorName(), GuestType, namePart(), SelectedLessonSlot, styles, CoachAvailabilitySlot (+27 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (21): Props, styles, Props, styles, HeaderRight(), HeaderRightProps, styles, PaymentMethodSelector() (+13 more)

### Community 7 - "Community 7"
Cohesion: 0.05
Nodes (33): AddEditLadder(), CHALLENGE_FIELDS, FloatingInput(), floatStyles, NormalizedTeam, PERIOD_OPTIONS, POINTS_FIELDS, RANK_MEDALS (+25 more)

### Community 8 - "Community 8"
Cohesion: 0.06
Nodes (33): INITIAL_NATIVE_SIZE, Props, styles, TRACK_COLOR, CHANNEL_COL_WIDTH, NotifSettingCard(), Props, styles (+25 more)

### Community 9 - "Community 9"
Cohesion: 0.05
Nodes (7): styles, darkTheme, styles, styles, Tab, StackNavigatorParamList, styles

### Community 10 - "Community 10"
Cohesion: 0.05
Nodes (39): RangeCalendar(), ChatsIndex(), NewChat(), CheckinsScreen(), CancelRentalModal(), Props, HeaderTitle(), JoinClubModal() (+31 more)

### Community 11 - "Community 11"
Cohesion: 0.1
Nodes (27): MatchDetailModal(), Props, styles, TeamRow(), FlatMatch, getUserOf(), MatchCard(), Props (+19 more)

### Community 12 - "Community 12"
Cohesion: 0.07
Nodes (20): getSportColors(), getSportId(), getSportLabel(), getSportLevel(), getSportName(), SPORT_COLORS, DetailTab, LeaguesSection() (+12 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (17): createAttachment(), createGroupChat(), createMessage(), deleteMessage(), deleteReact(), endPoll(), getChatMessages(), getEventChatMessages() (+9 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (19): setIsDarkMode(), setIsDevMode(), setLanguage(), setClubCourts(), setReservationRentals(), setChatId(), setChatList(), setChatListUser() (+11 more)

### Community 15 - "Community 15"
Cohesion: 0.07
Nodes (19): ACTIVE_SERVICE_STATUSES, DateFilterField(), fmtDate(), MyRacquets(), OvergripLogEntry, parseFrequencyDays(), PAYMENT_BADGE_STYLES, PAYMENT_STATUS_LABELS (+11 more)

### Community 16 - "Community 16"
Cohesion: 0.14
Nodes (21): ScrollLayoutProps, styles, styles, styles, DAY_NAMES, DayAvailability, makeTierId(), normalizeCoachSports() (+13 more)

### Community 17 - "Community 17"
Cohesion: 0.07
Nodes (30): LadderChallenges(), ManageWaiver(), TournamentEdit(), TournamentWizard(), BookDemoScreen(), ForgetPassScreen(), GetStartedScreen(), LoginScreen() (+22 more)

### Community 18 - "Community 18"
Cohesion: 0.11
Nodes (22): SignaturePayload, BookingCard(), Props, styles, Props, styles, LessonCard(), Props (+14 more)

### Community 19 - "Community 19"
Cohesion: 0.11
Nodes (26): EVENT_TYPES, MAX_SET_OPTIONS, TOURNAMENT_FORMATS, Props, styles, TournamentInfoFields(), TournamentInfoState, BASE_STEPS (+18 more)

### Community 20 - "Community 20"
Cohesion: 0.06
Nodes (30): AmenityType, CalendarColorConfig, ClubWaiverResType, ColorEntry, CustomBlockType, CustomCalendarType, GenderType, GetClubsResType (+22 more)

### Community 21 - "Community 21"
Cohesion: 0.08
Nodes (18): Props, ResolvedAddress, styles, Input(), InputProps, styles, GuardianFields(), GuardianFieldsProps (+10 more)

### Community 22 - "Community 22"
Cohesion: 0.07
Nodes (20): ActiveTab, BookingItem, HomeListHeader, HomeListHeaderProps, HomeListView(), HomeListViewProps, LeagueItem, LessonItem (+12 more)

### Community 23 - "Community 23"
Cohesion: 0.07
Nodes (15): Props, styles, TournamentStepper(), MarkedDatesType, Props, Props, styles, styles (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.07
Nodes (16): Props, styles, HeaderTitleProps, LeaveOccurrenceConfirmModal(), LeaveOccurrenceConfirmModalProps, styles, StatusButtonProps, TopTabProps (+8 more)

### Community 25 - "Community 25"
Cohesion: 0.08
Nodes (10): CheckinCard(), GUEST_AVATAR_COLORS, styles, CheckinMemberCard(), styles, styles, TitleTextType, styles (+2 more)

### Community 26 - "Community 26"
Cohesion: 0.08
Nodes (21): currentDate, isFilterAtom, styles, buildLessonEndTimeFilter(), normalizeLessonWaitlistHistory(), checkinReservationAction(), getAllReservationDataAction(), getAmenitiesAction() (+13 more)

### Community 27 - "Community 27"
Cohesion: 0.08
Nodes (24): AddPlayers(), Props, styles, ClubCard(), Counter(), MembershipCard(), NotifCard(), ProgramCard() (+16 more)

### Community 28 - "Community 28"
Cohesion: 0.16
Nodes (20): getGuestAvatarPalette(), getGuestInitials(), GUEST_AVATAR_COLORS, GuestType, GuestCard(), styles, Props, SIGNATURE_FONTS (+12 more)

### Community 29 - "Community 29"
Cohesion: 0.1
Nodes (19): persistConfig, RootState, store, appSlice, AppState, initialState, AuthState, clubSlice (+11 more)

### Community 30 - "Community 30"
Cohesion: 0.1
Nodes (14): getPollResults(), retractPollVote(), votePollOption(), PollResultsModal(), Props, styles, buildMatchCard(), buildReservationSpots() (+6 more)

### Community 31 - "Community 31"
Cohesion: 0.08
Nodes (19): AddWaiver(), FORMAT_OPTIONS, GUEST_RENEWAL_OPTIONS, RENEWAL_DATE_OPTIONS, RENEWAL_OPTIONS, styles, RULE_OPTIONS, styles (+11 more)

### Community 32 - "Community 32"
Cohesion: 0.18
Nodes (14): setClubInfo(), setClubs(), setImpersonate(), setUserClubs(), setUserMemberships(), styles, days, styles (+6 more)

### Community 33 - "Community 33"
Cohesion: 0.11
Nodes (12): Props, styles, EliminationBracket(), Pos, Props, styles, styles, Props (+4 more)

### Community 34 - "Community 34"
Cohesion: 0.09
Nodes (15): Props, styles, Props, styles, Props, styles, Props, styles (+7 more)

### Community 35 - "Community 35"
Cohesion: 0.13
Nodes (16): getCurrentWinner(), Props, ScoreModal(), SetRow, styles, TbErr, TbRow, TeamCard() (+8 more)

### Community 36 - "Community 36"
Cohesion: 0.2
Nodes (20): ACTIVE_CHALLENGE_STATUSES, evaluateLadderChallengeRules(), getAllChallengeLikeItems(), getChallengeTeams(), getDate(), getRank(), getRankForUsers(), getRows() (+12 more)

### Community 37 - "Community 37"
Cohesion: 0.13
Nodes (16): TimesItemType, styles, viewSize, addInstructorProfileImageToData(), addProfileImageToData(), AVAILABILITY_DAYS, generateTimeSlots(), getDayOfWeek() (+8 more)

### Community 38 - "Community 38"
Cohesion: 0.11
Nodes (13): createMessageComment(), deleteMessageComment(), deleteMessageCommentReaction(), getMessageComments(), reactMessageComment(), updateMessageComment(), EMOJIES, groupReactions() (+5 more)

### Community 39 - "Community 39"
Cohesion: 0.14
Nodes (15): buildAllPairs(), GENDER_COLORS, GenderConfig, getUnbalancedPlayers(), PairEntry, CalcuttaPairingsModal(), Mode, PairingMode (+7 more)

### Community 40 - "Community 40"
Cohesion: 0.23
Nodes (15): setSports(), setSportsLevel(), setIsLogin(), setToken(), setUserInfo(), rnBiometrics, validatePassword(), checkEmailAction() (+7 more)

### Community 41 - "Community 41"
Cohesion: 0.12
Nodes (16): IssueChallengeModal(), LadderChallengesPanelProps, mStyles, MY_CHALLENGE_STATUSES, STATUS_STYLES, styles, titleCase(), createLadderChallengeAction() (+8 more)

### Community 42 - "Community 42"
Cohesion: 0.12
Nodes (10): blockFriendApi(), createChat(), deleteChat(), getAllUserChats(), muteChat(), unblockFriendApi(), unmuteChat(), styles (+2 more)

### Community 43 - "Community 43"
Cohesion: 0.11
Nodes (10): BulkScheduleModal(), DAY_LABELS, DAY_NAMES, Props, styles, TimeSlot, Props, styles (+2 more)

### Community 44 - "Community 44"
Cohesion: 0.18
Nodes (17): DEFAULT_PROGRAM_COLORS, DEFAULT_SECTION_COLORS, blockCategoryColor(), BookingCalendarEvent, CalendarColorItemKind, DEFAULT_SECTION_ORDER, findCustomTypeOverride(), getProgramColor() (+9 more)

### Community 45 - "Community 45"
Cohesion: 0.12
Nodes (9): CreateOption, Props, styles, TIMING, Props, styles, styles, ProgramsLoadMode (+1 more)

### Community 46 - "Community 46"
Cohesion: 0.12
Nodes (12): setLogOut(), API, callerSignal, controller, instance, key, logHandler(), pendingRequests (+4 more)

### Community 47 - "Community 47"
Cohesion: 0.12
Nodes (17): BookingCalendar(), isEarlySignupWindowOpen(), LeagueCard(), BookLesson(), HomeScreen(), ReserveCourt(), ReserveRental(), ReserveRentalDetail() (+9 more)

### Community 48 - "Community 48"
Cohesion: 0.13
Nodes (13): buildMapHtml(), buildMapSrc(), CLUB_SUBJECTS, ContactForm, ContactUs(), COURTMATCH_CONTACT, SOCIAL_ICONS, styles (+5 more)

### Community 49 - "Community 49"
Cohesion: 0.2
Nodes (13): WaitlistNotifier(), emitWaitlistRemoved(), Listener, listeners, getEventWaitlistCached(), getWaitlistEventEndDate(), getWaitlistEventId(), getWaitlistEventName() (+5 more)

### Community 50 - "Community 50"
Cohesion: 0.12
Nodes (16): AddReservationCourtReqType, ClubWaiverUpsertDto, CoachPriceTier, CoachSportUpsert, CreateBulkSchedulingReqType, CreateLessonWaitlistReqType, DayScheduleDto, GuestWaiverSignDto (+8 more)

### Community 51 - "Community 51"
Cohesion: 0.13
Nodes (3): AppleStyleSwipeableRow, styles, trans

### Community 52 - "Community 52"
Cohesion: 0.13
Nodes (13): AddingSection, CalendarColorsModal(), COLOR_PALETTE, CustomTypeCategory, EVENT_TYPE_OPTIONS, EXTENDED_COLOR_PALETTE, GRADIENT_COLORS, HUE_THUMB_SIZE (+5 more)

### Community 53 - "Community 53"
Cohesion: 0.14
Nodes (10): BottomSheetModalLayoutProps, styles, Props, ShareMatchesModal(), sportColors, styles, Props, ShareReservationsModal() (+2 more)

### Community 54 - "Community 54"
Cohesion: 0.21
Nodes (11): getDisplayName(), getRentalStatusColors(), Props, RentalCard(), RentalStatus, styles, checkUserHasAccessToClub(), ClubEntry (+3 more)

### Community 55 - "Community 55"
Cohesion: 0.14
Nodes (10): DateField(), Props, styles, YEAR_ROW_HEIGHT, AddNewMemberGuest(), LabeledFieldProps, PlainFieldProps, SportOption (+2 more)

### Community 56 - "Community 56"
Cohesion: 0.14
Nodes (7): CELL_HEIGHT, ColorsType, Props, SCHEDULING_COLORS, styles, reservationStatus, StatusType

### Community 57 - "Community 57"
Cohesion: 0.15
Nodes (8): ManageWaitlistModal(), Props, styles, WaitlistRow, ToastCard(), toastConfig, ToastVariant, VARIANT_CONFIG

### Community 58 - "Community 58"
Cohesion: 0.14
Nodes (8): Props, styles, Props, styles, componentStyles, styles, Prop, styles

### Community 59 - "Community 59"
Cohesion: 0.14
Nodes (7): CreatePollModal(), Props, styles, Props, styles, Props, styles

### Community 60 - "Community 60"
Cohesion: 0.19
Nodes (11): BusinessType, CONNECT_TYPES, ConnectType, COUNTRIES, Country, StripeConnection(), styles, createAccountLinkForCurrentUser() (+3 more)

### Community 61 - "Community 61"
Cohesion: 0.15
Nodes (8): DropdownProps, styles, Props, styles, AddFamilyMemberSheet(), familyRoles, styles, timeOptions

### Community 62 - "Community 62"
Cohesion: 0.21
Nodes (11): styles, Toggle(), ToggleProps, ClubAddGuests(), emptyGuest(), generateUUID(), getGuestFieldErrors(), getGuestValidationError() (+3 more)

### Community 63 - "Community 63"
Cohesion: 0.17
Nodes (7): Props, styles, CheckboxProps, styles, strokesToSignatureBase64(), styles, toBase64()

### Community 64 - "Community 64"
Cohesion: 0.17
Nodes (4): RowType, LeagueEventCard(), styles, createArrayWithPlaceholders()

### Community 65 - "Community 65"
Cohesion: 0.18
Nodes (8): AvailableSlot, GatedTimeSportSection(), parseDurationToMinutes(), Props, styles, Props, styles, matchTypes

### Community 66 - "Community 66"
Cohesion: 0.21
Nodes (9): decodeEntities(), HtmlNode, htmlStyles, HtmlText(), parseAttrs(), parseHtml(), Props, renderBlocks() (+1 more)

### Community 67 - "Community 67"
Cohesion: 0.2
Nodes (9): buildPointsTable(), buildSlotAggregate(), CalcuttaStandings(), ParentPoints, Props, RULES, SlotAggregate, SlotMatch (+1 more)

### Community 68 - "Community 68"
Cohesion: 0.21
Nodes (7): Avatar(), Props, Stat, styles, BronzeMedal(), GoldMedal(), SilverMedal()

### Community 69 - "Community 69"
Cohesion: 0.18
Nodes (6): Avatar(), hasSubmittedScore(), isCompleted(), Props, Stat, styles

### Community 70 - "Community 70"
Cohesion: 0.21
Nodes (8): ClaimPaymentBody, LessonWaitlistClaimPaymentModal(), Props, styles, LessonWaitlistNotifier(), RentalWaitlistNotifier(), getUserSocket(), getWaitlistClaimDeadline()

### Community 72 - "Community 72"
Cohesion: 0.2
Nodes (7): allSportsData, courtsDropDown, Rentalssvg, SPORT_CALENDAR_ICONS, sportColors, SportsDataType, styles

### Community 73 - "Community 73"
Cohesion: 0.29
Nodes (8): getPlayerNames(), getUserInfo(), parentNameFromSubName(), PlayerRow(), Props, styles, TournamentMatchCard(), resolveWinner()

### Community 74 - "Community 74"
Cohesion: 0.24
Nodes (6): Props, SportPlaceholder(), styles, getSportPlaceholder(), SPORT_PLACEHOLDERS, SportPlaceholderConfig

### Community 75 - "Community 75"
Cohesion: 0.2
Nodes (6): SetDetailParams, CalendarGuideBarProps, styles, currentDate, HomeCalendarViewProps, styles

### Community 76 - "Community 76"
Cohesion: 0.29
Nodes (7): formatCountdown(), formatDateRange(), formatEventDate(), Props, styles, toDeadlineMs(), WaitlistClaimBanner()

### Community 77 - "Community 77"
Cohesion: 0.22
Nodes (8): Player, Props, SetRow, styles, SubmitScoreModal(), addGameScoreToEventAction(), getTournamentGamesAction(), submitGameScoreAction()

### Community 78 - "Community 78"
Cohesion: 0.28
Nodes (6): challengeToMatch(), LadderChallengesPanel(), LadderDetail(), ROW_BG, styles, Tab

### Community 79 - "Community 79"
Cohesion: 0.25
Nodes (5): Props, ResDetailBottomSheet(), reservationFacilityId(), styles, extractInstructorRows()

### Community 80 - "Community 80"
Cohesion: 0.29
Nodes (6): AddMatch(), styles, TimeSlot, isReservationOnlySport(), RESERVATION_ONLY_SPORT_IDS, addEventAction()

### Community 81 - "Community 81"
Cohesion: 0.29
Nodes (7): buildDateButtons(), Props, ScheduleModal(), styles, TimesItem, generateCourtTime(), generateCourtTime2()

### Community 82 - "Community 82"
Cohesion: 0.25
Nodes (7): MatchesScreen(), MatchSkeleton(), styles, addOrSubtractDays(), addUserInfoToData(), addUserProfileImageToData(), Log

### Community 83 - "Community 83"
Cohesion: 0.32
Nodes (7): formatTimeLeft(), ReserveRentalCard(), ReserveRentalCardProps, styles, toDeadlineMs(), useCountdown(), ReserveRentalData

### Community 85 - "Community 85"
Cohesion: 0.25
Nodes (5): Props, SavedCardPaymentModal(), styles, SpinnerProps, styles

### Community 86 - "Community 86"
Cohesion: 0.29
Nodes (6): ALL_SLOTS, formatLabel(), Props, styles, TimeField(), TimeOption

### Community 87 - "Community 87"
Cohesion: 0.39
Nodes (6): styles, claimResourceWaitlistAction(), declineResourceWaitlistAction(), getMyResourceWaitlistAction(), leaveResourceWaitlistAction(), rejoinResourceWaitlistAction()

### Community 88 - "Community 88"
Cohesion: 0.29
Nodes (4): Props, ResDetailRentalBottomSheet(), styles, RentalsType

### Community 89 - "Community 89"
Cohesion: 0.29
Nodes (5): BG, FORMAT_GLYPHS, GlyphKind, styles, TournamentFormatIcon()

### Community 90 - "Community 90"
Cohesion: 0.47
Nodes (5): calculateOccurrenceDiscount(), calculateProgramDiscount(), DiscountableOccurrence, getOccurrenceEarlyBirdDiscountPercent(), ProgramDiscount

### Community 92 - "Community 92"
Cohesion: 0.4
Nodes (5): AVATAR_COLORS, getAvatarColor(), Props, ReserveForPicker(), styles

### Community 93 - "Community 93"
Cohesion: 0.47
Nodes (5): ALL_ROLES, cap(), EditFamilyMember(), pronounFor(), styles

### Community 94 - "Community 94"
Cohesion: 0.47
Nodes (5): formatCountdown(), LessonWaitlistClaimBanner(), Props, styles, toDeadlineMs()

### Community 95 - "Community 95"
Cohesion: 0.33
Nodes (4): scanOverlayColor, scanResultColor, styles, {width, height}

### Community 96 - "Community 96"
Cohesion: 0.33
Nodes (4): Check(), Props, SIZE, styles

### Community 97 - "Community 97"
Cohesion: 0.4
Nodes (4): CoachSportEntry, InstructorCoach, getInstructorRankingAction(), updateInstructorRankingAction()

### Community 98 - "Community 98"
Cohesion: 0.4
Nodes (4): AddRacquet(), overgripFrequencyOptions, restringFrequencyOptions, styles

### Community 100 - "Community 100"
Cohesion: 0.4
Nodes (3): PostItemType, Props, RootStackParamList

### Community 101 - "Community 101"
Cohesion: 0.4
Nodes (3): FabBtnProps, styles, TIMING

### Community 104 - "Community 104"
Cohesion: 0.5
Nodes (3): Props, styles, WaitlistExpiredBanner()

## Knowledge Gaps
- **670 isolated node(s):** `styles`, `styles`, `styles`, `styles`, `SHORT_DAY_NAMES` (+665 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `normalize()` connect `Community 10` to `Community 0`, `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 8`, `Community 9`, `Community 11`, `Community 12`, `Community 13`, `Community 14`, `Community 15`, `Community 16`, `Community 17`, `Community 18`, `Community 19`, `Community 21`, `Community 22`, `Community 23`, `Community 24`, `Community 25`, `Community 26`, `Community 27`, `Community 28`, `Community 30`, `Community 31`, `Community 32`, `Community 33`, `Community 34`, `Community 35`, `Community 37`, `Community 38`, `Community 39`, `Community 40`, `Community 41`, `Community 43`, `Community 45`, `Community 47`, `Community 48`, `Community 49`, `Community 52`, `Community 53`, `Community 54`, `Community 55`, `Community 56`, `Community 57`, `Community 58`, `Community 59`, `Community 60`, `Community 61`, `Community 62`, `Community 63`, `Community 64`, `Community 65`, `Community 66`, `Community 67`, `Community 68`, `Community 69`, `Community 70`, `Community 72`, `Community 73`, `Community 75`, `Community 76`, `Community 77`, `Community 78`, `Community 79`, `Community 80`, `Community 81`, `Community 82`, `Community 83`, `Community 85`, `Community 86`, `Community 87`, `Community 88`, `Community 89`, `Community 92`, `Community 93`, `Community 94`, `Community 96`, `Community 98`, `Community 101`, `Community 102`, `Community 104`?**
  _High betweenness centrality (0.199) - this node is a cross-community bridge._
- **Why does `myColors` connect `Community 6` to `Community 0`, `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 7`, `Community 8`, `Community 9`, `Community 11`, `Community 12`, `Community 13`, `Community 14`, `Community 15`, `Community 16`, `Community 17`, `Community 18`, `Community 19`, `Community 21`, `Community 22`, `Community 23`, `Community 24`, `Community 25`, `Community 26`, `Community 27`, `Community 28`, `Community 30`, `Community 31`, `Community 32`, `Community 33`, `Community 34`, `Community 35`, `Community 37`, `Community 38`, `Community 39`, `Community 40`, `Community 41`, `Community 42`, `Community 43`, `Community 45`, `Community 48`, `Community 51`, `Community 52`, `Community 53`, `Community 54`, `Community 55`, `Community 56`, `Community 57`, `Community 58`, `Community 59`, `Community 60`, `Community 61`, `Community 62`, `Community 63`, `Community 64`, `Community 65`, `Community 66`, `Community 68`, `Community 69`, `Community 70`, `Community 71`, `Community 72`, `Community 75`, `Community 76`, `Community 77`, `Community 78`, `Community 79`, `Community 80`, `Community 81`, `Community 82`, `Community 83`, `Community 84`, `Community 85`, `Community 86`, `Community 87`, `Community 88`, `Community 92`, `Community 93`, `Community 94`, `Community 95`, `Community 96`, `Community 98`, `Community 101`, `Community 102`, `Community 104`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Why does `useGlobalStyles()` connect `Community 17` to `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 8`, `Community 9`, `Community 10`, `Community 12`, `Community 14`, `Community 15`, `Community 16`, `Community 18`, `Community 19`, `Community 21`, `Community 22`, `Community 26`, `Community 27`, `Community 28`, `Community 31`, `Community 32`, `Community 34`, `Community 37`, `Community 40`, `Community 45`, `Community 47`, `Community 48`, `Community 54`, `Community 55`, `Community 58`, `Community 60`, `Community 72`, `Community 78`, `Community 80`, `Community 82`, `Community 87`, `Community 93`, `Community 98`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `styles`, `styles`, `styles` to the rest of the system?**
  _670 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.03 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.04 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._