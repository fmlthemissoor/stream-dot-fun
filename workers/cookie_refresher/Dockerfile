FROM python:3.10-slim-bullseye

# Set the working directory inside the container
WORKDIR /app

# 1. System deps required by Playwright’s Chromium
RUN apt-get update && apt-get install -y wget libnss3 libatk-bridge2.0-0 \
    libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 \
    libasound2 libgtk-3-0 && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY requirements.txt /app/
RUN pip install playwright playwright-stealth
RUN playwright install --with-deps chromium
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code into the container
COPY . /app/

LABEL org.opencontainers.image.source=https://github.com/streamdotfun/stream-dot-fun

ENTRYPOINT ["python", "worker.py"]
