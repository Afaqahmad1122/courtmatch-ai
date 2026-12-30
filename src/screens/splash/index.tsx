import React, {useEffect} from 'react';
import LottieView from 'lottie-react-native';
import {useAppSelector} from '../../redux/hooks';
import {setIsLogin} from '../../redux/actions/generalActions';
import {
  setUserClubs,
  setUserInfo,
  setUserMemberships,
} from '../../redux/actions/userActions';
import {setSports, setSportsLevel} from '../../redux/actions/clubActions';
import {
  getSportsAction,
  getSportsLevelAction,
  userClubsAction,
  userMembershipsAction,
  userProfileAction,
} from '../../services/V1/actions';
import notifee, { AuthorizationStatus } from '@notifee/react-native';

const SplashScreen = () => {
  const {token} = useAppSelector(state => state.userReducer);
  async function requestUserPermission() {
    const settings = await notifee.requestPermission();
    const enabled =
      settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
    if (enabled) {
      console.log('Notification permission granted:', settings.authorizationStatus);
    }
  }
  async function getData() {
    if (token?.id_token) {
      try {
        const res = await userProfileAction();
        if (res) {
          const clubs = userClubsAction();
          const memberships = userMembershipsAction();
          const sports = getSportsAction();
          const levels = getSportsLevelAction();
          await Promise.all([clubs, sports, levels, memberships])
            .then(values => {
              setUserClubs(values[0]);
              setSports(values[1]);
              setSportsLevel(values[2]);
              setUserMemberships(values[3]);
            })
            .catch(error => {
              console.error(error);
            });
          setUserInfo(res);
          setIsLogin(true);
        } else {
          setIsLogin(false);
        }
      } catch (err) {
        setIsLogin(false);
      }
    } else {
      setIsLogin(false);
    }
  }

  useEffect(() => {
    getData();
    requestUserPermission();
  }, []);

  return (
    <>
      <LottieView
        loop={false}
        autoPlay={true}
        source={require('./data.json')}
        imageAssetsFolder="lottie"
        style={{flex: 1,backgroundColor:'#fff'}}
      />
    </>
  );
};

export default SplashScreen;
