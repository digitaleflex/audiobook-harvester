#!/bin/sh
# Development helper: start PostgreSQL (docker compose), apply migrations,
# then watch the API and the worker.
#
# Usage: sh scripts/dev.sh
set -eu

if [ ! -f .env ]; then
  cp .env.example .env
  echo "scripts/dev.sh: created .env from .env.example — adjust it if needed"
fi

docker compose up -d postgres
npm install
npm run migrate

npm run dev &
npm run dev:worker &
wait
