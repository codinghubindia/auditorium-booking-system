# Backend Specification: Venue Management

## 1. Scope & Objective
Defines APIs and business logic for managing institutional bookable venues, venue activation/deactivation cycles, and the preservation of historical integrity.

---

## 2. Default Seed Venues

| Venue Name | Venue Code | Default Status | Description |
|---|---|---|---|
| Main Auditorium | `AUD` | Active | Main institutional auditorium (Capacity ~1000) |
| SJB Hall 1 | `SJB1` | Active | Seminar Hall SJB 1 |
| SJB Hall 2 | `SJB2` | Active | Seminar Hall SJB 2 |
| Conference Room | `CONF` | Active | Executive conference room |
| Placement Room | `PLACE` | Active | Campus placement & interview hall |

---

## 3. API Endpoints

### 3.1 `GET /api/venues`
Fetches all currently active venues for booking selection.

- **Access:** Authenticated (Any role)
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "64f1a2b3c4d5e6f7a8b9c011",
        "name": "Main Auditorium",
        "code": "AUD",
        "isActive": true
      }
    ]
  }
  ```

### 3.2 `GET /api/admin/venues`
Fetches all venues (active and inactive) with booking statistics.

- **Access:** Super Admin only
- **Response `200 OK`:** List of all venue documents including timestamps and total confirmed bookings count.

### 3.3 `POST /api/admin/venues`
Creates a new venue.

- **Access:** Super Admin only
- **Request Body (Zod):**
  ```typescript
  export const CreateVenueSchema = z.object({
    name: z.string().trim().min(2).max(100),
    code: z.string().trim().toUpperCase().min(2).max(20).regex(/^[A-Z0-9_-]+$/),
  });
  ```
- **Responses:**
  - `201 Created`: Returns newly created venue object.
  - `409 Conflict`: If `code` already exists (`DUPLICATE_VENUE_CODE`).

### 3.4 `PATCH /api/admin/venues/:id`
Updates venue display name.

- **Access:** Super Admin only
- **Request Body:** `{ "name": "Renamed Hall" }`
- **Response `200 OK`**: Updated venue document.

### 3.5 `PATCH /api/admin/venues/:id/status`
Toggles venue active/inactive state.

- **Access:** Super Admin only
- **Request Body:** `{ "isActive": boolean }`
- **Response `200 OK`**: `{ "success": true, "data": { "id": "...", "isActive": false } }`

---

## 4. Business Logic & Constraints

1. **Deactivation Policy:**
   - Deactivating a venue **never** deletes or alters existing confirmed bookings.
   - Deactivated venues are immediately excluded from `GET /api/venues` and rejected in `POST /api/bookings`.
   - In the availability view, deactivated venues either disappear or display status `UNAVAILABLE` across all slots.
2. **Deletion Restriction:**
   - Permanent physical deletion of venues is disabled (`soft-deactivation` only) to preserve relational integrity with historical bookings and exports.

---

## 5. Acceptance Criteria

- [ ] **AC-VENUE-01 (List Active):** Department users calling `GET /api/venues` receive only records where `isActive === true`.
- [ ] **AC-VENUE-02 (Admin Full List):** Super Admin calling `GET /api/admin/venues` receives all venues (both active and inactive).
- [ ] **AC-VENUE-03 (Unique Code):** Creating a venue with an existing code (e.g. `AUD`) returns `409 Conflict` with code `DUPLICATE_VENUE_CODE`.
- [ ] **AC-VENUE-04 (Deactivation Impact):** When a venue is deactivated:
  - It does not appear in the department booking options.
  - Existing confirmed bookings for that venue remain visible in department history and admin reports.
  - Attempting to book the venue returns `400 Bad Request` with code `VENUE_NOT_ACTIVE`.

---

## 6. Edge Cases & Handling

1. **Concurrent Deactivation & Booking:** A department submits a booking for `AUD` at the exact millisecond the admin deactivates `AUD`. The booking pipeline checks venue status within its validation transaction; if `isActive === false`, booking is aborted with HTTP 400.
2. **Whitespace & Case Normalization:** Codes must be auto-trimmed and converted to uppercase (`aud ` $\to$ `AUD`).

