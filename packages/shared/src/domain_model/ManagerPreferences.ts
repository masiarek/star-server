import { validVotingMethods, VotingMethod } from './Race';

// Omitting a choice means "use the site default". False is an explicit choice.
export interface ManagerPreferences {
    random_candidate_order?: boolean;
    require_instruction_confirmation?: boolean;
    public_results?: boolean;
    is_public?: boolean;
    num_winners?: number;
    voting_method?: VotingMethod;
}

export function compatibleWinners(method?: VotingMethod, count?: number): boolean {
    return count !== 1 || (method !== 'STAR_PR' && method !== 'STV');
}

export function isManagerPreferences(input: unknown): input is ManagerPreferences {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
    for (const [key, value] of Object.entries(input)) {
        switch (key) {
            case 'random_candidate_order':
            case 'require_instruction_confirmation':
            case 'public_results':
            case 'is_public':
                if (typeof value !== 'boolean') return false;
                break;
            case 'num_winners':
                if (!Number.isInteger(value) || value < 1 || value > 100) return false;
                break;
            case 'voting_method':
                if (!validVotingMethods.includes(value)) return false;
                break;
            default:
                return false;
        }
    }
    const { voting_method, num_winners } = input as ManagerPreferences;
    return compatibleWinners(voting_method, num_winners);
}
