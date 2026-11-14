# Backend Specification: Audit Logging & Storage Monitoring

## 1. Scope & Objective
Defines the audit logging subsystem for compliance, administrative traceability, zero-leakage security, and database storage threshold monitoring.

---

## 2. Event Types & Capture Matrix

The following events must be dispatched to the `auditLogs` collection:

| Event Name | Triggering Action | Actor Role | Logged Metadata |
|---|---|---|---|
| `AUTH_LOGIN_SUCCESS` | Successful login | All | `ip`, `userAgent` |
| `AUTH_LOGIN_FAILED` | Failed login attempt | Anonymous | `attemptedUsername`, `ip` |
| `BOOKING_CREATED` | New slot reservation | `DEPARTMENT_USER` | `bookingReference`, `venueId`, `date`, `slotId` |
| `BOOKING_CANCELLED` | Reservation cancelled | All | `bookingReference`, `reason`, `cancelledByRole` |
| `VENUE_CREATED` | New venue added | `SUPER_ADMIN` | `name`, `code` |
| `VENUE_STATUS_UPDATED` | Venue toggled active/inactive | `SUPER_ADMIN` | `venueId`, `newStatus` |
| `DEPARTMENT_CREATED`| New department registered | `SUPER_ADMIN` | `name`, `code` |
| `DEPARTMENT_STATUS_UPDATED` | Dept enabled/disabled | `SUPER_ADMIN` | `departmentId`, `newStatus` |
| `PASSWORD_RESET_FORCED` | Super Admin reset dept pwd | `SUPER_ADMIN` | `targetUserId`, `departmentId` |
| `REPORT_EXPORTED` | Excel/CSV exported | `SUPER_ADMIN` | `filterCriteria`, `format` |

> [!CAUTION]
> **Strict Secret Masking:** Audit logs must **never** record passwords, raw tokens, cookie values, or sensitive authorization headers.

---

## 3. Resilience & Failure Isolation Invariant

- **Rule:** A booking or critical operation must **never fail** simply because the secondary audit log insertion encounters an error.
- **Pattern:** Audit logging is wrapped in a safe handler:
  ```typescript
  export async function logAuditEvent(db: Db, event: AuditEventPayload): Promise<void> {
    try {
      await db.collection('auditLogs').insertOne({
        ...event,
        createdAt: new Date(),
      });
    } catch (err) {
      console.error('[AUDIT_LOG_ERROR] Failed to persist audit record:', err);
      // Suppress error so primary transaction is not rolled back
    }
  }
  ```

---

## 4. Storage Monitoring & Capacity Alerting

### `GET /api/admin/storage`
Queries database statistics via MongoDB `db.stats()` to monitor Atlas M0 512 MB capacity.

- **Access:** Super Admin only
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "dataSizeBytes": 8450123,
      "storageSizeBytes": 12582912,
      "indexSizeBytes": 4194304,
      "freeTierLimitBytes": 536870912,
      "usagePercentage": 2.34,
      "healthStatus": "HEALTHY",
      "thresholdAlerts": {
        "warningAt": "60%",
        "criticalAt": "85%"
      }
    }
  }
  ```

---

## 5. Acceptance Criteria

- [ ] **AC-AUDIT-01 (Event Completeness):** All state-changing operations create a corresponding record in `auditLogs` with actor ID and action name.
- [ ] **AC-AUDIT-02 (Zero Secret Leakage):** Under no circumstance does a plaintext password or session token appear in `auditLogs.details`.
- [ ] **AC-AUDIT-03 (Fault Isolation):** If the `auditLogs` collection is temporarily locked or write fails, the primary booking confirmation returns `201 Created` without failing.
- [ ] **AC-AUDIT-04 (Admin Audit Feed):** Super Admin can view, search, and paginate through historical audit records.

---

## 6. Edge Cases & Handling

1. **Mass Failure Influx:** If a malicious script attempts thousands of bad logins, logging rate-limits or sample-down mechanism prevents filling Atlas storage.
2. **Clock Discrepancies:** All audit timestamps record UTC server timestamps (`new Date()`).

