# Backend Specification: Reporting & Data Export Engine

## 1. Scope & Objective
Defines administrative query filters, pagination, aggregation, and high-performance streaming export of historical booking data to Excel (`.xlsx`) and CSV (`.csv`) formats.

---

## 2. API Endpoints

### 2.1 `GET /api/admin/reports`
Returns filtered, paginated tabular booking records for administrative reporting screens.

- **Access:** Super Admin only
- **Query Parameters:**
  ```
  from=YYYY-MM-DD
  to=YYYY-MM-DD
  departmentId=ObjectId
  venueId=ObjectId
  status=CONFIRMED|CANCELLED
  page=1
  limit=50
  ```
- **Response `200 OK`:** Paginated result with total records count, page metrics, and populated department/venue details.

---

### 2.2 `GET /api/admin/reports/export`
Generates and downloads filtered booking reports as binary spreadsheets or flat CSV text.

- **Access:** Super Admin only
- **Query Parameters:**
  - `format`: Required `xlsx` or `csv`.
  - Filter criteria: `from`, `to`, `departmentId`, `venueId`, `status`.
- **Response Headers (Excel):**
  ```
  Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
  Content-Disposition: attachment; filename="auditorium_bookings_20261114_export.xlsx"
  Cache-Control: no-cache
  ```
- **Response Headers (CSV):**
  ```
  Content-Type: text/csv; charset=utf-8
  Content-Disposition: attachment; filename="auditorium_bookings_20261114_export.csv"
  Cache-Control: no-cache
  ```

---

## 3. Data Export Schema & Column Ordering

Exports must contain exactly the following standardized columns:

| Column Header | Source Field / Format | Example Value |
|---|---|---|
| **Booking Reference** | `bookingReference` | `AUD-20261120-0001` |
| **Department Name** | `department.name` | `Information Science & Engineering` |
| **Department Code** | `department.code` | `ISE` |
| **Branch** | `branch` | `ISE` |
| **Venue Name** | `venue.name` | `Main Auditorium` |
| **Venue Code** | `venue.code` | `AUD` |
| **Booking Date** | `bookingDate` | `2026-11-20` |
| **Time Slot** | `slotId` $\to$ Translated | `SLOT_1 (09:00 AM - 11:00 AM)` |
| **Booked By** | `bookedBy` | `Prof. Maxx` |
| **Event Title** | `purpose.title` | `AI & Cloud Computing Symposium` |
| **Event Description** | `purpose.description` | `Annual student workshop` |
| **Status** | `status` | `CONFIRMED` / `CANCELLED` |
| **Created At (IST)** | Formatted IST timestamp | `2026-11-14 10:30 AM` |
| **Cancelled At (IST)** | Formatted IST timestamp | `2026-11-15 02:15 PM` (or `N/A`) |

---

## 4. Performance & Memory Management in Serverless

- **Challenge:** Serverless functions have constrained RAM (typically 1024MB default) and execution time limits (10s on Netlify free tier).
- **Buffer vs Stream:**
  - For CSV: Stream chunks directly using `csv-stringify` or write sequentially to minimize memory footprint.
  - For Excel: Use `exceljs.stream.xlsx.WorkbookWriter` instead of in-memory document building to keep RAM $< 64\text{ MB}$ even for 10,000+ rows.
- **Max Export Limit:** If date range is unbounded, default filter limits export to the most recent 12 months (or maximum 5,000 records) to prevent lambda timeouts.

---

## 5. Acceptance Criteria

- [ ] **AC-REPORT-01 (Filter Precision):** Export accurately filters by date range, department, venue, and status without leaking excluded rows.
- [ ] **AC-REPORT-02 (Excel Validity):** Downloaded `.xlsx` opens in Microsoft Excel and LibreOffice Calc without corruption or XML warnings.
- [ ] **AC-REPORT-03 (CSV Formatting):** Strings with commas, newlines, and quotes are properly escaped with double-quote delimiters.
- [ ] **AC-REPORT-04 (Non-Destructive Guarantee):** Export execution performs read-only queries and makes zero mutations to underlying collections.

---

## 6. Edge Cases & Handling

1. **Empty Result Set:** Returns a valid spreadsheet or CSV file with header row only, rather than throwing an error or zero-byte response.
2. **Formula Injection (CSV Injection):** Cells starting with `=`, `+`, `-`, or `@` must be prefixed with a single quote `'` or space to prevent spreadsheet script execution in client software.

