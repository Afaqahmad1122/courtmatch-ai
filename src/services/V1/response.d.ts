export type Timestamp = number;

export type GenderType = {
  code: 'F' | 'M' | 'N';
  description: 'Female' | 'Male' | 'Non-binary';
};

export type LoginResType = {
  idToken: {
    jwtToken: string;
    payload: {
      exp: number;
      aud: string;
      email: string;
      email_verified: boolean;
    };
  };
  refreshToken: {
    token: string;
  };
  accessToken: {
    jwtToken: string;
    payload: {
      exp: number;
      client_id: string;
    };
  };
  familyLogin?: {
    facilityId: number;
    primaryEmail?: string;
  };
};

export type RefreshTokenResType = {
  id_token: string;
  access_token: string;
  refresh_token: string;
};

/* ------------------------------------------------------------------ */

export type GetFacilityResType = {
  config: {
    pagination: {
      take: number;
      page: number;
      search: string[];
      searchBy: string[];
      totalCount: number;
      searchOperator: string[];
    };
  };
  data: {
    id: number;
    name: string;
    image: string;
    autoJoin: number;
    address: {
      id: number;
      city: string;
      latitude: number;
      longitude: number;
      line1: string | null;
      line2: string | null;
      line3: string | null;
      countryCode: string;
      stateProvinceCode: string;
      zipCodePostalCode: number;
      countyDistrictName: string;
      otherDetails: string | null;
    };
    user?: {
      admin: number;
      confirmed: number;
    };
  }[];
};

/* ------------------------------------------------------------------ */

export type GetReservationResType = {
  config: {
    pagination: {
      take: number;
      page: number;
      search: string[];
      searchBy: string[];
      totalCount: number;
      searchOperator: string[];
    };
    userInfo: {
      id: number;
      firstName: string;
      lastName?: string;
      email: string;
      isCoach: 0 | 1;
      gender: {
        code: 'M' | 'F' | 'N';
      };
      profileImage: string;
    }[];
  };
  data: {
    id: number;
    name: string;
    image: string;
    userId: number;
    status: -1 | 0 | 1 | 2 | 3;
    private: number;
    endTime: number;
    startTime: number;
    resourceId: number;
    isAdminCreated?: boolean;
    segmentId?: number | null;
    resource: {
      createdBy: number;
      createdAt: string;
      updatedBy: number;
      updatedAt: string;
      id: number;
      name: string;
      typeId: number;
      cost: number;
      sportId: number;
      private: 0 | 1; //ToDo?
      facilityId: number;
      capacity: number;
      parentId: number | null;
      status: 0 | 1 | 2 | 3; //ToDo?
      description: string | null;
      maxReservation: number | null;
      courtMaterialId: number | null;
    };
    users: {
      id: number;
      userId: number;
      createdBy?: number;
      createdAt?: string;
      updatedBy?: number;
      updatedAt?: string;
      profileImage?: string;
      firstName?: string;
      lastName?: string;
      isCoach?: 0 | 1;
    }[];
    user: {
      createdBy: number;
      createdAt: string;
      updatedBy: number;
      updatedAt: string;
      status: 1; //ToDo?
      id: number;
      email: string;
      username: string;
      aboutMe: string;
      isPublic: 0 | 1;
      isCoach: 0 | 1;
      darkMode: 0 | 1;
      firstName: string;
      certificate: null;
      ratePerHour: number;
      phone: string | null;
      notification: 0 | 1; //ToDo?
      levelId: number | null;
      lastName: string | null;
      profileImage: string | null;
    };
    supplements: {
      createdBy: number;
      createdAt: string;
      updatedBy: number;
      updatedAt: string;
      id: number;
      resourceId: number;
      count: number;
      resource: {
        typeId: number;
      };
    }[];
  }[];
};

