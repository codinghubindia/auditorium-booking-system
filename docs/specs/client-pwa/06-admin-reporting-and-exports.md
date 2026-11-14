# Client PWA Specification: Reporting & Export Interface

## 1. Scope & Objective
Defines the Super Admin reporting interface, query filtering controls, tabular data preview, and the direct client-side handling of binary Excel (`.xlsx`) and CSV file downloads.

---

## 2. Reporting Interface (`/admin/reports`)

```
+-----------------------------------------------------------------------------------+
| Reports & Data Export                                                             |
+-----------------------------------------------------------------------------------+
| Date Range: [ 2026-11-01 ] to [ 2026-11-30 ]                                      |
| Department: [ All Departments  v ]   Venue: [ All Venues v ]   Status: [ All v ]  |
|                                                                                   |
| [ Preview Records ]       [ Export as Excel (.xlsx) ]   [ Export as CSV (.csv) ]  |
+-----------------------------------------------------------------------------------+
| Preview Table (Displaying top 25 of 142 matching records)                         |
| Ref #        | Date       | Venue | Slot   | Department | Purpose   | Status      |
| AUD-2611-001 | 2026-11-02 | AUD   | SLOT_1 | ISE        | AI Conf   | CONFIRMED   |
+-----------------------------------------------------------------------------------+
```

---

## 3. Client Download Handler (`useReportExport.ts`)

```typescript
export async function downloadReportFile(filters: ReportFilters, format: 'xlsx' | 'csv') {
  const queryParams = new URLSearchParams({
    format,
    from: filters.from || '',
    to: filters.to || '',
    departmentId: filters.departmentId || '',
    venueId: filters.venueId || '',
    status: filters.status || '',
  });

  const response = await fetch(`/api/admin/reports/export?${queryParams.toString()}`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Failed to generate report file. Please try again.');
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `auditorium_report_${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}
```

---

## 4. UI Loading & Error Feedback

- When user clicks `Export as Excel` or `Export as CSV`:
  - Button state switches to `Generating spreadsheet...` with a spinning loader.
  - Buttons are disabled to prevent duplicate concurrent generation requests.
  - Once file download starts, button reverts to default state and a green toast indicates: *"Export complete. Check your downloads folder."*
- If the query returns 0 matching rows:
  - A friendly modal informs: *"No records found matching the selected filter criteria."*

---

## 5. Acceptance Criteria

- [ ] **AC-UI-REP-01 (Filter Preview):** Clicking "Preview Records" fetches the first page of matching records in the browser preview table.
- [ ] **AC-UI-REP-02 (Excel Download):** Clicking "Export as Excel" triggers a `.xlsx` browser download that saves to disk and matches the filtered criteria.
- [ ] **AC-UI-REP-03 (CSV Download):** Clicking "Export as CSV" triggers a `.csv` browser download.
- [ ] **AC-UI-REP-04 (Disabled During Download):** Export buttons display loading spinners and disable interactions while the file is generating.

---

## 6. Edge Cases & Handling

1. **Large Dataset Delay:** If a query spans several thousand records, the UI displays a message: *"Preparing your download. For large date ranges, this may take a few seconds."*
2. **Browser Popup/Download Blockers:** The anchor download method (`window.URL.createObjectURL`) bypasses popup blockers by attaching directly to the user-initiated click event.

