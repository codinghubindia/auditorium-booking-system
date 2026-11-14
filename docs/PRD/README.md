# Auditorium Booking System
## Product Requirements Document (PRD)

**Version:** 1.0  
**Status:** Development Baseline  
**Document Type:** Software Product Requirements Document  
**Platform:** Progressive Web Application (PWA)  
**Frontend:** React.js  
**Backend:** Node.js Serverless Functions  
**Database:** MongoDB Atlas  
**Initial Hosting:** Netlify  
**Target Users:** College Departments and College Administration

---

# 1. Product Overview

## 1.1 Product Name

Auditorium Booking System (ABS)

## 1.2 Product Summary

The Auditorium Booking System is a centralized, web-based application designed to manage auditorium and institutional venue reservations across different college departments.

The application enables authorized department representatives to view venue availability and reserve available time slots without requiring manual coordination with other departments.

A centralized Super Admin manages department accounts, venues, booking records and administrative operations.

The system provides real-time availability validation, instant booking confirmation, historical booking records and administrative reporting.

The application will be developed as a Progressive Web Application (PWA), allowing users to access it through desktop and mobile browsers and install it on supported devices.

## 1.3 Problem Statement

The college requires a centralized system for managing auditorium and venue reservations.

Without a dedicated application, booking coordination can become difficult due to:

- Lack of centralized availability information.
- Potential duplicate bookings.
- Manual communication between departments.
- Difficulty maintaining historical booking records.
- Lack of visibility into venue utilization.
- Difficulty identifying who reserved a venue and for what purpose.
- Administrative overhead in managing reservations.

The proposed application addresses these problems through centralized booking management, automated availability validation and structured reservation records.

## 1.4 Product Objectives

The primary objectives are:

1. Provide a centralized platform for auditorium and venue bookings.
2. Allow department representatives to view venue availability.
3. Prevent duplicate reservations for the same venue, date and time slot.
4. Provide immediate booking confirmation when a slot is available.
5. Allow centralized administration of venues, departments and accounts.
6. Maintain historical booking records.
7. Provide administrative reporting and data exports.
8. Minimize hosting and operational expenses.
9. Build an architecture that can migrate to college-managed infrastructure in the future.

## 1.5 Success Criteria

The product will be considered successful when:

- Authorized department users can authenticate successfully.
- Users can view availability for all registered venues.
- Users can reserve available slots.
- Simultaneous booking attempts cannot create duplicate confirmed reservations.
- Booking confirmation is returned immediately after successful database insertion.
- Users cannot access or modify another department's private booking information.
- The Super Admin can manage venues and department accounts.
- Historical bookings remain accessible.
- Administrators can export booking reports.
- The application works on supported mobile and desktop browsers.

---

# 2. Scope

## 2.1 In Scope — Version 1.0

The initial release includes:

- Authentication and authorization.
- Department account management.
- Venue management.
- Fixed time-slot management.
- Availability checking.
- Instant booking confirmation.
- Booking history.
- Booking cancellation.
- Super Admin dashboard.
- Department dashboard.
- Administrative reporting.
- Excel/CSV export.
- Audit logging.
- Database storage monitoring.
- Basic backup and recovery procedures.
- Responsive PWA interface.
- Initial cloud deployment.

## 2.2 Out of Scope — Version 1.0

The following features are excluded from the initial release:

- Public user registration.
- Individual student accounts.
- Student self-service booking.
- Microsoft 365 or Excel automatic synchronization.
- Payment processing.
- Event ticketing.
- External calendar synchronization.
- Automated email/SMS notifications.
- Complex approval workflows.
- Recurring bookings.
- Variable-duration bookings.
- Dynamic time-slot creation by departments.
- Multiple colleges or multi-tenant support.
- Native Android/iOS applications.

These features may be considered in future versions.

---

# 3. Stakeholders and User Roles

The application has two primary roles.

## 3.1 Super Admin

The Super Admin has centralized administrative authority over the application.

Responsibilities:

- Manage department records.
- Create department login accounts.
- Activate or deactivate department accounts.
- Reset department account passwords.
- Create and manage venues.
- Activate or deactivate venues.
- View all bookings.
- Cancel or administratively modify bookings.
- Access historical booking records.
- Generate reports.
- Export booking records.
- View audit logs.
- Monitor database storage and backup status.

## 3.2 Department User

Each department is represented by one predefined login account.

Responsibilities:

- Log into the application.
- View venue availability.
- Select a venue.
- Select a booking date.
- Select an available time slot.
- Submit booking details.
- Receive booking confirmation.
- View the department's booking history.
- View booking details belonging to their department.
- Cancel their department's own confirmed bookings.

