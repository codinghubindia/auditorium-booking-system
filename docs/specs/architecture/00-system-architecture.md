# System Architecture Specification

## 1. Overview & Topology

The Auditorium Booking System (ABS) utilizes a modern, serverless cloud topology designed for low operational overhead, high availability, and seamless migration capability to on-premise college infrastructure.

```mermaid
flowchart TD
    subgraph ClientLayer["Client Layer (PWA)"]
        Browser["Mobile / Desktop Browser"]
        SW["Service Worker (Workbox Cache)"]
        ReactApp["React 18 + Vite + Tailwind CSS"]
        Browser --> SW
        SW --> ReactApp
    end

    subgraph CDN["CDN & Hosting (Netlify)"]
        Edge["Netlify Edge CDN (Static Assets & PWA Shell)"]
        RedirectEngine["Netlify Redirects /api/* -> Functions"]
    end

    subgraph Compute["Serverless Backend (Netlify Functions)"]
        F_Auth["auth.ts (/api/auth/*)"]
        F_Venues["venues.ts (/api/venues, /api/admin/venues/*)"]
        F_Avail["availability.ts (/api/availability)"]
        F_Bookings["bookings.ts (/api/bookings/*)"]
        F_Admin["admin.ts (/api/admin/*)"]
        F_Reports["reports.ts (/api/admin/reports/*)"]
    end

    subgraph DataLayer["Persistence Layer"]
        Atlas["MongoDB Atlas (Cluster Tier M0/M10+)"]
        Coll_Users[("users")]
        Coll_Depts[("departments")]
        Coll_Venues[("venues")]
        Coll_Bookings[("bookings")]
        Coll_Audit[("auditLogs")]
        Atlas --- Coll_Users
        Atlas --- Coll_Depts
        Atlas --- Coll_Venues
        Atlas --- Coll_Bookings
        Atlas --- Coll_Audit
    end

    ReactApp -->|Static Assets| Edge
    ReactApp -->|API Calls (HTTPS / SameSite Cookie)| RedirectEngine
    RedirectEngine --> F_Auth
    RedirectEngine --> F_Venues
    RedirectEngine --> F_Avail
    RedirectEngine --> F_Bookings
    RedirectEngine --> F_Admin
    RedirectEngine --> F_Reports

    Compute -->|Connection Pooling / Mongo Driver| Atlas
```

---

## 2. Serverless Execution & Connection Pooling

### 2.1 The Serverless Connection Challenge
In a serverless environment (AWS Lambda under Netlify Functions), function containers freeze and thaw, or spin up new ephemeral instances. Initializing a new MongoDB connection on every request causes:
- Latency spikes (300ms–800ms SSL/TLS handshake per invocation).
- Connection pool exhaustion against MongoDB Atlas M0 (limit 500 connections).

### 2.2 Reusable Singleton Connection Pattern
Backend functions must implement a cached database client module (`lib/mongodb.ts`):

```typescript
import { MongoClient, Db } from 'mongodb';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME || 'auditorium_booking';

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    minPoolSize: 1,
    maxIdleTimeMS: 30000,
    serverSelectionTimeoutMS: 5000,
  });

  await client.connect();
  const db = client.db(dbName);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}
```

---

## 3. Timezone Management & Date Boundaries

- **Standard Application Timezone:** `Asia/Kolkata` (IST, UTC+05:30).
- **Date Storage Format:**
  - Date for bookings: Plain ISO date string `YYYY-MM-DD` (e.g. `2026-11-20`). Never store UTC timestamps with variable hours for calendar days, to avoid boundary shifts across serverless nodes running in UTC.
  - Creation/Updated timestamps: MongoDB standard BSON `Date` (`ISODate`).
- **Slot Time Definitions (Strict IST):**
  - `SLOT_1`: 09:00:00 to 11:00:00
  - `SLOT_2`: 11:00:00 to 13:00:00
  - `SLOT_3`: 13:00:00 to 17:00:00

---

## 4. Environment Configuration

| Variable | Description | Classification | Example |
|---|---|---|---|
| `MONGODB_URI` | MongoDB Atlas SRV connection string | Secret | `mongodb+srv://abs_user:***@cluster0.mongodb.net/?retryWrites=true&w=majority` |
| `MONGODB_DB_NAME` | Target database name | Config | `auditorium_booking` |
| `SESSION_SECRET` | 32+ character HMAC secret for session signature | Secret | `7f8a9e2d... (64 hex)` |
| `NODE_ENV` | Environment identifier | Config | `production` / `development` |
| `APP_TIMEZONE` | Fallback timezone string | Config | `Asia/Kolkata` |
| `CLIENT_ORIGIN` | Allowed CORS origin (if accessed outside same-origin) | Config | `https://audi-booking.netlify.app` |

---

## 5. Security & Boundary Architecture

1. **Cookie-Based HttpOnly Sessions:**
   - Auth tokens are packed into HttpOnly, Secure, SameSite=Lax (or Strict) cookies.
   - Prevents token access via XSS (JavaScript cannot access `document.cookie`).
2. **Zero-Trust Client Identity:**
   - The frontend never provides user roles or department references in booking mutation payloads.
   - The session token is decoded on the backend to inject `departmentId` and `role`.
3. **CORS & CSRF Defenses:**
   - Same-origin reverse proxying via Netlify redirects (`/api/* -> /.netlify/functions/:splat`).
   - Custom headers (`X-Requested-With: XMLHttpRequest` or CSRF tokens) required for mutating endpoints.