/* Single Reservation by ID endpoint response: [userInfo[], reservationData] */
export type GetSingleReservationResType = [
  {
    id: number;
    firstName: string;
    email: string;
    isCoach: 0 | 1;
    gender: {
      code: 'M' | 'F' | 'N';
    };
    profileImage: string;
  }[],
  {
    id: number;
    name: string;
    image: string;
    userId: number;
    status: -1 | 0 | 1 | 2 | 3;
    private: number;
    endTime: number;
    startTime: number;
    resourceId: number;
    checkinDate: string | null;
    checkoutDate: string | null;
    resource: {
      id: number;
      name: string;
      sportId: number;
      cost: number;
    };
    users: {
      id: number;
      userId: number;
      firstName?: string;
      profileImage?: string;
      waiverSigned?: boolean;
    }[];
    user: {
      id: number;
      email: string;
      firstName: string;
      lastName: string | null;
      phone: string | null;
      profileImage: string | null;
    };
    guests: {
      id: number;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      genderCode?: string;
      name?: string;
      waiverSigned?: boolean;
      guestUser?: {
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
        gender?: {
          code: 'M' | 'F' | 'N';
        };
      };
    }[];
    supplements: {
      id: number;
      resourceId: number;
      count: number;
      resource: {
        typeId: number;
        name: string;
        cost: number;
      };
    }[];
  }
];

export type GetUserProfileResType = {
  profileImage: string;
  permissions: string[];
  roles: { roleId: number }[];
  followers: { userId: number }[];
  followed: { userId: number }[];
  address: {
    createdBy: number;
    createdAt: string;
    updatedBy: number;
    updatedAt: string;
    id: number;
    line1: string | null;
    line2: string | null;
    line3: string | null;
    city: string | null;
    countryCode: string;
    countyDistrictName: string | null;
    zipCodePostalCode: string;
    stateProvinceCode: string;
    otherDetails: string | null;
    latitude: string;
    longitude: string;
  };
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string | null;
  email: string;
  gender: GenderType;
  ageRange: {
    id: number;
    name: string;
    category: string;
    isRegistrationFilter: number;
  };
  sports: {
    userId: number;
    sportId: number;
    levelId: number;
  }[];
};

/* ------------------------------------------------------------------ */
export type GetUserClubsResType = {
  id: number;
  name: string;
  address: {
    line1: string;
  };
  logoLinks: {
    files: { link: string }[];
  };
};

/* ------------------------------------------------------------------ */
export type ColorEntry = { color: string; label?: string };

export type CustomCalendarType = {
  id: string;
  category?: 'ladder' | 'tournament' | 'league' | 'match' | 'program';
  targetId?: number; // specific event id (or eventTypes[].id when category is 'program') this override applies to
  targetName?: string;
  label: string;
  color: string;
};

export type CustomBlockType = {
  id: string;
  label: string;
  color: string;
};

export type CalendarColorConfig = {
  reservation?: ColorEntry; // deprecated base reservation, kept as a fallback for configs saved before the admin/member split
  reservationAdmin?: ColorEntry; // reservation created by an admin/staff member
  reservationMember?: ColorEntry; // reservation created by the member themselves
  lesson?: ColorEntry; // lesson block
  courtBlock?: ColorEntry; // maintenance / court block
  reserved?: ColorEntry; // reserved / linked-court tiles
  programTypes?: Record<string | number, ColorEntry>; // keyed by eventTypes[].id
  sections?: {
    ladder?: ColorEntry;
    league?: ColorEntry;
    tournament?: ColorEntry;
    match?: ColorEntry;
  };
  customTypes?: CustomCalendarType[];
  customBlockTypes?: CustomBlockType[];
};

