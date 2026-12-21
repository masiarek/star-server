import { expect, test, type Page } from '@playwright/test';
import type { ManagerPreferences } from '@equal-vote/star-vote-shared/domain_model/ManagerPreferences';

const defaults: ManagerPreferences = {
    random_candidate_order: false, require_instruction_confirmation: false,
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

test('save preferences, apply them to new races and reset them independently', async ({ page }) => {
    const saved = await preferences(page);
    await page.goto('/preferences');
    await select(page, 'Randomize Candidate Order', 'Off');
    await select(page, 'Confirm That Voter Read Instructions', 'Off');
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
    await select(page, 'Voting method', 'Proportional STAR Voting');
    await expect(save).toBeDisabled();
    await select(page, 'Voting method', 'Site default');
    await save.click();
    await expect(page.getByText('Preferences saved.')).toBeVisible();
    expect(saved()).toEqual({ random_candidate_order: false, require_instruction_confirmation: false, num_winners: 1 });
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

test('an unavailable or incompatible default requires a new choice', async ({ page }) => {
    await preferences(page, { voting_method: 'STAR_PR', num_winners: 1 });
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    await wizard.getByRole('radio', { name: 'Approval Voting' }).check();
    await expect(wizard.getByRole('button', { name: 'Approval Voting with 1 winner' })).toBeVisible();
});

test('saved choices reach the draft and new races without changing other elections', async ({ page }) => {
    await preferences(page, defaults);
    await page.goto('/new_election');
    const wizard = page.locator('.wizard');
    const star = /STAR Voting with 1 winner/;
    await expect(wizard.getByRole('button', { name: star })).toBeVisible();
    await wizard.getByRole('textbox', { name: 'Elected Office Title' }).fill('Ice cream tasting');
    await wizard.getByRole('textbox', { name: 'Candidate 1 Name' }).fill('Vanilla');
    await wizard.getByRole('textbox', { name: 'Candidate 2 Name' }).fill('Chocolate');
    await wizard.getByRole('textbox', { name: 'Candidate 2 Name' }).blur();
    await wizard.getByRole('button', { name: 'Next' }).last().click();
    await page.getByRole('button', { name: 'Customize in editor' }).click();
    await page.getByRole('button', { name: 'Add Race' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: star })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('link', { name: 'Settings' }).click();
    const order = page.getByRole('switch', { name: /Randomize Candidate Order/ });
    const confirm = page.getByRole('switch', { name: /Confirm That Voter Read/ });
    await expect(order).toBeVisible();
    await expect(order).not.toBeChecked();
    await expect(confirm).not.toBeChecked();
});