Restrictions:

- Cannot create accounts.
- Cannot modify department information.
- Cannot create or modify venues.
- Cannot modify time-slot configuration.
- Cannot view another department's private booking details.
- Cannot modify an existing confirmed booking directly.
- Cannot access administrative reporting or audit logs.

**Account Model:** One predefined account per department. Individual booking personnel are identified through the `bookedBy` field.

---

# 4. Venue and Time-Slot Configuration

## 4.1 Bookable Venues

The initial system will contain five venues.

| Venue Name | Venue Code |
|---|---|
| Auditorium | AUD |
| SJB1 | SJB1 |
| SJB2 | SJB2 |
| Conference Room | CONF |
| Placement Room | PLACE |

The Super Admin can manage venue availability through activation and deactivation.

Deactivated venues cannot receive new bookings.

Existing historical bookings must remain accessible.

## 4.2 Fixed Time Slots

Every venue has three fixed booking slots per day.

| Slot ID | Start Time | End Time | Duration |
|---|---|---|---|
| SLOT_1 | 09:00 AM | 11:00 AM | 2 hours |
| SLOT_2 | 11:00 AM | 01:00 PM | 2 hours |
| SLOT_3 | 01:00 PM | 05:00 PM | 4 hours |

Timezone: `Asia/Kolkata`.

The time-slot configuration is common to all venues.

Department users cannot modify these slots.

## 4.3 Availability Rules

Each venue has independent availability.

Example:

- Auditorium, SLOT_1: Booked.
- SJB1, SLOT_1: Available.
- SJB2, SLOT_1: Available.

Booking the Auditorium must not affect the availability of other venues.

A booking is uniquely identified by:

`venueId + bookingDate + slotId`

Only one active confirmed booking can exist for a given combination.

---

# 5. Functional Requirements

## 5.1 Authentication Module

### FR-AUTH-001: Login

The system shall allow users to authenticate using predefined usernames and passwords.

### FR-AUTH-002: Role Identification

The system shall identify the authenticated user's role as either:

- SUPER_ADMIN
- DEPARTMENT_USER

### FR-AUTH-003: Department Identification

For department users, the associated department must be obtained from the authenticated account.

The frontend must not be trusted to supply or modify the department identity.

### FR-AUTH-004: Session Management

The application shall use secure authentication cookies or an equivalent secure session mechanism.

### FR-AUTH-005: Logout

Users shall be able to terminate their active sessions.

### FR-AUTH-006: Password Security

Passwords must never be stored in plain text.

Password hashing must use Argon2id or bcrypt with an appropriate cost configuration.

### FR-AUTH-007: Account Deactivation

Deactivated accounts must not be allowed to authenticate or perform further authorized operations.

### FR-AUTH-008: Password Reset

Only the Super Admin can reset department account passwords.

---

## 5.2 Department Management

### FR-DEPT-001

The Super Admin shall be able to create departments.

### FR-DEPT-002

Each department shall have:

- Department name.
- Unique department code.
- Active/inactive status.
- Creation timestamp.
- Updated timestamp.

### FR-DEPT-003

Department codes must be unique.

### FR-DEPT-004

The Super Admin shall be able to deactivate departments.

### FR-DEPT-005

Existing booking history must remain associated with its original department even if that department becomes inactive.

---

## 5.3 Venue Management

### FR-VENUE-001

The Super Admin shall be able to create venues.

### FR-VENUE-002

Each venue shall have:

- Venue name.
- Unique venue code.
- Active/inactive status.
- Creation timestamp.
- Updated timestamp.

### FR-VENUE-003

The Super Admin shall be able to edit venue information.

### FR-VENUE-004

The Super Admin shall be able to deactivate venues.

### FR-VENUE-005

Deactivated venues shall not appear as bookable options.

### FR-VENUE-006

Existing historical bookings must not be deleted when a venue is deactivated.

---

## 5.4 Availability Module

### FR-AVAIL-001

Department users shall be able to select a booking date.

### FR-AVAIL-002

The application shall display all active venues and their availability across the three fixed time slots.

### FR-AVAIL-003

The availability status shall be one of:

- AVAILABLE
- BOOKED
- UNAVAILABLE

### FR-AVAIL-004

The application shall retrieve availability from the backend.

### FR-AVAIL-005

The availability interface shall not expose another department's private booking description or personal booking details.

### FR-AVAIL-006

Availability displayed in the frontend shall not be treated as a booking guarantee.

The backend must perform the final validation during booking creation.

---

## 5.5 Booking Module

### FR-BOOK-001: Booking Creation

Authenticated department users shall be able to create bookings for available venues and slots.