export type GetClubsResType = {
  id: number;
  name: string;
  address: {
    city: string;
    countryCode: string;
    countyDistrictName: string;
    createdAt: string;
    createdBy: number;
    id: number;
    latitude: string;
    line1: string;
    line2: null | string;
    line3: null | string;
    longitude: string;
    otherDetails: null | string;
    stateProvinceCode: string;
    updatedAt: string;
    updatedBy: number;
    zipCodePostalCode: string;
  };
  addressId: number;
  allowGuest: boolean;
  autoJoin: number;
  clayCourt: number;
  createdAt: string;
  createdBy: number;
  description: string;
  email: string;
  endTime: string;
  eventTypes: {
    facilityId: number;
    id: number;
    name: string;
  }[];
  calendarColors?: string | null;
  expireReservation: number;
  grassCourt: number;
  guestCost: number;
  guestMaxLimit: number;
  hardCourt: number;
  hasBallmachine: number;
  hasLight: number;
  hasShop: number;
  hasWall: number;
  header: null;

  image: null | string;
  isIndoor: number;
  checkinLeadTime: number;
  checkinDistance: string;
  gracePeriod: number;
  reservationInAdvance: number;
  reservationInAdvanceOverrides?:
    | Record<string, { primary?: number; family?: number }>
    | string
    | null;
  memberships: {
    createdAt: string;
    createdBy: number;
    description: string;
    discount: number;
    facilityId: number;
    id: number;
    maxGuest: number;
    maxReservationCount: number;
    maxReservationTime: string;
    name: string;
    pricePerMonth: number;
    renewalPeriod: string;
    updatedAt: string;
    updatedBy: number;
  }[];

  organizationId: null | string | number;
  cellDivisionCount: number;
  paymentModelId: number;
  allowClubCredit?: boolean;
  allowNonMember?: boolean;
  phone: string;
  pickleBallCourt: number;
  private: string;
  sportId: number;
  startTime: string;
  status: number;
  timeFormat: 12 | 24;
  type: {
    id: number;
    name: string;
  };
  typeId: number;
  updatedAt: string;
  updatedBy: number;
  passDiscount: string;
  user: {
    admin: number;
    confirmed: number;
    expiration: null | string | number;
    facilityId: number;
    userId: number;
  };
  stripeAccount: {stripeAccountId: string} | null;
  website: null | string;
  workHours: {
    createdAt: string;
    createdBy: number;
    description: null;
    facilityId: number;
    fridayFrom: string;
    fridayTo: string;
    id: number;
    mondayFrom: string;
    mondayTo: string;
    resourceId: number;
    saturdayFrom: string;
    saturdayTo: string;
    sundayFrom: string;
    sundayTo: string;
    thursdayFrom: string;
    thursdayTo: string;
    tuesdayFrom: string;
    tuesdayTo: string;
    updatedAt: string;
    updatedBy: number;
    wednesdayFrom: string;
    wednesdayTo: string;
  }[];
};

/* ------------------------------------------------------------------ */

export type SportType = {
  id: number;
  name: string;
  description: string;
  cardBg?: string;
  cardText?: string;
  cardBorder?: string;
  sportIcon?: string;
  chipColor?: string;
  chipActiveColor?: string;
  chipBorderColor?: string;
  chipActiveBorderColor?: string;
  chipTextColor?: string;
  chipActiveTextColor?: string;
};

/* ------------------------------------------------------------------ */

export type SportsLevelType = {
  id: number;
  itn: string;
  ntrp: string;
  name: string;
  sportId: number;
  description: string;
  levelCategoryId: number;
};

/* ------------------------------------------------------------------ */

export type AmenityType = {
  id: number;
  name: string;
};

/* ------------------------------------------------------------------ */

export type GetResourcesRentalsType = {
  id: number;
  typeId: number;
  name: string;
  cost: string;
  costPerDay?: string;
  maxReservation: number | null;
  description: string | null;
  private: 0 | 1;
  facilityId: number;
  parentId: nymber | null;
  capacity: number;
  status: number;
  sportId: number;
  sport: {
    id: number;
    name: string;
    description: string;
  };
  type: {
    id: number;
    name: string;
    code: string;
  };
  order?: number;
  linked?: {id: number}[];
  isChecked?: boolean;
  count?: number;
  quantity?: number;
  availableQuantity?: number;
  waitlistCount?: number;
  isReservedByMe?: boolean;
  priceTiers?: string | { maxHours: number; price: number }[] | null;
  freeSessionsEnabled?: 0 | 1;
  freeSessionsPerDay?: number | null;
  freeSessionMaxMinutes?: number | null;
  freeSessionBackToBack?: 0 | 1;
};

/* ------------------------------------------------------------------ */

