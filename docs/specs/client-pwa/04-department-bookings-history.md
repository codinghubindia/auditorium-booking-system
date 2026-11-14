# Client PWA Specification: Department Booking History & Cancellation

## 1. Scope & Objective
Defines the department booking records interface, filtering between upcoming and past reservations, detailed booking inspection, and the self-service cancellation flow.

---

## 2. My Bookings Interface (`/app/my-bookings`)

### 2.1 Tabbed Views & Filtering
- **Tabs:**
  - `Upcoming Bookings` (Default): All bookings where `bookingDate >= today` and `status === 'CONFIRMED'`.
  - `Past Bookings`: Bookings where `bookingDate < today` and `status === 'CONFIRMED'`.
  - `Cancelled Bookings`: All historical bookings with `status === 'CANCELLED'`.
- **Search & Filter Controls:**
  - Filter by Venue dropdown (`All Venues`, `Auditorium`, etc.).
  - Search input (searches Event Title, Contact Person, or Booking Reference).

### 2.2 Booking Card / Table Row Layout
Each booking item displays:
- **Reference:** Clickable badge (e.g. `AUD-20261120-0001`).
- **Venue & Slot:** Venue Name with Slot badge (`SLOT_1: 09:00 AM - 11:00 AM`).
- **Date:** Formatted display (`Thursday, 20 Nov 2026`).
- **Event Title & Purpose:** Title with expandable description snippet.
- **Booked By:** Contact person and branch.
- **Status Pill:**
  - `CONFIRMED`: Green badge.
  - `CANCELLED`: Neutral grey/red badge with cancellation date tooltip.
- **Action Buttons:**
  - `View Details`: Opens read-only summary modal.
  - `Cancel Booking`: Available **only** for upcoming confirmed bookings.

---

## 3. Self-Service Cancellation Workflow

```mermaid
sequenceDiagram
    autonumber
    actor User as Department User
    participant UI as My Bookings Screen
    participant Modal as Cancellation Confirm Modal
    participant API as /api/bookings/:id/cancel

    User->>UI: Clicks "Cancel Booking" on AUD-20261120-0001
    UI->>Modal: Open Confirmation Dialog
    Note over Modal: Displays warning: "This action will immediately<br/>release the slot for other departments."
    User->>Modal: Clicks "Yes, Release Slot"
    Modal->>API: PATCH /api/bookings/:id/cancel
    API-->>Modal: 200 OK (status: "CANCELLED")
    Modal->>UI: Show success toast notification
    UI->>UI: Move item from Upcoming tab to Cancelled tab
```

---

## 4. Acceptance Criteria

- [ ] **AC-UI-HIST-01 (Department Isolation):** The user can see only bookings created by their own department. No bookings from other departments are listed.
- [ ] **AC-UI-HIST-02 (Date Partitioning):** Bookings for tomorrow appear in `Upcoming`; bookings for yesterday appear in `Past`.
- [ ] **AC-UI-HIST-03 (Cancellation Dialog):** Clicking "Cancel Booking" opens a confirmation dialog warning the user that cancellation is irreversible.
- [ ] **AC-UI-HIST-04 (Slot Release Confirmation):** After cancelling, the booking status immediately updates to `CANCELLED`, and navigating to the availability matrix confirms that the slot is now `AVAILABLE`.
- [ ] **AC-UI-HIST-05 (Past Booking Protection):** For past bookings (`bookingDate < today`), the "Cancel Booking" button is hidden or disabled.

---

## 5. Edge Cases & Handling

1. **Cancellation When Network Fails:** If the PATCH request fails due to network outage, show an error alert and keep the booking in its current state without optimistic destruction.
2. **Cancelled by Super Admin Concurrently:** If Super Admin cancelled the booking prior to the user clicking cancel, the server returns 400 with a message that the booking was already cancelled.

