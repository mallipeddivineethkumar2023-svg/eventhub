# EventHub — Test Scenarios

Generated: 2026-12-29
Scope: Booking Management and Login Page

---

## Happy Path

### TC-001: View bookings list with existing bookings
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in; user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings`
2. Observe the list of booking cards rendered
**Expected Results**: Each booking card displays booking reference, event name, quantity, total price, and "View Details" link
**Business Rule**: Flow 4 — Manage Bookings
**Suggested Layer**: E2E

---

### TC-002: View single booking detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in; user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings`
2. Click "View Details" on any booking card
3. Observe the booking detail page at `/bookings/:id`
**Expected Results**: Page shows event details (title, date, venue, city, category), customer details (name, email, phone), payment summary (quantity, price per ticket, total paid), booking reference in breadcrumb and header, booking ID, and "Check eligibility for refund?" link
**Business Rule**: Booking model fields; Flow 4
**Suggested Layer**: E2E

---

### TC-003: Cancel a single booking from the detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in; user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings/:id`
2. Click "Cancel Booking" button
3. Confirm in the dialog by clicking "Yes, cancel it"
4. Observe redirect and bookings list
**Expected Results**: Success toast "Booking cancelled successfully" appears; user is redirected to `/bookings`; cancelled booking no longer appears in the list
**Business Rule**: Booking cancellation deletes the record; seats released for dynamic events
**Suggested Layer**: E2E

---

### TC-004: Clear all bookings from the bookings list page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in; user has at least one booking
**Steps**:
1. Navigate to `/bookings`
2. Click "Clear all bookings" link
3. Confirm the browser confirm dialog
4. Observe the page after clearing
**Expected Results**: All bookings are removed; page shows empty state "No bookings yet" with "Browse Events" button
**Business Rule**: `DELETE /api/bookings` clears all user bookings; `clearAllBookings` service method
**Suggested Layer**: E2E

---

### TC-005: Navigate back to bookings list from detail page
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "← Back to My Bookings" button at bottom of detail page
**Expected Results**: User is navigated to `/bookings`
**Business Rule**: UI navigation flow
**Suggested Layer**: E2E

---

### TC-006: Navigate to bookings via "View My Bookings" after completing a booking
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User just completed a booking (confirmation card shown)
**Steps**:
1. After booking confirmation, click "View My Bookings" link
2. Observe the bookings page
**Expected Results**: User lands on `/bookings` and the newly created booking appears in the list
**Business Rule**: Flow 3 → Flow 4 navigation
**Suggested Layer**: E2E

---

### TC-007: Lookup booking by reference via API
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User is authenticated; user has a booking with known `bookingRef`
**Steps**:
1. Send `GET /api/bookings/ref/:ref` with valid JWT and own booking ref
**Expected Results**: 200 response with full booking data including nested event
**Business Rule**: `GET /api/bookings/ref/:ref` endpoint
**Suggested Layer**: API

---

## Business Rules

### TC-100: FIFO pruning — 10th booking replaces oldest booking from a different event
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has exactly 9 bookings (all for different events); user has JWT token
**Steps**:
1. Note the oldest booking ID
2. Create a new booking (10th) for a different event via `POST /api/bookings`
3. Retrieve all user bookings
**Expected Results**: Total booking count remains 9; the oldest booking is deleted; the new booking is present
**Business Rule**: Max 9 bookings per user; FIFO pruning prefers deleting from a different event
**Suggested Layer**: API

---

### TC-101: FIFO pruning — same-event fallback permanently burns a seat
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has exactly 9 bookings all for the SAME event; enough seats remain
**Steps**:
1. Create a 10th booking for the same event
2. Retrieve the event's available seats
**Expected Results**: Oldest booking is deleted; new booking is created; `availableSeats` decremented by the new booking's quantity (seat permanently burned via `decrementSeats`)
**Business Rule**: `sameEventFallback` path in `bookingService.createBooking`
**Suggested Layer**: API

---

### TC-102: Booking reference first character matches event title first character
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User is logged in; event with known title exists (e.g., "Tech Conference Bangalore")
**Steps**:
1. Book the event
2. Read the `bookingRef` from the confirmation card or API response
**Expected Results**: `bookingRef` starts with the uppercase first character of the event title (e.g., "T-XXXXXX" for "Tech Conference")
**Business Rule**: `randomRef` function: prefix = `eventTitle[0].toUpperCase()`; Rule 7
**Suggested Layer**: E2E / API

---

### TC-103: Refund eligibility — single ticket booking is eligible
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has a booking with quantity = 1
**Steps**:
1. Navigate to `/bookings/:id` for the single-ticket booking
2. Click "Check eligibility for refund?"
3. Wait for spinner to disappear (4 seconds)
4. Read the refund result
**Expected Results**: `#refund-result` shows green "Eligible for refund. Single-ticket bookings qualify for a full refund."
**Business Rule**: Rule 8 — quantity === 1 → eligible
**Suggested Layer**: E2E

