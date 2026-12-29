import { test, expect } from '@playwright/test';

// Every test clears all bookings of this account, so concurrent runs (CI, each
// developer) should use their own: set E2E_EMAIL and E2E_PASSWORD together.
// `||` rather than `??`: unset GitHub secrets arrive as empty strings.
const USER_EMAIL    = process.env.E2E_EMAIL    || 'rahulshetty1@gmail.com';
const USER_PASSWORD = process.env.E2E_PASSWORD || 'Magiclife1!';

const CUSTOMER = {
  name:  'Test User',
  email: 'testuser@example.com',
  phone: '9876543210',
};

// ── Helpers ────────────────────────────────────────────────────────────────────

async function login(page) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  // Home page loads after login — "Browse Events →" link confirms successful auth
  await expect(page.getByRole('link', { name: 'Browse Events →' })).toBeVisible();
}

/**
 * Books one ticket for the first event that is not sold out.
 * Returns { bookingRef, eventTitle, price }; price is the formatted ticket price
 * from the event card, which is also the expected total for a single ticket.
 * Ends on the confirmation card. Precondition: user is logged in.
 */
async function bookEvent(page) {
  await page.goto('/events');

  // Sold-out cards keep the book-now-btn test id, so match on its text as well
  const firstCard = page.getByTestId('event-card').filter({
    has: page.getByTestId('book-now-btn').filter({ hasText: 'Book Now' }),
  }).first();
  await expect(firstCard).toBeVisible();

  // Capture event data before navigating away
  const eventTitle = (await firstCard.getByRole('heading').innerText()).trim();
  const price = (await firstCard.getByText(/^\$[\d,]+$/).innerText()).trim();

  await firstCard.getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(/\/events\/\d+$/);

  // Fill booking form
  await page.getByLabel('Full Name').fill(CUSTOMER.name);
  await page.getByTestId('customer-email').fill(CUSTOMER.email);
  await page.getByPlaceholder('+91 98765 43210').fill(CUSTOMER.phone);
  await page.getByRole('button', { name: 'Confirm Booking' }).click();

  // Wait for confirmation card
  const refEl = page.locator('.booking-ref');
  await expect(refEl).toBeVisible();
  const bookingRef = (await refEl.innerText()).trim();
  console.log(`Booked "${eventTitle}". Ref: ${bookingRef}`);
  return { bookingRef, eventTitle, price };
}

/** Waits until the bookings page shows either booking cards or the empty state. */
async function waitForBookingsList(page) {
  await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();
  await expect(
    page.getByText('No bookings yet').or(page.getByTestId('booking-card').first()),
  ).toBeVisible();
}

/** Clicks "Clear all bookings", accepts the browser dialog and waits for the empty state. */
async function clickClearAll(page) {
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear all bookings' }).click();
  await expect(page.getByText('No bookings yet')).toBeVisible();
}

/** Clears all bookings. Safe to call when already empty. */
async function clearBookings(page) {
  await page.goto('/bookings');
  await waitForBookingsList(page);
  if (await page.getByText('No bookings yet').isVisible()) return;
  await clickClearAll(page);
}

function bookingCard(page, bookingRef) {
  return page.getByTestId('booking-card').filter({ hasText: bookingRef });
}

/** Opens a booking's detail page from the bookings list. */
async function openBookingDetail(page, bookingRef) {
  await page.goto('/bookings');
  await bookingCard(page, bookingRef).getByRole('link', { name: 'View Details' }).click();
  await expect(page).toHaveURL(/\/bookings\/\d+$/);
}

/** Section of the detail page with the given heading (sections have no test ids). */
function detailSection(page, title) {
  // Ancestor divs match too; last() is the innermost, i.e. the section itself
  return page.getByRole('main').locator('div').filter({
    has: page.getByRole('heading', { name: title, exact: true }),
  }).last();
}

// ── Test Suite ─────────────────────────────────────────────────────────────────

