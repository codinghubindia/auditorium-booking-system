#!/bin/sh
set -e

# Ensure upload directories exist and are writable by the non-root node user
mkdir -p /app/server/uploads/documents
chown -R node:node /app/server/uploads

exec su-exec node "$@"
