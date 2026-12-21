import { Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
    await db.schema.createTable('managerPreferencesDB')
        .addColumn('user_id', 'varchar', column => column.primaryKey())
        .addColumn('preferences', 'jsonb', column => column.notNull())
        .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('managerPreferencesDB').execute();
}