test.describe('Booking Management — Critical Happy Paths', () => {

  // TC-001 ───────────────────────────────────────────────────────────────────
  test('TC-001: displays booking card on bookings list page', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef, eventTitle, price } = await bookEvent(page);

    // -- Step 2: Navigate to /bookings --
    await page.goto('/bookings');

    // -- Step 3: Assert booking card appears with correct data --
    const card = bookingCard(page, bookingRef);
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading')).toHaveText(eventTitle);
    await expect(card.getByText('confirmed', { exact: true })).toBeVisible();
    await expect(card.getByText(/\b1 ticket$/)).toBeVisible();
    await expect(card.getByText(price, { exact: true })).toBeVisible();
    await expect(card.getByRole('link', { name: 'View Details' })).toBeVisible();
  });

  // TC-002 + TC-505 ──────────────────────────────────────────────────────────
  test('TC-002: shows all sections on booking detail page', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef, eventTitle, price } = await bookEvent(page);

    // -- Step 2: Open the booking via View Details --
    await openBookingDetail(page, bookingRef);

    // -- Step 3: Verify booking ref in breadcrumb and header, and event title --
    const main = page.getByRole('main');
    await expect(main.getByRole('navigation')).toContainText(bookingRef);
    await expect(main.locator('span.font-mono.font-bold')).toHaveText(bookingRef);
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(eventTitle);

    // -- Step 4: Verify event details section --
    const eventDetails = detailSection(page, 'Event Details');
    await expect(eventDetails.getByText(eventTitle, { exact: true })).toBeVisible();
    for (const label of ['Category', 'Date', 'Venue', 'City']) {
      await expect(eventDetails.getByText(label, { exact: true })).toBeVisible();
    }

    // -- Step 5: Verify customer details section --
    const customerDetails = detailSection(page, 'Customer Details');
    await expect(customerDetails.getByText(CUSTOMER.name, { exact: true })).toBeVisible();
    await expect(customerDetails.getByText(CUSTOMER.email, { exact: true })).toBeVisible();
    await expect(customerDetails.getByText(CUSTOMER.phone, { exact: true })).toBeVisible();

    // -- Step 6: Verify payment summary: 1 ticket, so total equals ticket price --
    const payment = detailSection(page, 'Payment Summary');
    await expect(payment).toContainText(/Tickets\s*1\s*Price per ticket/);
    await expect(payment.getByText('Total Paid', { exact: true })).toBeVisible();
    await expect(payment.getByText(price, { exact: true })).toHaveCount(2);

    // -- Step 7: Verify booking ID matches the URL --
    const bookingId = new URL(page.url()).pathname.split('/').pop();
    await expect(
      detailSection(page, 'Booking Information').getByText(`#${bookingId}`, { exact: true }),
    ).toBeVisible();

    // -- Step 8: Verify refund eligibility check button is present --
    await expect(page.getByTestId('check-refund-btn')).toBeVisible();
  });

  // TC-006 ───────────────────────────────────────────────────────────────────
  test('TC-006: navigates to bookings list after booking via View My Bookings link', async ({ page }) => {
    // -- Step 1: Login and clear state --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Book the first available event --
    const { bookingRef } = await bookEvent(page);

    // -- Step 3: Click "View My Bookings" link on confirmation card --
    await page.getByRole('link', { name: 'View My Bookings' }).click();
    await expect(page).toHaveURL('/bookings');

    // -- Step 4: Assert the new booking appears in the list --
    await expect(bookingCard(page, bookingRef)).toBeVisible();
  });

  // TC-102 ───────────────────────────────────────────────────────────────────
  test('TC-102: booking reference starts with first letter of event title (uppercase)', async ({ page }) => {
    // -- Step 1: Login and clear state --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Book first available event and capture title --
    const { bookingRef, eventTitle } = await bookEvent(page);

    // -- Step 3: Assert ref format and that it starts with the title's first char --
    expect(bookingRef).toMatch(/^.-[A-Z0-9]{6}$/);
    expect(bookingRef[0]).toBe(eventTitle[0].toUpperCase());
  });

  // TC-003 + TC-506 ──────────────────────────────────────────────────────────
  test('TC-003: cancels booking from detail page — shows toast and redirects', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Open the booking via View Details --
    await openBookingDetail(page, bookingRef);

    // -- Step 3: Click Cancel Booking button on detail page --
    await page.getByRole('button', { name: 'Cancel Booking' }).click();

    // -- Step 4: Assert React confirmation dialog appears --
    await expect(page.getByRole('heading', { name: 'Cancel this booking?' })).toBeVisible();

    // -- Step 5: Confirm cancellation --
    await page.getByTestId('confirm-dialog-yes').click();

    // -- Step 6: Assert redirect to /bookings and success toast --
    await expect(page).toHaveURL('/bookings');
    await expect(page.getByText('Booking cancelled successfully')).toBeVisible();

    // -- Step 7: Assert this booking is gone once the list has loaded --
    await waitForBookingsList(page);
    await expect(bookingCard(page, bookingRef)).toHaveCount(0);
  });

  // TC-004 ───────────────────────────────────────────────────────────────────
  test('TC-004: clears all bookings and shows empty state', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Navigate to /bookings and verify booking exists --
    await page.goto('/bookings');
    await expect(bookingCard(page, bookingRef)).toBeVisible();

    // -- Step 3: Clear all bookings; helper asserts the "No bookings yet" state --
    await clickClearAll(page);

    // -- Step 4: Assert no cards remain and the empty state links to events --
    await expect(page.getByTestId('booking-card')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('link', { name: 'Browse Events' })).toBeVisible();
  });

});