---

### TC-104: Refund eligibility — multi-ticket booking is NOT eligible
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has a booking with quantity > 1 (e.g., 3 tickets)
**Steps**:
1. Navigate to `/bookings/:id` for the multi-ticket booking
2. Click "Check eligibility for refund?"
3. Wait for spinner to disappear (4 seconds)
4. Read the refund result
**Expected Results**: `#refund-result` shows red "Not eligible for refund. Group bookings (3 tickets) are non-refundable." with correct quantity displayed
**Business Rule**: Rule 8 — quantity > 1 → not eligible
**Suggested Layer**: E2E

---

### TC-105: Refund eligibility spinner shows for approximately 4 seconds
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Check eligibility for refund?"
2. Immediately check for spinner
3. Observe when spinner disappears and result appears
**Expected Results**: `#refund-spinner` is visible immediately after clicking; spinner disappears and `#refund-result` appears after ~4 seconds
**Business Rule**: Rule 8 — `setTimeout(..., 4000)` in `RefundEligibility` component
**Suggested Layer**: E2E / Component

---

### TC-106: Total price is calculated as price × quantity
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User books an event with known price
**Steps**:
1. Book an event (e.g., price $1499, quantity 3)
2. View the booking detail page
**Expected Results**: "Total Paid" shows $4,497 (1499 × 3); `totalPrice` in API response equals `event.price × quantity`
**Business Rule**: Rule 9 — `totalPrice = event.price × quantity`
**Suggested Layer**: E2E / API

---

### TC-107: Bookings page shows max 10 bookings per page (pagination)
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has more than 10 bookings visible in DB (unlikely with limit 9, but relevant for API pagination param)
**Steps**:
1. Send `GET /api/bookings?page=1&limit=10`
**Expected Results**: Response includes `pagination.limit = 10`, `pagination.totalPages`, and `data` array with at most 10 items
**Business Rule**: Rule 4 — max 9 bookings per user; API default limit = 10
**Suggested Layer**: API

---

### TC-108: Cancelling a booking releases seat count for dynamic events (computed)
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has a dynamic (user-created) event with a booking
**Steps**:
1. Note the current available seats for the event (computed: totalSeats - booked quantities)
2. Cancel the booking for that event
3. Re-fetch the event detail
**Expected Results**: Available seats increase by the cancelled booking's quantity
**Business Rule**: Rule 6 — dynamic events compute seats as `totalSeats - sum(user's booking quantities)`; cancellation removes the booking record
**Suggested Layer**: API / E2E

---

### TC-109: Bookings list shows "Clear all bookings" button whenever bookings exist
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User has at least one booking
**Steps**:
1. Navigate to `/bookings`
2. Look for "Clear all bookings" link
**Expected Results**: "Clear all bookings" link is visible in the top-right of the page header
**Business Rule**: Flow 4 — UI always shows clear option when bookings exist
**Suggested Layer**: E2E / Component

---

## Security

### TC-200: Cross-user booking access returns "Access Denied" (UI)
**Category**: Security
**Priority**: P0
**Preconditions**: Two test accounts exist (rahulshetty1@gmail.com and rahulshetty1@yahoo.com); User A has a booking
**Steps**:
1. Log in as User A, create a booking, note the booking ID
2. Log out (clear localStorage JWT)
3. Log in as User B
4. Navigate to `/bookings/:userA_booking_id`
**Expected Results**: Page shows "Access Denied" title and "You are not authorized to view this booking." description
**Business Rule**: Rule 2 — cross-user access returns 403; frontend renders "Access Denied" on 403 response
**Suggested Layer**: E2E

---

### TC-201: Cross-user booking access returns 403 via API
**Category**: Security
**Priority**: P0
**Preconditions**: User A has a booking; User B has a valid JWT
**Steps**:
1. Send `GET /api/bookings/:userA_booking_id` with User B's JWT
**Expected Results**: HTTP 403; response body contains "You are not authorized to view this booking"
**Business Rule**: `bookingService.getBookingById` — `booking.userId !== userId` → ForbiddenError
**Suggested Layer**: API

---

### TC-202: Cross-user booking cancellation returns 403 via API
**Category**: Security
**Priority**: P0
**Preconditions**: User A has a booking; User B has a valid JWT
**Steps**:
1. Send `DELETE /api/bookings/:userA_booking_id` with User B's JWT
**Expected Results**: HTTP 403; booking is NOT deleted from the database
**Business Rule**: `bookingService.cancelBooking` — `booking.userId !== userId` → ForbiddenError
**Suggested Layer**: API

---

### TC-203: Unauthenticated access to bookings list returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No valid JWT
**Steps**:
1. Send `GET /api/bookings` without Authorization header
**Expected Results**: HTTP 401; "Unauthorized" error message
**Business Rule**: Auth middleware on all `/api/bookings` routes
**Suggested Layer**: API

