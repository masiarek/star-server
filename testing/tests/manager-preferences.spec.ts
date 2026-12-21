import { expect, test, type Page } from '@playwright/test';
import type { ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';

const defaults: ManagerPreferences = {
    random_candidate_order: false, require_instruction_confirmation: false,
    public_results: true, is_public: true,
    voting_method: 'STAR', num_winners: 1,
};

// Parallel browser tests share one account. Scope these settings to the current page.
async function preferences(page: Page, initial: ManagerPreferences = {}) {
    let saved = initial;
    await page.route('**/API/Me/manager-preferences', async route => {
        if (route.request().method() === 'PUT') saved = route.request().postDataJSON();
        await route.fulfill({ json: saved });
    });
    return () => saved;
}

async function select(page: Page, field: string, value: string) {
    await page.getByRole('combobox', { name: field }).click();
    await page.getByRole('option', { name: value, exact: true }).click();
}

test('a signed-out browser uses site defaults without requesting account preferences', async ({ page, context }) => {
    await context.clearCookies();
    const requests: string[] = [];
    page.on('request', request => {
        if (request.url().endsWith('/API/Me/manager-preferences')) requests.push(request.method());
    });
    await page.goto('/new_election');
    await expect(page.locator('.wizard').getByText('Select the voting method', { exact: true })).toBeVisible();
    await page.goto('/preferences');
    await expect(page.getByRole('heading', { name: 'Election Manager Preferences' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In', exact: true }).last()).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Voting method' })).toHaveCount(0);
    expect(requests).toEqual([]);
});

test('save preferences, apply them to new races and reset them independently', async ({ page }) => {
    const saved = await preferences(page);
    await page.goto('/preferences');
    await select(page, 'Randomize Candidate Order', 'Off');
    await select(page, 'Confirm That Voter Read Instructions', 'Off');
    await select(page, 'Show Preliminary Results', 'On');
    await select(page, 'Make Election Publicly Searchable', 'On');
    await select(page, 'Voting method', 'STAR Voting');
    await page.getByRole('spinbutton', { name: 'Number of winners' }).fill('1');
    const save = page.getByRole('button', { name: 'Save preferences' });
    await save.click();
    await expect(page.getByText('Preferences saved.')).toBeVisible();
    expect(saved()).toEqual(defaults);

    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    const star = wizard.getByRole('button', { name: 'STAR Voting with 1 winner', exact: true });
    await star.click();
    await wizard.getByRole('radio', { name: 'Single-Winner' }).check();
    await wizard.getByRole('radio', { name: 'Approval Voting' }).check();
    await expect(wizard.getByRole('button', { name: 'Approval Voting with 1 winner' })).toBeVisible();
    await page.goto('/new_election');
    await expect(star).toBeVisible();

    await page.goto('/preferences');
    await expect(page.getByRole('combobox', { name: 'Show Preliminary Results' })).toHaveText('On');
    await expect(page.getByRole('combobox', { name: 'Make Election Publicly Searchable' })).toHaveText('On');
    await select(page, 'Show Preliminary Results', 'Off');
    await select(page, 'Make Election Publicly Searchable', 'Site default');
    await select(page, 'Voting method', 'Proportional STAR Voting');
    await expect(save).toBeDisabled();
    await select(page, 'Voting method', 'Site default');
    await save.click();
    await expect(page.getByText('Preferences saved.')).toBeVisible();
    expect(saved()).toEqual({
        random_candidate_order: false, require_instruction_confirmation: false, public_results: false, num_winners: 1,
    });
    await page.getByRole('button', { name: 'Reset all' }).click();
    await save.click();
    await expect(page.getByText('Preferences saved.')).toBeVisible();
    expect(saved()).toEqual({});
});

test('a preferred method alone still lets the manager choose the winner count', async ({ page }) => {
    await preferences(page, { voting_method: 'RankedRobin' });
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    await wizard.getByRole('radio', { name: 'Single-Winner' }).check();
    await expect(wizard.getByRole('button', { name: 'Ranked Robin with 1 winner' })).toBeVisible();
});

for (const labels of [
    {
        lang: 'pl', method: 'Metoda głosowania', star: 'STAR Voting', winners: 'Liczba zwycięzców',
        save: 'Zapisz preferencje', create: 'Utwórz wybory', title: 'Nazwa stanowiska',
        multi: 'STAR Voting – wybór 3 zwycięzców (system blokowy)', next: 'Dalej',
        tooMany: 'Liczba zwycięzców nie może przekraczać liczby kandydatów.',
        single: 'Jeden zwycięzca', approval: 'Approval Voting', summary: 'Approval Voting – 1 zwycięzca',
    },
    {
        lang: 'es', method: 'Método de votación', star: 'Votación Estrella', winners: 'Número de ganadores',
        save: 'Guardar preferencias', create: 'Crear elección', title: 'Cargo en disputa',
        multi: 'Votación Estrella con 3 ganadores (en bloque)', next: 'Siguiente',
        tooMany: 'No puede haber más ganadores que candidatos.',
        single: 'Un ganador', approval: 'Voto Aprobatorio', summary: 'Voto Aprobatorio con 1 ganador',
    },
]) {
    test(`save and override a three-winner default in ${labels.lang}`, async ({ page }) => {
        const saved = await preferences(page);
        await page.goto(`/preferences?lng=${labels.lang}`);
        await select(page, labels.method, labels.star);
        await page.getByRole('spinbutton', { name: labels.winners }).fill('3');
        await page.getByRole('button', { name: labels.save }).click();
        await page.getByRole('alert').getByRole('link', { name: labels.create }).click();

        const wizard = page.locator('.wizard');
        const multi = wizard.getByRole('button', { name: labels.multi });
        await expect(multi).toBeVisible();
        await wizard.getByRole('textbox', { name: labels.title }).fill('Board');
        await wizard.locator('#candidate-name-1').fill('A');
        await wizard.locator('#candidate-name-2').fill('B');
        await wizard.locator('#candidate-name-2').blur();
        await wizard.getByRole('button', { name: labels.next }).last().click();
        await expect(wizard.getByText(labels.tooMany)).toBeVisible();

        await multi.click();
        await expect(multi).toBeHidden();
        const single = wizard.getByRole('radio', { name: labels.single });
        // Keep the first option clear of the sticky header after the form expands.
        await single.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await single.check();
        await wizard.getByRole('radio', { name: labels.approval }).check();
        await expect(wizard.getByRole('button', { name: labels.summary })).toBeVisible();
        expect(saved()).toEqual({ voting_method: 'STAR', num_winners: 3 });
    });
}

test('an unavailable or incompatible default requires a new choice', async ({ page }) => {
    await preferences(page, { voting_method: 'STAR_PR', num_winners: 1 });
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    await wizard.getByRole('radio', { name: 'Approval Voting' }).check();
    await expect(wizard.getByRole('button', { name: 'Approval Voting with 1 winner' })).toBeVisible();
});

async function startElection(page: Page) {
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    await expect(wizard.getByRole('button', { name: /STAR Voting with 1 winner/ })).toBeVisible();
    await wizard.getByRole('textbox', { name: 'Elected Office Title' }).fill('Ice cream tasting');
    await wizard.getByRole('textbox', { name: 'Candidate 1 Name' }).fill('Vanilla');
    await wizard.getByRole('textbox', { name: 'Candidate 2 Name' }).fill('Chocolate');
    await wizard.getByRole('textbox', { name: 'Candidate 2 Name' }).blur();
    await wizard.getByRole('button', { name: 'Next' }).last().click();
}

// Inspect the outgoing election without creating a permanent poll.
async function submittedElection(page: Page, submit: () => Promise<void>) {
    await page.route('**/API/Elections', route => route.fulfill({ json: { election: { election_id: 'test-poll' } } }));
    const submission = page.waitForRequest(req => req.url().endsWith('/API/Elections') && req.method() === 'POST');
    await submit();
    return (await submission).postDataJSON().Election;
}

test('Publish Now keeps results visible and the poll unlisted', async ({ page }) => {
    await preferences(page, { ...defaults, public_results: false, is_public: true });
    await startElection(page);
    const poll = await submittedElection(page, () => page.getByRole('button', { name: 'Publish Now' }).click());
    expect(poll).toMatchObject({ owner_id: null, is_public: false, settings: { public_results: true } });
});

test('a multi-race draft can show results without opting into public search', async ({ page }) => {
    await preferences(page, { public_results: true });
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    await wizard.getByRole('radio', { name: 'More than one' }).check();
    await wizard.getByRole('textbox', { name: 'Title', exact: true }).fill('Two races');
    const draft = await submittedElection(page, () => wizard.getByRole('button', { name: 'Next' }).first().click());
    expect(draft).toMatchObject({
        state: 'draft', races: [], is_public: false, settings: { public_results: true },
    });
});

test('saved choices reach the draft and new races', async ({ page, request }) => {
    const saved = await preferences(page, defaults);
    await startElection(page);
    const created = page.waitForResponse(response =>
        response.url().endsWith('/API/Elections') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Customize in editor' }).click();
    const response = await created;
    expect(response.ok()).toBeTruthy();
    const { election } = await response.json();
    try {
        expect(election.races[0]).toMatchObject({ voting_method: 'STAR', num_winners: 1 });
        expect(election).toMatchObject({ is_public: true, settings: { public_results: true } });
        await page.getByRole('button', { name: 'Add Race' }).click();
        await expect(page.getByRole('dialog').getByRole('button', { name: /STAR Voting with 1 winner/ })).toBeVisible();
        await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('link', { name: 'Settings' }).click();
        const order = page.getByRole('switch', { name: /Randomize Candidate Order/ });
        const confirm = page.getByRole('switch', { name: /Confirm That Voter Read/ });
        await expect(order).toBeVisible();
        await expect(order).not.toBeChecked();
        await expect(confirm).toBeVisible();
        await expect(confirm).not.toBeChecked();
        const results = page.getByRole('switch', { name: /Show Preliminary Results/ });
        const listing = page.getByRole('switch', { name: /Make Election Publicly Searchable/ });
        await expect(results).toBeChecked();
        await expect(listing).toBeChecked();
        const edited = page.waitForResponse(`**/API/Election/${election.election_id}/edit`);
        await listing.click();
        expect((await edited).ok()).toBeTruthy();
        await page.reload();
        await expect(listing).not.toBeChecked();
        await expect(results).toBeChecked();
        expect(saved()).toEqual(defaults);
    } finally {
        await expect(await request.delete(`/API/Election/${election.election_id}`)).toBeOK();
    }
});
