# Concurrent, Order-Preserving Processor for Chat Messages

This document outlines a robust processing pattern to handle real-time chat messages that may require slow, asynchronous operations (like API calls for permissions or TTS generation) while preserving the original message order.

## Core Idea

The goal is to achieve high throughput and a good user experience by decoupling the initial message ingestion from the slower processing, and then reassembling the results in the correct order before sending them to the frontend.

This is achieved with a three-stage pipeline:
1.  **Ingestion Queue:** Immediately queues incoming messages.
2.  **Worker Pool:** Processes messages concurrently, limited by a semaphore.
3.  **Dispatcher:** Reassembles processed messages into their original order and sends them to clients.

---

## Step-by-Step Data Flow

Here's how a message travels through this system:

### 1. Message Arrival (`_on_new_message`)

-   A message arrives from the upstream WebSocket.
-   It's assigned a unique, sequential **order ID** (e.g., an incrementing integer).
-   A "job" object is created, containing the message and its order ID.
-   This job is immediately placed into a central `asyncio.Queue` called `processing_queue`.
-   The handler's work is done at this point, ensuring it remains fast and non-blocking.

### 2. Concurrent Processing (The Worker Pool)

-   A fixed number of background "worker" tasks run concurrently (e.g., 5).
-   Each worker continuously attempts to pull a job from the `processing_queue`.
-   To control concurrency, each worker must first acquire a permit from an `asyncio.Semaphore(5)`. If all permits are in use, the worker waits asynchronously until one is released.
-   Once a worker has a job and a permit, it performs the slow, `async` operations:
    -   Checks user permissions via an `await` API call.
    -   Generates TTS audio via another `await` call.
    -   Attaches the results (e.g., audio data) to the original message object.
-   The processed message is **not** sent to the frontend yet. Instead, the worker places the completed job into a shared dictionary or buffer (`results_buffer`), using the job's **order ID** as the key.
-   Finally, the worker releases its semaphore permit, allowing another waiting worker to begin.

### 3. Order-Preserving Dispatch (The Dispatcher)

-   A single, dedicated background task (the "Dispatcher") runs in a continuous loop.
-   It maintains a counter for the next expected order ID to be dispatched, e.g., `next_id_to_dispatch`, initialized to `0`.
-   In its loop, it performs a simple check: "Does the message with `order ID == next_id_to_dispatch` exist in the `results_buffer`?"
    -   **If YES:** The next message in the sequence is ready. The Dispatcher retrieves it, sends the complete message (with audio) to the frontend via the `_publish` method, and increments its counter (`next_id_to_dispatch++`). It immediately loops again to check for the *next* sequential message, allowing it to dispatch a batch of already-completed messages quickly.
    -   **If NO:** The next required message has not finished processing yet (e.g., message #4 is still running, but #5 is already done). The Dispatcher simply waits asynchronously for a brief moment before checking again.

This architecture ensures that no matter how long individual messages take to process, they are always delivered to the end-user in the order they were received.