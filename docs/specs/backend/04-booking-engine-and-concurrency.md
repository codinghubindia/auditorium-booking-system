# Backend Specification: Booking Engine & Concurrency Control

## 1. Scope & Objective
Defines the booking transaction pipeline, atomic concurrency control, human-readable booking reference generation, duplicate conflict resolution (HTTP 409), and booking cancellation workflows.

---

## 2. API Endpoints

### 2.1 `POST /api/bookings`
Creates a confirmed booking for an available venue slot.

- **Access:** Department Users only (`role === 'DEPARTMENT_USER'`)
- **Request Body (Zod):**
  ```typescript
  export const CreateBookingSchema = z.object({
    venueId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Venue ID'),
    bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format YYYY-MM-DD'),
    slotId: z.enum(['SLOT_1', 'SLOT_2', 'SLOT_3']),
    branch: z.string().trim().min(2).max(50),
    bookedBy: z.string().trim().min(2).max(100),
    purpose: z.object({
      title: z.string().trim().min(3).max(150),
      description: z.string().trim().min(5).max(1000),
    }),
  });
  ```
- **Responses:**
  - `201 Created`:
    ```json
    {
      "success": true,
      "message": "Booking confirmed successfully",
      "data": {
        "id": "64f1a2b3c4d5e6f7a8b9c100",
        "bookingReference": "AUD-20261120-0001",
        "status": "CONFIRMED",
        "venue": { "name": "Main Auditorium", "code": "AUD" },
        "bookingDate": "2026-11-20",
        "slotId": "SLOT_1"
      }
    }
    ```
  - `409 Conflict`: Slot already taken (concurrent race condition).
    ```json
    {
      "success": false,
      "error": {
        "code": "SLOT_ALREADY_BOOKED",
        "message": "This time slot has already been reserved by another request. Please choose an alternative slot or venue."
      }
    }
    ```
  - `400 Bad Request`: Validation failure, date in the past, or deactivated venue.
  - `403 Forbidden`: Deactivated department.

### 2.2 `GET /api/bookings`
Lists bookings with pagination and filters.

- **Access:** Authenticated
  - For `DEPARTMENT_USER`: Automatically scoped to `departmentId` from session.
  - For `SUPER_ADMIN`: Can view all bookings and filter by `departmentId`, `venueId`, `status`, `from`, `to`.
- **Query Parameters:** `page=1&limit=20&status=CONFIRMED|CANCELLED&from=YYYY-MM-DD&to=YYYY-MM-DD`
- **Response `200 OK`:** Paginated list of booking records.

### 2.3 `GET /api/bookings/:id`
Retrieves full details of a specific booking.

- **Access:**
  - `SUPER_ADMIN`: Any booking.
  - `DEPARTMENT_USER`: Only bookings matching their own `departmentId`.
- **Response `404 Not Found`** or `403 Forbidden` if unauthorized.

### 2.4 `PATCH /api/bookings/:id/cancel`
Cancels a confirmed booking.

- **Access:**
  - `SUPER_ADMIN`: Can cancel any booking (requires reason in body).
  - `DEPARTMENT_USER`: Can cancel only their own department's active bookings.
- **Request Body (Optional for Dept, Required for Admin):**
  ```json
  { "reason": "Event postponed due to academic schedule change" }
  ```
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Booking cancelled successfully. The slot is now available for reservation.",
    "data": {
      "id": "64f1a2b3c4d5e6f7a8b9c100",
      "status": "CANCELLED",
      "cancelledAt": "2026-11-14T05:00:00.000Z"
    }
  }
  ```
- **Response `400 Bad Request`:** If booking is already `CANCELLED` or date has already passed.

---

## 3. Transaction Execution & Conflict Resolution Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as Department User (Client)
    participant Netlify as API Function (/api/bookings)
    participant Mongo as MongoDB Atlas (WiredTiger)
    participant Audit as auditLogs Collection

    Client->>Netlify: POST /api/bookings (payload)
    Netlify->>Netlify: 1. Validate Session & Extract departmentId
    Netlify->>Netlify: 2. Validate Zod Schema & Date (>= Today IST)
    Netlify->>Mongo: 3. Verify Venue & Dept are Active (findOne)
    
    alt Venue or Dept Inactive
        Netlify-->>Client: 400 Bad Request (ENTITY_INACTIVE)
    end

    Netlify->>Netlify: 4. Generate Reference (e.g. AUD-20261120-0001)
    
    Netlify->>Mongo: 5. insertOne(bookingDocument, status="CONFIRMED")
    
    alt Insert Succeeds
        Mongo-->>Netlify: WriteResult { acknowledged: true }
        Netlify->>Audit: 6. Log BOOKING_CREATED (fire & forget / non-blocking)
        Netlify-->>Client: 201 Created (bookingReference, status="CONFIRMED")
    else Duplicate Key Violation (E11000 on idx_booking_atomic_slot_unique)
        Mongo-->>Netlify: MongoServerError: E11000 duplicate key
        Netlify-->>Client: 409 Conflict (SLOT_ALREADY_BOOKED)
    end
```

---

## 4. Human-Readable Booking Reference Algorithm

Reference Format: `<VENUE_CODE>-<YYYYMMDD>-<SEQ>`  
Example: `AUD-20261120-0001`

1. Determine `VENUE_CODE` from the target venue (e.g. `AUD`).
2. Format `bookingDate` as compact string `YYYYMMDD` (e.g. `20261120`).
3. Query count of existing bookings for this venue on this date $+ 1$.
4. Append 4-digit zero-padded sequence (e.g. `0001`, `0002`).
5. Guarantee uniqueness with a unique index on `bookingReference`. In the rare event of reference collision, append a random 2-character hex suffix.

---

## 5. Acceptance Criteria

- [ ] **AC-BOOK-01 (Happy Path Booking):** An authorized department user reserves an open slot. Record is stored with `status: "CONFIRMED"`, and a `201 Created` response is returned immediately.
- [ ] **AC-BOOK-02 (Concurrent Conflict Prevention - Critical):**
  - **Given** User A and User B concurrently submit a booking for `(Venue: AUD, Date: 2026-11-25, Slot: SLOT_1)`.
  - **When** both requests arrive simultaneously at the database engine.
  - **Then** exactly one request receives `201 Created`, the second request receives `409 Conflict` with code `SLOT_ALREADY_BOOKED`, and the database contains exactly one confirmed booking.
- [ ] **AC-BOOK-03 (Untrusted Frontend):** If the client payload sends a rogue `departmentId`, the backend ignores it and binds the session's verified `departmentId`.
- [ ] **AC-BOOK-04 (Cancellation & Re-booking):**
  - Given a confirmed booking $B_1$, when the owning department cancels $B_1$, its status becomes `CANCELLED`.
  - When User C attempts to book the same slot, the operation succeeds (`201 Created`), creating $B_2$.
- [ ] **AC-BOOK-05 (Cancellation Boundary):** Department A cannot cancel Department B's booking (returns `403 Forbidden`). Super Admin can cancel any booking.

---

## 6. Edge Cases & Handling

1. **Past Date Booking:** Submissions for dates $< \text{current date in IST}$ are rejected with `400 Bad Request` (`BOOKING_DATE_IN_PAST`).
2. **Double Cancellation:** Calling cancel on an already cancelled booking returns `400 Bad Request` (`BOOKING_ALREADY_CANCELLED`).
3. **Database Write Timeout:** If the write operation times out during high network latency, MongoDB driver handles retryable writes. If it fails completely, an HTTP 500 is returned with instructions to check availability before retrying.