export type GetReservationRentalsType = {
  data: {
    id: number;
    description: string | null;
    private: 0 | 1;
    resourceId: number;
    userId: number;
    status: 0 | 1;
    startTime: number;
    endTime: number;
    count: number;
    rentalStatus?: number;
    displayRentalStatus?: number;
    pickupDeadline?: string | number;
    // Booking-created timestamp - distinct from startTime/endTime (the
    // rental's actual usage window).
    createdAt?: string;
    // Set when this rental is attached to a court reservation; null for a
    // standalone equipment rental.
    parentReservationId?: number | null;
    parentReservation?: {
      resourceId?: number;
      resource?: {
        id: number;
        name: string;
      };
    } | null;
    resource: {
      createdBy: number;
      createdAt: string;
      updatedBy: number;
      updatedAt: string;
      id: number;
      name: string;
      typeId: number;
      cost: string;
      sportId: number;
      private: 0 | 1; //ToDo?
      facilityId: number;
      capacity: number;
      parentId: number | null;
      status: 0 | 1 | 2 | 3; //ToDo?
      description: string | null;
      maxReservation: number | null;
      maxPerReservation: number | null;
      courtMaterialId: number | null;
    };
    users: {
      id: number;
      userId: number;
      createdBy?: number;
      createdAt?: string;
      updatedBy?: number;
      updatedAt?: string;
      profileImage?: string;
    }[];
    guests: [];
    supplements: [];
    payments: {
      id: number;
      type: number;   // 1=cash, 2=online, 3=membership, 4=credit, 5=free
      paid: 0 | 1;
      amount: string | number;
    }[];
  }[];
};

/* ------------------------------------------------------------------ */

export type GetResourcesCourtsType = {
  config: {};
  data: {
    id: number;
    typeId: number;
    name: string;
    cost: number;
    courtMaterialId: string | number | null;
    maxReservation: number | string | null;
    description: string | null;
    private: 0 | 1;
    facilityId: number;
    parentId: nymber | null;
    capacity: number;
    status: 0 | 1;
    sportId: number;
    sport: {
      id: number;
      name: string;
      description: string;
    };
    type: {
      id: number;
      name: string;
      code: string;
    };
    prices: [];
    linked: [];
    availabilities: {
      createdAt: string;
      createdBy: number;
      description: null;
      facilityId: number;
      fridayFrom: string;
      fridayTo: string;
      id: number;
      mondayFrom: string;
      mondayTo: string;
      resourceId: number;
      saturdayFrom: string;
      saturdayTo: string;
      sundayFrom: string;
      sundayTo: string;
      thursdayFrom: string;
      thursdayTo: string;
      tuesdayFrom: string;
      tuesdayTo: string;
      updatedAt: string;
      updatedBy: number;
      wednesdayFrom: string;
      wednesdayTo: string;
    }[];
    amenities: {resourceId: number; amenityId: number}[];
    imageLinks?: {files: {link: string}[]};
  }[];
};

export type getCourtTimesResType = {
  count: number;
  createdAt: string;
  createdBy: number;
  description: null;
  endTime: Timestamp;
  guests: [];
  id: number;
  private: 0 | 1;
  resource: [];
  resourceId: number;
  startTime: Timestamp;
  status: number;
  supplements: [];
  updatedAt: string;
  updatedBy: number;
  user: [];
  userId: number;
  users: [];
};

/* ------------------------------------------------------------------ */

export type memberResType = {
  email: string;
  firstName: string;
  gender: {
    code: 'M' | 'F' | 'N';
  };
  id: number;
  isCoach: number;
  profileImage: string;
};

/* ------------------------------------------------------------------ */

