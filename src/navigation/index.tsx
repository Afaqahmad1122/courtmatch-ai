import font from '../constants/font.style';
import { useColorScheme } from 'nativewind';
import { normalize } from '../utils/responsive';
import { useFacilityPermission } from '../utils/useFacilityPermission';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../redux/hooks';
import {
  Linking,
  Platform,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { StackNavigatorParamList } from './types';
import { darkTheme, lightTheme } from '../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import {
  ActiveLeagueSvg,
  ActiveNotificatonSvg,
  CheckinsSvg,
  HomeSvg,
  LeagueSvg,
  NotificationsSvg,
  ProfileSvg,
  ProgramsSvg,
} from '../assets/icons';

import HomeScreen from '../screens/home';
import SplashScreen from '../screens/splash';
import Clubs from '../screens/profile/Clubs';
import ProfileScreen from '../screens/profile';
import LoginScreen from '../screens/auth/Login';
import Billing from '../screens/profile/Billing';
import ProgramsScreen from '../screens/programs';
import AddClub from '../screens/profile/AddClub';
import SignupScreen from '../screens/auth/Signup';
import GetStartedScreen from '../screens/auth/GetStarted';
import BookDemoScreen from '../screens/auth/BookDemo';
import NewPassScreen from '../screens/auth/NewPass';
import CheckEmailScreen from '../screens/auth/CheckEmail';
import ResetChooseMemberScreen from '../screens/auth/ResetChooseMember';
import ResetNewPasswordScreen from '../screens/auth/ResetNewPassword';
import ResetSuccessScreen from '../screens/auth/ResetSuccess';
import ContactUs from '../screens/profile/ContactUs';
import FindClubScreen from '../screens/club/FindClub';
import AddMembers from '../screens/profile/AddMembers';
import AddNewMemberGuest from '../screens/profile/AddNewMemberGuest';
import Members from '../screens/profile/Members';
import MemberDetail from '../screens/profile/MemberDetail';
import ClubDetail from '../screens/profile/ClubDetail';
import ReserveCourt from '../screens/home/ReserveCourt';
import BookLesson from '../screens/home/BookLesson';
import EditProfile from '../screens/profile/EditProfile';
import InstructingSettings from '../screens/profile/instructing/InstructingSettings';
import CoachSportsPricing from '../screens/profile/instructing/CoachSportsPricing';
import CoachAvailability from '../screens/profile/instructing/CoachAvailability';
import ForgetPassScreen from '../screens/auth/ForgetPass';
import ReserveRental from '../screens/home/ReserveRental';
import NotificationsScreen from '../screens/notifications';
import ProgramDetail from '../screens/programs/ProgramDetail';
import PublicProgram from '../screens/programs/PublicProgram';
import PublicProgramEnroll from '../screens/programs/PublicProgramEnroll';
import ReserveRentalDetail from '../screens/home/ReserveRentalDetail';
import ReservationRefundTracking from '../screens/home/admin/ReservationRefundTracking';
import DatesScreen from '../screens/home/DatesScreen';
import NotificationSetting from '../screens/profile/NotificationSetting';
import MyFamily from '../screens/profile/MyFamily';
import MyRacquets from '../screens/profile/MyRacquets';
import AddRacquet from '../screens/profile/AddRacquet';
import AddServiceRequest from '../screens/profile/AddServiceRequest';
import EditFamilyMember from '../screens/profile/EditFamilyMember';
import ReserveInfo from '../screens/home/ReserveInfo';
import LeaguesScreen from '../screens/leagues';
import LeagueDetail from '../screens/leagues/LeagueDetail';
import TournamentDetail from '../screens/tournaments/TournamentDetail';
import MessageIndex from '../screens/Chats/Messages/Index';
import AddGame from '../screens/leagues/AddGame';
import { getInitialNotification, getMessaging, onMessage, onNotificationOpenedApp } from '@react-native-firebase/messaging';
import notifee, {
  AndroidImportance,
  EventType,
  type Event,
} from '@notifee/react-native';
import Checkin from '../screens/home/Checkin';
import ClubCheckin from '../screens/home/ClubCheckin';
import ClubCheckinSuccess from '../screens/home/ClubCheckinSuccess';
import ClubCheckinFailed from '../screens/home/ClubCheckinFailed';
import ClubAddGuests from '../screens/home/ClubAddGuests';
import ClubCheckinFamily from '../screens/home/ClubCheckinFamily';
import ClubCheckinFamilySuccess from '../screens/home/ClubCheckinFamilySuccess';
import ReservationCheckin from '../screens/home/ReservationCheckin';
import ReservationCheckinSuccess from '../screens/home/ReservationCheckinSuccess';
import ClubWaiver from '../screens/home/ClubWaiver';
import ScannerScreen from '../screens/home/ScannerScreen';
import CheckinsScreen from '../screens/checkins';
import { useEffect, useRef, useState } from 'react';
import { getUserSocket } from '../services/socket';
import { useFamilyRequestAlerts } from '../hooks/useFamilyRequestAlerts';
import { setPendingCommentDeepLink } from '../services/pendingCommentDeepLink';
import {
  setChatMessages,
  setIsConnected,
  setTransport,
} from '../redux/actions/generalActions';
import { store } from '../redux/store';
import { switchClubFromNotification } from '../utils/notificationClub';
import { getWaiverRequiredDeepLink } from '../utils/notificationWaiver';
import moment from 'moment';
import ChatsIndex from '../screens/Chats/Index';
import ChatsIcon from '../assets/icons/svg/ChatsIcon';
import generateUUID from '../utils/UUID';
import NewChat from '../screens/Chats/NewChat';
import MenuLeagueBold from '../assets/icons/svg/MenuLeagueBold';
import MenuLeague from '../assets/icons/svg/MenuLeague';
import MenuChatBold from '../assets/icons/svg/MenuChatBold';
import MenuChat from '../assets/icons/svg/MenuChat';
import MenuCheckinBold from '../assets/icons/svg/MenuCheckinBold';
import MenuCheckin from '../assets/icons/svg/MenuCheckin';
import MenuProgramBold from '../assets/icons/svg/MenuProgramBold';
import MenuProgram from '../assets/icons/svg/MenuProgram';
import MenuHomeBold from '../assets/icons/svg/MenuHomeBold';
import MenuHome from '../assets/icons/svg/MenuHome';
import GuestPass from '../screens/profile/GuestPass';
import Membership from '../screens/profile/Membership';
import StripeConnection from '../screens/profile/StripeConnection';
import CreditScreen from '../screens/profile/Credit';
import AiCoachHome from '../screens/aiCoach/AiCoachHome';
import AiCoachAnalysisScreen from '../screens/aiCoach/AiCoachAnalysis';
import AiCoachProgressScreen from '../screens/aiCoach/AiCoachProgress';
import Impersonate from '../screens/profile/Impersonate';
import MatchesIcon from '../assets/icons/svg/MatchesIcon';
import MatchesFillIcon from '../assets/icons/svg/MatchesFillIcon';
import MatchesScreen from '../screens/matches';
import AddMatch from '../screens/matches/AddMatch';
import AddEditLeague from '../screens/leagues/admin/AddEditLeague';
import ManageLeaguePlayers from '../screens/leagues/admin/ManageLeaguePlayers';
import AddEditLadder from '../screens/ladders/admin/AddEditLadder';
import LadderManageTeams from '../screens/ladders/admin/LadderManageTeams';
import LadderChallenges from '../screens/ladders/admin/LadderChallenges';
import LadderDetail from '../screens/ladders/LadderDetail';
import AddProgram from '../screens/programs/admin/AddProgram';
import AddWaiver from '../screens/programs/admin/AddWaiver';
import TournamentWizard from '../screens/tournaments/admin/TournamentWizard';
import TournamentEdit from '../screens/tournaments/admin/TournamentEdit';
import TournamentManage from '../screens/tournaments/admin/TournamentManage';
import ManageWaiver from '../screens/checkins/admin/ManageWaiver';
import AddEditEventWaiver from '../screens/waivers/AddEditEventWaiver';
import AdminSettings from '../screens/admin/settings/AdminSettings';
import AdminNotificationSettings from '../screens/admin/settings/AdminNotificationSettings';
import InstructorSettings from '../screens/admin/settings/InstructorSettings';
import EditInstructor from '../screens/admin/settings/EditInstructor';