### FR-BOOK-002: Required Booking Fields

Every booking shall contain:

| Field | Description |
|---|---|
| Department | Derived from authenticated account |
| Branch | Branch associated with the booking |
| Booked By | Name of the responsible person |
| Venue | Selected venue |
| Booking Date | Requested date |
| Time Slot | Selected fixed slot |
| Purpose Title | Title of the event |
| Purpose Description | Event description |

### FR-BOOK-003: Instant Confirmation

If the selected venue, date and slot are valid and available, the system shall confirm the booking immediately.

### FR-BOOK-004: Duplicate Prevention

The backend shall prevent simultaneous requests from creating duplicate confirmed bookings.

### FR-BOOK-005: Conflict Response

If the slot has already been booked, the backend shall return an HTTP 409 Conflict response.

### FR-BOOK-006: Booking Reference

Every booking shall receive a unique human-readable booking reference.

Example:

`AUD-20261114-0001`

The reference is for identification, not the database uniqueness constraint.

### FR-BOOK-007: Booking History

Department users shall be able to view bookings associated with their department.

### FR-BOOK-008: Booking Details

Users shall be able to view complete details of their department's bookings.

### FR-BOOK-009: Cancellation

Department users shall be able to cancel their own department's confirmed bookings.

### FR-BOOK-010: Administrative Cancellation

The Super Admin shall be able to cancel any confirmed booking.

### FR-BOOK-011: Historical Preservation

Cancelled bookings shall remain in the database with their status updated to CANCELLED.

### FR-BOOK-012: No Direct Department Editing

Department users shall not be allowed to modify confirmed booking details directly.

Any required correction or rescheduling shall follow an administrative cancellation and new-booking process.

---

## 5.6 Super Admin Dashboard

### FR-ADMIN-001

The Super Admin shall have access to a centralized dashboard.

### FR-ADMIN-002

The dashboard shall display:

- Total bookings.
- Confirmed bookings.
- Cancelled bookings.
- Department-wise booking statistics.
- Venue utilization.
- Upcoming bookings.
- Recent administrative activities.

### FR-ADMIN-003

The Super Admin shall be able to view all bookings.

### FR-ADMIN-004

The Super Admin shall be able to filter bookings by:

- Date.
- Date range.
- Department.
- Venue.
- Booking status.

### FR-ADMIN-005

The Super Admin shall be able to manage departments, users and venues.

### FR-ADMIN-006

Administrative actions shall be recorded in audit logs.

---

## 5.7 Reporting and Export

### FR-REPORT-001

The Super Admin shall be able to export booking records.

### FR-REPORT-002

Exports shall support:

- Excel (.xlsx).
- CSV (.csv).

### FR-REPORT-003

The Super Admin shall be able to filter exports by:

- Start date.
- End date.
- Department.
- Venue.
- Booking status.

### FR-REPORT-004

Exports shall include:

- Booking reference.
- Department.
- Branch.
- Venue.
- Booking date.
- Slot.
- Booked by.
- Purpose title.
- Purpose description.
- Booking status.
- Creation timestamp.
- Cancellation timestamp, where applicable.

### FR-REPORT-005

Export operations shall not modify or delete source database records.

---

# 6. User Interface Requirements

## 6.1 General UI Requirements

The application shall:

- Be responsive across mobile and desktop devices.
- Support installation as a PWA.
- Provide clear availability indicators.
- Provide intuitive navigation.
- Use consistent visual components.
- Display loading, empty and error states.
- Provide clear booking confirmation feedback.
- Use accessible form labels and controls.

## 6.2 Department User Screens

### Screen 1: Login

Fields:

- Username.
- Password.

Actions:

- Login.
- Show/hide password.

### Screen 2: Department Dashboard

Display:

- Department name.
- Upcoming bookings.
- Recent bookings.
- Quick booking action.
- Booking statistics.

### Screen 3: Availability Calendar

Features:

- Date selector.
- Venue list.
- Three-slot availability grid.
- Available/booked/unavailable indicators.

### Screen 4: Booking Form

Fields:

- Venue.
- Date.
- Time slot.
- Branch.
- Booked by.
- Purpose title.
- Purpose description.

Actions:

- Submit booking.
- Cancel form.

### Screen 5: Booking Confirmation

Display:

- Booking reference.
- Venue.
- Date.
- Time slot.
- Department.
- Booked by.
- Purpose.
- Confirmation status.

### Screen 6: My Bookings

Features:

- Upcoming bookings.
- Past bookings.
- Cancelled bookings.
- Booking details.
- Cancellation action for eligible bookings.

## 6.3 Super Admin Screens

### Screen 1: Admin Dashboard

Display:

