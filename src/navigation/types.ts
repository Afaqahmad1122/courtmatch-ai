import {
  getEventsResType,
  GetResourcesRentalsType,
} from '../services/V1/response';
import { DropdownItem } from '../components/DropdownComponent';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ResetAccount } from '../screens/auth/accountChoices';

export type StackNavigatorParamList = {
  Home: undefined;
  Clubs: undefined;
  Login: { verifyEmailToast?: boolean } | undefined;
  Signup: undefined;
  GetStarted: undefined;
  BookDemo: undefined;
  Splash: undefined;
  MyTabs: undefined;
  Billing: undefined;
  Program: undefined;
  AddClub: undefined;
  FindClub: undefined;
  ContactUs: undefined;
  AddMembers: undefined;
  AddNewMemberGuest: { onCreated?: (member: any) => void } | undefined;
  Members: undefined;
  MemberDetail: { member?: any; tab?: 'members' | 'instructors' } | undefined;
  ForgetPass: undefined;
  EditProfile: undefined;
  InstructingSettings: undefined;
  CoachSportsPricing: undefined;
  CoachAvailability: undefined;
  ReserveRental: undefined;
  ReserveInfo: { id: any };
  ReserveInfoLocal: { id: any };
  ClubDetail: { item: any };
  NewPass: { email: string };
  CheckEmail: { email: string };
  ResetChooseMember: { token: string };
  ResetNewPassword: { token: string; account?: ResetAccount };
  ResetSuccess: { account?: ResetAccount };
  NotificationSetting: undefined;
  MyFamily: undefined;
  MyRacquets: { initialTab?: 'overview' | 'strings' | 'grip' | 'service' } | undefined;
  AddRacquet: { racquet?: any } | undefined;
  AddServiceRequest: { racquet: any; racquets?: any[]; request?: any };
  EditFamilyMember: {
    member: any;
    contacts?: { userId: number; name: string }[];
    remainingAdults?: number;
    remainingChildren?: number;
  };
  ReserveRentalDetail: {
    item: GetResourcesRentalsType;
    mitem?: any;
    refetch?: () => void;
  };
  ReservationRefundTracking: {
    reservationId?: number;
    eventId?: number;
    eventName?: string;
    startDateString?: string;
    endDateString?: string;
    includeSeries?: boolean;
  };
  Dates: {
    startDate?: string | null;
    endDate?: string | null;
    onConfirm?: (startDate: string, endDate: string | null) => void;
  };
  ReserveCourt: {
    courtsDropdown: DropdownItem<string>[];
    item?: any;
    isLesson?: boolean;
    bookAsInstructor?: boolean;
    selectedDate?: string | null;
    selectedTime?: string | null;
    selectedEndTime?: string | null;
    selectedCourt?: any;
    refetch?: () => void;
    schedulingId?: number;
    schedulingItem?: any;
    onReserved?: (data: {
      resourceId: number;
      startTime: string;
      endTime: string;
      reservationId?: number;
    }) => void;
    challengeTeams?: { userId: number; user?: any }[][];
    challengeUserInfos?: any[];
    hideLessonTab?: boolean;
    hideCourtPicker?: boolean;
    fromOverlay?: boolean;
    instructorWindows?: { start: string; end: string }[] | null;
  };
  BookLesson: {
    courtsDropdown?: DropdownItem<string>[];
    refetch?: () => void;
  };
  ProgramDetail: { id: number; linkToken?: string; token?: string; openWaiver?: boolean };
  ProgramDetailLocal: { id: number };
  PublicProgram: { token: string };
  PublicProgramEnroll: { token: string };
  LeagueDetail: {
    programItem: getEventsResType['data'][0];
    linkToken?: string;
    token?: string;
  };
  LeagueDetailLocal: { programItem: getEventsResType['data'][0] };
  TournamentDetail: { id: number; name?: string; linkToken?: string; token?: string };
  TournamentDetailLocal: { id: number; name?: string };
  AddMatch: { activeId?: getEventsResType['data'][0] };
  StripeConnection: undefined;
  Credit: undefined;
  AiCoach: undefined;
  AiCoachAnalysis: { id: string };
  AiCoachProgress: { sport?: 'tennis' | 'pickleball' } | undefined;
  Impersonate: undefined;
  AdminSettings: undefined;
  AdminNotificationSettings: undefined;
  InstructorSettings: undefined;
  EditInstructor: { userId?: number; status?: number } | undefined;
  // Admin management
  AddEditLeague: { activeId?: any; onDone?: () => void };
  ManageLeaguePlayers: {
    eventId: number;
    onDone?: () => void;
    capacity?: number;
    eventGenderCode?: string;
    teamSize?: number;
    tournamentType?: string;
    eventType?: 'league' | 'match';
    eventName?: string;
    waiverKind?: 'ladder';
    disableGenderGate?: boolean;
  };
  ManageWaiver: undefined;
  ClubCheckin: undefined;
  ClubWaiver: { id?: string; userId?: string; guests?: string } | undefined;
  ClubCheckinSuccess: { id?: string; userId?: string; guests?: string } | undefined;
  ClubCheckinFailed: { id?: string; userId?: string; guests?: string } | undefined;
  ClubAddGuests: { id?: string; userId?: string } | undefined;
  ClubCheckinFamily: undefined;
  ClubCheckinFamilySuccess:
    | {
        members?: { id: string; firstName: string; profileImage?: string }[];
        guests?: { id: string; firstName: string; lastName?: string }[];
      }
    | undefined;
  ReservationCheckin: { id: any };
  ReservationCheckinSuccess:
    | {
        participants?: { id: string; firstName: string; lastName?: string; profileImage?: string }[];
        summary?: {
          startTimeLabel?: string;
          endTimeLabel?: string;
          price?: number;
          courtName?: string;
          courtRules?: string;
        };
      }
    | undefined;
  AddEditLadder: { activeId?: any; onDone?: () => void };
  AddEditEventWaiver: { initialWaiver?: any; onSave?: (waiver: any) => void } | undefined;
  LadderManageTeams: {
    eventId: number;
    teamSize?: number;
    capacity?: number;
    eventGenderCode?: string;
    onDone?: () => void;
  };
  LadderChallenges: { eventId: number; teamSize?: number; onDone?: () => void };
  LadderDetail: {
    id?: number;
    linkToken?: string;
    token?: string;
    eventId?: number;
    teamSize?: number;
    isAdmin?: boolean;
    onDone?: () => void;
  };
  AddProgram:
    | {
        activeId?: any;
        editOccurrenceId?: number | string;
        parentProgramId?: number;
        parentStartDateString?: string;
        rescheduleAnchorDateString?: string;
        onDone?: () => void | Promise<void>;
      }
    | undefined;
  AddWaiver: undefined;
  TournamentWizard: { activeId?: any; onDone?: () => void };
  TournamentEdit: { eventId: number; tournamentType?: string; onDone?: () => void };
  TournamentManage: {
    eventId?: number;
    id?: number;
    tournamentType?: string;
    initialTab?: string;
    onDone?: () => void;
  };
};

export type ScreenProp = NativeStackNavigationProp<StackNavigatorParamList>;
