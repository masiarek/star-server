import { createContext, ReactNode, useContext, useEffect, useRef } from 'react';
import { Alert, LinearProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ManagerPreferences, compatibleWinners } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';
import { validVotingMethods } from '@equal-vote/star-vote-shared/domain_model/Race';
import useAuthSession from './AuthSessionContextProvider';
import useFetch from '../hooks/useFetch';

export const preferencesUrl = '/API/Me/manager-preferences';
const Defaults = createContext<ManagerPreferences>({});
export const useManagerDefaults = () => useContext(Defaults);

// Keep the beta-only STV option out of persistent defaults.
export const preferenceMethods = validVotingMethods.filter(method => method !== 'STV');

export function raceDefaults({ voting_method, num_winners }: ManagerPreferences) {
    const available = preferenceMethods.some(method => method === voting_method);
    return {
        num_winners,
        voting_method: num_winners && available && compatibleWinners(voting_method, num_winners)
            ? voting_method : undefined,
    };
}

interface Props {
    children: ReactNode;
    editing?: boolean;
}

// Load before constructing a draft so a late response can never overwrite an edit.
export function WithManagerDefaults(props: Props) {
    const auth = useAuthSession();
    const subject = auth.getIdField('sub');
    if (!subject) return <>{props.children}</>;
    return <LoadDefaults key={subject} {...props} />;
}

function LoadDefaults({ children, editing }: Props) {
    const { data, error, makeRequest } = useFetch<undefined, ManagerPreferences>(preferencesUrl, 'get');
    const { t } = useTranslation();
    const requested = useRef(false);
    useEffect(() => {
        if (requested.current) return;
        requested.current = true;
        void makeRequest();
    }, [makeRequest]);

    if (error) return editing
        ? <Alert severity="error">{t('manager_preferences.load_error')}</Alert>
        : <>{children}</>;
    if (!data) return <LinearProgress />;
    return <Defaults.Provider value={data}>{children}</Defaults.Provider>;
}