- Total bookings.
- Upcoming reservations.
- Venue utilization.
- Department statistics.
- Recent activities.

### Screen 2: Venue Management

Features:

- List venues.
- Create venue.
- Edit venue.
- Activate/deactivate venue.

### Screen 3: Department Management

Features:

- Create department.
- Edit department.
- Activate/deactivate department.
- View department booking history.

### Screen 4: User Management

Features:

- Create department login.
- Assign department.
- Reset password.
- Activate/deactivate account.

### Screen 5: Booking Management

Features:

- View all bookings.
- Filter and search.
- View booking details.
- Cancel booking.
- Administratively modify bookings through controlled operations.

### Screen 6: Reports

Features:

- Date filtering.
- Department filtering.
- Venue filtering.
- Booking status filtering.
- Excel export.
- CSV export.

### Screen 7: Data Management

Features:

- Database storage monitoring.
- Backup status.
- Export history.
- Archive management when configured.
- Administrative data operations.

---

# 7. Technical Architecture

## 7.1 Architecture Overview

The application shall follow a serverless architecture.

### Frontend

React.js Progressive Web Application.

Responsibilities:

- User interface.
- Authentication state.
- Availability presentation.
- Booking forms.
- Admin dashboard.
- Report interfaces.
- PWA installation support.

### Backend

Node.js serverless functions deployed through Netlify.

Responsibilities:

- Authentication.
- Authorization.
- Request validation.
- Booking operations.
- Conflict prevention.
- Administrative operations.
- Reporting.
- Audit logging.

### Database

MongoDB Atlas.

Responsibilities:

- User records.
- Department records.
- Venue records.
- Booking records.
- Audit logs.

## 7.2 Recommended Libraries

| Layer | Technology |
|---|---|
| Frontend | React |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| API Client | Fetch API or Axios |
| Form Validation | Zod |
| PWA | Vite PWA Plugin |
| Backend | Node.js |
| Serverless Hosting | Netlify Functions |
| Database | MongoDB Node.js Driver |
| Password Hashing | Argon2id or bcrypt |
| Authentication | Secure HttpOnly Cookie Sessions |
| Excel Export | ExcelJS |
| CSV Export | csv-stringify or equivalent |
| Testing | Vitest |
| API Testing | Supertest or equivalent |
| Version Control | Git and GitHub |

Libraries should be selected based on current runtime compatibility and hosting limits.

---

# 8. Database Design

MongoDB database name:

`auditorium_booking`

The application shall initially contain five collections.

## 8.1 departments

