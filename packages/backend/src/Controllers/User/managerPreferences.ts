import { Response } from 'express';
import { isManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';
import { IRequest } from '../../IRequest';
import { readPreferences, replacePreferences } from '../../Models/ManagerPreferences';
import { responseErr } from '../../Util';

export async function managerPreferences(req: IRequest, res: Response): Promise<void> {
    res.set('Cache-Control', 'private, no-store');
    // getUser also recognizes guest temp_id cookies. Only account sessions own preferences.
    const user = req.user;
    if (user?.typ !== 'ID' || typeof user.sub !== 'string' || !user.sub) {
        return responseErr(res, req, 401, 'Please sign in to manage preferences');
    }
    if (req.method === 'PUT') {
        const input: unknown = req.body;
        if (!isManagerPreferences(input)) {
            return responseErr(res, req, 400, 'Invalid election manager preferences');
        }
        await replacePreferences(user.sub, input);
        res.json(input);
        return;
    }
    res.json(await readPreferences(user.sub));
}
