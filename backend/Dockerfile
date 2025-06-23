ARG PLATFORM=linux/arm64

FROM --platform=${PLATFORM} python:3.10-slim

# Set the working directory inside the container
WORKDIR /app

# Copy the requirements file into the container
COPY requirements.txt /app/

# Install dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code into the container
COPY . /app/

LABEL org.opencontainers.image.source=https://github.com/streamdotfun/stream-dot-fun

# Make development environment configurable
ARG ENVIRONMENT=prod
ENV ENVIRONMENT=${ENVIRONMENT}

# Make number of workers configurable
ARG WORKERS=1
ENV WORKERS=${WORKERS}

CMD alembic upgrade head &&
    if [ "$ENVIRONMENT" = "dev" ]; then
        fastapi run main.py --reload
    else
        fastapi run main.py --workers ${WORKERS}
    fi
