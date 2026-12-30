
export type ImageType = {
    path?: string;      // in ios sourceURL
    size?: number;
    mime?: string;    // "image/jpeg",
    width?: number;
    height?: number;
    filename?: string;  // ios  "IMG_0007.PNG",
};

export type AddReservationCourtReqType = {
    status?: number;
    endTime: number;
    startTime: number;
    resourceId: number;
    description?: string;
    userId?: number | null;
    players?: {
        userId: number;
    }[];
    guestPlayers?: {
        name: string;
        phone: string;
        email: string;
    }[];
    supplements?: {
        count: number;
        resourceId: number;
    }[];
}


export type UpdateProfileReqType = {
    userId: number;
    isCoach?: 0 | 1;
    isPublic?: 0 | 1;
    darkMode?: 0 | 1;
    phone?: string;
    aboutMe?: string;
    levelId?: number;
    lastName?: string;
    firstName?: string;
    birthDate?: string;
    notification?: number;
    ageRange?: {
        id: number;
    };
    gender?: {
        code: "M" | "F" | "N";
    };
    sports?: {
        sportId: number;
        levelId?: number;
    }[];
    address?: {
        city?: string;
        latitude?: string;
        longitude?: string;
        countryCode?: string;
        zipCodePostalCode?: string;
        stateProvinceCode?: string;
        countyDistrictName?: string;
        otherDetails?: null | string;
    };
    file: ImageType;
}

export type CoachPriceTier = {
    playerCountFrom: number | null;
    playerCountTo: number | null;
    price: number;
};

export type CoachSportUpsert = {
    sportId: number;
    levelFrom: number;
    levelTo: number;
    priceTiers: CoachPriceTier[];
};

export type UpsertFacilityCoachReqType = {
    _id?: string;
    facilityId?: number;
    userId: number | string;
    aboutme?: string;
    hourlyRate?: number;
    sports: CoachSportUpsert[];
    status: number;
};

export type DayScheduleDto = {
    day: string;
    times: { start: string; end: string }[];
};

export type CreateBulkSchedulingReqType = {
    facilityId: number;
    memberId: string;
    title: string;
    description?: string;
    type: number;
    status: number;
    startDate: string;
    repeatEveryNWeeks: number;
    schedule: DayScheduleDto[];
};

export type LessonWaitlistMode = 'notify' | 'autobook';

export type LessonWaitlistWindowInput = {
    requestDate: string;
    startTime: string;
    endTime: string;
};

export type CreateLessonWaitlistReqType = {
    userId?: number;
    instructorMemberId?: number | null;
    sportId: number;
    durationMinutes: number;
    mode: LessonWaitlistMode;
    savedCardId?: number | null;
    windows: LessonWaitlistWindowInput[];
};

export type WaiverRuleType = 'no_expiration' | 'first_check_in' | 'per_check_in' | 'specific_date';

export type ClubWaiverUpsertDto = {
    name: string;
    content: string;
    memberRule: WaiverRuleType;
    memberSpecificDate?: string;
    guestRule: WaiverRuleType;
    guestSpecificDate?: string;
};

export type WaiverDeliveryMethod = 'sms' | 'email' | 'qr';

export type WaiverSendGuestDto = {
    deliveryMethod: WaiverDeliveryMethod;
    guest: {
        name: string;
        email?: string;
        phone?: string;
        isChild?: boolean;
    };
    userId?: number;
};

export type GuestWaiverSignDto = {
    filledData?: Record<string, any>;
    signatureBase64?: string;
};