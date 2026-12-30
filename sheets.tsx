import { SheetRegister, SheetDefinition } from 'react-native-actions-sheet';
import ReservationFilterSheet from './src/sheets/ReservationFilterSheet';
import SwitchClubSheet from './src/sheets/SwitchClubSheet';
import ReservationDetailSheet from './src/sheets/ReservationDetailSheet';
import RentalDetailSheet from './src/sheets/RentalDetailSheet';
import ProgramDetailSheet from './src/sheets/ProgramDetailSheet';
import CommentsSheet from './src/screens/Chats/Messages/CommentsSheet';
import LeagueFilterSheet from './src/sheets/LeagueFilterSheet';
import ProgramFilterSheet from './src/sheets/ProgramFilterSheet';
import DoNotMatchListSheet from './src/sheets/DoNotMatchListSheet';
import ShareProfileSheet from './src/sheets/ShareProfileSheet';
import AddFamilyMemberSheet from './src/sheets/AddFamilyMemberSheet';
import EditFamilyMemberSheet from './src/sheets/EditFamilyMemberSheet';
import FamilyActivityFilterSheet from './src/sheets/FamilyActivityFilterSheet';
import RacquetActionsSheet from './src/sheets/RacquetActionsSheet';
import SelectRacquetSheet from './src/sheets/SelectRacquetSheet';
import ServiceRequestActionsSheet from './src/sheets/ServiceRequestActionsSheet';
import LeaveOccurrenceSheet from './src/sheets/LeaveOccurrenceSheet';
import LeaveWaitlistSheet from './src/sheets/LeaveWaitlistSheet';
import AdminOccurrenceMenuSheet from './src/sheets/AdminOccurrenceMenuSheet';
import ChargeServiceRequestSheet from './src/sheets/ChargeServiceRequestSheet';
import CourtRulesSheet from './src/sheets/CourtRulesSheet';
import ReserveForSheet from './src/sheets/ReserveForSheet';
import { SetDetailParams } from './src/components/BookingCalendar';
import { memberResType } from './src/services/V1/response';



