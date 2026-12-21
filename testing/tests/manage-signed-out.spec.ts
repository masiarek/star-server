import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('signed-out visitors can sign in from /manage without requesting elections', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/API/Elections', route => {
    requests.push(route.request().url());
    return route.fulfill({ json: { elections_as_official: [] } });
  });
  await page.goto('/manage');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'My Elections & Polls' })).toBeVisible();
  await expect(main.getByText('Sign in to view and manage your elections and polls.')).toBeVisible();
  await expect(page.getByText('Loading Elections...')).toHaveCount(0);
  expect(requests).toHaveLength(0);

  const returnUrl = page.url();
  await page.route('**/auth?**', route => route.fulfill({ body: 'Sign in' }));
  await main.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(url => url.pathname.endsWith('/auth') &&
    url.searchParams.get('redirect_uri') === returnUrl);
});

test('a failed sign-in returns to the prompt once the token request finishes', async ({ page }) => {
  let finish: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/API/Token?**', async route => {
    await pending;
    await route.fulfill({ status: 401, json: {} });
  });

  const tokenRequest = page.waitForRequest('**/API/Token?**');
  await page.goto('/manage?code=expired');
  await tokenRequest;
  const signIn = page.getByRole('main').getByRole('button', { name: 'Sign In' });
  await expect(page.getByText('Loading Elections...')).toBeVisible();
  await expect(signIn).toHaveCount(0);
  finish();
  await expect(signIn).toBeVisible();
  await expect(page.getByText('Loading Elections...')).toHaveCount(0);
});

test('signing in finishes a pending claim before listing elections', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'example_claim_key', value: 'test-only', url: baseURL! }]);
  await page.addInitScript(() => sessionStorage.setItem('election_to_claim', 'example'));
  const calls: string[] = [];
  const profile = Buffer.from(JSON.stringify({ sub: 'example', given_name: 'Test' })).toString('base64url');
  await page.route('**/API/Token?**', route => route.fulfill({ json: { id_token: `test.${profile}.test` } }));
  await page.route('**/API/Election/example/claim', route => {
    calls.push('claim');
    return route.fulfill({ json: {} });
  });
  await page.route('**/API/Elections', route => {
    calls.push('list');
    return route.fulfill({ json: { elections_as_official: [] } });
  });

  await page.goto('/manage?code=test');
  await expect(page.getByText("You don't have any elections yet")).toBeVisible();
  expect(calls).toEqual(['claim', 'list']);
});
