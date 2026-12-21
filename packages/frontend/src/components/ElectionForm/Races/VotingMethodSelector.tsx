import { ExpandLess, ExpandMore } from "@mui/icons-material";
import { Box, FormControlLabel, FormHelperText, IconButton, Radio, RadioGroup, TextField, Typography } from "@mui/material"
import { useEffect, useState } from "react";
import { PrimaryButton, SecondaryButton, UtilityButton } from "~/components/styles";
import { TransitionBox, useSubstitutedTranslation } from "~/components/util"
import EditIcon from '@mui/icons-material/Edit';
import { preferenceMethods, useManagerDefaults } from '../../ManagerDefaults';
import { methodValueToTextKey, type VotingMethod } from "@equal-vote/star-vote-shared/domain_model/Race";

import type { IElectionContext } from "~/components/ElectionContextProvider";
import type { useEditRace } from "./useEditRace";

type VotingMethodSelectorProps = Pick<ReturnType<typeof useEditRace>, 'editedRace' | 'setErrors' | 'errors' | 'applyRaceUpdate'> & {
    election: IElectionContext['election'];
    isDisabled: boolean;
    open: boolean;
};

type MethodStep = 'unset' | 'family' | 'num_winners' | 'method' | 'done';

export default function VotingMethodSelector({election, editedRace, isDisabled, setErrors, errors, applyRaceUpdate, open}: VotingMethodSelectorProps) {
    const { t } = useSubstitutedTranslation();
    const votingMethod = editedRace.voting_method;
    const PR_METHODS = ['STV', 'STAR_PR'];
    const defaults = useManagerDefaults();
    const [useSavedMethod, setUseSavedMethod] = useState(!votingMethod);
    const savedMethod = useSavedMethod ? preferenceMethods.find(method => method === defaults.voting_method) : undefined;
    const startingStep: MethodStep = votingMethod ? 'done'
        : editedRace.num_winners === 1 ? 'method'
        : editedRace.num_winners || savedMethod ? 'family' : 'unset';
    const [methodStep, innerSetMethodStep] = useState<MethodStep>(startingStep);
    const [inputtedWinners, setInputtedWinners] = useState(String(editedRace.num_winners ?? 1));
    const [showAllMethods, setShowAllMethods] = useState(false)
    const [methodFamily, setMethodFamily] = useState<string>(
        editedRace.num_winners === 1 ? 'single_winner'
        : !votingMethod ? undefined
        : PR_METHODS.includes(votingMethod) ? 'proportional_multi_winner' : 'bloc_multi_winner'
    )

    useEffect(() => {
        if (open) innerSetMethodStep(startingStep);
    }, [open])

    const setMethodStep = (step: MethodStep) => {
        if (step === 'done') setUseSavedMethod(false);
        setErrors({...errors, votingMethod: ''})
        applyRaceUpdate(race => {
            if(step == 'unset' || step == 'family'){
                race.num_winners = undefined;
                setMethodFamily(undefined);
                setInputtedWinners('');
            }
            if(step == 'unset' || step == 'family' || step == 'num_winners' || step == 'method'){
                race.voting_method = undefined;
                setShowAllMethods(false);
            }
        });
        setTimeout(() => {
            innerSetMethodStep(step)
        }, 100);
    }

    // A method saved alone can be applied after the manager chooses a compatible family.
    const chooseMethod = (family: string, count: number) => {
        const compatible = savedMethod && PR_METHODS.includes(savedMethod) === (family === 'proportional_multi_winner');
        setMethodStep(compatible ? 'done' : 'method');
        applyRaceUpdate(race => {
            race.num_winners = count;
            race.voting_method = compatible ? savedMethod : undefined;
        });
    };

    const MethodBullet = ({ value, disabled }: { value: string, disabled: boolean }) => <>
        <FormControlLabel value={value} disabled={disabled} control={
            <Radio onClick={() => setMethodStep('done')}/>
        } label={t(`edit_race.methods.${methodValueToTextKey[value]}.title`)} sx={{ mb: 0, pb: 0 }} />
        <FormHelperText sx={{ pl: 4, mt: -1 }}>
            {t(`edit_race.methods.${methodValueToTextKey[value]}.description`)}
        </FormHelperText>
    </>

    const FamilyPage = () => <>
        <Typography id="num-winners-label" gutterBottom component="p">
            {t('edit_race.family_question')}
        </Typography>
        <RadioGroup
            aria-labelledby="method-family-radio-group"
            name="method-family-radio-buttons-group"
            value={methodFamily}
            onChange={(e) => {
                const family = e.target.value;
                setMethodFamily(family);
                if (family === 'single_winner') {
                    chooseMethod(family, 1);
                } else {
                    const count = defaults.num_winners > 1 ? defaults.num_winners : 2;
                    setInputtedWinners(String(count));
                    setMethodStep('num_winners');
                    applyRaceUpdate(race => { race.num_winners = count; });
                }
            }}
        >
            <FormControlLabel
                value="single_winner"
                disabled={isDisabled}
                control={<Radio />}
                label={t('edit_race.single_winner')}
                sx={{ mb: 0, pb: 0 }}
            />
            <FormControlLabel
                value="bloc_multi_winner"
                disabled={isDisabled}
                control={<Radio />}
                label={t('edit_race.bloc_multi_winner')}
                sx={{ mb: 0, pb: 0 }}
            />
            <FormControlLabel
                value="proportional_multi_winner"
                disabled={isDisabled}
                control={<Radio />}
                label={t('edit_race.proportional_multi_winner')}
                sx={{ mb: 0, pb: 0 }}
            />
        </RadioGroup>
    </>

    const NumWinnersPage = () => <>
        <Box sx={{ width: '100%', display: "flex", flexDirection: "row", gap: 3 }}>
            <Typography id="num-winners-label" gutterBottom component="p" sx={{ marginTop: 2 }}>
                {t('edit_race.number_of_winners')}:
            </Typography>
            <TextField id='num-winners' type="number" fullWidth value={inputtedWinners} sx={{
                    p: 0,
                    boxShadow: 2,
                    width: '100px',
                    my: 1,
                }} onChange={(e) => {
                    setInputtedWinners(e.target.value);

                    if(e.target.value == '' || parseInt(e.target.value) < 1){
                        return;
                    }

                    if(e.target.value != '') applyRaceUpdate(race => { race.num_winners =  parseInt(e.target.value) });
                }} slotProps={{ input: {
                    inputProps: {
                        min: 2,
                        "aria-labelledby": "num-winners-label",
                    }
                } }}/>
        </Box>
        <Box sx={{ width: '100%', display: "flex", flexDirection: "row", justifyContent: "flex-end", gap: 1 }}>
            <SecondaryButton onClick={() => {
                setMethodStep('family')
            }}>{t('edit_race.back')}</SecondaryButton>
            <PrimaryButton disabled={!Number.isInteger(Number(inputtedWinners)) || Number(inputtedWinners) < 2 || Number(inputtedWinners) > 100} onClick={() => {
                chooseMethod(methodFamily, Number(inputtedWinners));
            }}>{t('wizard.next')}</PrimaryButton>
        </Box>
    </>

    const VotingMethodPage = () => <>
        <Typography>{t('edit_race.which_voting_method')}</Typography>
        <RadioGroup
            aria-labelledby="voting-method-radio-group"
            name="voter-method-radio-buttons-group"
            value={votingMethod}
            onChange={(e) => applyRaceUpdate(race => { race.voting_method = e.target.value as VotingMethod; })}
        >
            {methodFamily == 'proportional_multi_winner' ?
                <MethodBullet value='STAR_PR' disabled={isDisabled} />
                : <>
                    <MethodBullet value='STAR' disabled={isDisabled} />
                    <MethodBullet value='RankedRobin' disabled={isDisabled} />
                    <MethodBullet value='Approval' disabled={isDisabled} />
                </>}

            <Box sx={{ width: '100%', ml: -1, display: "flex", justifyContent: "left", alignItems: "center" }}>
                {showAllMethods &&
                    <IconButton aria-labelledby='more-options' disabled={election.state != 'draft'} onClick={() => setShowAllMethods(false)}>
                        <ExpandMore />
                    </IconButton>}
                {!showAllMethods &&
                    <IconButton aria-label='more-options' disabled={election.state != 'draft'} onClick={() => setShowAllMethods(true) }>
                        <ExpandLess />
                    </IconButton>}
                <Typography variant="body1" id={'more-options'} >
                    {t('edit_race.more_options')}
                </Typography>
            </Box>
            <Box sx={{
                height: showAllMethods ? 'auto' : 0,
                opacity: showAllMethods ? 1 : 0,
                overflow: 'hidden',
                transition: 'height .4s, opacity .7s',
                textAlign: 'left', // this is necessary to keep the items under more options aligned left
            }}>
                <Box sx={{ width: '100%', pl: 4, mt: -1, display: "flex", justifyContent: "left", alignItems: "center" }}>

                    {/*<FormHelperText >
                        These voting methods do not guarantee every voter an equally powerful vote if there are more than two candidates.
                    </FormHelperText>*/}
                </Box>

                {methodFamily == 'proportional_multi_winner' ?
                    <MethodBullet value='STV' disabled={isDisabled} />
                    : <>
                        <MethodBullet value='Plurality' disabled={isDisabled} />
                        <MethodBullet value='IRV' disabled={isDisabled} />
                    </>}
            </Box>
        </RadioGroup>
        <Box sx={{ display: "flex", flexDirection: "row", justifyContent: "flex-end", gap: 1 }}>
            <SecondaryButton onClick={() => {
                setMethodStep(methodFamily === 'single_winner' ? 'family' : 'num_winners')
            }}>{t('edit_race.back')}</SecondaryButton>
        </Box>
    </>

    return <Box>
        <Typography variant='h6'>{t('manager_preferences.method')}</Typography>
        {(methodStep === 'unset' || methodStep === 'done') && <UtilityButton onClick={() => setMethodStep('family')}>
            <EditIcon sx={{scale: 1, mr: 1}}/>
            {methodStep === 'done' && votingMethod && methodFamily
                ? t(`edit_race.summary.${methodFamily}`, {
                    method: t(`methods.${methodValueToTextKey[votingMethod]}.full_name`),
                    count: editedRace.num_winners,
                })
                : t('edit_race.select_method')}
        </UtilityButton>}
        <FormHelperText error sx={{ pl: 1}}>
            {errors.votingMethod}
        </FormHelperText>

        {/* Let the active step size the form as translated labels wrap. */}
        <Box sx={{ position: 'relative' }}>
            <TransitionBox absolute={methodStep !== 'family'} enabled={methodStep === 'family'}>
                <FamilyPage/>
            </TransitionBox>
            <TransitionBox absolute={methodStep !== 'num_winners'} enabled={methodStep === 'num_winners'}>
                <NumWinnersPage/>
            </TransitionBox>
            <TransitionBox absolute={methodStep !== 'method'} enabled={methodStep === 'method'}>
                <VotingMethodPage/>
            </TransitionBox>
        </Box>
    </Box>
}