---

### TC-204: Unauthenticated access to booking detail returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No valid JWT
**Steps**:
1. Send `GET /api/bookings/:id` without Authorization header
**Expected Results**: HTTP 401; "Unauthorized" error message
**Business Rule**: Auth middleware
**Suggested Layer**: API

---

### TC-205: Unauthenticated DELETE /api/bookings returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No valid JWT
**Steps**:
1. Send `DELETE /api/bookings` without Authorization header
**Expected Results**: HTTP 401
**Business Rule**: Auth middleware; `clearAllBookings` requires authenticated user
**Suggested Layer**: API

---

### TC-206: Cross-user booking lookup by ref returns 403
**Category**: Security
**Priority**: P1
**Preconditions**: User A has a booking with known ref; User B has a valid JWT
**Steps**:
1. Send `GET /api/bookings/ref/:userA_ref` with User B's JWT
**Expected Results**: HTTP 403; "You do not own this booking"
**Business Rule**: `bookingService.getBookingByRef` — ownership check
**Suggested Layer**: API

---

## Negative / Error

### TC-300: Navigate to non-existent booking ID shows "Booking not found"
**Category**: Negative
**Priority**: P1
**Preconditions**: User is logged in
**Steps**:
1. Navigate to `/bookings/99999` (ID that does not exist)
**Expected Results**: Page shows "Booking not found" and "This booking doesn't exist or may have been cancelled." with "View My Bookings" button
**Business Rule**: `bookingService.getBookingById` throws NotFoundError → API returns 404; frontend renders not-found empty state
**Suggested Layer**: E2E

---

### TC-301: GET /api/bookings/:id with non-existent ID returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `GET /api/bookings/99999` with valid JWT
**Expected Results**: HTTP 404; error message "Booking with id 99999 not found"
**Business Rule**: `bookingService.getBookingById` — NotFoundError
**Suggested Layer**: API

---

### TC-302: Create booking with insufficient seats returns 400
**Category**: Negative
**Priority**: P0
**Preconditions**: User is authenticated; event has 0 personal available seats (all booked by this user)
**Steps**:
1. Send `POST /api/bookings` with `quantity: 1` for a fully-booked event
**Expected Results**: HTTP 400; "Only 0 seat(s) available, but 1 requested"
**Business Rule**: `bookingService.createBooking` — `InsufficientSeatsError` when `personalAvailable < quantity`
**Suggested Layer**: API

---

### TC-303: Create booking for non-existent event returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with `eventId: 99999`
**Expected Results**: HTTP 404; "Event with id 99999 not found"
**Business Rule**: `bookingService.createBooking` — event lookup fails → NotFoundError
**Suggested Layer**: API

---

### TC-304: Create booking with missing required fields returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with missing `customerName`, `customerEmail`, or `customerPhone`
**Expected Results**: HTTP 400; validation error message listing missing fields
**Business Rule**: Input validators on the bookings route
**Suggested Layer**: API

---

### TC-305: Create booking with quantity = 0 or negative returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with `quantity: 0`
2. Send `POST /api/bookings` with `quantity: -1`
**Expected Results**: HTTP 400; validation error for both cases
**Business Rule**: quantity must be 1–10 per booking model
**Suggested Layer**: API

---

### TC-306: Create booking with quantity > 10 returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with `quantity: 11`
**Expected Results**: HTTP 400; validation error
**Business Rule**: quantity must be 1–10
**Suggested Layer**: API

---

### TC-307: Cancel a booking that has already been cancelled returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated; a booking exists
**Steps**:
1. Delete the booking via `DELETE /api/bookings/:id`
2. Attempt to delete the same booking again
**Expected Results**: HTTP 404; "Booking with id X not found"
**Business Rule**: `cancelBooking` uses `bookingRepository.findById` — not found after deletion
**Suggested Layer**: API

---

### TC-308: Bookings page shows error state when server is unreachable
**Category**: Negative
**Priority**: P2
**Preconditions**: Backend server is down or returns 500
**Steps**:
1. Navigate to `/bookings` with backend unavailable
**Expected Results**: Error empty state renders: "Couldn't load bookings", "Failed to connect to the server. Please try again.", and a "Retry" button
**Business Rule**: `isError` branch in `BookingsContent` component
**Suggested Layer**: Component / E2E

---

## Edge Cases

