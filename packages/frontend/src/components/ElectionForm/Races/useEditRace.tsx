import { useEffect } from 'react'
import { useState } from "react"

import { ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';
import { raceDefaults, useManagerDefaults } from '../../ManagerDefaults';
import { scrollToElement } from '../../util';
import useElection from '../../ElectionContextProvider';
import { Race as iRace } from '@equal-vote/star-vote-shared/domain_model/Race';
import structuredClone from '@ungap/structured-clone';
import { makeID, ID_PREFIXES, ID_LENGTHS } from '@equal-vote/star-vote-shared/utils/makeID';
import { Candidate } from '@equal-vote/star-vote-shared/domain_model/Candidate';

export interface RaceErrors {
    raceTitle?: string,
    raceDescription?: string,
    candidates?: string
    votingMethod?: string,
}

export const makeDefaultRace = (preferences: ManagerPreferences = {}) => ({
    title: '',
    description: '',
    race_id: '',
    ...raceDefaults(preferences),
    candidates: [
        { 
            candidate_id: makeID(ID_PREFIXES.CANDIDATE, ID_LENGTHS.CANDIDATE),
            candidate_name: ''
        },
    ] as Candidate[],
    precincts: undefined,
} as iRace);

export const useEditRace = (
    race: iRace | null,
    race_index: number,
    open=false,
) => {
    const { election, t } = useElection()
    const preferences = useManagerDefaults();
    
    const [editedRace, setEditedRace] = useState(() => race ?? makeDefaultRace(preferences))
    const [errors, setErrors] = useState({
        raceTitle: '',
        raceDescription: '',
        candidates: '',
        votingMethod: '',
    } as RaceErrors)

    useEffect(() => {
        setEditedRace(race ?? makeDefaultRace(preferences))
        setErrors({
            raceTitle: '',
            raceDescription: '',
            candidates: '',
            votingMethod: '',
        })
    }, [race, race_index, open])

    const applyRaceUpdate = (updateFunc: (race: iRace) => void) => {
        const raceCopy: iRace = structuredClone(editedRace)
        updateFunc(raceCopy)
        setEditedRace(raceCopy)
    };

    const resetRace = () => setEditedRace(
        makeDefaultRace(preferences)
    )

    const validateRace = () => {
        let isValid = true
        const newErrors: RaceErrors = {}

        if (!editedRace.title) {
            newErrors.raceTitle = t('edit_race.errors.title_required');
            isValid = false;
        }
        else if (editedRace.title.length < 3 || editedRace.title.length > 256) {
            newErrors.raceTitle = t('edit_race.errors.title_length');
            isValid = false;
        }
        if (editedRace.description && editedRace.description.length > 1000) {
            newErrors.raceDescription = t('edit_race.errors.description_length');
            isValid = false;
        }
        if (election.races.some(race => {
            // Check if the race ID is the same
            if (race.race_id != editedRace.race_id) {
                // Check if the title is the same
                if (race.title === editedRace.title) return true;
                return false;
            }
        })) {
            newErrors.raceTitle = t('edit_race.errors.unique_title');
            isValid = false;
        }
        
        if (editedRace.voting_method === undefined || !editedRace.num_winners) {
            newErrors.votingMethod = t('edit_race.errors.method_required');
            isValid = false;
        }        

        const numCandidates = editedRace.candidates.filter(candidate => candidate.candidate_name !== '').length
        const uniqueCandidates = new Set(editedRace.candidates.filter(candidate => candidate.candidate_name !== '').map(candidate => candidate.candidate_name))
        if (numCandidates < 2) {
            newErrors.candidates = t('edit_race.errors.min_candidates');
            isValid = false;
        }else if (editedRace.num_winners > numCandidates) {
            newErrors.candidates = t('edit_race.errors.too_many_winners');
            isValid = false;
        }else if (numCandidates !== uniqueCandidates.size) {
            newErrors.candidates = t('edit_race.errors.unique_candidates');
            isValid = false;
        }else if (editedRace.candidates.some(candidate => candidate.candidate_name === '')) {
            newErrors.candidates = t('edit_race.errors.candidate_names');
            isValid = false;
        }

        setErrors(errors => ({ ...errors, ...newErrors }))

        // Don't move the form mid-click if the manager is already correcting a saved winner count.
        if (!isValid) scrollToElement(() => document.querySelectorAll('.Mui-error'), { cancelOnUserInput: true })

        return isValid
    }

    return { editedRace, resetRace, errors, setErrors, applyRaceUpdate, validateRace }
}
