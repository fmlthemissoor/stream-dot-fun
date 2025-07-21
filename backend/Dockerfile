FROM python:3.10-slim

# Set the working directory inside the container
WORKDIR /app

# Install dependencies
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code into the container
COPY . /app/

# Make the entrypoint script executable
RUN chmod +x /app/entrypoint.sh

LABEL org.opencontainers.image.source=https://github.com/streamdotfun/stream-dot-fun

# Make development environment configurable
ARG ENVIRONMENT=prod
ENV ENVIRONMENT=${ENVIRONMENT}

# Make number of workers configurable
ARG WORKERS=1
ENV WORKERS=${WORKERS}

ENTRYPOINT ["/app/entrypoint.sh"]
