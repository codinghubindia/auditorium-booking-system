#!/bin/sh
set -eu

# ==============================================================================
# GAT VenueDesk — Periodic MongoDB & Local Uploads Backup Utility
# Features:
#   - Configurable interval (default: every 7 days / weekly)
#   - Safe count-based flushing of legacy backups AFTER new backup succeeds
#   - Supports `--once` for immediate manual / pre-upgrade backups
# ==============================================================================

BACKUP_ROOT="/backups"
DB_BACKUP_DIR="${BACKUP_ROOT}/db"
UPLOADS_BACKUP_DIR="${BACKUP_ROOT}/uploads"
UPLOADS_SOURCE="/uploads"

INTERVAL_DAYS="${BACKUP_INTERVAL_DAYS:-7}"
KEEP_COUNT="${BACKUP_KEEP_COUNT:-4}"
BACKUP_TIME="${BACKUP_TIME_IST:-02:00}"
RUN_ON_STARTUP="${BACKUP_ON_STARTUP:-true}"

if [ -z "${MONGODB_URI:-}" ]; then
  echo "[BACKUP_ERROR] MONGODB_URI environment variable is missing. Cannot run database backups."
  exit 1
fi

mkdir -p "${DB_BACKUP_DIR}" "${UPLOADS_BACKUP_DIR}"

get_latest_backup_epoch() {
  LATEST_FILE="$(ls -1t "${DB_BACKUP_DIR}"/venuedesk-*.gz 2>/dev/null | head -n 1 || true)"
  if [ -z "${LATEST_FILE}" ] || [ ! -f "${LATEST_FILE}" ]; then
    echo "0"
    return
  fi
  stat -c %Y "${LATEST_FILE}" 2>/dev/null || echo "0"
}

is_backup_due() {
  LATEST_EPOCH="$(get_latest_backup_epoch)"
  if [ "${LATEST_EPOCH}" -eq 0 ]; then
    return 0
  fi
  NOW_EPOCH="$(date +%s)"
  INTERVAL_SECS=$((INTERVAL_DAYS * 86400))
  # Allow a small 5-minute tolerance before the scheduled window so daily 02:00 ticks don't drift an extra day
  ELAPSED=$((NOW_EPOCH - LATEST_EPOCH + 300))
  [ "${ELAPSED}" -ge "${INTERVAL_SECS}" ]
}

prune_legacy_backups() {
  TARGET_DIR="$1"
  FILE_GLOB="$2"

  # Sort newest-first; keep newest KEEP_COUNT files and flush older legacy archives
  ls -1t "${TARGET_DIR}"/${FILE_GLOB} 2>/dev/null | awk -v keep="${KEEP_COUNT}" 'NR > keep' | while IFS= read -r OLD_FILE; do
    if [ -n "${OLD_FILE}" ] && [ -f "${OLD_FILE}" ]; then
      rm -f "${OLD_FILE}"
      echo "[BACKUP] Flushed legacy archive: ${OLD_FILE}"
    fi
  done
}

run_backup() {
  STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
  DB_OUT="${DB_BACKUP_DIR}/venuedesk-${STAMP}.gz"
  DB_TMP="${DB_OUT}.tmp"
  UPLOADS_OUT="${UPLOADS_BACKUP_DIR}/uploads-${STAMP}.tar.gz"
  UPLOADS_TMP="${UPLOADS_OUT}.tmp"

  echo "[BACKUP] Starting backup cycle at ${STAMP} (${TZ:-IST})..."

  # 1. MongoDB compressed archive dump
  if mongodump --uri="${MONGODB_URI}" --archive="${DB_TMP}" --gzip; then
    mv "${DB_TMP}" "${DB_OUT}"
    echo "[BACKUP] MongoDB dump saved: ${DB_OUT}"
  else
    rm -f "${DB_TMP}"
    echo "[BACKUP_ERROR] mongodump failed; preserving all existing legacy backups."
    return 1
  fi

  # 2. Local uploaded documents archive
  if [ -d "${UPLOADS_SOURCE}" ]; then
    if tar -czf "${UPLOADS_TMP}" -C "${UPLOADS_SOURCE}" .; then
      mv "${UPLOADS_TMP}" "${UPLOADS_OUT}"
      echo "[BACKUP] Uploads archive saved: ${UPLOADS_OUT}"
    else
      rm -f "${UPLOADS_TMP}"
      echo "[BACKUP_ERROR] Uploads tar archive failed; skipping legacy backup flush."
      return 1
    fi
  else
    echo "[BACKUP_WARN] Uploads source directory ${UPLOADS_SOURCE} not found; skipped uploads archive."
  fi

  # 3. Flush legacy archives only AFTER both dumps completed cleanly
  prune_legacy_backups "${DB_BACKUP_DIR}" "venuedesk-*.gz"
  prune_legacy_backups "${UPLOADS_BACKUP_DIR}" "uploads-*.tar.gz"

  echo "[BACKUP] Cycle completed (Interval: every ${INTERVAL_DAYS} day(s), Retained newest: ${KEEP_COUNT})."
}

seconds_until_next_window() {
  TARGET_HOUR="$(echo "${BACKUP_TIME}" | cut -d: -f1)"
  TARGET_MIN="$(echo "${BACKUP_TIME}" | cut -d: -f2)"

  NOW_EPOCH="$(date +%s)"
  TODAY_DATE="$(date +%Y-%m-%d)"
  TARGET_EPOCH="$(date -d "${TODAY_DATE} ${TARGET_HOUR}:${TARGET_MIN}:00" +%s 2>/dev/null || echo 0)"

  if [ "${TARGET_EPOCH}" -le "${NOW_EPOCH}" ]; then
    TOMORROW_DATE="$(date -d "tomorrow" +%Y-%m-%d 2>/dev/null || date -d "@$((NOW_EPOCH + 86400))" +%Y-%m-%d)"
    TARGET_EPOCH="$(date -d "${TOMORROW_DATE} ${TARGET_HOUR}:${TARGET_MIN}:00" +%s)"
  fi

  DIFF=$((TARGET_EPOCH - NOW_EPOCH))
  if [ "${DIFF}" -lt 60 ]; then
    DIFF=60
  fi
  echo "${DIFF}"
}

if [ "${1:-}" = "--once" ]; then
  run_backup
  exit 0
fi

if [ "${RUN_ON_STARTUP}" = "true" ]; then
  if is_backup_due; then
    run_backup || echo "[BACKUP_WARN] Initial startup backup failed; scheduler will retry on next window."
  else
    echo "[BACKUP] Recent backup exists within ${INTERVAL_DAYS}-day interval. Skipping startup backup."
  fi
fi

while true; do
  SLEEP_SECS="$(seconds_until_next_window)"
  echo "[BACKUP] Next check in ${SLEEP_SECS}s at ${BACKUP_TIME} ${TZ:-IST} (Interval: ${INTERVAL_DAYS}d, Keep: ${KEEP_COUNT})."
  sleep "${SLEEP_SECS}"

  if is_backup_due; then
    run_backup || echo "[BACKUP_WARN] Scheduled backup failed; will retry on next check window."
  else
    echo "[BACKUP] Not due yet (Interval: every ${INTERVAL_DAYS} day(s)). Legacy backups untouched."
  fi
done
