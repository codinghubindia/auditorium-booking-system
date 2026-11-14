# Backend Specification: Authentication & Role-Based Access Control (RBAC)

## 1. Scope & Objective
Defines authentication endpoints, password hashing, secure session management, and role-based authorization guards for the Auditorium Booking System.

---

## 2. API Endpoints

### 2.1 `POST /api/auth/login`
Authenticates a user and issues an encrypted/signed HttpOnly session cookie.

- **Access:** Public (Rate limited: max 5 attempts per IP per 5 minutes)
- **Request Headers:** `Content-Type: application/json`
- **Request Body Schema (Zod):**
  ```typescript
  export const LoginSchema = z.object({
    username: z.string().trim().min(3).max(50),
    password: z.string().min(6).max(100),
  });
  ```
- **Responses:**
  - `200 OK`: Valid credentials. Returns user identity and sets session cookie.
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "id": "64f1a2b3c4d5e6f7a8b9c0d1",
          "username": "ise_dept",
          "role": "DEPARTMENT_USER",
          "department": {
            "id": "64f1a2b3c4d5e6f7a8b9c0d2",
            "name": "Information Science and Engineering",
            "code": "ISE"
          }
        }
      }
    }
    ```
    - **Set-Cookie Header:**
      ```
      abs_session=<JWT/SignedPayload>; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400
      ```
  - `401 Unauthorized`: Invalid credentials, or user is marked `isActive: false`.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_CREDENTIALS",
        "message": "Invalid username or password"
      }
    }
    ```
  - `403 Forbidden`: Account or parent department is deactivated.
    ```json
    {
      "success": false,
      "error": {
        "code": "ACCOUNT_DEACTIVATED",
        "message": "Your department account has been deactivated. Contact the administrator."
      }
    }
    ```

### 2.2 `GET /api/auth/me`
Validates the current session and re-hydrates client state.

- **Access:** Authenticated (Any active role)
- **Response `200 OK`:** Returns current session metadata (same payload structure as login).
- **Response `401 Unauthorized`:** No cookie or expired session.

### 2.3 `POST /api/auth/logout`
Invalidates the session cookie.

- **Access:** Authenticated
- **Response `200 OK`:** Sets cookie `abs_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`.

### 2.4 `POST /api/auth/change-password`
Allows an authenticated user to change their own password.

- **Access:** Authenticated
- **Request Body:**
  ```json
  {
    "currentPassword": "old-password",
    "newPassword": "new-secure-password"
  }
  ```
- **Response `200 OK`**: `{ "success": true, "message": "Password changed successfully" }`
- **Response `400 Bad Request`**: Weak password (must be $\ge 8$ chars, include numbers & letters).

---

## 3. Session & Security Model

1. **Password Hashing:**
   - Standard: `bcrypt` with work factor 12, or `argon2id` (memoryCost: 65536, timeCost: 3).
   - Plaintext passwords never logged or saved.
2. **Session Token Design:**
   - Stateless JWT signed with `SESSION_SECRET` (HMAC SHA-256).
   - Payload:
     ```json
     {
       "sub": "userId",
       "username": "ise_dept",
       "role": "DEPARTMENT_USER",
       "departmentId": "deptId",
       "iat": 1700000000,
       "exp": 1700086400
     }
     ```
3. **RBAC Middleware Implementation:**
   - `requireAuth(req)`: Validates JWT signature, checks expiration, fetches user status from DB.
   - `requireRole(['SUPER_ADMIN'])`: Checks if `req.user.role === 'SUPER_ADMIN'`.
   - `requireDepartmentUser(req)`: Asserts role and guarantees `req.user.departmentId` is populated.

---

## 4. Acceptance Criteria

- [ ] **AC-AUTH-01 (Happy Path - Super Admin):** Given valid Super Admin credentials, logging in returns role `SUPER_ADMIN`, `department: null`, and sets an HttpOnly cookie with `SameSite=Lax`.
- [ ] **AC-AUTH-02 (Happy Path - Department User):** Given valid department credentials, logging in returns role `DEPARTMENT_USER` with the correct populated department object `{ id, name, code }`.
- [ ] **AC-AUTH-03 (Deactivated Account):** Given an account with `isActive: false`, login fails with `403 Forbidden` and error code `ACCOUNT_DEACTIVATED`.
- [ ] **AC-AUTH-04 (Deactivated Department):** Given an active department user whose associated department in `departments` has `isActive: false`, login fails with `403 Forbidden`.
- [ ] **AC-AUTH-05 (Session Hydration):** A request to `/api/auth/me` with a valid session cookie returns the authenticated user; without cookie, returns `401 Unauthorized`.
- [ ] **AC-AUTH-06 (Logout):** Calling `/api/auth/logout` clears the session cookie and subsequent calls to `/api/auth/me` return 401.

---

## 5. Edge Cases & Handling

1. **Clock Skew:** Token expiration verified with a 60-second leeway.
2. **Stale Session Claims:** If a department account is deactivated or its department is deactivated *after* a session token is issued, the authentication middleware must perform a lightweight database sanity check or cached invalidation to reject subsequent mutating requests.
3. **Brute Force Attacks:** Endpoints must implement an in-memory or Redis-backed rate limiter on `POST /api/auth/login` returning HTTP 429 when threshold exceeded.
4. **Session Fixation:** When authenticating, any previous cookie is completely overwritten with a fresh, signed token.

