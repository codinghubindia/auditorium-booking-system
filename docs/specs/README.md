# Auditorium Booking System (ABS) — Engineering Specifications

## 1. Specification Framework Overview

This directory contains the formal enterprise-grade Engineering and Product Specifications for the **Auditorium Booking System (ABS)**. These specifications translate the Product Requirements Document (PRD v1.0) into modular, implementation-ready technical contracts.

Each specification document provides:
1. **Scope & Functional Requirements:** Detailed capability definitions.
2. **Data Contracts & Interfaces:** Request/response schemas, TypeScript interfaces, and validation rules.
3. **Acceptance Criteria (AC):** Verifiable conditions for testing and QA approval (Given-When-Then format where applicable).
4. **Edge Cases & Failure Modes:** Boundary conditions, race conditions, clock drift, and exception handling.
5. **Security & Non-Functional Requirements:** Authentication checks, OWASP best practices, performance targets.

---

## 2. Document Hierarchy

```
docs/specs/
├── README.md                                       # Master Index & Architecture Overview (this file)
│
├── architecture/                                   # Cross-Cutting Architecture Specifications
│   ├── 00-system-architecture.md                   # Topology, Netlify Serverless, Runtime, Timezones
│   └── 01-database-and-indexes.md                  # MongoDB Collections, Schema Rules, Unique Indexes
│
├── backend/                                        # Backend API & Serverless Function Specifications
│   ├── 01-auth-and-rbac.md                         # Authentication, Session Cookies, Role Guard
│   ├── 02-venue-management.md                      # Venue Lifecycle, Activation/Deactivation CRUD
│   ├── 03-availability-engine.md                   # Daily Matrix, Slot State, Privacy Masking
│   ├── 04-booking-engine-and-concurrency.md        # Booking Pipeline, E11000 to HTTP 409, Cancellation
│   ├── 05-department-and-user-admin.md             # Department & User Admin, Passwords, Metrics
│   ├── 06-reporting-and-export.md                  # Excel/CSV Streaming, Aggregations, Filter Builder
│   └── 07-audit-logging.md                         # Non-blocking Audit Trail, Retention, Metrics
│
└── client-pwa/                                     # Frontend Progressive Web Application Specifications
    ├── 01-pwa-foundation-and-service-worker.md     # Manifest, Workbox, Caching Boundaries, Offline Policy
    ├── 02-auth-and-routing.md                      # React Router, Session Hydration, Route Guards
    ├── 03-department-availability-and-booking.md   # Availability Grid, Booking Modal, Zod Validation
    ├── 04-department-bookings-history.md           # Booking List, Filter Tabs, Cancellation Modal
    ├── 05-admin-console.md                         # Admin Dashboard, CRUD Modals, Master Booking View
    └── 06-admin-reporting-and-exports.md           # Date/Filter Controls, File Download Triggers
```

---

## 3. Global System Invariants

All modules across backend and client must strictly adhere to the following invariants:

1. **Database-Level Concurrency Authority:** No booking is ever guaranteed by an in-memory check or an availability query. The MongoDB partial unique index on `(venueId, bookingDate, slotId)` filtered by `{ status: "CONFIRMED" }` is the sole atomic source of truth.
2. **Untrusted Frontend Identity:** The frontend shall **never** supply or override `departmentId`. The backend must extract `departmentId` strictly from the verified session context of the authenticated user.
3. **Immutability of Department History:** Deactivating a department or venue shall never delete historical bookings. Historical records must remain associated with their original IDs for audit integrity.
4. **No Direct Modification:** Department users cannot edit confirmed bookings. Rescheduling or modifying requires explicit cancellation and re-booking.
5. **Standardized Timezone:** All slot schedules and daily boundaries operate strictly within the `Asia/Kolkata` (IST, UTC+05:30) timezone.
6. **Unified Error Contract:** All API responses adhere to the standard envelope `{ success: boolean, data?: any, error?: { code: string, message: string, details?: any } }`.

