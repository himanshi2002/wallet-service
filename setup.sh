#!/bin/bash
# Setup database and seed data. Requires: PostgreSQL running, DATABASE_URL set or default.
set -e
export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/wallet_db}"
echo "Using DATABASE_URL=$DATABASE_URL"
npm run db:migrate
npm run db:seed
echo "Setup complete. Start app with: npm run dev"