### TC-400: Exactly 9 bookings — adding a 10th prunes oldest from a DIFFERENT event (preferred)
**Category**: Edge Case
**Priority**: P0
**Preconditions**: User has exactly 9 bookings across multiple events
**Steps**:
1. Note the ID of the oldest booking (different event from the new booking's event)
2. Create a new (10th) booking for Event X
3. Check the bookings list
**Expected Results**: Count stays at 9; oldest booking (different event) is gone; new booking is present
**Business Rule**: `findOldestUserBookingExcludingEvent` preferential pruning in `bookingService.createBooking`
**Suggested Layer**: API

---

### TC-401: Exactly 9 bookings all from same event — 10th triggers same-event fallback and burns seat
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has 9 bookings all for Event X
**Steps**:
1. Create a new booking for Event X (10th)
2. Re-fetch Event X's available seats
**Expected Results**: Oldest booking removed; new booking created; `availableSeats` is permanently decremented by the new quantity (seat burned via `eventRepository.decrementSeats`)
**Business Rule**: `sameEventFallback = true` → `decrementSeats` called in `bookingService.createBooking`
**Suggested Layer**: API

---

### TC-402: Booking with quantity = 1 (minimum) — full happy path
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User is logged in; event has available seats
**Steps**:
1. Navigate to event detail page
2. Leave quantity at 1 (default minimum)
3. Fill customer form and confirm booking
**Expected Results**: Booking created with `quantity: 1`; `totalPrice = price × 1`; booking ref generated
**Business Rule**: quantity boundary: 1 is minimum
**Suggested Layer**: E2E

---

### TC-403: Booking with quantity = 10 (maximum)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User is logged in; event has >= 10 available seats
**Steps**:
1. Navigate to event detail; click "+" 9 times to reach quantity 10
2. Fill form and confirm booking
**Expected Results**: Booking created with `quantity: 10`; `totalPrice = price × 10`; increment button disabled at 10
**Business Rule**: quantity boundary: 10 is maximum; UI should prevent going above 10
**Suggested Layer**: E2E

---

### TC-404: Refund eligibility boundary — quantity = 2 is NOT eligible (just above threshold)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has a booking with quantity = 2
**Steps**:
1. Navigate to booking detail
2. Click "Check eligibility for refund?"
3. Wait 4 seconds
**Expected Results**: Result shows "Not eligible for refund. Group bookings (2 tickets) are non-refundable."
**Business Rule**: Rule 8 — threshold is quantity === 1; quantity = 2 is the first ineligible value
**Suggested Layer**: E2E

---

### TC-405: Booking reference uniqueness — collision retry mechanism
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Many bookings exist with the same event title prefix (stress scenario)
**Steps**:
1. Create many bookings for events starting with the same letter
2. Verify each `bookingRef` is unique in DB
**Expected Results**: All booking references are unique; no duplicates; fallback timestamp-based ref used after 10 failed attempts
**Business Rule**: `generateUniqueRef` — up to 10 retries, then timestamp fallback
**Suggested Layer**: Unit

---

### TC-406: Clear all bookings when only one booking exists
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has exactly 1 booking
**Steps**:
1. Navigate to `/bookings`
2. Click "Clear all bookings" and confirm
**Expected Results**: Booking is deleted; page shows empty state; `DELETE /api/bookings` returns `{ deleted: 1 }`
**Business Rule**: `clearAllBookings` — `deleteAllForUser` returns count of deleted records
**Suggested Layer**: E2E / API

---

### TC-407: Pagination on bookings list (API) — page 2 with partial results
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has more than the default page limit of bookings visible in API
**Steps**:
1. Send `GET /api/bookings?page=2&limit=5`
**Expected Results**: Returns page 2 results; `pagination.page = 2`; `data` array contains at most 5 items
**Business Rule**: Pagination behavior in `bookingService.getBookings`
**Suggested Layer**: API

---

### TC-408: Event title starting with a number — booking ref prefix is uppercase of that character
**Category**: Edge Case
**Priority**: P2
**Preconditions**: An event exists whose title starts with a digit (e.g., "100 Days Festival")
**Steps**:
1. Book the event
2. Check the `bookingRef`
**Expected Results**: `bookingRef` starts with "1-XXXXXX" (digit is used as-is, `toUpperCase()` has no effect on digits)
**Business Rule**: `randomRef` — `prefix = (eventTitle?.[0] ?? 'E').toUpperCase()`
**Suggested Layer**: API / Unit

---

## UI State

### TC-500: Bookings list shows skeleton loading state while fetching
**Category**: UI State
**Priority**: P1
**Preconditions**: User navigates to `/bookings` (slow network or first load)
**Steps**:
1. Navigate to `/bookings` with throttled network
2. Observe the page before data loads
**Expected Results**: 5 `BookingCardSkeleton` placeholders are shown while `isLoading = true`; no real booking data yet
**Business Rule**: `isLoading` branch in `BookingsContent`
**Suggested Layer**: Component / E2E

---

### TC-501: Bookings list shows empty state when user has no bookings
**Category**: UI State
**Priority**: P1
**Preconditions**: User is logged in with zero bookings
**Steps**:
1. Navigate to `/bookings`
**Expected Results**: Empty state renders with "No bookings yet", "You haven't booked any events yet..." description, and "Browse Events" button linking to `/events`
**Business Rule**: `bookings.length === 0` branch in `BookingsContent`
**Suggested Layer**: E2E / Component

---

### TC-502: Booking detail page shows loading spinner while fetching
**Category**: UI State
**Priority**: P2
**Preconditions**: User navigates to `/bookings/:id` on slow network
**Steps**:
1. Navigate to `/bookings/:id` with throttled network
2. Observe the page before data loads
**Expected Results**: Full-screen spinner (`Spinner size="lg"`) is visible while `isLoading = true`
**Business Rule**: `isLoading` branch in `BookingDetailPage`
**Suggested Layer**: Component

---

### TC-503: Cancel booking confirmation dialog appears before deletion
**Category**: UI State
**Priority**: P0
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Cancel Booking" button
2. Observe dialog
**Expected Results**: `ConfirmDialog` appears with title "Cancel this booking?", description mentioning the booking ref and seat count, "Yes, cancel it" and close buttons
**Business Rule**: Two-step confirmation prevents accidental cancellations
**Suggested Layer**: E2E / Component

---

### TC-504: Cancel booking dialog close without confirming does NOT cancel
**Category**: UI State
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Cancel Booking"
2. Click the close/dismiss button on the dialog (not "Yes, cancel it")
3. Observe booking status
**Expected Results**: Dialog closes; booking remains in the list; no API call made
**Business Rule**: `onClose` sets `confirm = false`; `handleCancel` only runs on confirm
**Suggested Layer**: E2E

---

### TC-505: Booking detail breadcrumb displays the booking reference
**Category**: UI State
**Priority**: P2
**Preconditions**: User navigates to a valid booking detail page
**Steps**:
1. Navigate to `/bookings/:id`
2. Observe the breadcrumb nav at the top
**Expected Results**: Breadcrumb shows "My Bookings / {bookingRef}" where bookingRef is in monospace font
**Business Rule**: Breadcrumb uses `booking.bookingRef`
**Suggested Layer**: E2E

---

### TC-506: Cancel booking success — toast and redirect
**Category**: UI State
**Priority**: P0
**Preconditions**: User confirms booking cancellation
**Steps**:
1. Confirm cancellation in the dialog
2. Observe page transition and notifications
**Expected Results**: Success toast "Booking cancelled successfully" appears; user is redirected to `/bookings`
**Business Rule**: `onSuccess` callback in `handleCancel`
**Suggested Layer**: E2E

---

### TC-507: "Clear all bookings" button shows "Clearing..." while in progress
**Category**: UI State
**Priority**: P2
**Preconditions**: User has bookings; network is slow
**Steps**:
1. Click "Clear all bookings" and confirm dialog
2. Observe the button state while request is in flight
**Expected Results**: Button text changes to "Clearing…" and is disabled (`disabled:opacity-50`) during the API call
**Business Rule**: `clearing` state variable in `BookingsContent`
**Suggested Layer**: Component / E2E

---

### TC-508: Refund eligibility — "Check eligibility" button hidden after result shown
**Category**: UI State
**Priority**: P2
**Preconditions**: User is on a booking detail page in idle refund state
**Steps**:
1. Click "Check eligibility for refund?"
2. Wait for result to appear
**Expected Results**: After status transitions from "idle" → "checking" → "eligible/ineligible", the initial button is no longer visible; spinner replaces it during check; result card replaces spinner after 4 seconds
**Business Rule**: `RefundEligibility` component status state machine: idle → checking → eligible/ineligible
**Suggested Layer**: E2E / Component

---

### TC-509: Booking detail shows "Access Denied" state for 403 errors
**Category**: UI State
**Priority**: P0
**Preconditions**: Another user's booking ID is known
**Steps**:
1. Log in as User B
2. Navigate to `/bookings/:userA_booking_id`
3. Observe the rendered state
**Expected Results**: `EmptyState` with title "Access Denied" and description "You are not authorized to view this booking." renders (not "Booking not found")
**Business Rule**: Frontend checks `error.status === 403` to differentiate Access Denied vs Not Found
**Suggested Layer**: E2E

---

### TC-510: Bookings page pagination UI renders when total exceeds page size
**Category**: UI State
**Priority**: P2
**Preconditions**: API returns `pagination.totalPages > 1`
**Steps**:
1. Navigate to `/bookings` with enough bookings to trigger multi-page response
2. Observe pagination controls
**Expected Results**: `Pagination` component renders with correct `currentPage` and `totalPages`; clicking next page updates URL `?page=N` and loads next page of bookings
**Business Rule**: Pagination in `BookingsContent` driven by `pagination` from API response
**Suggested Layer**: E2E / Component

---

### TC-008: Create booking successfully from event detail
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is authenticated and an event has available seats
**Steps**:
1. Open `/events/:id`
2. Set tickets to a valid quantity
3. Enter a name of at least 2 characters, a valid email, and a valid 10-digit phone
4. Click "Confirm Booking"
**Expected Results**: HTTP 201 is returned; confirmation card shows "Booking Confirmed!", booking reference, customer, ticket quantity, and total price
**Business Rule**: Flow 3 — Book an Event; confirmed booking reserves tickets immediately
**Suggested Layer**: E2E

---

### TC-110: Per-user seat availability prevents re-booking beyond personal capacity
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has already booked 4 seats on a dynamic event with 5 total seats
**Steps**:
1. Open the event
2. Attempt to book quantity 2
**Expected Results**: The UI caps quantity at 1 and API rejects quantity 2 with only 1 seat available
**Business Rule**: Dynamic availability is totalSeats minus the sum of the user's booking quantities
**Suggested Layer**: API / E2E

---

### TC-207: Unauthenticated create booking and cancellation return 401
**Category**: Security
**Priority**: P0
**Preconditions**: No valid JWT is supplied
**Steps**:
1. Send `POST /api/bookings` without Authorization
2. Send `DELETE /api/bookings/:id` without Authorization
**Expected Results**: Both endpoints return HTTP 401; no booking is created or deleted
**Business Rule**: All booking routes require authentication
**Suggested Layer**: API

---

### TC-309: Invalid customer name, email, and phone return field-specific 400 errors
**Category**: Negative
**Priority**: P0
**Preconditions**: User is authenticated and eventId is valid
**Steps**:
1. Submit an empty or one-character name
2. Submit an invalid email
3. Submit fewer than 10 digits or unsupported phone characters
**Expected Results**: HTTP 400 validation response lists the affected fields and specific messages; no booking is created
**Business Rule**: Name >= 2 characters; email must be valid; phone >= 10 digits and supports only digits, +, -, spaces, and parentheses
**Suggested Layer**: API

---

### TC-310: Invalid eventId and quantity types return 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. POST with eventId 0, a negative value, or a non-integer
2. POST with a string, decimal, or missing quantity
**Expected Results**: HTTP 400 validation details identify eventId and quantity; no booking is created
**Business Rule**: eventId is a positive integer; quantity is an integer from 1 through 10
**Suggested Layer**: API

---

### TC-409: Sold-out event cannot be submitted
**Category**: Edge Case
**Priority**: P0
**Preconditions**: Event has 0 personal available seats
**Steps**:
1. Open `/events/:id`
2. Inspect available-seat status and confirm button
**Expected Results**: UI shows "SOLD OUT"; confirm button is disabled and labeled "Sold Out"; direct API submission returns 400 Insufficient Seats
**Business Rule**: personalAvailable must be at least the requested quantity
**Suggested Layer**: E2E / API

---

### TC-410: Quantity UI never exceeds available seats or the 10-ticket limit
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Event has 6 seats, and another event has more than 10 seats
**Steps**:
1. Inspect controls on the 6-seat event
2. Inspect controls on the event with more than 10 seats
**Expected Results**: Plus is disabled at 6 on the first event and at 10 on the second; minus is disabled at 1
**Business Rule**: maxQty = min(10, event.availableSeats)
**Suggested Layer**: Component

---

### TC-511: Confirmation card offers both post-booking navigation actions
**Category**: UI State
**Priority**: P1
**Preconditions**: A booking has been successfully confirmed
**Steps**:
1. Observe the confirmation card
2. Verify both navigation buttons
**Expected Results**: "View My Bookings" links to `/bookings`; "Browse More Events" links to `/events`
**Business Rule**: Post-booking navigation supports both management and discovery
**Suggested Layer**: Component

---

# Login Page Test Scenarios

## Happy Path

### TC-600: Successful login with valid registered credentials
**Category**: Happy Path
**Priority**: P0
**Preconditions**: A registered account exists and the user is on `/login`
**Steps**:
1. Enter the registered email address
2. Enter the correct password
3. Click "Sign In"
**Expected Results**: Login succeeds, a JWT is returned, `eventhub_token` is stored in localStorage, and the user is redirected to `/`
**Business Rule**: Valid credentials authenticate the user and create a 7-day JWT session
**Suggested Layer**: E2E

---

### TC-601: Login button shows loading state during authentication
**Category**: Happy Path
**Priority**: P1
**Preconditions**: Valid credentials are entered and the login API response is delayed
**Steps**:
1. Submit the login form
2. Observe the button while the request is in progress
**Expected Results**: The button becomes disabled and its text changes from "Sign In" to "Signing in…"; it restores after the request finishes
**Business Rule**: The login form prevents duplicate submissions while authentication is pending
**Suggested Layer**: Component

---

### TC-602: Existing valid JWT is restored on page load
**Category**: Happy Path
**Priority**: P1
**Preconditions**: `eventhub_token` contains a valid JWT
**Steps**:
1. Reload the application or open `/login`
**Expected Results**: Auth provider calls `/api/auth/me`, restores the current user, and login is not blocked by an unnecessary credential prompt
**Business Rule**: JWT authentication persists the session across reloads
**Suggested Layer**: E2E

---

### TC-603: Register link opens account creation
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User is on `/login`
**Steps**:
1. Click "Register"
**Expected Results**: The browser navigates to `/register`
**Business Rule**: Login page provides a route for users without accounts
**Suggested Layer**: E2E

---

### TC-604: API documentation link opens Swagger
**Category**: Happy Path
**Priority**: P2
**Preconditions**: The application API base URL is available
**Steps**:
1. Click "API Documentation (Swagger)"
**Expected Results**: Swagger documentation opens at `${BASE_URL}/docs` in a new tab
**Business Rule**: Login page exposes the application's API documentation
**Suggested Layer**: E2E

---

## Business Rules

### TC-650: Login accepts the required email format
**Category**: Business Rule
**Priority**: P0
**Preconditions**: A valid account exists
**Steps**:
1. Enter a properly formatted email
2. Enter a 6-character-or-longer password
3. Submit
**Expected Results**: Client validation passes and the API can authenticate the account
**Business Rule**: Login requires a syntactically valid email and password of at least 6 characters
**Suggested Layer**: API

---

### TC-651: JWT contains authenticated user identity
**Category**: Business Rule
**Priority**: P0
**Preconditions**: Valid login credentials are available
**Steps**:
1. Submit the login form
2. Decode or inspect the returned JWT
**Expected Results**: Token includes `userId` and `email` claims and expires after 7 days
**Business Rule**: Login issues a signed JWT with user identity and 7-day expiry
**Suggested Layer**: API

---

### TC-652: Password remains hidden
**Category**: Business Rule
**Priority**: P1
**Preconditions**: Login page is open
**Steps**:
1. Enter text in the password field
**Expected Results**: Password is rendered as masked characters and is not revealed on the page
**Business Rule**: Credentials must not be visibly exposed in the password field
**Suggested Layer**: Component

---

## Security

### TC-680: Login rejects an unknown email
**Category**: Security
**Priority**: P0
**Preconditions**: The email is not registered
**Steps**:
1. Enter the unknown email
2. Enter a valid password
3. Submit
**Expected Results**: API returns HTTP 400; UI does not create a session or store a token
**Business Rule**: Invalid email/password authentication returns a generic validation failure
**Suggested Layer**: API

---

### TC-681: Login rejects an incorrect password
**Category**: Security
**Priority**: P0
**Preconditions**: A registered email is used with a wrong password
**Steps**:
1. Enter the registered email
2. Enter an incorrect password
3. Submit
**Expected Results**: API returns HTTP 400; no JWT or authenticated user state is created
**Business Rule**: bcrypt password mismatch must fail login without exposing account details
**Suggested Layer**: API

---

### TC-682: Invalid JWT is removed
**Category**: Security
**Priority**: P0
**Preconditions**: `eventhub_token` contains an expired or malformed JWT
**Steps**:
1. Load the application
**Expected Results**: `/api/auth/me` fails, the token is removed from localStorage, and authenticated state is cleared
**Business Rule**: Invalid or expired tokens must not leave the app in an authenticated state
**Suggested Layer**: E2E

---

### TC-683: Demo credentials show only the sample-account warning
**Category**: Security
**Priority**: P1
**Preconditions**: Login fails using either `rahulshetty1@gmail.com` or `rahulshetty1@yahoo.com`
**Steps**:
1. Enter a demo email
2. Enter an incorrect or valid unregistered password
3. Submit
**Expected Results**: The sample-credentials warning is shown with a link to `/register`; a normal login toast is not shown for that demo-email failure
**Business Rule**: Demo credentials receive a registration nudge instead of a generic backend message
**Suggested Layer**: E2E

---

### TC-684: Login API does not expose password hashes or account data
**Category**: Security
**Priority**: P1
**Preconditions**: Valid login credentials are available
**Steps**:
1. Submit login through the API
2. Inspect the response
**Expected Results**: Response contains the token and public user identity only; password hash and unrelated account data are absent
**Business Rule**: Authentication responses must not expose credential material
**Suggested Layer**: API

---

## Negative / Error

### TC-700: Empty email and password fields
**Category**: Negative
**Priority**: P0
**Preconditions**: Login page is open and fields are empty
**Steps**:
1. Click "Sign In"
**Expected Results**: "Enter a valid email" and "Password must be at least 6 characters" are shown; no API request is submitted
**Business Rule**: Required credential fields are validated on the client
**Suggested Layer**: Component

---

### TC-701: Invalid email format
**Category**: Negative
**Priority**: P0
**Preconditions**: Login page is open
**Steps**:
1. Enter `not-an-email`
2. Enter a password of at least 6 characters
3. Submit
**Expected Results**: "Enter a valid email" is shown and login API is not called
**Business Rule**: Email must match the valid-email client pattern
**Suggested Layer**: Component

---

### TC-702: Password shorter than 6 characters
**Category**: Negative
**Priority**: P0
**Preconditions**: Login page is open
**Steps**:
1. Enter a valid email
2. Enter a 5-character password
3. Submit
**Expected Results**: "Password must be at least 6 characters" is shown and login API is not called
**Business Rule**: Password minimum length is 6 characters
**Suggested Layer**: Component

---

### TC-703: Whitespace and malformed API credential values
**Category**: Negative
**Priority**: P1
**Preconditions**: Direct API access is available
**Steps**:
1. POST `/api/auth/login` with blank email
2. POST with malformed email
3. POST with blank or 5-character password
**Expected Results**: HTTP 400 validation response includes field-specific email and password errors
**Business Rule**: Server-side login validation independently enforces email format and password length
**Suggested Layer**: API

---

### TC-704: Login request server failure
**Category**: Negative
**Priority**: P1
**Preconditions**: Login API is unavailable or returns 500
**Steps**:
1. Enter valid-format credentials
2. Submit the form
**Expected Results**: Loading state ends and an error toast is shown for non-demo credentials; no token or redirect occurs
**Business Rule**: Failed authentication must leave the user logged out
**Suggested Layer**: E2E

---

### TC-705: Network failure during login
**Category**: Negative
**Priority**: P2
**Preconditions**: Network connection is unavailable
**Steps**:
1. Enter valid-format credentials
2. Submit
**Expected Results**: Submission ends with an error state or toast and remains on `/login`
**Business Rule**: Network exceptions must not falsely indicate successful authentication
**Suggested Layer**: E2E

---

## Edge Cases

### TC-800: Password exactly 6 characters
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Account password is exactly 6 characters
**Steps**:
1. Enter the registered email
2. Enter the 6-character password
3. Submit
**Expected Results**: Login succeeds
**Business Rule**: Password length validation accepts the minimum of 6 characters
**Suggested Layer**: API

---

### TC-801: Email case and surrounding whitespace
**Category**: Edge Case
**Priority**: P2
**Preconditions**: A registered account uses a lowercase email
**Steps**:
1. Submit the account email with uppercase characters
2. Submit an email containing surrounding whitespace
**Expected Results**: Behavior matches the account lookup implementation consistently; any normalization or rejection is not a partial-login success
**Business Rule**: Credential handling must be deterministic and must not accidentally create a session for a mismatched account
**Suggested Layer**: API

---

### TC-802: Stored token does not belong to an existing user
**Category**: Edge Case
**Priority**: P1
**Preconditions**: `eventhub_token` contains a syntactically valid JWT for a deleted user
**Steps**:
1. Load `/login`
**Expected Results**: `/api/auth/me` or subsequent protected calls fail and the stale token is cleared
**Business Rule**: Stored authentication must remain tied to a valid user
**Suggested Layer**: E2E

---

## UI State

### TC-850: Login page renders all primary controls
**Category**: UI State
**Priority**: P1
**Preconditions**: User opens `/login`
**Steps**:
1. Inspect the form and supporting content
**Expected Results**: Email and password fields, password masking, "Sign In", Swagger link, Register link, and title are visible and accessible
**Business Rule**: Login page provides its complete authentication and navigation UI
**Suggested Layer**: Component

---

### TC-851: Desktop and mobile responsive layout
**Category**: UI State
**Priority**: P2
**Preconditions**: Login page is rendered in desktop and mobile viewports
**Steps**:
1. View at desktop width
2. View at mobile width
**Expected Results**: Desktop shows marketing panel and login form; mobile hides the desktop panel and shows the mobile brand bar without horizontal overflow
**Business Rule**: Login UI adapts to desktop and mobile layouts
**Suggested Layer**: E2E

---

### TC-852: Field errors clear after valid correction
**Category**: UI State
**Priority**: P2
**Preconditions**: Login form currently displays validation errors
**Steps**:
1. Correct the email and password
2. Submit again
**Expected Results**: Prior field errors are cleared and login proceeds
**Business Rule**: Validation state reflects the latest submitted credentials
**Suggested Layer**: Component

---

### TC-853: Demo warning includes register call-to-action
**Category**: UI State
**Priority**: P1
**Preconditions**: Login fails for a demo account email
**Steps**:
1. Inspect the displayed warning
**Expected Results**: Warning is amber, clearly identifies sample test credentials, and provides a working "Sign up now" link to `/register`
**Business Rule**: Demo users are guided to create isolated credentials
**Suggested Layer**: Component

---

### TC-854: Config controls optional marketing links
**Category**: UI State
**Priority**: P2
**Preconditions**: `/api/config` is reachable
**Steps**:
1. Load login with `showExploreLinks=true`
2. Load login with `showExploreLinks=false`
**Expected Results**: The two external academy/hiring links appear only when the backend flag is true
**Business Rule**: Optional explore links are controlled by backend configuration
**Suggested Layer**: Component