const Tab = createBottomTabNavigator();

function MyTabsStackScreens() {
  const colors = lightTheme.colors;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const { userClubs, userInfo } = useAppSelector(state => state.userReducer);
  const { clubInfo } = useAppSelector(state => state.clubReducer);
  const clubEntry = userClubs?.find(x => x.facilityId == clubInfo?.id);
  const isAdmin = !!(clubEntry?.admin && [4, 8].includes(clubEntry?.roleId));
  const { canManageCheckin } = useFacilityPermission();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: colors.text,
        tabBarActiveTintColor: colors.primary,
        tabBarStyle: {
          paddingTop: 10,
          height: insets.bottom + 72,
          paddingBottom: insets.bottom + 10,
          backgroundColor: colors.background,
          shadowOffset: {
            width: 0,
            height: 12,
          },
          elevation: 24,
          shadowRadius: 15,
          borderTopWidth: 0,
          shadowOpacity: 0.3,
          borderColor: colors.background,
        },
      }}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <Text
              style={{
                fontFamily: focused ? font[500] : font[400],
                color: focused ? colors.primary : colors.text,
                fontSize: normalize(12),
              }}>
              {isAdmin ? t('home') : t('activities')}
            </Text>
          ),
          tabBarIcon: ({ focused }) =>
            focused ? <MenuHomeBold /> : <MenuHome />,
        }}
      />
      <Tab.Screen
        name="Matches"
        component={MatchesScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <Text
              style={{
                fontFamily: focused ? font[500] : font[400],
                color: focused ? colors.primary : colors.text,
                fontSize: normalize(12),
              }}>
              {t('matches')}
            </Text>
          ),
          tabBarIcon: ({ focused }) =>
            focused ? <MatchesFillIcon /> : <MatchesIcon />,
        }}
      />
      <Tab.Screen
        name="Programs"
        component={ProgramsScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <Text
              style={{
                fontFamily: focused ? font[500] : font[400],
                color: focused ? colors.primary : colors.text,
                fontSize: normalize(12),
              }}>
              {t('programs')}
            </Text>
          ),
          tabBarIcon: ({ focused }) =>
            focused ? <MenuProgramBold /> : <MenuProgram />,
        }}
      />
      {isAdmin && canManageCheckin ? (
        <Tab.Screen
          name="Check-ins"
          component={CheckinsScreen}
          options={{
            tabBarLabel: ({ focused }) => (
              <Text
                style={{
                  fontFamily: focused ? font[500] : font[400],
                  color: focused ? colors.primary : colors.text,
                  fontSize: normalize(12),
                }}>
                {t('checkins')}
              </Text>
            ),
            tabBarIcon: ({ focused }) =>
              focused ? <MenuCheckinBold /> : <MenuCheckin />,
          }}
        />
      ) : null}
      <Tab.Screen
        name="Leagues"
        component={LeaguesScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <Text
              style={{
                fontFamily: focused ? font[500] : font[400],
                color: focused ? colors.primary : colors.text,
                fontSize: normalize(12),
              }}>
              {t('leagues')}
            </Text>
          ),
          tabBarIcon: ({ focused }) =>
            focused ? <MenuLeagueBold /> : <MenuLeague />,
        }}
      />
      {!isAdmin ? (
        <Tab.Screen
          name="Chats"
          component={ChatsIndex}
          options={{
            tabBarLabel: ({ focused }) => (
              <Text
                style={{
                  fontFamily: focused ? font[500] : font[400],
                  color: focused ? colors.primary : colors.text,
                  fontSize: normalize(12),
                }}>
                {t('chats')}
              </Text>
            ),
            tabBarIcon: ({ focused }) =>
              focused ? <MenuChatBold /> : <MenuChat />,
          }}
        />
      ) : null}
      {/*  <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: ({focused}) => (
            <Text
              style={{
                fontFamily: focused ? font[500] : font[400],
                color: focused ? colors.primary : colors.text,
                fontSize: normalize(10),
              }}>
              {t('profile')}
            </Text>
          ),
          tabBarIcon: ({focused}) => (
            <ProfileSvg
              width={focused ? 24 : 24}
              height={focused ? 24 : 24}
              fill={focused ? colors.primary : colors.background}
              stroke={focused ? colors.background : colors.text}
            />
          ),
        }}
      /> */}
    </Tab.Navigator>
  );
}

