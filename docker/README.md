# GAT VenueDesk — Docker Deployment, Nginx & Periodic Backup Guide

This setup runs **GAT VenueDesk** as a single full-stack container (`app`) alongside an OS-independent periodic **backup** container (`backup`) on both **Windows (Docker Desktop)** and **Linux servers**, with an optional **Nginx** reverse proxy profile.

---

## 1. Quick Start

1. Ensure `.env` exists in the project root with your `MONGODB_URI`, `SESSION_SECRET`, and `EMAIL_*` settings (see `.env.example`).
2. Build and start the containers:
   ```bash
   docker compose up -d --build
   ```
3. Initialize database indexes (first run) and configure 2FA email addresses:
   ```bash
   docker compose exec app npm run init:indexes
   docker compose exec app npm run user:set-email -- superadmin your-admin-email@gat.ac.in
   ```
   *(If bootstrapping a brand-new empty database, run `docker compose exec app npm run seed` before `user:set-email`.)*
4. Open the application:
   - Same machine: `http://localhost:5000`
   - Campus Wi-Fi / LAN: `http://<server-ip>:5000`

---

## 2. Running Behind Nginx (Port 80 / 443)

An Nginx reverse proxy profile is included in `docker-compose.yml` (`docker/nginx/venuedesk.conf`), pre-configured with `client_max_body_size 15M;` for 10 MB document uploads:

1. **(Recommended on Linux server)** In `.env`, restrict direct port `5000` to localhost so traffic goes through Nginx:
   ```env
   APP_BIND_HOST=127.0.0.1
   ```
2. Start with the `nginx` profile:
   ```bash
   docker compose --profile nginx up -d --build
   ```
3. Access directly on `http://localhost` or `http://<server-ip>` (no `:5000`).
4. **For HTTPS:** Place your `fullchain.pem` and `privkey.pem` certificates in `docker/nginx/certs/`, uncomment the port `443` server block in `docker/nginx/venuedesk.conf`, set `COOKIE_SECURE=true` in `.env`, and run `docker compose --profile nginx up -d`.

---

## 3. Local File Storage & Persistence

- Uploaded department posters and circulars are stored on the host machine at:
  `./storage/uploads/documents/<DEPT_CODE>/`
- Rebuilding or updating containers (`docker compose up -d --build`) preserves all uploaded files.

---

## 4. Periodic Backups, Legacy Flushing & Restore

The `backup` service (`mongo:7`) checks daily at **02:00 AM IST** (`BACKUP_TIME_IST`) and creates a backup whenever **`BACKUP_INTERVAL_DAYS` (default `7` = weekly)** has elapsed since the latest archive:
- **MongoDB compressed dumps:** `./storage/backups/db/venuedesk-YYYY-MM-DD_HH-MM-SS.gz`
- **Uploads archives:** `./storage/backups/uploads/uploads-YYYY-MM-DD_HH-MM-SS.tar.gz`
- **Safe legacy flushing (`BACKUP_KEEP_COUNT`, default `4`):** Only **after** both the new DB dump and uploads archive succeed cleanly does the script flush older legacy files beyond the newest `4` archives — guaranteeing you always retain at least `4` healthy backups even after server downtime or holidays.

### Trigger an Immediate Manual Backup
```bash
docker compose exec backup /tmp/backup.sh --once
```

### Restore MongoDB from Backup
```bash
docker compose exec -T backup mongorestore --uri="$MONGODB_URI" --archive=/backups/db/venuedesk-YYYY-MM-DD_HH-MM-SS.gz --gzip --drop
```

### Restore Uploaded Documents from Backup
```bash
tar -xzf storage/backups/uploads/uploads-YYYY-MM-DD_HH-MM-SS.tar.gz -C storage/uploads
```

---

## 5. Data Retention Policy (`DATA_RETENTION_MONTHS=4`)

To retain only the latest **4 months** of booking history and uploaded files (while keeping users, departments, venues, and future bookings intact):

1. Set `DATA_RETENTION_MONTHS=4` in `.env`.
2. Preview what will be backed up and deleted without making changes:
   ```bash
   # Native (Windows / Linux without Docker)
   npm run maintenance:backup-cleanup -- --dry-run

   # Inside Docker
   docker compose exec app npm run maintenance:backup-cleanup -- --dry-run
   ```
3. Run live backup + 4-month retention cleanup:
   ```bash
   # Native (Windows / Linux)
   npm run maintenance:backup-cleanup

   # Inside Docker
   docker compose exec app npm run maintenance:backup-cleanup
   ```
   *(The script always completes both database and uploads backups before deleting expired bookings older than `DATA_RETENTION_MONTHS` and their attached/orphaned documents.)*
