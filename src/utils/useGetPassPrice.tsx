import {useEffect, useState} from 'react';
import moment from 'moment';
import {useAppSelector} from '../redux/hooks';

const useGetPassPrice = () => {
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const {userMemberships} = useAppSelector(state => state.userReducer);

  const [price, setPrice] = useState(0);
  useEffect(() => {
    const membershipInfo =
      userMemberships?.find(
        x => x.membership.facilityMembership.facilityId == clubInfo?.id,
      )?.endTime > moment().unix()
        ? userMemberships?.find(
            x => x.membership.facilityMembership.facilityId == clubInfo?.id,
          )?.membership?.facilityMembership
        : null;
    const fee = +clubInfo?.passPrice;
    const discount = membershipInfo?.discountPass;
    const amount = fee;
    const oldAmount = discount > 0 ? (fee * (100 - discount)) / 100 : 0;
    const totalAmount = oldAmount > 0 ? oldAmount : amount;
    setPrice(totalAmount);
  }, [clubInfo, userMemberships]); // Empty array ensures that effect is only run on mount

  return price;
};

export default useGetPassPrice;
