# Database Design & Indexing Specification

## 1. Persistence Target
- **Database Engine:** MongoDB Atlas (M0 Free Tier initially, portable to M10+ or on-premise mongod 6.0+)
- **Database Name:** `auditorium_booking`
- **Driver:** Official Node.js MongoDB Driver (`mongodb` v6.x)

---

## 2. Collection Schemas & Data Types

### 2.1 Collection: `departments`
Stores academic and administrative college departments.

```typescript
interface DepartmentDocument {
  _id: ObjectId;
  name: string;             // e.g. "Information Science and Engineering"
  code: string;             // e.g. "ISE" (unique, uppercase)
  isActive: boolean;        // default: true
  createdAt: Date;
  updatedAt: Date;
}
```

### 2.2 Collection: `users`
Stores credentials and roles for Super Admin and Department accounts.

```typescript
interface UserDocument {
  _id: ObjectId;
  username: string;         // unique, lowercase, trimmed (e.g. "ise_dept", "admin")
  passwordHash: string;     // bcrypt or Argon2id hashed string
  role: 'SUPER_ADMIN' | 'DEPARTMENT_USER';
  departmentId: ObjectId | null; // required when role === 'DEPARTMENT_USER'; null for 'SUPER_ADMIN'
  isActive: boolean;        // default: true
  createdAt: Date;
  updatedAt: Date;
}
```

### 2.3 Collection: `venues`
Stores bookable institutional auditoriums, seminar halls, and placement rooms.

```typescript
interface VenueDocument {
  _id: ObjectId;
  name: string;             // e.g. "Auditorium", "SJB1", "Conference Room"
  code: string;             // e.g. "AUD", "SJB1", "CONF" (unique, uppercase)
  isActive: boolean;        // default: true; if false, cannot receive new bookings
  createdAt: Date;
  updatedAt: Date;
}
```

### 2.4 Collection: `bookings`
Stores historical and active venue reservations.

```typescript
interface BookingDocument {
  _id: ObjectId;
  bookingReference: string; // unique human-readable code: e.g. "AUD-20261114-0001"
  departmentId: ObjectId;   // Reference to departments._id
  venueId: ObjectId;        // Reference to venues._id
  bookingDate: string;      // "YYYY-MM-DD" in Asia/Kolkata
  slotId: 'SLOT_1' | 'SLOT_2' | 'SLOT_3';
  branch: string;           // e.g. "ISE", "CSE", "Dean Office"
  bookedBy: string;         // Individual name of requester (e.g. "Prof. Maxx")
  purpose: {
    title: string;          // e.g. "National Symposium on AI"
    description: string;    // Detailed overview
  };
  status: 'CONFIRMED' | 'CANCELLED';
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
  cancelledBy: ObjectId | null; // Reference to users._id who triggered cancellation
}
```

### 2.5 Collection: `auditLogs`
Immutable append-only activity trail.

```typescript
interface AuditLogDocument {
  _id: ObjectId;
  actorId: ObjectId;        // Reference to users._id
  actorRole: 'SUPER_ADMIN' | 'DEPARTMENT_USER';
  action: string;           // e.g. "BOOKING_CREATED", "BOOKING_CANCELLED", "PASSWORD_RESET"
  entityType: 'booking' | 'venue' | 'department' | 'user';
  entityId: ObjectId;
  details: Record<string, any>; // Serialized changes or context (NO PASSWORDS/SECRETS)
  createdAt: Date;
}
```

---

## 3. Database Index Specifications

The following indexes must be instantiated via a bootstrap migration script (`scripts/init-indexes.ts`):

