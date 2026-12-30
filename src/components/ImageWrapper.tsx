import React from 'react'
import font from '../constants/font.style'
import { ImageSvg, ProfilePlaceholderSvg } from '../assets/icons'
import { myColors } from '../constants/theme'
import { normalize } from '../utils/responsive'
import { checkImageUri } from '../utils/functions'
import { Image, StyleSheet, Text, View } from 'react-native'
import FastImage from '@d11/react-native-fast-image'
import InitialsAvatar from './InitialsAvatar'
import { getInitials } from '../utils/avatarInitials'

interface Props {
    isMore: boolean;
    userItems: {
        id?: number;
        userId?: number;
        firstName?: string;
        lastName?: string;
        instructorId?: number;
        profileImage?: string;
    }[];
    size?: number;
    borderWidth?: number;
    overlap?: number;
}


const ImageWrapper = ({
    userItems,
    isMore,
    size = normalize(48),
    borderWidth = normalize(4),
    overlap = -normalize(20),
}: Props) => {

    const imageSize = size - borderWidth * 2;

    return (
        <View style={styles.imageCon}>
            {userItems.slice(0, 4)?.map((user, index) => (
                <View
                    key={index}
                    style={[
                        styles.imageWrapper,
                        {
                            width: size,
                            height: size,
                            borderWidth,
                            borderRadius: size,
                        },
                        index !== 0 && { marginLeft: overlap },
                    ]}>
                    {checkImageUri(user.profileImage) ?
                        <FastImage
                            source={{ uri: user.profileImage }}
                            style={{ width: imageSize, height: imageSize, borderRadius: imageSize }}
                        />
                        : getInitials(user.firstName, user.lastName) ?
                        <InitialsAvatar
                            userId={user.userId ?? user.id}
                            firstName={user.firstName}
                            lastName={user.lastName}
                            size={imageSize}
                        />
                        :
                        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                            <ProfilePlaceholderSvg />
                        </View>
                    }
                </View>
            ))
            }
            {userItems.length > 4 && <Text style={styles.counter}>+{userItems.length - 4}</Text>}
        </View>
    )
}

const styles = StyleSheet.create({
    imageCon: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    imageWrapper: {
        overflow: 'hidden',
        borderColor: myColors.white,
        backgroundColor: myColors.neutral90
    },
    counter: {
        fontFamily: font[400],
        fontSize: normalize(14),
        color: myColors.primary,
        marginLeft: normalize(8),
    },
})

export default ImageWrapper