```javascript
{
  _id: ObjectId,

  name: String,
  code: String,

  isActive: Boolean,

  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- `code` must be unique.
- `name` must not be empty.
- Inactive departments cannot receive new bookings.

## 8.2 users

```javascript
{
  _id: ObjectId,

  username: String,
  passwordHash: String,

  role: "SUPER_ADMIN" | "DEPARTMENT_USER",

  departmentId: ObjectId | null,

  isActive: Boolean,

  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- Username must be unique.
- Password must be securely hashed.
- Department users must have a valid department ID.
- Super Admin accounts must not have a department ID.

## 8.3 venues

```javascript
{
  _id: ObjectId,

  name: String,
  code: String,

  isActive: Boolean,

  createdAt: Date,
  updatedAt: Date
}
```

Constraints:

- Venue code must be unique.
- Deactivated venues cannot receive bookings.

## 8.4 bookings

```javascript
{
  _id: ObjectId,

  bookingReference: String,

  departmentId: ObjectId,
  venueId: ObjectId,

  bookingDate: String,

  slotId: String,

  branch: String,

  bookedBy: String,

  purpose: {
    title: String,
    description: String
  },

  status: "CONFIRMED" | "CANCELLED",

  createdAt: Date,
  updatedAt: Date,

  cancelledAt: Date | null,
  cancelledBy: ObjectId | null
}
```

Constraints:

- Venue must exist and be active at booking time.
- Department must be active.
- Slot ID must be valid.
- Booking date must satisfy the configured date policy.
- Booking date must use `YYYY-MM-DD`.
- Only confirmed bookings occupy a slot.
- Cancelled bookings must remain available for historical reporting.

## 8.5 auditLogs

```javascript
{
  _id: ObjectId,

  actorId: ObjectId,
  actorRole: String,

  action: String,

  entityType: String,
  entityId: ObjectId,

  details: Object,

  createdAt: Date
}
```

The audit log shall capture important administrative and booking operations.

It must not contain passwords, authentication tokens or other secrets.

---

# 9. Database Indexes

The following indexes shall be created.

## departments

```javascript
db.departments.createIndex(
  { code: 1 },
  { unique: true }
);
```

## users

```javascript
db.users.createIndex(
  { username: 1 },
  { unique: true }
);
```

## venues

```javascript
db.venues.createIndex(
  { code: 1 },
  { unique: true }
);
```

## bookings — Critical Conflict Prevention

```javascript
db.bookings.createIndex(
  {
    venueId: 1,
    bookingDate: 1,
    slotId: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      status: "CONFIRMED"
    }
  }
);
```

This index guarantees that only one confirmed booking can exist for a particular venue, date and slot.

## Additional booking indexes

```javascript
db.bookings.createIndex({
  departmentId: 1,
  bookingDate: -1
});

db.bookings.createIndex({
  bookingDate: 1,
  status: 1
});

db.bookings.createIndex({
  venueId: 1,
  bookingDate: 1
});

db.bookings.createIndex(
  { bookingReference: 1 },
  { unique: true }
);
```

## auditLogs

```javascript
db.auditLogs.createIndex({
  createdAt: -1
});

db.auditLogs.createIndex({
  actorId: 1,
  createdAt: -1
});
```

Indexes shall be validated against actual query patterns and database storage consumption.

---

# 10. API Specification

Base route:

`/api`

All request and response payloads shall use JSON unless otherwise specified.

## 10.1 Authentication APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Authenticated |
| GET | `/api/auth/me` | Authenticated |
| POST | `/api/auth/change-password` | Authenticated |

### POST /api/auth/login

Request:

```json
{
  "username": "ise_department",
  "password": "example-password"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_id",
      "username": "ise_department",
      "role": "DEPARTMENT_USER",
      "department": {
        "id": "department_id",
        "name": "Information Science",
        "code": "ISE"
      }
    }
  }
}
```

The backend shall set the authentication cookie through the HTTP response.

### GET /api/auth/me

Returns the currently authenticated user and role.

### POST /api/auth/logout

Invalidates the session and clears the authentication cookie.

## 10.2 Venue APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/venues` | Authenticated |
| POST | `/api/admin/venues` | Super Admin |
| PATCH | `/api/admin/venues/:id` | Super Admin |
| PATCH | `/api/admin/venues/:id/status` | Super Admin |

### GET /api/venues

Returns active bookable venues.

## 10.3 Availability API

### GET /api/availability

Query parameter:

`date=YYYY-MM-DD`

Example:

`GET /api/availability?date=2026-11-20`

Response:

```json
{
  "success": true,
  "data": {
    "date": "2026-11-20",
    "venues": [
      {
        "id": "venue_id",
        "name": "Auditorium",
        "availability": {
          "SLOT_1": "BOOKED",
          "SLOT_2": "AVAILABLE",
          "SLOT_3": "AVAILABLE"
        }
      }
    ]
  }
}
```

The endpoint shall not expose private booking details belonging to other departments.

## 10.4 Booking APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/bookings` | Department User |
| GET | `/api/bookings` | Authenticated |
| GET | `/api/bookings/:id` | Owner or Super Admin |
| PATCH | `/api/bookings/:id/cancel` | Owner or Super Admin |

### POST /api/bookings

Request:

```json
{
  "venueId": "venue_id",
  "bookingDate": "2026-11-20",
  "slotId": "SLOT_1",
  "branch": "ISE",
  "bookedBy": "Maxx",
  "purpose": {
    "title": "Technical Symposium",
    "description": "Department technical event"
  }
}
```

The backend shall obtain the department ID from the authenticated session.

The client must not supply or override the department ID.

Successful response:

HTTP `201 Created`

```json
{
  "success": true,
  "message": "Booking confirmed successfully",
  "data": {
    "bookingReference": "AUD-20261114-0001",
    "status": "CONFIRMED"
  }
}
```

Conflict response:

HTTP `409 Conflict`

```json
{
  "success": false,
  "error": {
    "code": "SLOT_ALREADY_BOOKED",
    "message": "This time slot is no longer available."
  }
}
```

## 10.5 Department APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/departments` | Super Admin |
| POST | `/api/admin/departments` | Super Admin |
| PATCH | `/api/admin/departments/:id` | Super Admin |
| PATCH | `/api/admin/departments/:id/status` | Super Admin |

## 10.6 User Management APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/users` | Super Admin |
| POST | `/api/admin/users` | Super Admin |
| PATCH | `/api/admin/users/:id/status` | Super Admin |
| POST | `/api/admin/users/:id/reset-password` | Super Admin |

## 10.7 Admin APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/dashboard` | Super Admin |
| GET | `/api/admin/bookings` | Super Admin |
| GET | `/api/admin/reports` | Super Admin |
| GET | `/api/admin/audit-logs` | Super Admin |
| GET | `/api/admin/storage` | Super Admin |

## 10.8 Export APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/reports/export?format=xlsx` | Super Admin |
| GET | `/api/admin/reports/export?format=csv` | Super Admin |

Supported filters:

- `from`
- `to`
- `departmentId`
- `venueId`
- `status`
- `format`

All exports must be generated from authorized backend queries.

---

# 11. Booking Processing Workflow

The booking operation shall follow this sequence:

1. Receive the booking request.
2. Validate authentication.
3. Verify that the user has the DEPARTMENT_USER role.
4. Obtain the department ID from the authenticated session.
5. Validate required fields.
6. Validate the requested date and slot.
7. Verify that the venue is active.
8. Verify that the department is active.
9. Generate a unique booking reference.
10. Insert the booking with status CONFIRMED.
11. Handle MongoDB duplicate-key errors.
12. Record the booking event in the audit log.
13. Return the appropriate response.

The database unique index is the final authority for booking conflicts.

The application must never rely solely on a preliminary availability check.

### Concurrent Booking Example

Scenario:

- ISE checks Auditorium, SLOT_1.
- CSE checks Auditorium, SLOT_1.
- Both users submit booking requests simultaneously.

Expected result:

- One request receives HTTP 201.
- The other receives HTTP 409.
- Exactly one confirmed booking exists.

A separate availability check followed by an insert without database-level conflict protection is not acceptable.

---

# 12. Non-Functional Requirements

## 12.1 Performance

- Common API responses should target less than 1 second under normal operating conditions.
- Availability queries should use appropriate indexes.
- Database connections should be reused between warm serverless invocations.
- Reports should support pagination or controlled date ranges.
- The application should avoid unnecessary database requests.

These are engineering targets, not guaranteed free-tier service-level commitments.

## 12.2 Reliability

- Booking confirmation must depend on successful database insertion.
- Failed booking operations must not be reported as successful.
- Database failures must produce understandable error messages.
- Duplicate bookings must be prevented at database level.
- The frontend must handle temporary network failures.

## 12.3 Security

- HTTPS must be used.
- Passwords must be hashed.
- Authentication cookies must use HttpOnly and Secure attributes in production.
- Appropriate SameSite and CSRF protections must be implemented.
- APIs must validate authorization on every protected operation.
- Database credentials must never appear in frontend code.
- Rate limiting must be applied to login and sensitive endpoints.
- User input must be validated and sanitized.
- Database network access must be restricted appropriately.

## 12.4 Scalability

The application should be designed so that:

- Frontend hosting can be changed independently.
- Backend functions can migrate to a conventional Node.js server.
- Database connection management remains centralized.
- Booking business logic is independent of the hosting provider.
- Database indexes can be adjusted as usage grows.

## 12.5 Accessibility and Usability

- Clear status indicators.
- Readable typography.
- Keyboard-accessible controls.
- Proper form labels.
- Mobile-friendly layouts.
- Understandable error messages.
- Consistent navigation.

---

# 13. PWA Requirements

The application shall be installable as a Progressive Web Application.

Required features:

- Web app manifest.
- Application name and icons.
- Theme color.
- Responsive layout.
- Service worker.
- Installability on supported browsers.
- Offline access to the application shell where practical.

Offline restrictions:

- Users cannot create bookings offline.
- Users cannot assume cached availability is current.
- Booking requests must require a successful backend response.
- Authenticated booking data must not be stored in publicly accessible service-worker caches.

The PWA is primarily an online booking application.

---

# 14. Deployment Architecture

## 14.1 Initial Hosting

| Component | Platform |
|---|---|
| Frontend | Netlify |
| Backend | Netlify Functions |
| Database | MongoDB Atlas M0 |
| Source Control | GitHub |
| PWA | React application |

The initial deployment will use personal developer accounts, subject to institutional approval.

## 14.2 Environment Variables

```env
MONGODB_URI=
MONGODB_DB_NAME=auditorium_booking

SESSION_SECRET=

NODE_ENV=production

APP_TIMEZONE=Asia/Kolkata
```

Secrets shall be configured through hosting environment settings.

Development and production databases must be separated.

## 14.3 Deployment Workflow

1. Developer pushes changes to GitHub.
2. Netlify builds the React frontend.
3. Netlify deploys backend functions.
4. Environment variables are loaded.
5. Application connects to MongoDB Atlas.
6. Health checks and smoke tests are performed.

## 14.4 Free-Tier Considerations

The initial application shall target eligible free-tier hosting services.

However:

- Free-tier usage limits may change.
- Serverless functions may experience cold starts.
- Database connection limits must be considered.
- Atlas M0 has storage and resource limitations.
- Free-tier backup capabilities are limited.
- Free hosting does not guarantee production uptime.
- The project must not depend on undocumented or unlimited free resources.

The college must approve personal-account hosting before real institutional data is stored.

---

# 15. Data Management and Backup Strategy

## 15.1 Data Retention

The system shall retain historical bookings by default.

No automatic permanent deletion shall be implemented in Version 1.0.

The college must establish an official data-retention policy before permanent deletion is enabled.

## 15.2 Booking History

Cancelled bookings shall remain stored with their updated status.

This supports:

- Historical reporting.
- Accountability.
- Department-wise usage analysis.
- Administrative auditing.

## 15.3 Export

The Super Admin shall be able to export selected booking records into Excel or CSV.

Exports shall not automatically delete the original records.

## 15.4 Database Backup

The application shall support external database backups.

Initial backup target:

- Daily backup.
- Encrypted backup storage.
- Separate storage from the primary database.
- Backup execution logs.
- Restore verification.
- Documented recovery procedures.

The selected backup mechanism must be verified against the actual MongoDB Atlas cluster capabilities and hosting limits.

## 15.5 Storage Monitoring

Suggested operational thresholds:

| Storage Usage | Action |
|---|---|
| 60% | Review storage growth |
| 75% | Investigate and plan capacity |
| 85% | Prepare upgrade or migration |

These thresholds are internal alerts, not MongoDB platform guarantees.

---

# 16. Audit and Logging

The system shall record important activities.

Events include:

- Login success and failure.
- Booking creation.
- Booking cancellation.
- Venue creation.
- Venue modification.
- Venue deactivation.
- Department creation.
- Department deactivation.
- Account creation.
- Account deactivation.
- Password reset.
- Administrative actions.
- Report export.

Logs shall contain:

- Actor ID.
- Actor role.
- Action.
- Entity type.
- Entity ID.
- Timestamp.
- Relevant non-sensitive metadata.

Logs must not contain credentials or authentication secrets.

Audit logging must have a reliable failure-handling mechanism. A booking must not be falsely reported as failed merely because a secondary audit operation experiences a temporary problem.

---

# 17. Error Handling

The backend shall follow consistent response formats.

Example:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message"
  }
}
```

Expected HTTP status codes:

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 409 | Booking conflict |
| 422 | Validation failure |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 503 | Temporary service unavailable |

Internal stack traces and sensitive database errors must never be exposed to frontend users.

---

# 18. Testing Requirements

## 18.1 Authentication Testing

- Valid login.
- Invalid login.
- Deactivated account login.
- Session expiration.
- Logout.
- Department role validation.
- Super Admin role validation.

## 18.2 Booking Testing

- Successful booking.
- Booking an occupied slot.
- Booking an inactive venue.
- Booking with invalid slot ID.
- Booking with invalid date.
- Booking with missing purpose.
- Booking with unauthorized department data.
- Cancelling a booking.
- Rebooking a cancelled slot.

## 18.3 Concurrency Testing

Simulate multiple users attempting to book the same venue and slot simultaneously.

Acceptance requirement:

Exactly one confirmed booking must be created.

## 18.4 Authorization Testing

- Department users cannot access admin APIs.
- Department users cannot view other departments' private bookings.
- Department users cannot create venues.
- Department users cannot create accounts.
- Department users cannot modify another department's bookings.
- Super Admin can manage all permitted resources.

## 18.5 Database Testing

- Unique index enforcement.
- Invalid ObjectId handling.
- Database connection failures.
- Database unavailability.
- Backup generation.
- Backup restoration.
- Historical record preservation.

## 18.6 PWA Testing

- Installation.
- Mobile layout.
- Desktop layout.
- Application shell caching.
- Offline behavior.
- Authentication behavior.
- Online booking behavior.

---

# 19. Acceptance Criteria

Version 1.0 shall be considered ready for pilot deployment when all critical criteria are satisfied.

| ID | Acceptance Criterion |
|---|---|
| AC-001 | Department accounts can authenticate. |
| AC-002 | Super Admin can authenticate. |
| AC-003 | Department accounts are associated with their correct departments. |
| AC-004 | All five venues are available for management. |
| AC-005 | Each venue has three fixed booking slots. |
| AC-006 | Users can check date-wise availability. |
| AC-007 | Users can create bookings for available slots. |
| AC-008 | Successful bookings receive immediate confirmation. |
| AC-009 | Duplicate confirmed bookings are prevented. |
| AC-010 | Cancelled bookings remain in historical records. |
| AC-011 | Cancelled slots can be booked again. |
| AC-012 | Department users cannot access other departments' private booking data. |
| AC-013 | Super Admin can view and manage all bookings. |
| AC-014 | Super Admin can manage venues and accounts. |
| AC-015 | Super Admin can export historical booking reports. |
| AC-016 | Important actions are recorded in audit logs. |
| AC-017 | The application works on mobile and desktop browsers. |
| AC-018 | The PWA can be installed on supported devices. |
| AC-019 | Database backups can be generated and restored. |
| AC-020 | Production credentials are not exposed in frontend code. |

All critical security and booking-integrity tests must pass before real college usage.

---

# 20. Development Roadmap

## Phase 1: Project Foundation

- Initialize GitHub repository.
- Configure React and Vite.
- Configure Netlify Functions.
- Create MongoDB Atlas database.
- Configure environment variables.
- Establish project structure.

## Phase 2: Database and Backend

- Create database collections.
- Implement indexes.
- Seed venues and initial departments.
- Implement authentication.
- Implement role-based authorization.
- Implement venue APIs.
- Implement availability APIs.
- Implement booking creation.
- Implement cancellation.
- Implement audit logging.

## Phase 3: Frontend

- Build login screen.
- Build department dashboard.
- Build availability calendar.
- Build booking form.
- Build booking confirmation.
- Build booking history.
- Build Super Admin dashboard.
- Build venue management.
- Build department and account management.

## Phase 4: Reporting and Data Management

- Implement report filtering.
- Implement Excel export.
- Implement CSV export.
- Implement storage monitoring.
- Configure backup procedures.

## Phase 5: Testing

- Functional testing.
- Authorization testing.
- Concurrency testing.
- Security testing.
- PWA testing.
- Backup restoration testing.

## Phase 6: Deployment

- Connect GitHub and Netlify.
- Configure production environment variables.
- Deploy frontend and backend.
- Configure Atlas network access.
- Run production smoke tests.
- Verify backup and recovery procedures.

## Phase 7: College Pilot

- Create department accounts.
- Onboard department representatives.
- Conduct booking workflow testing.
- Collect feedback.
- Fix identified issues.
- Obtain approval for wider deployment.

---

# 21. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Double booking | Database unique index |
| Unauthorized access | Server-side role validation |
| Account sharing | Department account policy and password resets |
| Database outage | Error handling and recovery procedures |
| Free-tier limitations | Usage monitoring and migration plan |
| Data loss | External encrypted backups |
| Hosting account ownership | College handover plan |
| Personal account deactivation | Documented migration process |
| Serverless connection exhaustion | MongoDB connection reuse |
| PWA stale availability | Always validate on backend |
| Accidental data deletion | Soft cancellation and controlled deletion |
| Lost audit records | Reliable audit persistence and backup |

---

# 22. Future Enhancements

Potential future releases:

- Microsoft 365 integration.
- Automatic Excel synchronization.
- Email notifications.
- Department-wise utilization analytics.
- Calendar integration.
- Custom time-slot management.
- Booking reminders.
- Automated archival.
- Advanced administrative reports.
- College-managed hosting.
- Multiple administrative levels.
- Multiple campus support.

These features are not required for Version 1.0.

---

# 23. Open Decisions Requiring College Confirmation

The following policies must be confirmed before production rollout.

| Decision | Current Position |
|---|---|
| Same-day booking | Pending confirmation |
| Advance booking window | Pending confirmation |
| Weekend bookings | Pending confirmation |
| College holidays | Pending confirmation |
| Booking cancellation cutoff | Pending confirmation |
| Whether department users can cancel directly | Proposed: Yes, own department only |
| Who can modify confirmed booking details | Super Admin only |
| Historical data retention | No automatic deletion until policy approval |
| Archive storage destination | Pending confirmation |
| Backup ownership | College approval required |
| Production hosting ownership | Personal initially; college handover planned |
| Official domain | Pending IT approval |
| Account-sharing policy | One account per department; operational policy required |

The system should support configurable booking policies rather than hardcoding assumptions about college holidays or advance-booking restrictions.

---

# 24. Final Product Definition

The Auditorium Booking System is a centralized, role-based, serverless Progressive Web Application that enables college departments to reserve institutional venues through fixed daily time slots.

The system provides instant booking confirmation, database-level conflict prevention, centralized administration, historical booking records and reporting.

The application will initially use React PWA, Node.js Serverless Functions, MongoDB Atlas and Netlify.

The architecture shall remain portable to college-managed infrastructure.

**Primary Product Principle:**

Every confirmed booking must be unique, traceable, associated with an authorized department and preserved as part of the college's historical booking records.

---

**Document End — Auditorium Booking System PRD v1.0**