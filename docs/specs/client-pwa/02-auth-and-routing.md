# Client PWA Specification: Authentication & Role-Based Routing

## 1. Scope & Objective
Defines client-side route guards, session bootstrapping via `/api/auth/me`, login/logout workflows, and role-based interface isolation between Department Users and Super Admin.

---

## 2. Route Hierarchy & Access Matrix

```
/ (Root)
│
├── /login                         [Public / Redirects to dashboard if already authenticated]
│
├── /app/                          [Protected: Role = DEPARTMENT_USER]
│   ├── /app/dashboard             Department Dashboard (Summary & Quick Actions)
│   ├── /app/availability          Availability Matrix & Slot Reservation Flow
│   └── /app/my-bookings           Department Booking History & Cancellation Modal
│
└── /admin/                        [Protected: Role = SUPER_ADMIN]
    ├── /admin/dashboard           Admin KPI Metrics & Activity Feeds
    ├── /admin/venues              Venue CRUD & Activation Switches
    ├── /admin/departments         Department Registry & Account Management
    ├── /admin/users               User Credential Administration & Password Reset
    ├── /admin/bookings            Master Reservations Table & Administrative Actions
    ├── /admin/reports             Analytics Filtering & Excel/CSV Downloads
    └── /admin/storage             Atlas Storage & System Health Monitors
```

---

## 3. Session Bootstrapping & Auth State Machine

```mermaid
stateDiagram-v2
    [*] --> Initializing: App Mounts
    Initializing --> FetchingMe: GET /api/auth/me
    FetchingMe --> Authenticated: 200 OK (User + Role)
    FetchingMe --> Unauthenticated: 401 Unauthorized

    state Authenticated {
        [*] --> RoleCheck
        RoleCheck --> RouteDept: role === 'DEPARTMENT_USER'
        RoleCheck --> RouteAdmin: role === 'SUPER_ADMIN'
    }

    state Unauthenticated {
        [*] --> RedirectLogin: Navigate to /login?redirect=...
    }

    Authenticated --> Unauthenticated: Logout Clicked / 401 on any API call
```

### Auth Context State Definition (`AuthContext.tsx`)
```typescript
interface AuthState {
  user: {
    id: string;
    username: string;
    role: 'SUPER_ADMIN' | 'DEPARTMENT_USER';
    department: {
      id: string;
      name: string;
      code: string;
    } | null;
  } | null;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
}
```

---

## 4. UI Screen Specifications

### 4.1 Login Screen (`/login`)
- Clean, institutional branding with College Logo and Title.
- **Form Controls:**
  - Username input (autofocus, autocomplete: `username`).
  - Password input with toggleable show/hide eye icon.
  - "Sign In" button with animated spinner during execution.
- **Error Presentation:** Dismissible alert banner with friendly messages (e.g. *"Incorrect username or password"*, *"Department account is currently deactivated"*).

### 4.2 Route Guards (`ProtectedRoute` & `RoleGuard`)
- If `isLoading === true`: Render full-screen subtle loading skeleton.
- If unauthenticated: Redirect to `/login` preserving `location.pathname`.
- If role does not match allowed roles: Redirect to an unauthorized access page or default role home with an alert toast.

---

## 5. Acceptance Criteria

- [ ] **AC-ROUTER-01 (Session Hydration):** On page refresh, user remains logged in without flickering the login screen while `/api/auth/me` executes.
- [ ] **AC-ROUTER-02 (Role Isolation):** A logged-in `DEPARTMENT_USER` typing `/admin/dashboard` in the address bar is blocked and redirected to `/app/dashboard`.
- [ ] **AC-ROUTER-03 (Admin Redirection):** A logged-in `SUPER_ADMIN` navigating to `/login` is automatically redirected to `/admin/dashboard`.
- [ ] **AC-ROUTER-04 (Session Expiration Handling):** If any API returns `401 Unauthorized` during an active session, client clears local auth state and redirects to `/login` with an informative banner.

---

## 6. Edge Cases & Handling

1. **Slow Network on Bootstrapping:** Display branded loader rather than empty white screen.
2. **Deep Links with Expired Sessions:** Preserves target route in query parameter `?redirect=/app/availability` and redirects user back upon successful login.

