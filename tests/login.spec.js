import { test, expect } from '@playwright/test';

const USER_EMAIL = process.env.E2E_EMAIL || 'rahulshetty1@gmail.com';
const USER_PASSWORD = process.env.E2E_PASSWORD || 'Magiclife1!';

test.describe('Login', () => {
  test('loads the login page, authenticates, redirects home, and stores the token', async ({ page }) => {
    // Step 1: Open the live login page and confirm the form is ready.
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();

    // Step 2: Sign in with the configured E2E account.
    await page.getByRole('textbox', { name: 'Email' }).fill(USER_EMAIL);
    await page.getByLabel('Password').fill(USER_PASSWORD);
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Step 3: Confirm the home page and persisted authentication token.
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('link', { name: 'Browse Events →' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(localStorage.getItem('eventhub_token')))).toBe(true);
  });

  test('shows client-side errors for invalid email and a short password', async ({ page }) => {
    // Step 1: Open login and enter values that fail the page's client validation.
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Email' }).fill('invalid-email');
    await page.getByLabel('Password').fill('12345');
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Step 2: Assert both validation messages without submitting credentials.
    await expect(page.getByText('Enter a valid email')).toBeVisible();
    await expect(page.getByText('Password must be at least 6 characters')).toBeVisible();
    await expect(page).toHaveURL('/login');
  });

  test('keeps the user on login and reports wrong credentials', async ({ page }) => {
    // Step 1: Submit a unique, well-formed email that is not a registered account.
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Email' }).fill(
      `login-check-${Date.now()}@example.com`,
    );
    await page.getByLabel('Password').fill('Incorrect-Password-9!');
    await page.getByRole('button', { name: 'Sign In' }).click();

    // Step 2: The API rejects the credentials; the form remains available for retry.
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  });

  test('shows a disabled loading state while the login request is pending', async ({ page }) => {
    // Step 1: Hold the live page's auth request so its pending UI can be observed.
    let releaseRequest;
    const requestGate = new Promise((resolve) => {
      releaseRequest = resolve;
    });
    await page.route('**/auth/login', async (route) => {
      await requestGate;
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: 'Invalid email or password' }),
      });
    });

    // Step 2: Submit valid-shaped values and check the in-flight button state.
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Email' }).fill('loading-check@example.com');
    await page.getByLabel('Password').fill('Loading-Check-9!');
    const submit = page.getByRole('button', { name: 'Sign In' });
    await submit.click();
    try {
      await expect(page.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    } finally {
      releaseRequest();
    }

    // Step 3: Once the response is released, the submit button becomes available.
    await expect(submit).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('navigates from login to registration', async ({ page }) => {
    // Step 1: Open login and follow its Register link.
    await page.goto('/login');
    await page.getByRole('link', { name: 'Register' }).click();

    // Step 2: Confirm the registration page loaded.
    await expect(page).toHaveURL('/register');
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });
});
