import { useState } from 'react';
import { Alert, Box, Button, Container, Divider, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { compatibleWinners, ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';
import { methodValueToTextKey, VotingMethod } from '@equal-vote/star-vote-shared/domain_model/Race';
import useAuthSession from '../AuthSessionContextProvider';
import { preferenceMethods, preferencesUrl, useManagerDefaults, WithManagerDefaults } from '../ManagerDefaults';
import useFetch from '../../hooks/useFetch';
import { PrimaryButton } from '../styles';

export default function ManagerPreferencesPage() {
    const auth = useAuthSession();
    const { t } = useTranslation();
    return <Container maxWidth="sm" sx={{ py: { xs: 3, sm: 6 } }}>
        <Typography variant="overline" color="text.secondary">{t('manager_preferences.user_settings')}</Typography>
        <Typography variant="h4" component="h1" gutterBottom>{t('manager_preferences.title')}</Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>{t('manager_preferences.description')}</Typography>
        {auth.isLoggedIn() ?
            <WithManagerDefaults editing><PreferencesForm /></WithManagerDefaults>
            : <PrimaryButton onClick={auth.openLogin}>{t('nav.sign_in')}</PrimaryButton>}
    </Container>;
}

function PreferencesForm() {
    const { t } = useTranslation();
    const initial = useManagerDefaults();
    const [draft, setDraft] = useState(initial);
    const [saved, setSaved] = useState(false);
    const { makeRequest, isPending } = useFetch<ManagerPreferences, ManagerPreferences>(preferencesUrl, 'put');
    const update = (change: ManagerPreferences) => {
        setSaved(false);
        setDraft(current => ({ ...current, ...change }));
    };
    const available = !draft.voting_method || preferenceMethods.some(method => method === draft.voting_method);
    const compatible = available && compatibleWinners(draft.voting_method, draft.num_winners);
    const save = async () => {
        if (isPending || !compatible) return;
        const result = await makeRequest(draft);
        if (result !== false) {
            setDraft(result);
            setSaved(true);
        }
    };

    const choice = (key: 'random_candidate_order' | 'require_instruction_confirmation' | 'public_results' | 'is_public') => (
        <TextField select fullWidth label={t('manager_preferences.' + key)}
            value={String(draft[key] ?? '')} disabled={isPending}
            helperText={t('manager_preferences.' + key + '_help')}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            onChange={event => update({ [key]: event.target.value === '' ? undefined : event.target.value === 'true' })}>
            <MenuItem value="">{t('manager_preferences.site_default')}</MenuItem>
            <MenuItem value="true">{t('manager_preferences.on')}</MenuItem>
            <MenuItem value="false">{t('manager_preferences.off')}</MenuItem>
        </TextField>
    );

    return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={3} component="form" onSubmit={event => { event.preventDefault(); void save(); }}>
            <Typography variant="h6" component="h2">{t('manager_preferences.elections')}</Typography>
            {choice('random_candidate_order')}
            {choice('require_instruction_confirmation')}
            {choice('public_results')}
            {choice('is_public')}
            <Typography variant="body2" color="text.secondary">{t('manager_preferences.visibility_help')}</Typography>
            <Divider />
            <Typography variant="h6" component="h2">{t('manager_preferences.races')}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField select fullWidth label={t('manager_preferences.method')}
                    disabled={isPending} error={!compatible}
                    value={available ? draft.voting_method ?? '' : ''}
                    slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                    onChange={event => update({ voting_method: (event.target.value || undefined) as VotingMethod })}>
                    <MenuItem value="">{t('manager_preferences.site_default')}</MenuItem>
                    {preferenceMethods.map(method =>
                        <MenuItem key={method} value={method}>{t('methods.' + methodValueToTextKey[method] + '.full_name')}</MenuItem>
                    )}
                </TextField>
                <TextField label={t('manager_preferences.winners')} type="number"
                    disabled={isPending} sx={{ width: { xs: '100%', sm: '54%' } }}
                    value={draft.num_winners ?? ''} placeholder={t('manager_preferences.site_default')}
                    slotProps={{ htmlInput: { min: 1, max: 100, step: 1 }, inputLabel: { shrink: true } }}
                    onChange={event => update({ num_winners: event.target.value === '' ? undefined : Number(event.target.value) })} />
            </Stack>
            {!compatible && <Alert severity="warning">{t('manager_preferences.incompatible')}</Alert>}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1 }}>
                <Button disabled={isPending} onClick={() => { setSaved(false); setDraft({}); }}>{t('manager_preferences.reset')}</Button>
                <PrimaryButton type="submit" disabled={!compatible || isPending}>{t('manager_preferences.save')}</PrimaryButton>
            </Box>
            {saved && <Alert severity="success">
                {t('manager_preferences.saved')} <Button href="/new_election" size="small">{t('nav.new_election')}</Button>
            </Alert>}
        </Stack>
    </Paper>;
}
