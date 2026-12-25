#!/usr/bin/env bash
# Run from a checkout with the four sibling repositories and installed dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?Set DATABASE_URL to an empty disposable PostgreSQL database}"
: "${REDIS_URL:?Set REDIS_URL to a disposable Redis instance}"
if [[ "${REINVY_TEST_ONLY:-}" != yes ]]; then
  echo 'Use dedicated test stores. Set REINVY_TEST_ONLY=yes to run integration tests.'
  exit 2
fi
export NODE_ENV=test PROVIDER=mock PORT=3101 RUN_INTEGRATION=1
export CORE_TEST_URL=http://127.0.0.1:3101 REINVY_CORE_URL=http://127.0.0.1:3101
export SERVICE_KEYS=api:local-gateway,telegram:local-telegram,discord:local-discord
export REINVY_SERVICE_KEY=local-gateway EVENT_WEBHOOK="" MONTHLY_TOKEN_LIMIT=0
./node_modules/.bin/prisma generate
./node_modules/.bin/prisma migrate deploy
node bin/www &
pid=$!
trap 'kill -TERM "$pid" 2>/dev/null || true' EXIT
curl --silent --show-error --fail --retry 10 --retry-delay 1 --retry-connrefused "$CORE_TEST_URL/api/v1/health"
kill -0 "$pid"
for repo in core sdk gateway discord telegram; do
  (cd "../reinvy-$repo" && npm test)
done
