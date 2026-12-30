import './src/translation';
import React, { useEffect, useState } from 'react';
import store from './src/redux/store';
import { Provider } from 'react-redux';
import { persistStore } from 'redux-persist';
import StackNavigator from './src/navigation';
import Toast from 'react-native-toast-message';
import { toastConfig } from './src/utils/toastConfig';
import { PersistGate } from 'redux-persist/integration/react';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PUBLISHABLE_KEY } from '@env';
import { StripeProvider } from '@stripe/stripe-react-native';
import { DefaultTheme, PaperProvider } from 'react-native-paper';
import { Modal, Platform, StatusBar, StyleSheet, Text, View } from 'react-native';
import { getMessaging, registerDeviceForRemoteMessages, requestPermission } from '@react-native-firebase/messaging';
import { SheetProvider } from 'react-native-actions-sheet';
import { Sheets } from './sheets';
import WaitlistNotifier from './src/components/WaitlistNotifier';
import LessonWaitlistNotifier from './src/components/LessonWaitlistNotifier';
import RentalWaitlistNotifier from './src/components/RentalWaitlistNotifier';
import CodePush from "@code-push-next/react-native-code-push";
//import * as Sentry from '@sentry/react-native';

/* Sentry.init({
  dsn: 'https://aa8a4331ef2d64a0ae8b818388244879@o4508060442558464.ingest.us.sentry.io/4510271383928832',

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Enable Logs
  enableLogs: true,

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
}); */

let persistor = persistStore(store);

const App = () => {
  const [clubInfo, setClubInfo] = useState(() =>
    store.getState().clubReducer.clubInfo,
  );
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const unsub = store.subscribe(() => {
      setClubInfo(store.getState().clubReducer.clubInfo);
    });
    return unsub;
  }, []);

  useEffect(() => {
    CodePush.sync(
      {
        installMode: CodePush.InstallMode.IMMEDIATE,
        updateDialog: undefined,
        /* updateDialog: {
          title: "Update Available",
          optionalUpdateMessage: "There is a new version. Do you want to update?",
          optionalInstallButtonLabel: "Yes",
          optionalIgnoreButtonLabel: "Later",
        }, */
      },
      (status) => {
        console.log("Sync status:", status);
        if (status === CodePush.SyncStatus.DOWNLOADING_PACKAGE) {
          setIsDownloading(true);
        } else if (
          status === CodePush.SyncStatus.UPDATE_INSTALLED ||
          status === CodePush.SyncStatus.UP_TO_DATE ||
          status === CodePush.SyncStatus.UPDATE_IGNORED ||
          status === CodePush.SyncStatus.UNKNOWN_ERROR
        ) {
          setIsDownloading(false);
        }
      },
      (progress) => {
        setIsDownloading(true);
        const pct = progress.totalBytes > 0
          ? Math.round((progress.receivedBytes / progress.totalBytes) * 100)
          : 0;
        setDownloadPercent(pct);
      }
    );
    /* CodePush.sync({
      installMode: CodePush.InstallMode.IMMEDIATE,
      updateDialog: true,
    }); */
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const messagingInstance = getMessaging();
    registerDeviceForRemoteMessages(messagingInstance)
      .then(() => requestPermission(messagingInstance))
      .catch(console.error);
  }, []);

  return (

    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SheetProvider>
          <Sheets />
          <StripeProvider
            publishableKey={PUBLISHABLE_KEY}
            stripeAccountId={clubInfo?.stripeAccount?.stripeAccountId}
            merchantIdentifier="merchant.courtmatch" // required for Apple Pay
            urlScheme="courtmatch" // required for 3D Secure and bank redirects
          >
            <PaperProvider theme={{ ...DefaultTheme, dark: false }}>
              <Provider store={store}>
                <PersistGate loading={null} persistor={persistor}>




                  <Modal transparent animationType="fade" visible={isDownloading}>
                    <View style={dlStyles.backdrop}>
                      <View style={dlStyles.card}>
                        <Text style={dlStyles.title}>Updating…</Text>
                        <View style={dlStyles.trackBg}>
                          <View style={[dlStyles.trackFill, { width: `${downloadPercent}%` }]} />
                        </View>
                        <Text style={dlStyles.pct}>{downloadPercent}%</Text>
                      </View>
                    </View>
                  </Modal>

                  <StatusBar barStyle='dark-content' />

                  <BottomSheetModalProvider>

                    <StackNavigator />

                  </BottomSheetModalProvider>

                  <WaitlistNotifier />
                  <LessonWaitlistNotifier />
                  <RentalWaitlistNotifier />

                  <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}>
                    <Toast config={toastConfig} props={{ host: 'app-root' }} />
                  </View>

                </PersistGate>
              </Provider>
            </PaperProvider>
          </StripeProvider>
        </SheetProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>

  );
};

export default App;

const dlStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: 260,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  trackBg: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E1E9EE',
    overflow: 'hidden',
  },
  trackFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
  },
  pct: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B82F6',
  },
});