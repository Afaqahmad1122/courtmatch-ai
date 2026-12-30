import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Input from './TextInput';
import DropdownComponent from './DropdownComponent';
import font from '../constants/font.style';
import { guardianRelationships } from '../constants/data';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

// "Who is this waiver for" radio toggle + the parent/guardian name & relationship
// fields shown when signing on behalf of a minor. Shared by SignWaiverModal
// (Recurring/Session program enrollment, check-in flows) and PublicProgramEnroll
// (Public program enrollment) so both capture identical minor/guardian data.

type SigningForToggleProps = {
  signingFor: 'self' | 'minor';
  onSigningForChange: (value: 'self' | 'minor') => void;
};

export const SigningForToggle: React.FC<SigningForToggleProps> = ({ signingFor, onSigningForChange }) => {
  const isMinor = signingFor === 'minor';
  return (
    <>
      <Text style={styles.formHeading}>Signing for:</Text>
      <View style={{ gap: normalize(12) }}>
        <Pressable style={styles.radioRow} onPress={() => onSigningForChange('self')}>
          <View style={styles.radioOuter}>{!isMinor ? <View style={styles.radioInner} /> : null}</View>
          <Text style={styles.radioLabel}>Myself</Text>
        </Pressable>
        <Pressable style={styles.radioRow} onPress={() => onSigningForChange('minor')}>
          <View style={styles.radioOuter}>{isMinor ? <View style={styles.radioInner} /> : null}</View>
          <Text style={styles.radioLabel}>For a minor (I'm the parent/guardian)</Text>
        </Pressable>
      </View>
    </>
  );
};

type GuardianFieldsProps = {
  guardianFirstName: string;
  onGuardianFirstNameChange: (value: string) => void;
  guardianLastName: string;
  onGuardianLastNameChange: (value: string) => void;
  guardianRelationship: string;
  onGuardianRelationshipChange: (value: string) => void;
  guardianRelationshipOther: string;
  onGuardianRelationshipOtherChange: (value: string) => void;
};

export const GuardianFields: React.FC<GuardianFieldsProps> = ({
  guardianFirstName,
  onGuardianFirstNameChange,
  guardianLastName,
  onGuardianLastNameChange,
  guardianRelationship,
  onGuardianRelationshipChange,
  guardianRelationshipOther,
  onGuardianRelationshipOtherChange,
}) => {
  const isOtherRelationship = guardianRelationship === 'Other';
  return (
    <>
      <Text style={styles.formHeading}>Parent/Guardian</Text>
      <View style={{ width: '100%', gap: normalize(12) }}>
        <Input placeholder="First Name" value={guardianFirstName} onChangeText={onGuardianFirstNameChange} />
        <Input placeholder="Last Name" value={guardianLastName} onChangeText={onGuardianLastNameChange} />
        <DropdownComponent
          label="Relationship to Participant"
          placeHolder="Select relationship"
          disabled={false}
          required
          data={guardianRelationships}
          value={guardianRelationship ? { label: guardianRelationship, value: guardianRelationship } : undefined}
          onValueChange={item => onGuardianRelationshipChange(item.value)}
        />
        {isOtherRelationship ? (
          <Input
            placeholder="Please specify relationship"
            value={guardianRelationshipOther}
            onChangeText={onGuardianRelationshipOtherChange}
          />
        ) : null}
      </View>
    </>
  );
};

type WaiverGuardianFieldsProps = SigningForToggleProps & GuardianFieldsProps;

// Convenience combination for screens with no content between the toggle and
// the guardian fields (e.g. PublicProgramEnroll). SignWaiverModal renders
// SigningForToggle and GuardianFields separately since its Participant fields
// sit between them.
const WaiverGuardianFields: React.FC<WaiverGuardianFieldsProps> = ({ signingFor, onSigningForChange, ...guardianProps }) => (
  <>
    <SigningForToggle signingFor={signingFor} onSigningForChange={onSigningForChange} />
    {signingFor === 'minor' ? <GuardianFields {...guardianProps} /> : null}
  </>
);

export default WaiverGuardianFields;

// Resolves the relationship value to submit: the picked option, or the typed
// free-text value when "Other" was selected.
export const resolveGuardianRelationship = (
  guardianRelationship: string,
  guardianRelationshipOther: string,
) => (guardianRelationship === 'Other' ? guardianRelationshipOther.trim() : guardianRelationship);

const styles = StyleSheet.create({
  formHeading: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginTop: normalize(20),
    marginBottom: normalize(12),
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(10),
  },
  radioOuter: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(10),
    borderWidth: normalize(1.5),
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: normalize(10),
    height: normalize(10),
    borderRadius: normalize(5),
    backgroundColor: myColors.primary,
  },
  radioLabel: {
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral30,
    flexShrink: 1,
  },
});
