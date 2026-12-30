import "./src/global.css"
import 'react-native-gesture-handler';
import { AppRegistry, Linking } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import './src/translation/lang/index';
import notifee, { EventType } from '@notifee/react-native';
import { switchClubFromNotification } from './src/utils/notificationClub';
import { setPendingCommentDeepLink } from './src/services/pendingCommentDeepLink';

// Notifee: handle local notification press when app was in background
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type !== EventType.PRESS || !detail.notification?.data) return;
  const data = detail.notification.data;
  // Some notification types (e.g. racquet service) send a bare path like
  // "/myracquets?tab=service" instead of a scheme-qualified URL. Linking.openURL
  // needs a real URI, so normalize it to our app scheme before opening it.
  const rawLink = data.link;
  const link =
    rawLink && !rawLink.includes('://') ? `courtmatch://${rawLink.replace(/^\//, '')}` : rawLink;
  void switchClubFromNotification(data);
  if (data.type === 'new_comment') {
    setPendingCommentDeepLink(data.chatId, data.messageId);
  }
  if (link) Linking.openURL(link);
});

AppRegistry.registerComponent(appName, () => App);
