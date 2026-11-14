# Backend Specification: Department & User Administration

## 1. Scope & Objective
Defines administrative APIs for managing academic departments, department user credentials, password reset flows, and aggregated dashboard analytics.

---

## 2. API Endpoints

### 2.1 Department Management APIs

#### `GET /api/admin/departments`
Retrieves all departments with associated login account details and booking stats.
- **Access:** Super Admin only
- **Response `200 OK`:** Array of departments with user account status.

#### `POST /api/admin/departments`
Creates a department and optionally auto-provisions its default login credentials.
- **Access:** Super Admin only
- **Request Body (Zod):**
  ```typescript
  export const CreateDepartmentSchema = z.object({
    name: z.string().trim().min(3).max(100),
    code: z.string().trim().toUpperCase().min(2).max(10).regex(/^[A-Z0-9]+$/),
    initialUsername: z.string().trim().min(3).max(50).optional(),
    initialPassword: z.string().min(8).max(100).optional(),
  });
  ```
- **Response `201 Created`**: Returns department and created user summary.

#### `PATCH /api/admin/departments/:id`
Updates department name.
- **Access:** Super Admin only

#### `PATCH /api/admin/departments/:id/status`
Activates or deactivates a department.
- **Access:** Super Admin only
- **Request Body:** `{ "isActive": boolean }`
- **Side Effect:** If `isActive: false`, any associated user accounts are immediately prevented from booking or authenticating.

---

### 2.2 User Management & Password Reset APIs

#### `GET /api/admin/users`
Lists all system accounts with role, department reference, and active status.
- **Access:** Super Admin only

#### `POST /api/admin/users`
Creates a new login account bound to a specific department.
- **Access:** Super Admin only
- **Request Body (Zod):**
  ```typescript
  export const CreateUserSchema = z.object({
    username: z.string().trim().toLowerCase().min(3).max(50),
    password: z.string().min(8).max(100),
    departmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Valid Department ID required'),
    role: z.literal('DEPARTMENT_USER'),
  });
  ```

#### `PATCH /api/admin/users/:id/status`
Enables or disables an individual user account.
- **Access:** Super Admin only

#### `POST /api/admin/users/:id/reset-password`
Forces a password reset for a department account.
- **Access:** Super Admin only
- **Request Body:**
  ```json
  { "newPassword": "TemporaryPassword123!" }
  ```
- **Response `200 OK`**: `{ "success": true, "message": "Password reset successfully" }`

---

### 2.3 Dashboard Metrics API

#### `GET /api/admin/dashboard`
Returns high-level KPI metrics, venue utilization rates, and upcoming reservation summaries.
- **Access:** Super Admin only
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "summary": {
        "totalBookings": 342,
        "confirmedBookings": 310,
        "cancelledBookings": 32,
        "activeVenues": 5,
        "activeDepartments": 12
      },
      "venueUtilization": [
        { "code": "AUD", "name": "Main Auditorium", "confirmedCount": 140, "utilizationRate": "68%" },
        { "code": "SJB1", "name": "SJB Hall 1", "confirmedCount": 85, "utilizationRate": "41%" }
      ],
      "upcomingBookings": [ /* next 10 confirmed bookings */ ],
      "recentAuditLogs": [ /* latest 10 activities */ ]
    }
  }
  ```

---

## 3. Acceptance Criteria

- [ ] **AC-ADMIN-01 (Unique Department Code):** Creating a department with an existing code (e.g. `ISE`) returns `409 Conflict`.
- [ ] **AC-ADMIN-02 (Password Reset):** When Super Admin resets a department's password, the user can immediately log in with the new password; old sessions are invalidated.
- [ ] **AC-ADMIN-03 (Cascade Deactivation):** When a department is set to `isActive: false`, attempts by its users to log in or book return `403 Forbidden`.
- [ ] **AC-ADMIN-04 (Role Enforcement):** Department users attempting to invoke any `/api/admin/*` endpoint receive `403 Forbidden`.

---

## 4. Edge Cases & Handling

1. **Attempting to Delete Departments:** Physical deletion is prohibited; endpoint returns `405 Method Not Allowed` or soft-deactivates instead.
2. **Orphan User Prevention:** Creating a `DEPARTMENT_USER` without a valid `departmentId` is rejected at schema level.
3. **Admin Self-Lockout:** The Super Admin cannot deactivate their own account or change their role to `DEPARTMENT_USER`.

