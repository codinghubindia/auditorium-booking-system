# GAT VenueDesk — Client PWA (Cloudflare Pages)
> *Progressive Web Application for Global Academy of Technology, Bengaluru*

This is the standalone frontend Progressive Web Application (PWA) built with **React 18, Vite, TypeScript, Tailwind CSS, and Workbox Service Worker**.

It is architected to deploy directly to **Cloudflare Pages**, while communicating with the serverless backend functions hosted on **Netlify**.

---

## 1. Cloudflare Pages Deployment Guide

### Option A: Via Cloudflare Dashboard (GitHub Integration - Recommended)

1. Push your repository to **GitHub**.
2. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) and navigate to **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
3. Select your repository.
4. Configure Build settings:
   - **Framework preset:** `Vite`
   - **Root directory:** `client`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Configure Environment Variables:
   - Variable name: `VITE_API_URL`
   - Value: `https://<your-netlify-app-name>.netlify.app/api` (The base URL of your deployed Netlify functions)
6. Click **Save and Deploy**.

### Option B: Via Wrangler CLI (Direct Upload)

```bash
cd client
npm install
npm run build
npx wrangler pages deploy dist --project-name=audi-booking-client
```

---

## 2. Cloudflare Pages Features Included

- **SPA Routing Support:** `client/public/_redirects` contains `/*  /index.html  200` to ensure deep links (e.g. `/app/availability`, `/admin/bookings`) resolve correctly without 404s.
- **Security Headers:** `client/public/_headers` adds strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, etc.).
- **Asset Caching:** Long-term caching configured for static `/assets/*` bundles.
- **Progressive Web App (PWA):** `manifest.webmanifest`, service worker (`sw.js`), and installability banner configured via `vite-plugin-pwa`.
- **Cross-Origin Authentication:** Full support for both HttpOnly cookies and `Authorization: Bearer <token>` fallback stored in localStorage for seamless cross-origin authentication between Cloudflare Pages and Netlify.

---

## 3. Local Development

To run the client locally against your local Netlify dev server:

1. Ensure the Netlify backend is running:
   ```bash
   # In the root project directory:
   npx netlify dev --port 8888
   ```

2. Start the client development server:
   ```bash
   cd client
   npm run dev
   ```

3. Open [http://localhost:5173](http://localhost:5173) in your browser.