function AuthStackScreens() {
  const authStack = createStackNavigator<StackNavigatorParamList>();
  return (
    <authStack.Navigator screenOptions={{ headerShown: false }}>
      <authStack.Screen name="Login" component={LoginScreen} />
      <authStack.Screen name="GetStarted" component={GetStartedScreen} />
      <authStack.Screen name="BookDemo" component={BookDemoScreen} />
      <authStack.Screen name="Signup" component={SignupScreen} />
      <authStack.Screen name="NewPass" component={NewPassScreen} />
      <authStack.Screen name="ForgetPass" component={ForgetPassScreen} />
      <authStack.Screen name="CheckEmail" component={CheckEmailScreen} />
      <authStack.Screen name="ResetChooseMember" component={ResetChooseMemberScreen} />
      <authStack.Screen name="ResetNewPassword" component={ResetNewPasswordScreen} />
      <authStack.Screen name="ResetSuccess" component={ResetSuccessScreen} />
      <authStack.Screen name="PublicProgram" component={PublicProgram} />
      <authStack.Screen name="PublicProgramEnroll" component={PublicProgramEnroll} />
    </authStack.Navigator>
  );
}

function MainStack() {
  const { clubInfo } = useAppSelector(state => state.clubReducer);

  const Stack = createStackNavigator<StackNavigatorParamList>();

  return (
    <Stack.Navigator
      initialRouteName={clubInfo ? 'MyTabs' : 'FindClub'}
      screenOptions={{ headerShown: false }}>
      <Stack.Group>
        <Stack.Screen name="FindClub" component={FindClubScreen} />
        <Stack.Screen name="ProfileScreen" component={ProfileScreen} />
        <Stack.Screen name="GuestPass" component={GuestPass} />
        <Stack.Screen name="Membership" component={Membership} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="MyTabs" component={MyTabsStackScreens} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="Chats" component={ChatsIndex} />
        <Stack.Screen name="Checkin" component={Checkin} />
        <Stack.Screen name="ClubCheckin" component={ClubCheckin} />
        <Stack.Screen name="ClubWaiver" component={ClubWaiver} />
        <Stack.Screen name="ClubCheckinSuccess" component={ClubCheckinSuccess} />
        <Stack.Screen name="ClubCheckinFailed" component={ClubCheckinFailed} />
        <Stack.Screen name="ClubAddGuests" component={ClubAddGuests} />
        <Stack.Screen name="ClubCheckinFamily" component={ClubCheckinFamily} />
        <Stack.Screen name="ClubCheckinFamilySuccess" component={ClubCheckinFamilySuccess} />
        <Stack.Screen name="ReservationCheckin" component={ReservationCheckin} />
        <Stack.Screen name="ReservationCheckinSuccess" component={ReservationCheckinSuccess} />
        <Stack.Screen name="ScannerScreen" component={ScannerScreen} />
        <Stack.Screen name="ReserveInfo" component={ReserveInfo} />
        <Stack.Screen name="ReserveInfoLocal" component={ReserveInfo} />
        <Stack.Screen name="ReserveCourt" component={ReserveCourt} />
        <Stack.Screen name="BookLesson" component={BookLesson} />
        <Stack.Screen name="ReserveRental" component={ReserveRental} />
        <Stack.Screen
          name="ReserveRentalDetail"
          component={ReserveRentalDetail}
        />
        <Stack.Screen
          name="ReservationRefundTracking"
          component={ReservationRefundTracking}
        />
        <Stack.Screen name="Dates" component={DatesScreen} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="ProgramDetail" component={ProgramDetail} />
        <Stack.Screen name="ProgramDetailLocal" component={ProgramDetail} />
        <Stack.Screen name="PublicProgram" component={PublicProgram} />
        <Stack.Screen name="PublicProgramEnroll" component={PublicProgramEnroll} />
        <Stack.Screen name="LeagueDetail" component={LeagueDetail} />
        <Stack.Screen name="LeagueDetailLocal" component={LeagueDetail} />
        <Stack.Screen name="TournamentDetail" component={TournamentDetail} />
        <Stack.Screen name="TournamentDetailLocal" component={TournamentDetail} />
        <Stack.Screen name="AddGame" component={AddGame} />
        <Stack.Screen name="AddMatch" component={AddMatch} />
        <Stack.Screen name="AddEditLeague" component={AddEditLeague} />
        <Stack.Screen
          name="ManageLeaguePlayers"
          component={ManageLeaguePlayers}
        />
        <Stack.Screen name="ManageWaiver" component={ManageWaiver} />
        <Stack.Screen name="AddEditEventWaiver" component={AddEditEventWaiver} />
        <Stack.Screen name="AdminSettings" component={AdminSettings} />
        <Stack.Screen
          name="AdminNotificationSettings"
          component={AdminNotificationSettings}
        />
        <Stack.Screen name="InstructorSettings" component={InstructorSettings} />
        <Stack.Screen name="EditInstructor" component={EditInstructor} />
        <Stack.Screen name="AddEditLadder" component={AddEditLadder} />
        <Stack.Screen name="LadderManageTeams" component={LadderManageTeams} />
        <Stack.Screen name="LadderChallenges" component={LadderChallenges} />
        <Stack.Screen name="LadderDetail" component={LadderDetail} />
        <Stack.Screen name="AddProgram" component={AddProgram} />
        <Stack.Screen name="AddWaiver" component={AddWaiver} />
        <Stack.Screen name="TournamentWizard" component={TournamentWizard} />
        <Stack.Screen name="TournamentEdit" component={TournamentEdit} />
        <Stack.Screen name="TournamentManage" component={TournamentManage} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="NewChat" component={NewChat} />
        <Stack.Screen name="MessageIndex" component={MessageIndex} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="Clubs" component={Clubs} />
        <Stack.Screen name="Billing" component={Billing} />
        <Stack.Screen name="AddClub" component={AddClub} />
        <Stack.Screen name="ContactUs" component={ContactUs} />
        <Stack.Screen name="AddMembers" component={AddMembers} />
        <Stack.Screen name="AddNewMemberGuest" component={AddNewMemberGuest} />
        <Stack.Screen name="Members" component={Members} />
        <Stack.Screen name="MemberDetail" component={MemberDetail} />
        <Stack.Screen name="ClubDetail" component={ClubDetail} />
        <Stack.Screen name="EditProfile" component={EditProfile} />
        <Stack.Screen
          name="InstructingSettings"
          component={InstructingSettings}
        />
        <Stack.Screen
          name="CoachSportsPricing"
          component={CoachSportsPricing}
        />
        <Stack.Screen name="CoachAvailability" component={CoachAvailability} />
        <Stack.Screen
          name="NotificationSetting"
          component={NotificationSetting}
        />
        <Stack.Screen name="MyFamily" component={MyFamily} />
        <Stack.Screen name="MyRacquets" component={MyRacquets} />
        <Stack.Screen name="AddRacquet" component={AddRacquet} />
        <Stack.Screen name="AddServiceRequest" component={AddServiceRequest} />
        <Stack.Screen name="EditFamilyMember" component={EditFamilyMember} />
        <Stack.Screen
          name="StripeConnection"
          component={StripeConnection}
        />
        <Stack.Screen name="Credit" component={CreditScreen} />
        <Stack.Screen name="AiCoach" component={AiCoachHome} />
        <Stack.Screen name="AiCoachAnalysis" component={AiCoachAnalysisScreen} />
        <Stack.Screen name="AiCoachProgress" component={AiCoachProgressScreen} />
        <Stack.Screen name="Impersonate" component={Impersonate} />
      </Stack.Group>
    </Stack.Navigator>
  );
}