```javascript
// ==========================================
// 1. DEPARTMENTS
// ==========================================
db.departments.createIndex(
  { code: 1 },
  { unique: true, name: "idx_dept_code_unique" }
);

// ==========================================
// 2. USERS
// ==========================================
db.users.createIndex(
  { username: 1 },
  { unique: true, name: "idx_user_username_unique" }
);

db.users.createIndex(
  { departmentId: 1 },
  { name: "idx_user_departmentId" }
);

// ==========================================
// 3. VENUES
// ==========================================
db.venues.createIndex(
  { code: 1 },
  { unique: true, name: "idx_venue_code_unique" }
);

// ==========================================
// 4. BOOKINGS (CRITICAL CONCURRENCY CONTROL)
// ==========================================
// Primary Anti-Double-Booking Constraint
db.bookings.createIndex(
  {
    venueId: 1,
    bookingDate: 1,
    slotId: 1
  },
  {
    unique: true,
    partialFilterExpression: { status: "CONFIRMED" },
    name: "idx_booking_atomic_slot_unique"
  }
);

// Human-readable reference uniqueness
db.bookings.createIndex(
  { bookingReference: 1 },
  { unique: true, name: "idx_booking_ref_unique" }
);

// Department History Query Optimization
db.bookings.createIndex(
  { departmentId: 1, bookingDate: -1 },
  { name: "idx_booking_dept_history" }
);

// Availability Calculation Optimization
db.bookings.createIndex(
  { bookingDate: 1, status: 1 },
  { name: "idx_booking_date_status" }
);

// Reporting & Master Admin Date Range Queries
db.bookings.createIndex(
  { bookingDate: 1, venueId: 1, departmentId: 1 },
  { name: "idx_booking_report_filter" }
);

// ==========================================
// 5. AUDIT LOGS
// ==========================================
db.auditLogs.createIndex(
  { createdAt: -1 },
  { name: "idx_audit_created_desc" }
);

db.auditLogs.createIndex(
  { actorId: 1, createdAt: -1 },
  { name: "idx_audit_actor_created" }
);
```

---

## 4. Concurrency Mathematics & Index Validation

### Scenario: Race Condition under Concurrent Requests
Two department users (User A from ISE, User B from CSE) attempt to reserve the same slot (`AUD`, `2026-11-20`, `SLOT_1`) simultaneously.

1. Both clients execute availability check at $T_0$ $\to$ both see status `AVAILABLE`.
2. Both submit `POST /api/bookings` at $T_1$.
3. Netlify spins up two concurrent lambda instances. Both generate valid booking references.
4. MongoDB evaluates atomic document writes in the WiredTiger storage engine:
   - First write commits. Entry inserted into collection and into index `idx_booking_atomic_slot_unique`.
   - Second write attempts insert with identical `{ venueId, bookingDate, slotId }`. Because `status == "CONFIRMED"`, it triggers a unique key constraint violation:
     ```
     MongoServerError: E11000 duplicate key error collection: auditorium_booking.bookings index: idx_booking_atomic_slot_unique dup key: { venueId: ObjectId(...), bookingDate: "2026-11-20", slotId: "SLOT_1" }
     ```
5. Backend catches error code `11000`, rolls back or logs, and returns HTTP 409 Conflict.
6. **Result:** Exactly 1 confirmed booking. Zero corruption.

### Cancellation & Re-booking Behavior
1. Booking for `(AUD, 2026-11-20, SLOT_1)` is cancelled: `status` changes from `"CONFIRMED"` to `"CANCELLED"`.
2. WiredTiger removes the key from `idx_booking_atomic_slot_unique` (because it no longer matches `partialFilterExpression: { status: "CONFIRMED" }`).
3. The historical booking document remains preserved in the `bookings` collection.
4. If a new booking request arrives for that slot, insertion succeeds because no active entry exists in the partial index.

---

## 5. Storage Capacity & Sizing (Atlas M0 512 MB Budget)

- Average document sizes:
  - `bookings`: ~400 bytes
  - `auditLogs`: ~300 bytes
  - `departments`, `venues`, `users`: ~200 bytes
- Calculated volume for 1 full academic year (365 days):
  - 5 venues $\times$ 3 slots $\times$ 365 days = 5,475 maximum possible bookings.
  - Storage footprint of 5,475 bookings: $5,475 \times 400\text{ bytes} \approx 2.19\text{ MB}$.
  - Storage footprint of 15,000 audit logs: $15,000 \times 300\text{ bytes} \approx 4.5\text{ MB}$.
  - Total indexes: ~5 MB.
- **Verdict:** Atlas M0 (512 MB limit) provides well over 10+ years of operational headroom before any archiving is necessary.

