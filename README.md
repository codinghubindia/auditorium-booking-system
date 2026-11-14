# GAT VenueDesk — Global Academy of Technology
> *Centralized Institutional Auditorium & Venue Reservation Management Platform*  
> **Motto:** *"Growing Ahead Of Time"* &bull; Bengaluru, Karnataka

---

## 1. System Overview

**GAT VenueDesk** is an enterprise-grade, multi-tenant auditorium and venue booking system custom-tailored for **Global Academy of Technology (GAT)**. Engineered as a high-reliability distributed architecture:
- **Backend:** Standalone Node.js/Express server (`server/index.ts`) pre-configured for **Render Free Plan** Web Service with native MongoDB Atlas connection pooling.
- **Frontend:** Progressive Web Application (PWA) built with **React 18**, **TypeScript**, and **Tailwind CSS**, pre-configured for edge deployment on Cloudflare Pages/Vercel or served directly as a full-stack bundle by the Render server.
- **Design Language:** Senior UI/UX minimalist design system with zero icon clutter, relying on high-contrast institutional typography, GAT brand colors (`#0f2b48` Deep Navy, `#d97706` Academic Gold), status badges, and responsive viewports.
- **Concurrency Authority:** Atomic database partial unique index on `(venueId, bookingDate, slotId)` with `{ status: "CONFIRMED" }` — eliminating race conditions and double bookings at the database tier.
- **Audit Hygiene:** Automated record management capping `auditLogs` to strictly the latest 15 operations.

---

## 2. Architecture & Directory Structure

```
audi booking system/
├── client/                           # Progressive Web Application (Cloudflare Pages)
│   ├── public/
│   │   ├── _redirects                # SPA routing for Cloudflare Pages (/* /index.html 200)
│   │   ├── _headers                  # Security & PWA cache-control headers
│   │   ├── favicon.svg               # GAT crest monogram
│   │   └── manifest.json             # PWA web manifest
│   ├── src/
│   │   ├── api/                      # Typed Axios HTTP client with cross-origin auth
│   │   ├── components/
│   │   │   ├── admin/                # Minimalist KPI metrics and audit trail
│   │   │   ├── booking/              # Availability grid, reservation modal, printable receipt
│   │   │   └── common/               # Brand navbar, status badges, PWA install prompt
│   │   ├── context/                  # AuthContext with session recovery
│   │   ├── pages/
│   │   │   ├── admin/                # Dashboard, Venues, Departments, Users, Bookings, Reports
│   │   │   └── department/           # Dashboard, Availability Matrix, My Bookings
│   │   ├── types/                    # Shared TypeScript domain contracts
│   │   ├── App.tsx                   # Role-based route definitions
│   │   └── main.tsx                  # PWA service worker registration
│   ├── index.html                    # GAT Typography & viewport configuration
│   ├── tailwind.config.js            # GAT Navy & Gold color tokens
│   └── vite.config.ts                # Vite PWA plugin & dev proxy
│
├── netlify/
│   └── functions/
│       └── api.ts                    # Netlify serverless entry point (serverless-http)
│
├── server/                           # Express Serverless Core
│   ├── lib/
│   │   ├── mongodb.ts                # Atlas connection pool singleton
│   │   ├── session.ts                # JWT / HttpOnly session token manager
│   │   └── audit.ts                  # Audit logging & 15-record cap pruner
│   ├── middleware/
│   │   ├── auth.ts                   # RBAC guards (SUPER_ADMIN, DEPARTMENT_USER)
│   │   └── error-handler.ts          # Zod 400 and Mongo E11000 -> 409 conflict mapping
│   ├── models/                       # Mongoose schemas with strict indexes
│   ├── routes/                       # Auth, Venues, Availability, Bookings, Admin, Reports
│   ├── scripts/                      # Seed, clean-database, index initialization
│   └── tests/                        # Vitest end-to-end integration test suite
│
├── docs/
│   ├── PRD/                          # System requirements specification
│   └── specs/                        # 15 enterprise architectural specifications
│
├── netlify.toml                      # Netlify build and redirect configuration
└── package.json                      # Workspace automation scripts
```

