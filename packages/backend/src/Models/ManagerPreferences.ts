import type { ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';
import ServiceLocator from '../ServiceLocator';

export async function readPreferences(userId: string): Promise<ManagerPreferences> {
    const row = await ServiceLocator.database().selectFrom('managerPreferencesDB')
        .select('preferences').where('user_id', '=', userId).executeTakeFirst();
    return row?.preferences ?? {};
}

export async function replacePreferences(userId: string, preferences: ManagerPreferences): Promise<void> {
    const db = ServiceLocator.database();
    if (Object.keys(preferences).length === 0) {
        await db.deleteFrom('managerPreferencesDB').where('user_id', '=', userId).execute();
        return;
    }
    await db.insertInto('managerPreferencesDB').values({ user_id: userId, preferences })
        .onConflict(conflict => conflict.column('user_id').doUpdateSet({ preferences }))
        .execute();
}