// We extend some of the types here to give us great intellisense
// across the app for all registered sheets.
declare module 'react-native-actions-sheet' {
    interface Sheets {
        'reservation-filter-sheet': SheetDefinition<{
            payload: {
                setSelectedDate: any,
                selectedDate: any,
                courtsDropdown: any,
                setSelectedCourtId: any,
                selectedCourtId: any,
                sportsDropdown: any,
                setSelectedSportId: any,
                selectedSportId: any,
                courtTypesDropdown: any,
                setSelectedCourtTypeId: any,
                selectedCourtTypeId: any,
                courtMaterialsDropdown: any,
                setSelectedCourtMaterialId: any,
                selectedCourtMaterialId: any,
                lightsDropdown: any,
                setSelectedLightsId: any,
                selectedLightsId: any,
                overlayInstructorAvailability: any,
                setOverlayInstructorAvailability: any,
                reserveStatus: any,
                setReserveStatus: any,
                onFilterResetPress: any,
                onFilterPress: any,
              
                activeTab?: any,
                rentalsDropdown?: any,
                levelDropdown?: any,
                selectedLevelId?: any,
                setSelectedLevelId?: any,
                matchTypeDropdown?: any,
                selectedMatchTypeId?: any,
                setSelectedMatchTypeId?: any,
                isListView?: boolean
            };
        }>;
        'switch-club-sheet': SheetDefinition<{
            payload: {
                data: any,
                isLoading: any,
                clubInfoId: any,
                onSelectClub: any,
                onAddNewClub: any
            };
        }>;
        'reservation-detail-sheet': SheetDefinition<{
            payload: {
                detail: SetDetailParams,
                timeFormat: 12 | 24,
                facilityId?: number,
                hideCourtSelection?: boolean,
                courtVisibilityTiming?: string,
                allowPrivateToggle?: boolean,
                onConfirm?: () => void,
                onCancel?: () => void,
                onClose?: () => void
            };
        }>;
        'rental-detail-sheet': SheetDefinition<{
            payload: {
                detail: SetDetailParams,
                timeFormat: 12 | 24,
                canManage?: boolean,
                onConfirm?: () => void,
                onCancel?: () => void,
                onClose?: () => void
            };
        }>;
        'program-detail-sheet': SheetDefinition<{
            payload: {
                program: any,
                facilityId?: number,
                timeFormat: 12 | 24,
                canManage?: boolean,
                onClose?: () => void,
                onOpenChat?: (chatId: string) => void,
                onEdit?: () => void,
                onCancel?: () => void
            };
        }>;
        'comments-sheet': SheetDefinition<{
            payload: {
                messageId: any,
                chatUser?: any[],
                userId: any,
                isAdmin?: boolean,
                onCountChange?: (count: number) => void
            };
        }>;
        'league-filter-sheet': SheetDefinition<{
            payload: {
                sportsDropdown: any,
                selectedSportId: any,
                setSelectedSportId: any,
                selectedDate: any,
                setSelectedDate: any,
                statusDropdown: any,
                selectedStatus: any,
                setSelectedStatus: any,
                typeDropdown: any,
                selectedType: any,
                setSelectedType: any,
                genderDropdown: any,
                selectedGender: any,
                setSelectedGender: any,
                onFilterPress: any
            };
        }>;
        'program-filter-sheet': SheetDefinition<{
            payload: {
                selectedDate: any,
                setSelectedDate: any,
                selectedDateTo: any,
                setSelectedDateTo: any,
                recurring: any,
                setRecurring: any,
                sportsDropdown: any,
                selectedSportId: any,
                setSelectedSportId: any,
                typesDropdown: any,
                selectedTypeId: any,
                setSelectedTypeId: any,
                levelsDropdown: any,
                selectedLevelId: any,
                setSelectedLevelId: any,
                canManage: any,
                statusDropdown: any,
                selectedStatus: any,
                setSelectedStatus: any,
                onFilterPress: any
            };
        }>;
        'do-not-match-list-sheet': SheetDefinition<{
            payload: {
                facilityId?: number,
                currentUserId?: number
            };
        }>;
        'share-profile-sheet': SheetDefinition<{
            payload: {
                shareUrl: string,
                memberName?: string,
                title?: string,
                copiedMessage?: string
            };
        }>;
        'add-family-member-sheet': SheetDefinition<{
            payload: {
                facilityId?: number,
                membershipId?: number,
                currentUserId?: number,
                slots?: { adultsUsed: number, adultsMax: number, childrenUsed: number, childrenMax: number },
                onSuccess?: () => void
            };
        }>;
        'edit-family-member-sheet': SheetDefinition<{
            payload: {
                member?: any,
                remainingAdults?: number,
                remainingChildren?: number,
                onSuccess?: () => void
            };
        }>;
        'family-activity-filter-sheet': SheetDefinition<{
            payload: {
                memberOptions?: any[],
                selectedMember?: any,
                setSelectedMember?: (item: any) => void,
                actionOptions?: any[],
                selectedAction?: any,
                setSelectedAction?: (item: any) => void,
                selectedDate?: string,
                setSelectedDate?: (date: string) => void
            };
        }>;
        'racquet-actions-sheet': SheetDefinition<{
            payload: {
                onRequestService?: () => void,
                onEdit?: () => void,
                onDelete?: () => void
            };
        }>;
        'select-racquet-sheet': SheetDefinition<{
            payload: {
                racquets: {
                    id: string,
                    name: string,
                    subtitle: string,
                    badgeLabel: string,
                    badgeVariant: 'fresh' | 'overdue',
                    mains: string,
                    crosses: string,
                    frequency: string
                }[],
                selectedId?: string,
                onSelect?: (racquet: any) => void,
                onAddRacquet?: () => void,
                onOpenActions?: (racquet: any) => void
            };
        }>;
        'service-request-actions-sheet': SheetDefinition<{
            payload: {
                canEdit?: boolean,
                onEdit?: () => void,
                onCancel?: () => void
            };
        }>;
        'leave-occurrence-sheet': SheetDefinition<{
            payload: {
                label: string,
                onLeave?: () => void
            };
        }>;
        'leave-waitlist-sheet': SheetDefinition<{
            payload: {
                label?: string,
                onLeave?: () => void
            };
        }>;
        'admin-occurrence-menu-sheet': SheetDefinition<{
            payload: {
                title?: string,
                editLabel?: string,
                onEdit?: () => void,
                onManageParticipants?: () => void,
                onCancel?: () => void,
                cancelLabel?: string
            };
        }>;
        'charge-service-request-sheet': SheetDefinition<{
            payload: {
                requestId: number,
                amount: number,
                userId: number,
                facilityId?: number,
                firstName?: string,
                email?: string,
                onSuccess?: () => void
            };
        }>;
        'court-rules-sheet': SheetDefinition<{
            payload: {
                courtName?: string,
                rules?: string
            };
        }>;
        'reserve-for-sheet': SheetDefinition<{
            payload: {
                search: (query: string, signal: AbortSignal) => Promise<memberResType[]>,
                onSelect: (item: memberResType) => void,
                onAddNew?: () => void
            };
        }>;
    }
}

export const Sheets = () => {
    return <SheetRegister sheets={{
        'reservation-filter-sheet': ReservationFilterSheet,
        'switch-club-sheet': SwitchClubSheet,
        'reservation-detail-sheet': ReservationDetailSheet,
        'rental-detail-sheet': RentalDetailSheet,
        'program-detail-sheet': ProgramDetailSheet,
        'comments-sheet': CommentsSheet,
        'league-filter-sheet': LeagueFilterSheet,
        'program-filter-sheet': ProgramFilterSheet,
        'do-not-match-list-sheet': DoNotMatchListSheet,
        'share-profile-sheet': ShareProfileSheet,
        'add-family-member-sheet': AddFamilyMemberSheet,
        'edit-family-member-sheet': EditFamilyMemberSheet,
        'family-activity-filter-sheet': FamilyActivityFilterSheet,
        'racquet-actions-sheet': RacquetActionsSheet,
        'select-racquet-sheet': SelectRacquetSheet,
        'service-request-actions-sheet': ServiceRequestActionsSheet,
        'leave-occurrence-sheet': LeaveOccurrenceSheet,
        'leave-waitlist-sheet': LeaveWaitlistSheet,
        'admin-occurrence-menu-sheet': AdminOccurrenceMenuSheet,
        'charge-service-request-sheet': ChargeServiceRequestSheet,
        'court-rules-sheet': CourtRulesSheet,
        'reserve-for-sheet': ReserveForSheet,
    }} />
}