---

## 3. Seed Credentials (Global Academy of Technology)

### Super Administrator Account
- **Username:** `superadmin`
- **Password:** `Admin@GAT2026!` *(or `ADMIN_INITIAL_PASSWORD` from `.env`)*
- **Role:** `SUPER_ADMIN`
- **Permissions:** Full venue registry control, user account provisioning, department management, global reservation overrides, audit stream monitoring, and Excel/CSV report streaming.

### Academic Department Accounts
- **Password (Default for all departments):** `Password@123`
- **Departments & Usernames:**
  | Department | Username | Code |
  | :--- | :--- | :--- |
  | Information Science & Engineering | `ise_dept` | `ISE` |
  | Computer Science & Engineering | `cse_dept` | `CSE` |
  | Electronics & Communication Engineering | `ece_dept` | `ECE` |
  | Mechanical Engineering | `mech_dept` | `MECH` |
  | Civil Engineering | `civil_dept` | `CIVIL` |

---

## 4. Local Development

### Prerequisites
- Node.js 18+ and npm
- MongoDB Atlas connection string

### Quick Start
```bash
# 1. Install root & client dependencies
npm install
npm --prefix client install

# 2. Seed database indexes, venues, departments, and accounts
npm run seed

# 3. Start Netlify Serverless Backend (Port 8888)
npx netlify dev --port 8888

# 4. Start Client PWA (Port 5173 - in another terminal)
npm run client:dev
```
Open **`http://localhost:5173`** in your browser.

### Automated Testing & Hygiene
```bash
# Run Vitest integration test suite (15 enterprise tests)
npm run test:api

# Clean test bookings and verify audit log capping (max 15 records)
npm run clean
```

---

## 5. Production Deployment

### Option A: Render Free Plan (Recommended Single Web Service)
1. Push repository to GitHub or GitLab.
2. In the **Render Dashboard** (https://dashboard.render.com), click **New +** $\to$ **Web Service**:
   - **Repository:** Connect your repository
   - **Environment:** `Node`
   - **Region:** `Singapore` (recommended for low latency from Bengaluru / India)
   - **Branch:** `main` (or your active branch)
   - **Build Command:** `npm install && npm run build:all`
   - **Start Command:** `npm start`
3. Configure Environment Variables in Render:
   - `NODE_ENV`: `production`
   - `PORT`: `10000` (Render defaults to 10000)
   - `APP_TIMEZONE`: `Asia/Kolkata`
   - `MONGODB_URI`: Your MongoDB Atlas connection URI
   - `SESSION_SECRET`: Strong 64+ char cryptographic string
   - `ADMIN_INITIAL_USERNAME`: `superadmin`
   - `ADMIN_INITIAL_PASSWORD`: Your chosen initial admin password
   - `CLIENT_ORIGIN`: Your frontend domain or leave empty for same-domain
4. Health check path: `/api/health`.

### Option B: Split Frontend & Backend
- **Backend (Render Web Service):**
  - Build Command: `npm install && npm run build`
  - Start Command: `npm start`
- **Frontend (Cloudflare Pages / Vercel / Netlify):**
  - Root directory: `client`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variable: `VITE_API_URL` pointing to `https://<your-render-app>.onrender.com/api`

---

## 6. Daily Academic Slot Schedule (Asia/Kolkata)

| Slot Code | Time Boundary | Academic Purpose |
| :--- | :--- | :--- |
| `SLOT_1` | 09:00 AM – 11:00 AM | Morning Keynotes / Plenary Lectures |
| `SLOT_2` | 11:00 AM – 01:00 PM | Technical Symposiums & Workshops |
| `SLOT_3` | 01:00 PM – 05:00 PM | Afternoon Seminars & Department Events |

