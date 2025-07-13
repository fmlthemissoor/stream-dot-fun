#!/bin/sh

# Exit immediately if a command exits with a non-zero status.
set -e

# If the first argument is "alembic", run it and exit.
# This allows us to run database migrations.
if [ "$1" = "alembic" ]; then
    exec "$@"
fi

# If the environment is "dev", run with reloading.
# Otherwise, run with the specified number of workers for production.
if [ "$ENVIRONMENT" = "dev" ]; then
    echo "Running in development mode with auto-reload"
    exec fastapi run main.py --reload --host 0.0.0.0
else
    echo "Running in production mode"
    exec fastapi run main.py --workers ${WORKERS} --host 0.0.0.0
fi
