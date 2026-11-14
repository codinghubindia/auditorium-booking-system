# Client PWA Specification: Super Admin Console & Management Screens

## 1. Scope & Objective
Defines the Super Admin console interface, including high-level KPI dashboard metrics, master reservations management, venue and department CRUD controls, and user credential administration.

---

## 2. Admin Navigation & Shell Structure

```
+-----------------------------------------------------------------------------------+
|  [Logo] ABS Super Admin Portal              [Storage: 2.3%] [Admin Profile] [Logout] |
+-----------------------------------------------------------------------------------+
| [Dashboard] [Venues] [Departments] [Users] [All Bookings] [Reports] [Audit Logs]   |
+-----------------------------------------------------------------------------------+
```

---

## 3. Screen Specifications

### 3.1 Admin Dashboard (`/admin/dashboard`)
- **Metric Cards:**
  - Total Bookings (Lifetime)
  - Active Confirmed Reservations
  - Cancelled Bookings
  - Total Active Venues
  - Total Registered Departments
- **Utilization Visuals:** Visual progress bars displaying percentage occupancy per venue for the current month.
- **Recent Activities Ticker:** Live feed of latest audit logs.

---

### 3.2 Venue Management (`/admin/venues`)
- **Table Columns:** Venue Name, Code, Status (Active/Inactive), Total Bookings, Actions.
- **Controls:**
  - `+ Add New Venue` button: Opens modal requiring Name and Code.
  - `Active/Inactive Toggle`: Instant status change with confirmation modal.
  - `Edit Name`: Renames venue label.

---

### 3.3 Department & User Management (`/admin/departments`, `/admin/users`)
- **Department Table:** Department Name, Unique Code, Assigned Account Username, Status Switch.
- **Action: Add Department:** Modal capturing Name, Code, and default login credentials.
- **User Management Table:**
  - Lists usernames, roles, department bindings, and active statuses.
  - **Password Reset Modal:** Admin can enter a temporary password or generate a secure random password for any department account.

---

### 3.4 Master Bookings Management (`/admin/bookings`)
- **Comprehensive Filter Toolbar:**
  - Date Range (`From Date` to `To Date`).
  - Department selector (Multi-department filter).
  - Venue selector.
  - Status toggle (`Confirmed`, `Cancelled`, `All`).
- **Master Reservation Table:**
  - Reference, Department, Venue, Date, Slot, Contact Person, Purpose, Status.
- **Administrative Actions:**
  - `Administrative Cancel`: Admin can cancel any confirmed booking, requiring an explanatory cancellation note recorded in the audit trail.

---

## 4. Acceptance Criteria

- [ ] **AC-UI-ADM-01 (KPI Cards):** Dashboard displays aggregate figures matching backend database counts.
- [ ] **AC-UI-ADM-02 (Venue Status Toggle):** Deactivating a venue immediately flips its toggle and prevents new bookings from being created on that venue.
- [ ] **AC-UI-ADM-03 (Password Reset UI):** Admin can submit a password reset for a department user and receive immediate confirmation.
- [ ] **AC-UI-ADM-04 (Admin Cancellation):** Admin cancelling a booking enters a mandatory reason; the booking status changes to `CANCELLED` and is reflected in the audit log.
- [ ] **AC-UI-ADM-05 (Master Filter Responsiveness):** Filtering by department updates the reservations table in $< 300\text{ ms}$.

---

## 5. Edge Cases & Handling

1. **Accidental Venue Deactivation:** Confirmation prompt specifies that existing bookings remain valid, but future slots will be blocked.
2. **Bulk Data Display:** Large booking datasets utilize server-side pagination with clean controls (Page Size: 25, 50, 100).