const MAX_TRACKED_MESSAGE_IDS = 100;

/** Skip count/summary notifications e.g. "You have 3 notifications", "5 new messages" */
function isCountOrSummaryNotification(title: string, body: string): boolean {
  const text = `${title} ${body}`.toLowerCase();
  const countPatterns = [
    /\d+\s*(new\s+)?(notification|message)s?/,
    /(you\s+have|you've\s+got)\s+\d+/,
    /\d+\s*unread/,
    /^\d+\s*$/,
  ];
  return countPatterns.some(p => p.test(text));
}

function App() {
  // const { colorScheme } = useColorScheme()

  const { userInfo } = useAppSelector(state => state.userReducer);
  const { chatId, chatMessages, chatUser, chatList } = useAppSelector(
    state => state.generalReducer,
  );
  useFamilyRequestAlerts(userInfo?.userId);
  const chatMessagesRef = useRef(chatMessages);
  const chatIdRef = useRef(chatId);
  const chatUserRef = useRef(chatUser);

  useEffect(() => {
    if (Platform.OS === 'android') {
      notifee.createChannel({
        id: 'default_v2',
        name: 'Default',
        importance: AndroidImportance.HIGH,
        sound: 'default',
      });
    }
  }, []);

  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  useEffect(() => {
    chatIdRef.current = chatId;
  }, [chatId]);

  useEffect(() => {
    chatUserRef.current = chatUser;
  }, [chatUser]);

  const shownMessageIdsRef = useRef<Set<string>>(new Set());
  const navigationRef = useNavigationContainerRef();
  const programmaticDeepLinkRef = useRef<((url: string) => void) | null>(null);

  const getShouldSkipChatNotification = (
    notifChatId: string | number | undefined,
  ): boolean => {
    if (notifChatId == null || notifChatId === '') return false;
    const currentChatId = store.getState().generalReducer.chatId;
    if (!currentChatId) return false;
    return String(notifChatId) === String(currentChatId);
  };

  useEffect(() => {
    if (userInfo) {
      const socket = getUserSocket(userInfo?.userId);

      if (socket.connected) {
        onConnect();
      }

      function onConnect() {
        setIsConnected(true);
        setTransport(socket.io.engine.transport.name);

        socket.io.engine.on('upgrade', transport => {
          setTransport(transport.name);
        });
      }

      function onDisconnect() {
        setIsConnected(false);
        setTransport('N/A');
      }

      function onChat(data: any, callback: any) {
        console.log('Received message:', userInfo?.firstName, data);
        console.log('chat', data?.recipients);
        console.log('chat', chatIdRef.current);
        if (
          data &&
          data?.recipients?.split(',')?.includes(userInfo?.userId?.toString())
        ) {
          if (
            data &&
            data.type === 'message' &&
            data.category === 'started_typing'
          ) {
            //setStartTyping(data.id, data.senderId);
          }
          if (
            data &&
            data.type === 'message' &&
            data.category === 'stopped_typing'
          ) {
            //setStopTyping(data.id, data.senderId);
          }
          if (
            data &&
            data.type === 'message' &&
            data.category === 'edit_message'
          ) {
            if (chatIdRef.current == data.id) {
              let old = [...chatMessagesRef.current];

              let item = old?.find(x => x._id == data.mid);
              let itemIndex = old?.findIndex(x => x._id == data.mid);
              let x = {
                ...item,
                text: data.body,
                attachments: data.attachments ?? item?.attachments,
              };
              old[itemIndex] = x;

              setChatMessages(old);

              //queryClient.cancelQueries(['chats', data.id])
              //queryClient.invalidateQueries(['chats', data.id])
            }
            //queryClient.cancelQueries({ queryKey: ['chats'], exact: true })
            //queryClient.invalidateQueries({ queryKey: ['chats'], exact: true })
          }
          if (
            data &&
            data.type === 'message' &&
            data.category === 'read_message'
          ) {
            if (chatIdRef.current == data.id) {
              let oo = [...chatMessagesRef.current];
              oo = oo?.map(x => ({
                ...x,
                recipients: x.recipients?.map(y => ({
                  ...y,
                  readAt: moment().unix() * 1000,
                })),
              }));
              setChatMessages(oo);
              console.log(chatMessagesRef.current[0]?.recipients);
              //queryClient.cancelQueries(['chats', data.id])
              //queryClient.invalidateQueries(['chats', data.id])
            }

            //queryClient.invalidateQueries(['chats'])
          }
          if (data && data.type === 'message' && data.category === 'edit_reaction') {
            if (chatIdRef.current == data.id) {
              const messages = chatMessagesRef.current;
              const itemIndex = messages?.findIndex((x: any) => x._id == data.mid);
              if (itemIndex != null && itemIndex !== -1) {
                const oldReactions: any[] = messages[itemIndex].reactions ?? [];
                const ri = oldReactions.findIndex(x => x.userId === data.senderId);
                const newReactions =
                  ri !== -1
                    ? oldReactions.map((r, i) =>
                      i === ri ? { ...r, reactId: data.body } : r,
                    )
                    : [...oldReactions, { userId: data.senderId, reactId: data.body }];

                const updated = messages.map((msg: any, i: number) =>
                  i === itemIndex ? { ...msg, reactions: newReactions } : msg,
                );
                setChatMessages(updated);
              }
            }
          }
          if (data && data.type === 'message' && data.category === 'delete_reaction') {
            if (chatIdRef.current == data.id) {
              const messages = chatMessagesRef.current;
              const itemIndex = messages?.findIndex((x: any) => x._id == data.mid);
              if (itemIndex != null && itemIndex !== -1) {
                const newReactions = (messages[itemIndex].reactions ?? []).filter(
                  (x: any) => x.userId !== data?.senderId,
                );

                const updated = messages.map((msg: any, i: number) =>
                  i === itemIndex ? { ...msg, reactions: newReactions } : msg,
                );
                setChatMessages(updated);
              }
            }
          }
          if (
            data &&
            data.type === 'message' &&
            ['poll_vote', 'poll_ended', 'poll_resumed', 'poll_edited'].includes(
              data.category,
            )
          ) {
            if (chatIdRef.current == data.id && data.poll) {
              const messages = chatMessagesRef.current;
              const itemIndex = messages?.findIndex(
                (x: any) => x._id == data.mid,
              );
              if (itemIndex != null && itemIndex !== -1) {
                const knownMine = messages[itemIndex]?.poll?.myOptionId;
                const mergedPoll =
                  knownMine !== undefined
                    ? { ...data.poll, myOptionId: knownMine }
                    : data.poll;
                const updated = messages.map((msg: any, i: number) =>
                  i === itemIndex ? { ...msg, poll: mergedPoll } : msg,
                );
                setChatMessages(updated);
              }
            }
          }
          if (
            data &&
            data.type === 'message' &&
            data.category === 'poll_deleted'
          ) {
            if (chatIdRef.current == data.id) {
              const messages = chatMessagesRef.current;
              const updated = messages.filter((x: any) => x._id != data.mid);
              setChatMessages(updated);
            }
          }
          if (
            data &&
            data.type === 'message' &&
            data.category === 'delete_message'
          ) {
            if (chatIdRef.current == data.id) {
              let old = [...chatMessagesRef.current];
              old = old.filter(x => x._id != data.mid);

              setChatMessages(old);
              //queryClient.cancelQueries(['chats', data.id])
              //queryClient.invalidateQueries(['chats', data.id])
            }
            //queryClient.cancelQueries({ queryKey: ['chats'], exact: true })
            //queryClient.invalidateQueries({ queryKey: ['chats'], exact: true })
          }
          console.log(chatIdRef.current, data);

          if (
            data &&
            data.type === 'message' &&
            data.category === 'new_message'
          ) {
            if (chatIdRef.current == data.id) {
              callback({
                readMessage: true,
                chatId: data.id,
                userId: userInfo.userId,
              });
              //queryClient.cancelQueries(['chats', data.id])
              let newTodo = {
                key: generateUUID(),
                _id: data.mid,
                chatId: data.id,
                body: data.body,
                type: data.messageType,
                matches: data.matches,
                reservations: data.reservations,
                poll: data.poll,
                attachments: data.attachments,
                replyTo: data.replyTo,
                sentAt: moment().unix(),
                sender: parseInt(data.senderId),
                animated: true,
                recipients: [],
                reactions: [],
                commentsCount: 0,
                __v: 0,
              };
              let uinfo = chatUserRef.current.find(y => y.id == newTodo?.sender);
              let newTodo2 = {
                key: newTodo.key,
                _id: newTodo._id,
                text: newTodo.body,
                type: newTodo.type,
                matches: newTodo.matches,
                reservations: newTodo.reservations,
                poll: newTodo.poll,
                attachments: newTodo.attachments,
                createdAt: newTodo.sentAt,
                reactions: newTodo.reactions,
                commentsCount: newTodo.commentsCount,
                recipients: newTodo.recipients,
                replyTo: newTodo?.replyTo,
                animated: newTodo?.animated,
                user: {
                  _id: newTodo?.sender,
                  name: uinfo?.firstName,
                  avatar: uinfo?.profileImage,
                },
              };

              let old = [...chatMessagesRef.current];

              old.unshift(newTodo2);

              setChatMessages(old);

              /* setTimeout(() => {
                chatlist.current?.scrollIntoView({behavior: 'smooth'});
              }, 50); */

              //queryClient.invalidateQueries(['chats', data.id])
            } else {

              callback({ readMessage: false });
            }

            //queryClient.cancelQueries(['chats'])
            //queryClient.invalidateQueries(['chats'])
          }
        }
      }

      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('chat', onChat);

      return () => {
        socket.off('connect', onConnect);
        socket.off('disconnect', onDisconnect);
        socket.off('chat', onChat);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userInfo?.userId]);

  const { isLogin } = useAppSelector(state => state.generalReducer);
  const isLoginRef = useRef(isLogin);
  isLoginRef.current = isLogin;
  const hasClub = useAppSelector(state => !!state.clubReducer.clubInfo);
  const hasClubRef = useRef(hasClub);
  hasClubRef.current = hasClub;
  const pendingEventLinkRef = useRef<string | null>(null);
  const consumedEventLinkRef = useRef<{ url: string; at: number } | null>(null);

  useEffect(() => {
    // Listen for foreground notifications
    onMessage(getMessaging(), async remoteMessage => {
      console.log('Notification in foreground:', remoteMessage);

      const rawId =
        (remoteMessage as { messageId?: string }).messageId ??
        remoteMessage.data?.messageId;
      const messageId = typeof rawId === 'string' ? rawId : undefined;
      if (messageId && shownMessageIdsRef.current.has(messageId)) {
        return;
      }

      const title = String(
        remoteMessage.notification?.title ??
        remoteMessage.data?.title ??
        'New notification',
      );
      const body = String(remoteMessage.notification?.body ?? remoteMessage.data?.body ?? '');

      if (isCountOrSummaryNotification(title, body)) {
        return;
      }

      const linkChatId = String(remoteMessage?.data?.link ?? '').match(
        /chats\/?\?(?:[^#]*&)?chatId=([^&#]+)/,
      )?.[1];
      const notifChatIdRaw =
        remoteMessage?.data?.chatId ?? remoteMessage?.data?.id ?? linkChatId;
      const notifChatId =
        typeof notifChatIdRaw === 'string' || typeof notifChatIdRaw === 'number'
          ? notifChatIdRaw
          : undefined;
      if (getShouldSkipChatNotification(notifChatId)) {
        return;
      }

      if (messageId) {
        const set = shownMessageIdsRef.current;
        set.add(messageId);
        if (set.size > MAX_TRACKED_MESSAGE_IDS) {
          const first = set.values().next().value;
          if (first != null) set.delete(first);
        }
      }

      try {
        const notifeeData: Record<string, string> = {};
        if (remoteMessage.data?.link) notifeeData.link = String(remoteMessage.data.link);
        if (remoteMessage.data) {
          Object.entries(remoteMessage.data).forEach(([k, v]) => {
            if (v != null) notifeeData[k] = String(v);
          });
        }
        if (Platform.OS === 'android') {
          await notifee.displayNotification({
            title,
            body,
            data: notifeeData,
            android: {
              channelId: 'default_v2',
              sound: 'default',
              pressAction: { id: 'default' },
            },
          });
        } else {
          await notifee.displayNotification({
            title,
            body,
            data: notifeeData,
            ios: {
              sound: 'default',
            },
          });
        }
      } catch (e) {
        console.warn('Failed to show local notification:', e);
      }
    });

    const toLink = (v: unknown): string | undefined =>
      typeof v === 'string' ? v : undefined;

    const handleNotificationPress = async (
      data: Record<string, string> | undefined,
      link: string | undefined,
    ) => {
      void switchClubFromNotification(data);
      if (data?.type === 'new_comment') {
        setPendingCommentDeepLink(data.chatId, data.messageId);
      }
      const url = getWaiverRequiredDeepLink(data) ?? toLink(link);
      if (url) {
        const navigateToUrl = programmaticDeepLinkRef.current;
        if (navigateToUrl) {
          navigateToUrl(url);
        } else {
          Linking.openURL(url);
        }
      }
    };

    // Notifee: handle local notification press (foreground)
    const unsubscribeForeground = notifee.onForegroundEvent((event: Event) => {
      if (event.type === EventType.PRESS && event.detail.notification?.data) {
        const data = event.detail.notification.data as Record<string, string>;
        handleNotificationPress(data, data?.link);
      }
    });

    // Notifee: handle app opened from terminated state by tapping local notification
    notifee.getInitialNotification().then(initialNotification => {
      const data = initialNotification?.notification?.data as
        | Record<string, string>
        | undefined;
      const link = data?.link;
      if (data || link) handleNotificationPress(data, link);
    });

    // Handle notification when app is opened from the background
    onNotificationOpenedApp(getMessaging(), remoteMessage => {
      console.log(
        'Notification caused app to open from background state:',
        remoteMessage,
      );
      const data = remoteMessage.data as Record<string, string> | undefined;
      handleNotificationPress(data, data?.link);
    });

    // Handle notification when app is opened from a terminated state
    getInitialNotification(getMessaging())
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log(
            'Notification caused app to open from quit state:',
            remoteMessage,
          );
          const data = remoteMessage.data as Record<string, string> | undefined;
          handleNotificationPress(data, data?.link);
        }
      });

    return () => {
      unsubscribeForeground();
    };
  }, []);

  const linking = {
    prefixes: [
      'courtmatch://',
      'https://courtmatch.ai',
      'https://uat.courtmatch.ai',
      'https://develop.courtmatch.ai',
    ],
    config: {
      screens: {
        MyTabs: '',
        MessageIndex: 'chat/:id',
        ReserveInfo: 'facility/reservation',
        ReserveInfoLocal: 'reservation/:id',
        ProgramDetail: 'facility/program',
        ProgramDetailLocal: 'program/:id',
        LeagueDetail: 'facility/league',
        LeagueDetailLocal: 'league/:id',
        TournamentDetail: 'facility/tournament',
        TournamentDetailLocal: 'tournament/:id',
        LadderDetail: 'facility/ladder',
        LadderDetailLocal: 'ladder/:id',
        GuestPass: 'facility/guestpass',
        ReserveRental: 'facility/rentals',
        Billing: 'facility/billings',
        Membership: 'facility/membership',
        Checkin: 'checkin/:id',
        StripeConnection: 'stripe-return',
        Login: 'verify-email',
      },
    },
  };

  useEffect(() => {
    const handleDeepLink = (rawUrl: string) => {
      if (!rawUrl) return;
      // Some notification types (e.g. racquet service) send a bare path like
      // "/myracquets?tab=service" instead of a scheme-qualified URL - normalize
      // it so the parsing below (which expects a "scheme://" prefix) doesn't crash.
      const url = rawUrl.includes('://')
        ? rawUrl
        : `courtmatch://${rawUrl.replace(/^\//, '')}`;
      console.log('url', url);

      const loginRedirectMatch = url.match(
        /^(https:\/\/(?:uat\.|develop\.)?courtmatch\.ai)\/login\/?\?(?:[^#]*&)?redirect=([^&#]+)/,
      );
      if (loginRedirectMatch) {
        let target = '';
        try {
          target = decodeURIComponent(loginRedirectMatch[2]);
        } catch {
          return;
        }
        if (/^\/(?!\/|login)/.test(target)) {
          handleDeepLink(`${loginRedirectMatch[1]}${target}`);
        }
        return;
      }

      const resetPasswordMatch = url.match(
        /^(?:courtmatch:\/\/|https:\/\/(?:uat\.|develop\.)?courtmatch\.ai\/)reset-password\/?\?(?:[^#]*&)?token=([^&#]+)/,
      );
      if (resetPasswordMatch) {
        const resetToken = decodeURIComponent(resetPasswordMatch[1]);
        let attempts = 0;
        const intervalId = setInterval(() => {
          attempts += 1;
          const canOpen =
            navigationRef.isReady() &&
            navigationRef.getRootState()?.routeNames?.includes('ResetChooseMember');
          if (canOpen) {
            clearInterval(intervalId);
            navigationRef.reset({
              index: 1,
              routes: [
                { name: 'Login' },
                { name: 'ResetChooseMember', params: { token: resetToken } },
              ],
            });
          } else if (attempts >= 40) {
            clearInterval(intervalId);
          }
        }, 300);
        return;
      }

      // Public program links (no account needed) carry a `token` query param;
      // the hosting path segment is unreliable, so match on the param alone.
      const publicProgramTokenMatch = url.match(/[?&]token=([^&]+)/);
      const isEventAccessLink =
        /facility\/(program|league|ladder|tournament)\/?\?/.test(url) &&
        /[?&]id=[^&#]+/.test(url);
      if (publicProgramTokenMatch && !isEventAccessLink) {
        const token = decodeURIComponent(publicProgramTokenMatch[1]);
        const intervalId = setInterval(() => {
          if (navigationRef.isReady()) {
            clearInterval(intervalId);
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'PublicProgram', params: { token } }],
            });
          }
        }, 300);
        return;
      }

      if (isEventAccessLink && (isLoginRef.current !== true || !hasClubRef.current)) {
        pendingEventLinkRef.current = rawUrl;
        return;
      }

      const eventAccessToken = isEventAccessLink
        ? decodeURIComponent(publicProgramTokenMatch?.[1] ?? '')
        : '';
      let route = '';
      let path = '';
      let id = '';
      let params: Record<string, string> = {};
      console.log('route', url);
      const webHostMatch = url.match(
        /^https:\/\/(?:uat\.|develop\.)?courtmatch\.ai\//,
      );
      if (webHostMatch) {
        path = url.slice(webHostMatch[0].length); // Parse the deep link URL
        route = path.split('/?id=')[0];
        if (route.includes('facility/checkin')) {
          params = path
            .split('/?')[1]
            .split('&')
            ?.reduce((acc, y) => {
              const [key, value] = y.split('=');
              acc[key] = value;
              return acc;
            }, {});
          console.log(params);
        } else {
          id = path.split('/?id=')[1];
          if (id) id = id.split(/[&#]/)[0];
        }
      } else {
        path = url.split('://')[1]; // Parse the deep link URL
        route = path.split('/')[0];
        id = path.split('/')[1]?.split(/[?#]/)[0];
      }
      const openWaiver = /[?&]openWaiver=1(?:[&#]|$)/.test(url);
      const chatLinkMatch = path?.match(
        /^(?:facility\/)?chats\/?\?(?:[^#]*&)?chatId=([^&#]+)/,
      );
      if (chatLinkMatch) {
        route = 'chats';
        id = chatLinkMatch[1];
      }
      route = route.replace(/\/+$/, ''); // normalize trailing slash (e.g. "facility/rentals/")
      let screen = '';
      if (route == 'facility/reservation') {
        screen = 'ReserveInfo';
      }
      if (route == 'facility/program') {
        screen = 'ProgramDetail';
      }
      if (route == 'facility/league') {
        screen = 'LeagueDetail';
      }
      if (route == 'facility/tournament') {
        screen = 'TournamentDetail';
      }
      if (route == 'facility/ladder') {
        screen = 'LadderDetail';
      }
      if (route == 'reservation') {
        screen = 'ReserveInfo';
      }
      if (route == 'program') {
        screen = 'ProgramDetail';
      }
      if (route == 'league') {
        screen = 'LeagueDetail';
      }
      if (route == 'tournament') {
        screen = 'TournamentDetail';
      }
      if (route == 'ladder') {
        screen = 'LadderDetail';
      }
      if (route.includes('facility/checkin')) {
        screen = 'Checkin';
      }
      if (route === 'chat' || route.startsWith('chat/')) {
        screen = 'MessageIndex';
        if (!id && path.includes('/')) id = path.split('/')[1]?.split('?')[0];
      }
      if (route === 'chats') {
        screen = 'MessageIndex';
        const chatIdMatch = path.match(/chatId=([^&]+)/);
        if (chatIdMatch) id = chatIdMatch[1];
      }
      if (route === 'stripe-return' || path?.startsWith('stripe-return')) {
        screen = 'StripeConnection';
      }
      if (
        route === 'billings' ||
        route === 'billing' ||
        route === 'facility/billings' ||
        route === 'facility/billing'
      ) {
        screen = 'Billing';
      }
      if (route === 'membership' || route === 'facility/membership') {
        screen = 'Membership';
      }
      if (route === 'guestpass' || route === 'facility/guestpass') {
        screen = 'GuestPass';
      }
      if (
        route === 'rentals' ||
        route === 'facility/rentals' ||
        route === 'reservations/rental' ||
        route === 'facility/reservations/rental'
      ) {
        screen = 'ReserveRental';
      }
      if (path.startsWith('myracquets')) {
        screen = 'MyRacquets';
        const tabMatch = path.match(/[?&]tab=([^&]+)/);
        if (tabMatch) params = { initialTab: decodeURIComponent(tabMatch[1]) };
      }

      let tab = '';
      if (
        route === 'reservations/list' ||
        route === 'reservations' ||
        route === 'facility/reservations'
      ) {
        tab = 'Home';
      }
      if (route === 'programs' || route === 'facility/programs') {
        tab = 'Programs';
      }
      if (route === 'leagues' || route === 'facility/leagues') {
        tab = 'Leagues';
      }
      if (route === 'matches' || route === 'facility/matches') {
        tab = 'Matches';
      }
      if (route === 'checkins' || route === 'facility/checkins') {
        tab = 'Check-ins';
      }
      if ((route === 'chats' || route === 'facility/chats') && !id) {
        tab = 'Chats';
      }

      // Admin-only facility settings sections have no mobile screen — exclude
      // entirely rather than opening Home (settings, waiver, scheduling,
      // members, courts, admins, contact-us-settings, and any facility/settings/?tab=... variant).
      const isSettingsRoute =
        route === 'settings' ||
        route.startsWith('facility/settings') ||
        route === 'waiver' ||
        route === 'scheduling' ||
        route === 'facility/scheduling' ||
        route === 'courts' ||
        route === 'facility/courts' ||
        route === 'admins' ||
        route === 'facility/admins' ||
        route === 'members' ||
        route === 'facility/members' ||
        route.startsWith('members/') ||
        route.startsWith('facility/members/') ||
        route === 'contact-us-settings' ||
        route === 'facility/contact-us-settings';
      if (isSettingsRoute) return;

      // No dedicated mobile screen exists yet for match detail — open Home rather than no-op.
      if (!screen && !tab && route) {
        tab = 'Home';
      }

      if (!screen && !tab) return;

      // Add Home screen to the stack before navigating
      let attempts = 0;
      const intervalId = setInterval(() => {
        attempts += 1;
        if (attempts > 40) {
          clearInterval(intervalId);
          return;
        }
        if (
          navigationRef.isReady() &&
          navigationRef.getRootState()?.routeNames?.includes('MyTabs')
        ) {
          clearInterval(intervalId);
          if (screen === 'Checkin') {
            navigationRef.reset({
              index: 1,
              routes: [{ name: 'MyTabs' }, { name: screen, params: params }],
            });
          } else if (screen === 'StripeConnection') {
            navigationRef.reset({
              index: 1,
              routes: [{ name: 'MyTabs' }, { name: 'StripeConnection' }],
            });
          } else if (screen === 'Billing' || screen === 'Membership' || screen === 'GuestPass' || screen === 'ReserveRental') {
            navigationRef.reset({
              index: 1,
              routes: [{ name: 'MyTabs' }, { name: screen }],
            });
          } else if (screen === 'MyRacquets') {
            navigationRef.reset({
              index: 1,
              routes: [{ name: 'MyTabs' }, { name: 'MyRacquets', params }],
            });
          } else if (screen) {
            navigationRef.reset({
              index: 1,
              routes: [
                { name: 'MyTabs' },
                {
                  name: screen,
                  params:
                    ['ProgramDetail', 'TournamentDetail', 'LeagueDetail', 'LadderDetail'].includes(
                      screen,
                    ) && eventAccessToken
                      ? { id: id, linkToken: eventAccessToken }
                      : screen === 'ProgramDetail' && openWaiver
                      ? { id: id, openWaiver: true }
                      : { id: id },
                },
              ],
            });
          } else if (tab && tab !== 'Home') {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'MyTabs', params: { screen: tab } }],
            });
          } else {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'MyTabs' }],
            });
          }
        }
      }, 300);
    };

    programmaticDeepLinkRef.current = handleDeepLink;

    // Add event listener for deep linking
    const unsubscribe = Linking.addEventListener('url', ({ url }) =>
      handleDeepLink(url),
    );

    // Handle initial deep link
    Linking.getInitialURL().then(url => {
      if (url) {
        handleDeepLink(url);
      }
    });

    return () => {
      programmaticDeepLinkRef.current = null;
      unsubscribe.remove();
    };
  }, [navigationRef]);

  useEffect(() => {
    const consumed = consumedEventLinkRef.current;
    if (isLogin === false && consumed) {
      consumedEventLinkRef.current = null;
      if (Date.now() - consumed.at < 30000) {
        pendingEventLinkRef.current = consumed.url;
      }
    }
    if (isLogin !== true || !hasClub || !pendingEventLinkRef.current) return;
    const pendingUrl = pendingEventLinkRef.current;
    pendingEventLinkRef.current = null;
    consumedEventLinkRef.current = { url: pendingUrl, at: Date.now() };
    programmaticDeepLinkRef.current?.(pendingUrl);
  }, [isLogin, hasClub]);

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      theme={lightTheme}>
      {isLogin === undefined ? (
        <SplashScreen />
      ) : isLogin ? (
        <MainStack />
      ) : (
        <AuthStackScreens />
      )}
    </NavigationContainer>
  );
}

export default App;
