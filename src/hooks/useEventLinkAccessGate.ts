import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { verifyEventLinkAccessAction } from '../services/V1/actions';

export type EventLinkGateStatus = 'none' | 'locked' | 'unlocked' | 'invalid';

const initialStatus = (token?: string | null): EventLinkGateStatus => {
  if (!token) return 'none';
  return 'locked';
};

/** Password gate for an event opened through a shared enrollment link; inert ('none') without a token. */
export const useEventLinkAccessGate = (token?: string | null) => {
  const { t } = useTranslation();
  const [status, setStatus] = useState<EventLinkGateStatus>(() => initialStatus(token));
  const [password, setPassword] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    setStatus(initialStatus(token));
    setPassword('');
    setVerifyError('');
  }, [token]);

  const verify = useCallback(async () => {
    if (!token || isVerifying) return;
    if (!password) {
      setVerifyError(t('enter_password'));
      return;
    }
    setIsVerifying(true);
    setVerifyError('');
    try {
      await verifyEventLinkAccessAction({ token, password });
      if (isMounted.current) setStatus('unlocked');
    } catch (e: any) {
      if (!isMounted.current) return;
      setStatus('invalid');
      setVerifyError(
        e?.response?.data?.message || e?.message || t('event_link_invalid_password'),
      );
    } finally {
      if (isMounted.current) setIsVerifying(false);
    }
  }, [token, password, isVerifying, t]);

  const onChangePassword = useCallback((value: string) => {
    setVerifyError('');
    setPassword(value);
  }, []);

  return {
    status,
    password,
    onChangePassword,
    isVerifying,
    verifyError,
    verify,
  };
};
