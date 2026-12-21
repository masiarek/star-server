import { useEffect, useMemo } from 'react'
import { Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Election } from "@equal-vote/star-vote-shared/domain_model/Election"
import useAuthSession from '../AuthSessionContextProvider';
import { useClaimElection, useGetElections } from '../../hooks/useAPI';
import { useNavigate } from 'react-router';
import EnhancedTable from '../EnhancedTable';
import { PrimaryButton } from '../styles';
import useSnackbar from '../SnackbarContext';
import { useSessionStorage } from '~/hooks/useSessionStorage';
import { useCookie } from '~/hooks/useCookie';

const ElectionsYouManage = () => {
    const navigate = useNavigate();
    const authSession = useAuthSession()
    const loggedIn = authSession.isLoggedIn()
    const { t } = useTranslation()
    const { setSnack } = useSnackbar()

    const { data, isPending, makeRequest: fetchElections } = useGetElections()

    // Note: We handle the claim flow here since it's the first page after login
    const [electionToClaim, setElectionToClaim] = useSessionStorage('election_to_claim', '');
    const [claimKey, setClaimKey] = useCookie(`${electionToClaim}_claim_key`, '');
    const {makeRequest: claim} = useClaimElection(electionToClaim);

    // Claim and fetch are in the same useEffect so that we can guarantee the correct sequence
    useEffect(() => {
        if (!loggedIn) return;
        if(electionToClaim && !claimKey){
            setElectionToClaim('');
        }
        if(electionToClaim && claimKey){
            claim({claim_key: claimKey}).then(res => {
                if(res !== false){
                    setSnack({
                        message: `Election has been claimed to your account`,
                        severity: 'success',
                        open: true,
                        autoHideDuration: 6000,
                    })
                    setClaimKey(null);
                }
            }).finally(() => setElectionToClaim(''))
            return;
        }
        fetchElections();
    }, [loggedIn, electionToClaim])

    const userEmail = authSession.getIdField('email')
    const id = authSession.getIdField('sub')
    const getRoles = (election: Election) => {
        const roles = []
        if (election.owner_id === id) {
            roles.push('Owner')
        }
        if (election.admin_ids?.includes(userEmail)) {
            roles.push('Admin')
        }
        if (election.audit_ids?.includes(userEmail)) {
            roles.push('Auditor')
        }
        if (election.credential_ids?.includes(userEmail)) {
            roles.push('Credentialer')
        }
        return roles.join(', ')
    }

    const managedElectionsData = useMemo(() => {
        if(data?.elections_as_official){
            return data.elections_as_official.map(election => ({
               ...election,
               roles: getRoles(election)
            }));
        }else{
            return [];
        }
    }, [data]);
            
    if (!loggedIn && !authSession.isRestoringSession) {
        return (
            <Stack component="main" spacing={2} sx={{ alignItems: 'center', textAlign: 'center', px: 2, py: 6 }}>
                <Typography component="h1" variant="h4">{t('nav.my_elections')}</Typography>
                <Typography>{t('manage_elections.sign_in_prompt')}</Typography>
                <PrimaryButton onClick={authSession.openLogin}>{t('nav.sign_in')}</PrimaryButton>
            </Stack>
        )
    }

    return <EnhancedTable
        title={t('nav.my_elections')}
        headKeys={['title', 'update_date', 'election_state', 'start_time', 'end_time', 'description']}
        isPending={authSession.isRestoringSession || isPending || Boolean(electionToClaim)}
        pendingMessage={t('manage_elections.loading')}
        data={managedElectionsData}
        handleOnClick={(row) => navigate(`/${String(row.raw.election_id)}`)}
        defaultSortBy='update_date'
        emptyContent={<>You don&apos;t have any elections yet<br/><PrimaryButton onClick={() => navigate('/new_election')}>Create Election</PrimaryButton></>}
    />
}

export default ElectionsYouManage
