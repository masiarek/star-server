import request from 'supertest';
import jwt from 'jsonwebtoken';
import makeApp from '../app';
import { readPreferences, replacePreferences } from '../Models/ManagerPreferences';
import type { ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';

jest.mock('../Models/ManagerPreferences');

const app = makeApp();
const path = '/API/Me/manager-preferences';
const account = (sub: string) => 'id_token=' + jwt.sign({ sub, typ: 'ID' }, 'privateKey');
const alice = account('alice');
const bob = account('bob');
const defaults: ManagerPreferences = {
    voting_method: 'STAR', num_winners: 1,
    random_candidate_order: false, require_instruction_confirmation: false,
    public_results: true, is_public: false,
};

beforeEach(() => {
    jest.clearAllMocks();
    const accounts = new Map<string, ManagerPreferences>();
    jest.mocked(readPreferences).mockImplementation(async subject => accounts.get(subject) ?? {});
    jest.mocked(replacePreferences).mockImplementation(async (subject, value) => {
        accounts.set(subject, value);
    });
});

test('saved choices follow the signed-in account and reset independently', async () => {
    await request(app).get(path).set('Cookie', alice).expect(200, {});
    await request(app).put(path).set('Cookie', alice).send(defaults).expect(200, defaults);
    expect(replacePreferences).toHaveBeenCalledWith('alice', defaults);
    await request(app).get(path).set('Cookie', bob).expect(200, {});
    await request(app).put(path).set('Cookie', bob).send({ voting_method: 'Approval' }).expect(200);
    await request(app).get(path).set('Cookie', alice).expect('Cache-Control', /no-store/).expect(200, defaults);
    const partial = { random_candidate_order: false, is_public: true };
    await request(app).put(path).set('Cookie', alice).send(partial).expect(200);
    await request(app).get(path).set('Cookie', alice).expect(200, partial);
    await request(app).put(path).set('Cookie', alice).send({}).expect(200);
    expect(replacePreferences).toHaveBeenLastCalledWith('alice', {});
    await request(app).get(path).set('Cookie', alice).expect(200, {});
    await request(app).get(path).set('Cookie', bob).expect(200, { voting_method: 'Approval' });
});

test.each(['', 'temp_id=alice'])('account preferences require a signed-in session (%s)', async cookie => {
    await request(app).get(path).set('Cookie', cookie).expect(401);
    await request(app).put(path).set('Cookie', cookie).send(defaults).expect(401);
    expect(readPreferences).not.toHaveBeenCalled();
    expect(replacePreferences).not.toHaveBeenCalled();
});

test.each([
    { user_id: 'bob' },
    { random_candidate_order: 'false' },
    { require_instruction_confirmation: 0 },
    { public_results: 'false' },
    { is_public: 1 },
    { num_winners: 0 },
    { num_winners: 1.2 },
    { num_winners: 101 },
    { voting_method: 'Unknown' },
    { voting_method: 'STAR_PR', num_winners: 1 },
    { voting_method: 'STV', num_winners: 1 },
])('rejects invalid choices %j without saving', async invalid => {
    await request(app).put(path).set('Cookie', alice).send(invalid).expect(400);
    expect(replacePreferences).not.toHaveBeenCalled();
});
