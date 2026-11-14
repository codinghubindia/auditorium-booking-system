# Backend Specification: Availability Engine & Privacy Masking

## 1. Scope & Objective
Defines the real-time availability calculation engine across all active venues and the three daily fixed time slots, while strictly preserving inter-department privacy.

---

## 2. Fixed Slot Definitions & Timezone Rules

- **Timezone:** `Asia/Kolkata` (IST, UTC+05:30)
- **Daily Fixed Slots:**
  - `SLOT_1`: 09:00 AM – 11:00 AM (2 hours)
  - `SLOT_2`: 11:00 AM – 01:00 PM (2 hours)
  - `SLOT_3`: 01:00 PM – 05:00 PM (4 hours)
- **Slot State Enum:**
  - `AVAILABLE`: Venue is active, and no confirmed booking exists for that date and slot.
  - `BOOKED`: A confirmed booking exists for that venue, date, and slot.
  - `UNAVAILABLE`: Venue is deactivated by Super Admin, or date is outside the valid booking window.

---

## 3. Privacy Masking Invariant (FR-AVAIL-005)

When a slot is `BOOKED`, the public/department availability response **must not expose**:
- The reserving department's identity (unless it belongs to the querying user).
- The requester's name (`bookedBy`).
- The event title or description (`purpose.title`, `purpose.description`).
- The booking reference.

Only the binary state `"BOOKED"` is returned. Only Super Admin or the owning department (via separate authenticated booking endpoints) may inspect detailed booking payloads.

---

## 4. API Endpoints

### 4.1 `GET /api/availability`
Calculates availability for all venues on a specific target date.

- **Access:** Authenticated (Any role)
- **Query Parameters:**
  - `date`: Required ISO date string `YYYY-MM-DD` (e.g. `?date=2026-11-20`)
- **Query Validation (Zod):**
  ```typescript
  export const AvailabilityQuerySchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  });
  ```
- **Responses:**
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "date": "2026-11-20",
        "slotsConfig": [
          { "id": "SLOT_1", "label": "09:00 AM - 11:00 AM", "duration": "2h" },
          { "id": "SLOT_2", "label": "11:00 AM - 01:00 PM", "duration": "2h" },
          { "id": "SLOT_3", "label": "01:00 PM - 05:00 PM", "duration": "4h" }
        ],
        "venues": [
          {
            "id": "64f1a2b3c4d5e6f7a8b9c011",
            "name": "Main Auditorium",
            "code": "AUD",
            "availability": {
              "SLOT_1": "BOOKED",
              "SLOT_2": "AVAILABLE",
              "SLOT_3": "AVAILABLE"
            },
            "myBookings": {
              "SLOT_1": {
                "bookingId": "64f1a2b3c4d5e6f7a8b9c099",
                "reference": "AUD-20261120-0001",
                "isOwner": true
              }
            }
          },
          {
            "id": "64f1a2b3c4d5e6f7a8b9c012",
            "name": "SJB Hall 1",
            "code": "SJB1",
            "availability": {
              "SLOT_1": "AVAILABLE",
              "SLOT_2": "AVAILABLE",
              "SLOT_3": "AVAILABLE"
            },
            "myBookings": {}
          }
        ]
      }
    }
    ```
    *(Note: `myBookings` provides lightweight ownership cues only for slots booked by the requesting department; for all other departments, it is empty).*

  - `400 Bad Request`: Invalid date format or date out of range.

---

## 5. Algorithmic Pipeline & Query Optimization

1. **Step 1:** Fetch active venues from `venues` collection (`{ isActive: true }`).
2. **Step 2:** Query `bookings` collection using covered index `idx_booking_date_status`:
   ```javascript
   const activeBookings = await db.bookings.find({
     bookingDate: queryDate,
     status: "CONFIRMED"
   }, {
     projection: { venueId: 1, slotId: 1, departmentId: 1, bookingReference: 1 }
   }).toArray();
   ```
3. **Step 3:** In-memory matrix collation:
   - Initialize 3 slots for each venue as `AVAILABLE`.
   - Iterate through `activeBookings`:
     - If matching booking found, set slot status to `BOOKED`.
     - If `booking.departmentId.equals(requestingUser.departmentId)`, attach owner marker.
4. **Step 4:** Return structured response. Expected execution time: $< 25\text{ ms}$ on indexed MongoDB.

---

## 6. Acceptance Criteria

- [ ] **AC-AVAIL-01 (Matrix Generation):** For any valid date, returns all active venues with availability computed for `SLOT_1`, `SLOT_2`, and `SLOT_3`.
- [ ] **AC-AVAIL-02 (Privacy Protection):** Slots reserved by Department A appear as `"BOOKED"` to Department B, without exposing event title, purpose description, or requester identity.
- [ ] **AC-AVAIL-03 (Cancelled Slot Availability):** If a booking was previously confirmed but is now `CANCELLED`, the slot status calculates as `AVAILABLE`.
- [ ] **AC-AVAIL-04 (Deactivated Venue):** Deactivated venues do not return active slots.
- [ ] **AC-AVAIL-05 (Owner Identification):** The department that owns a confirmed booking can see their own booking reference highlighted in the availability response.

---

## 7. Edge Cases & Handling

1. **Past Dates:** Querying past dates returns historical slot states (`BOOKED` or `AVAILABLE`), but the frontend disables booking action triggers for dates $< \text{today (IST)}$.
2. **Date Format Tampering:** Inputs like `2026-02-30` or SQL/NoSQL injection objects `{ $gt: '' }` are rejected by Zod regex and parsed using strict calendar validation.
3. **Timezone Offset Bugs:** The serverless runtime might be executing in UTC. Dates must be parsed strictly as string representations `YYYY-MM-DD` without converting to UTC mid-calculation.

