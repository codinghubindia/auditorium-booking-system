# Client PWA Specification: Department Availability Matrix & Booking Flow

## 1. Scope & Objective
Defines the interactive availability calendar matrix, real-time slot state indicators, booking form modal with Zod schema validation, optimistic UI states, conflict error handling (HTTP 409), and booking confirmation receipts.

---

## 2. Availability Matrix Interface (`/app/availability`)

```
+-----------------------------------------------------------------------------------+
|  [Select Date: 2026-11-20]   [< Today] [Tomorrow >]                               |
+-----------------------------------------------------------------------------------+
| Venue             | SLOT 1 (09:00 - 11:00) | SLOT 2 (11:00 - 13:00) | SLOT 3 (13:00 - 17:00) |
+-------------------+------------------------+------------------------+------------------------+
| Main Auditorium   | [ BOOKED ] (Red)       | [ AVAILABLE ] (Green)  | [ AVAILABLE ] (Green)  |
| SJB Hall 1        | [ AVAILABLE ]          | [ AVAILABLE ]          | [ AVAILABLE ]          |
| SJB Hall 2        | [ YOUR BOOKING ](Blue) | [ AVAILABLE ]          | [ AVAILABLE ]          |
| Conference Room   | [ AVAILABLE ]          | [ BOOKED ]             | [ BOOKED ]             |
| Placement Room    | [ AVAILABLE ]          | [ AVAILABLE ]          | [ AVAILABLE ]          |
+-------------------+------------------------+------------------------+------------------------+
```

### 2.1 Interaction Rules
- Clicking an `AVAILABLE` slot triggers the **Booking Form Modal** pre-populated with `{ venueId, venueName, date, slotId, slotLabel }`.
- Clicking a slot marked `BOOKED` shows a non-intrusive tooltip: *"Slot is already reserved"*.
- If the current department owns the slot (`YOUR BOOKING`), clicking displays their booking reference with a shortcut to view details or cancel.

---

## 3. Booking Form Modal (`BookingModal.tsx`)

### 3.1 Form Fields & Validation Rules (React Hook Form + Zod)
```typescript
export const BookingFormSchema = z.object({
  venueId: z.string(),
  bookingDate: z.string(),
  slotId: z.enum(['SLOT_1', 'SLOT_2', 'SLOT_3']),
  branch: z.string().trim().min(2, 'Branch must be at least 2 characters').max(50),
  bookedBy: z.string().trim().min(2, 'Contact person name is required').max(100),
  purposeTitle: z.string().trim().min(3, 'Event title is required').max(150),
  purposeDescription: z.string().trim().min(5, 'Event description is required').max(1000),
});
```

### 3.2 Read-Only vs Editable Fields
- **Read-Only / Display Badges:** Venue Name, Booking Date, Selected Slot, Department Name & Code (derived from auth session).
- **User Editable Inputs:** Branch, Booked By (Contact Person), Purpose Title, Purpose Description.

---

## 4. Conflict Handling Workflow (HTTP 409 Resolution)

```mermaid
sequenceDiagram
    autonumber
    actor User as Department User
    participant Modal as Booking Modal
    participant API as /api/bookings
    participant Grid as Availability Grid

    User->>Modal: Clicks "Confirm & Reserve Slot"
    Modal->>Modal: Set isSubmitting = true (Disable buttons)
    Modal->>API: POST /api/bookings

    alt Successful Booking (201 Created)
        API-->>Modal: 201 Created (Booking Reference)
        Modal->>Modal: Close Form -> Open Confirmation Receipt
        Modal->>Grid: Invalidate & Refresh Availability Matrix
    else Race Condition / Conflict (409 Conflict)
        API-->>Modal: 409 Conflict (SLOT_ALREADY_BOOKED)
        Modal->>Modal: Display Error Alert: "Slot was just reserved by another department."
        Modal->>Grid: Invalidate & Refresh Availability Matrix
        Modal->>Modal: Prompt user to choose an available slot
    end
```

---

## 5. Booking Confirmation Receipt View

Upon receiving `201 Created`, the user is presented with a printable confirmation card:
- **Unique Booking Reference:** Displayed in prominent bold monospace font (e.g. `AUD-20261120-0001`).
- **Summary Details:** Venue, Date, Time Slot, Branch, Booked By, Event Title.
- **Action Buttons:**
  - `Print / Save PDF`: Triggers browser print stylesheet.
  - `Go to My Bookings`: Navigates to `/app/my-bookings`.
  - `Make Another Booking`: Clears modal and returns to grid.

---

## 6. Acceptance Criteria

- [ ] **AC-UI-AVAIL-01 (Date Switching):** Changing the date input updates the grid without a full-page reload and displays real-time slot states.
- [ ] **AC-UI-AVAIL-02 (Slot Selection):** Clicking an available slot opens the reservation modal pre-filled with the exact venue and slot selected.
- [ ] **AC-UI-AVAIL-03 (Client Validation):** Empty required fields show immediate inline validation errors below the respective inputs before submitting network requests.
- [ ] **AC-UI-AVAIL-04 (Conflict Notification):** If two users submit simultaneously and one receives 409, the second user sees a high-visibility warning and the grid slot automatically turns red (`BOOKED`).
- [ ] **AC-UI-AVAIL-05 (Confirmation Card):** Successful submissions render the confirmation card with reference number and print capabilities.

---

## 7. Edge Cases & Handling

1. **Stale View Before Clicking:** User leaves page open for 30 minutes. An auto-refresh polling interval (or refresh button) ensures slot data remains synchronized.
2. **Accidental Double Click:** Submit button is disabled immediately upon first click to prevent duplicate payloads.
3. **Form Cancellation:** Closing modal resets form values and restores grid focus.

