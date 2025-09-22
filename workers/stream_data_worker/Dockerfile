FROM python:3.10-slim

WORKDIR /app

# Copy the entire backend and workers code to the container
# This allows the worker to import from the backend package
COPY ./backend /app/backend
COPY ./workers /app/workers

# Install dependencies for the stream_data_worker worker
COPY ./workers/stream_data_worker/requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

LABEL org.opencontainers.image.source=https://github.com/streamdotfun/stream-dot-fun

# Set the command to run the worker as a module
# The -m flag adds the current directory to the Python path, allowing absolute imports
CMD ["python", "-m", "workers.stream_data_worker.worker"]
