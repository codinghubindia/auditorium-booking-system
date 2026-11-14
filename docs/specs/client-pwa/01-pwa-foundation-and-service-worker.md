# Client PWA Specification: Foundation, Manifest & Service Worker

## 1. Scope & Objective
Defines Progressive Web Application (PWA) capabilities, service worker caching boundaries, installability requirements, and offline degradation policies for the Auditorium Booking System.

---

## 2. Web App Manifest Specification

Configured via `vite-plugin-pwa` in `manifest.webmanifest`:

```json
{
  "name": "College Auditorium Booking System",
  "short_name": "AudiBooking",
  "description": "Centralized institutional venue and auditorium reservation system",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#1e3a8a",
  "orientation": "portrait-primary",
  "icons": [
    {
      "src": "/icons/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "/icons/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    }
  ]
}
```

---

## 3. Service Worker & Caching Boundaries

### 3.1 Workbox Strategy Rules
1. **Application Shell & Static Assets (Stale-While-Revalidate):**
   - HTML, JS bundles, CSS, Google/Inter fonts, logo SVG/PNGs.
   - Allows near-instant application shell loading on mobile devices.
2. **API Routes (Network-Only / Network-First with Zero Mutation Cache):**
   - `/api/auth/*`: **Network-Only**. Never cache authentication tokens or responses.
   - `/api/bookings` (POST, PATCH): **Network-Only**. Mutations must reach the backend.
   - `/api/availability`: **Network-First** with short timeout (3s). If offline, display warning banner: *"Offline: Displayed availability may be stale. Connect to internet to reserve."*
   - `/api/admin/*`: **Network-Only**.

---

## 4. Offline UX & Safety Boundaries

```mermaid
stateDiagram-v2
    [*] --> Online
    Online --> Offline: Network Disconnected
    Offline --> Online: Network Restored

    state Offline {
        [*] --> AppShellLoaded: Load Cached App Shell
        AppShellLoaded --> ReadOnlyViews: View past cached bookings
        ReadOnlyViews --> BlockedMutation: User attempts "Book Slot"
        BlockedMutation --> ShowOfflineToast: Show "Network connection required to book"
    }
```

- **Online-Only Booking Invariant:**
  - Booking forms cannot be submitted while offline. The "Confirm Booking" button must be disabled, and a persistent top-level banner must alert the user if `navigator.onLine === false`.
  - Service workers must **never** queue offline booking attempts in background sync, because slot availability changes rapidly and offline queues would trigger severe conflict rates.

---

## 5. Installability UX (PWA Prompt)

- Detect `beforeinstallprompt` event.
- Store event reference in global state.
- Surface a non-intrusive banner or sidebar pill: `"Install AudiBooking on this device"`.
- Clicking triggers `deferredPrompt.prompt()` and tracks installation outcome.

---

## 6. Acceptance Criteria

- [ ] **AC-PWA-01 (Lighthouse Audit):** PWA score on Google Chrome DevTools / Lighthouse achieves $\ge 90$ for PWA criteria.
- [ ] **AC-PWA-02 (Standalone Mode):** Installed app launches without browser URL bars or navigation chrome.
- [ ] **AC-PWA-03 (Offline App Shell):** In Airplane Mode, refreshing the page loads the application shell and an offline indicator banner instead of a browser network error screen.
- [ ] **AC-PWA-04 (Disabled Offline Mutations):** Submitting a booking while offline is blocked client-side with a clear warning modal.
- [ ] **AC-PWA-05 (Zero Auth Cache Leakage):** Inspecting CacheStorage shows no cached responses containing sensitive user session tokens or admin reports.

