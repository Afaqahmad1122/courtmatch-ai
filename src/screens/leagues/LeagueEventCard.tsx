import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import moment from 'moment';
import ROW from '../../components/ROW';
import { createArrayWithPlaceholders } from '../../utils/functions';
import { normalize } from '../../utils/responsive';
import TeamPlaceholder from '../../components/TeamPlaceholder';
import ProfilePlaceholder from '../../components/ProfilePlaceholder';
import { myColors } from '../../constants/theme';
import { useTranslation } from 'react-i18next';
import { ShadowedView } from 'react-native-fast-shadow';

import TitleText from '../../components/TitleText';
import FastImage from '@d11/react-native-fast-image';

const LeagueEventCard = ({ owner, refetch, item, userInfo, league }) => {
  //console.log(moment.unix(item.startDate));
  //console.log(';;;', league?.data?.teamSize);
  const { t } = useTranslation();
  const navigation = useNavigation();

  return (
    <>
      <ShadowedView
        style={{
          shadowRadius: 28,
          shadowOpacity: 0.06,

          shadowColor: '#5D558EZ6',

          //borderRadius: normalize(4),
          //marginVertical: normalize(12),
          //marginHorizontal: normalize(8),
          shadowOffset: { width: 0, height: 7 },
        }}>
        <ROW mh={8} mv={12} bg={'#fff'} p={16} br={4}>
          <ROW flex row aligncenter>
            <ROW aligncenter w={100} justifycenter>
              <ROW justifycenter>
                {item?.teams?.[0]?.users?.length > 1 ? (
                  <>
                    <ROW row aligncenter justifycenter>
                      {createArrayWithPlaceholders(
                        item?.teams?.[0]?.users,
                        league?.teamSize ?? 2,
                      )?.map((x, i) => {
                        const u = userInfo(x.id);
                        return (
                          <ROW
                            bw={2}
                            bc={'#fff'}
                            br={100}
                            style={{ marginLeft: 0 }}>
                            <>
                              {u?.profileImage ? (
                                <FastImage
                                  style={{
                                    width: normalize(40),
                                    height: normalize(40),
                                    aspectRatio: 1,
                                    borderRadius: 100,
                                  }}
                                  source={{ uri: u?.profileImage }}
                                />
                              ) : x?.placeholder ? (
                                <TeamPlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              ) : (
                                <ProfilePlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              )}
                            </>
                          </ROW>
                        );
                      })}
                    </ROW>
                    <ROW aligncenter justifycenter>
                      {createArrayWithPlaceholders(
                        item?.teams?.[0]?.users,
                        league?.teamSize ?? 2,
                      )?.map((x, i) => {
                        const u = userInfo(x.id);
                        return (
                          <ROW
                            bw={2}
                            bc={'#fff'}
                            br={100}
                            mt={0}
                            style={{ marginLeft: 0 }}>
                            <>
                              <TitleText
                                numberOfLines={1}
                                bold={3}
                                size={12}
                                style={{
                                  lineHeight: 20,
                                  textAlign: 'center',
                                  maxWidth: 150,
                                }}
                                color={'#000'}>
                                {u?.firstName}
                              </TitleText>
                            </>
                          </ROW>
                        );
                      })}
                    </ROW>
                  </>
                ) : (
                  <>
                    {createArrayWithPlaceholders(item?.teams?.[0]?.users, 1)?.map(
                      (x, i) => {
                        const u = userInfo(x.id);

                        return (
                          <ROW
                            aligncenter
                            justifycenter
                            bw={2}
                            bc={'#fff'}
                            br={100}
                            style={{ marginLeft: 0 }}>
                            <>
                              {u?.profileImage ? (
                                <FastImage
                                  style={{
                                    width: normalize(40),
                                    height: normalize(40),
                                    borderRadius: 100,
                                  }}
                                  source={{ uri: u.profileImage }}
                                />
                              ) : (
                                <ProfilePlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              )}
                            </>
                            <TitleText
                              numberOfLines={1}
                              bold={3}
                              size={12}
                              style={{
                                marginTop: 8,
                                lineHeight: 20,
                                textAlign: 'center',
                                maxWidth: 150,
                              }}
                              color={'#000'}>
                              {u?.firstName}
                            </TitleText>
                          </ROW>
                        );
                      },
                    )}
                  </>
                )}
              </ROW>
            </ROW>

            <ROW flex aligncenter justifycenter row>
              <ROW
                br={5}
                mr={8}
                aligncenter
                justifycenter
                bg={'#F5F5F5'}
                w={32}
                h={32}>
                <TitleText size={14} color={'#000'}>
                  {item.teams?.[0]?.scores?.[0]?.score}
                </TitleText>
              </ROW>
              <TitleText color={'#000'}>-</TitleText>
              <ROW
                br={5}
                ml={8}
                aligncenter
                justifycenter
                bg={'#F5F5F5'}
                w={32}
                h={32}>
                <TitleText size={14} color={'#000'}>
                  {item.teams?.[1]?.scores?.[0]?.score}
                </TitleText>
              </ROW>
            </ROW>

            <ROW aligncenter w={100} justifycenter>
              <ROW justifycenter>
                {item?.teams?.[1]?.users?.length > 1 ? (
                  <>
                    <ROW row aligncenter justifycenter>
                      {createArrayWithPlaceholders(
                        item?.teams?.[1]?.users,
                        league?.teamSize ?? 2,
                      )?.map((x, i) => {
                        const u = userInfo(x.id);
                        return (
                          <ROW
                            bw={2}
                            bc={'#fff'}
                            br={100}
                            style={{ marginLeft: 0 }}>
                            <>
                              {u?.profileImage ? (
                                <FastImage
                                  style={{
                                    width: normalize(40),
                                    height: normalize(40),
                                    aspectRatio: 1,
                                    borderRadius: 100,
                                  }}
                                  source={{ uri: u?.profileImage }}
                                />
                              ) : x?.placeholder ? (
                                <TeamPlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              ) : (
                                <ProfilePlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              )}
                            </>
                          </ROW>
                        );
                      })}
                    </ROW>
                    <ROW aligncenter justifycenter>
                      {createArrayWithPlaceholders(
                        item?.teams?.[1]?.users,
                        league?.teamSize ?? 2,
                      )?.map((x, i) => {
                        const u = userInfo(x.id);
                        return (
                          <ROW
                            bw={2}
                            bc={'#fff'}
                            br={100}
                            mt={0}
                            style={{ marginLeft: 0 }}>
                            <>
                              <TitleText
                                numberOfLines={1}
                                bold={3}
                                size={12}
                                style={{
                                  lineHeight: 20,
                                  textAlign: 'center',
                                  maxWidth: 150,
                                }}
                                color={'#000'}>
                                {u?.firstName}
                              </TitleText>
                            </>
                          </ROW>
                        );
                      })}
                    </ROW>
                  </>
                ) : (
                  <ROW aligncenter justifycenter>
                    {createArrayWithPlaceholders(item?.teams?.[1]?.users, 1)?.map(
                      (x, i) => {
                        const u = userInfo(x.id);
                        return (
                          <ROW
                            bw={2}
                            bc={'#fff'}
                            aligncenter
                            justifycenter
                            br={100}
                            style={{ marginLeft: 0 }}>
                            <>
                              {u?.profileImage ? (
                                <FastImage
                                  style={{
                                    width: normalize(40),
                                    height: normalize(40),
                                    aspectRatio: 1,
                                    borderRadius: 100,
                                  }}
                                  source={{ uri: u?.profileImage }}
                                />
                              ) : x?.placeholder ? (
                                <TeamPlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              ) : (
                                <ProfilePlaceholder
                                  width={normalize(40)}
                                  height={normalize(40)}
                                />
                              )}
                            </>
                            <TitleText
                              numberOfLines={1}
                              bold={3}
                              size={12}
                              style={{
                                marginTop: 8,
                                lineHeight: 20,
                                textAlign: 'center',
                                maxWidth: 150,
                              }}
                              color={'#000'}>
                              {u?.firstName}
                            </TitleText>
                          </ROW>
                        );
                      },
                    )}
                  </ROW>
                )}
              </ROW>
            </ROW>
          </ROW>
        </ROW>
      </ShadowedView>
    </>
  );
};

export default LeagueEventCard;

const styles = StyleSheet.create({});