export type getEventsResType = {
  config: {
    pagination: {
      take: number;
      page: number;
      search: string[];
      searchBy: string[];
      totalCount: number;
      searchOperator: string[];
    };
    userInfo: {
      id: number;
      firstName: string;
      lastName: string | null;
      email: string;
      certificate: string | null;
      aboutMe: string;
      ratePerHour: string | null;
      isCoach: 0 | 1;
      notification: number;
      userPush: {
        token: string;
        sportId: number;
        platform: 'ios' | 'android';
      }[];
      sports: {
        userId: number;
        sportId: number;
        levelId: number;
      };
      ageRange: {
        id: number;
        name: string;
        category: string;
      };
      address: {
        city: string;
        countryCode: string;
        stateProvinceCode: string;
      };
      level: {
        itn: string;
        name: string;
        ntrp: string;
      };
      certificateLevel: string | null;
      gender: {
        code: 'M' | 'F' | 'N';
      };
      profileImage: string;
      followers: {
        id: number;
        firstName: string;
        lastName: string | null;
      }[];
      followedUsers: {
        id: number;
        firstName: string;
        lastName: string | null;
      }[];
      certificateImages: {
        files: [];
      };
      profileImage: string;
      rating: {
        rating: number;
        count: number;
      };
    }[];
  };
  data: {
    createdBy: number;
    id: number;
    sportId: number;
    name: string;
    description: string;
    startDate: number;
    endDate: number;
    enrollmentStartDate: number | null;
    enrollmentEndDate: number | null;
    resourceId: number;
    cost: number;
    teamSize: number;
    private: 0 | 1;
    genderCode: string | number | null;
    levelMinId?: string | number | null;
    levelMaxId?: string | number | null;
    facilityEventTypeId: number | null;
    eventCategoryId: number;
    capacity: number;
    enrolledCount: number;
    facility: {
      id: number;
      name: string;
      address: {
        createdBy: number;
        createdAt: string;
        updatedBy: number;
        updatedAt: string;
        id: number;
        line1: string;
        line2: string | null;
        line3: string | null;
        city: string;
        countryCode: string;
        countyDistrictName: string;
        zipCodePostalCode: string;
        stateProvinceCode: string;
        otherDetails: null;
        latitude: string;
        longitude: string;
        distance: number;
      };
    };
    eventCategory: {
      id: number;
      name: string;
      code: string;
    };
    eventType: string | null;
    userEvents: {
      userId: number;
      confirmed: 0 | 1;
      firstName?: string;
      lastName?: string | null;
      profileImage?: string;
    }[];
    userWaitlist?: {
      userId: number;
    }[];
    instructors: {
      firstName?: string;
      instructorId: number;
      profileImage?: string;
    }[];
    imageLinks: {
      files: any[];
    };
    resourceName?: string;
    facilityEventTypeName?: string;
  }[];
};

export type GetPaymentResType = {
  data: {
    id: number;
    type?: number;
    paid?: number;
    status: 0 | 1 | 2;
    billingStatus?: number | null;
    createdAt: string;
    amount: string;
    refundedAmount?: string | number | null;
    description?: string | null;
    reservation?: {
      id: number;
      startTime?: string;
      endTime?: string;
      resource?: {
        name: string;
        facility?: { name?: string };
      };
    } | null;
    event?: {
      id: number;
      eventCategoryId?: number;
      leagueType?: string;
      startDateString?: string;
      facility?: { name?: string };
    } | null;
    membership?: {
      facilityMembership?: { facility?: { name?: string } };
    } | null;
    userMembership?: { description?: string } | null;
    userPass?: { count?: number; facility?: { name?: string } } | null;
    userPassId?: number | null;
  }[];
  config?: { totalAmount?: string | number | null };
};

export type WaiverType = {
  id: number;
  name: string;
  content: string;
  memberWaiverRule?: 'no_expiration' | 'first_check_in' | 'per_check_in' | 'specific_date';
  memberSpecificDate?: string | null;
  guestWaiverRule?: 'no_expiration' | 'first_check_in' | 'per_check_in' | 'specific_date';
  guestSpecificDate?: string | null;
};

export type GetWaiverCheckinResType = {
  required: boolean;
  waiver: WaiverType | null;
  additionalWaivers: WaiverType[];
  clubCheckedIn: boolean;
  participants?: Array<{ userId?: number; guestId?: number; signed: boolean }>;
};

export type WaiverSettingsType = {
  clubWaiver: (WaiverType & {title?: string}) | null;
  additionalWaivers: WaiverType[];
};

export type ClubWaiverResType = {
  id: number;
  title: string;
  content: string;
  version: number;
  status: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type SendGuestWaiverResType = {
  success: boolean;
  url: string | null;
  status?: 'already_sent';
};

export type SignGuestWaiverResType = {
  success: boolean;
};
