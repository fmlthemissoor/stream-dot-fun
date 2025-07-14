#!/bin/sh

set -e

if [ -z "$1" ]; then
    echo "Error: Migration message is required."
    echo "Usage: $0 \"Your migration message\""
    exit 1
fi

docker compose exec backend alembic revision --autogenerate -m "$1"
