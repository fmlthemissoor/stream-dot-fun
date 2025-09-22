import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { ChatCard, ChatMessageData } from "../../components/widget-cards/ChatCard";
import { parseChatWidgetConfig } from "../../utils/parsers";

const MAX_RECONNECT_ATTEMPTS = 10;
const MAX_MESSAGES = 50;
const MESSAGE_BATCH_INTERVAL_MS = 250;

const audioQueue = new (class AudioQueue {
  private queue: { audioData: string; timestamp: string }[] = [];
  private isPlaying = false;

  add(audioData: string, timestamp: string) {
    this.queue.push({ audioData, timestamp });
    // Sort by timestamp (oldest first) every time a new item is added.
    this.queue.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    this.process();
  }

  private process() {
    if (this.isPlaying || this.queue.length === 0) {
      return;
    }
    this.isPlaying = true;
    const item = this.queue.shift();
    if (item) {
      this.playAudio(item.audioData).finally(() => {
        this.isPlaying = false;
        this.process();
      });
    } else {
      this.isPlaying = false;
    }
  }

  private playAudio(base64AudioData: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const byteCharacters = atob(base64AudioData);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: "audio/mpeg" });

        const audio = new Audio(URL.createObjectURL(blob));
        audio.onended = () => resolve();
        audio.onerror = (e) => {
          logError("Error playing audio:", e);
          reject(e);
        };
        audio.play().catch((error) => {
          logError("Error playing audio:", error);
          reject(error);
        });
      } catch (error) {
        logError("Error processing audio data:", error);
        reject(error);
      }
    });
  }
})();

const getTimestamp = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const time = now.toTimeString().split(" ")[0]; // HH:MM:SS
  const ms = String(now.getMilliseconds()).padStart(3, "0");
  return `${year}-${month}-${day} ${time}.${ms}`;
};

const log = (message: string, ...args: any[]) => {
  console.log(`[${getTimestamp()}] ${message}`, ...args);
};
const logError = (message: string, ...args: any[]) => {
  console.error(`[${getTimestamp()}] ${message}`, ...args);
};

const isMessageBlacklisted = (message: { message: string; replyPreview?: string }, blacklist: string[]): boolean => {
  if (blacklist.length === 0) return false;
  let messageTextCleaned = message.message;
  if (message.replyPreview) {
    const mentionMatch = messageTextCleaned.match(/^@\S+\s/);
    if (mentionMatch) {
      messageTextCleaned = messageTextCleaned.substring(mentionMatch[0].length);
    }
  }
  const lowerCaseMessage = messageTextCleaned.toLowerCase();
  for (const word of blacklist) {
    const escapedWord = word.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    const regex = new RegExp(`\\b${escapedWord}\\b`);
    if (regex.test(lowerCaseMessage)) return true;
  }
  return false;
};

export const ChatWidget = () => {
  const [searchParams] = useSearchParams();
  const ws = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);

  const { error, config } = useMemo(() => parseChatWidgetConfig(searchParams), [searchParams]);

  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [hasReceivedInitialMessages, setHasReceivedInitialMessages] = useState(false);

  // Track IDs to avoid accidental duplicates on flaky networks/reconnects.
  const messageIdSet = useRef<Set<string>>(new Set());
  const messageBuffer = useRef<ChatMessageData[]>([]);
  const batchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!config || error) return;

    const connect = () => {
      if (ws.current && ws.current.readyState < WebSocket.CLOSING) return;

      log("Connecting to relay server", config.relayUrl, config.token);
      ws.current = new WebSocket(`${config.relayUrl}/chat/${config.token}`);
      setHasReceivedInitialMessages(false);

      ws.current.onopen = () => {
        log("Connected to relay server");
        setIsConnected(true);
        reconnectAttempts.current = 0;
      };

      ws.current.onmessage = (event) => {
        setHasReceivedInitialMessages(true);
        try {
          const payload = JSON.parse(event.data);
          log("Received message, type:", payload.type);

          // Just applies the blacklist.
          const applyBlacklist = (msgs: any[]): ChatMessageData[] =>
            msgs.filter((msg) => !isMessageBlacklisted(msg, config.blacklist));

          // Queues TTS audio for a list of messages.
          const queueTtsAudio = (msgs: ChatMessageData[]) => {
            for (const msg of msgs) {
              if (msg.audio && config.ttsEnabled) {
                const balance = msg.author_token_balance || 0;
                if (balance >= config.minTokenAmount) {
                  audioQueue.add(msg.audio, msg.timestamp);
                }
              }
            }
          };

          if (payload.type === "initialMessages") {
            const initial = applyBlacklist(payload.data || []);
            setMessages(initial.slice(-MAX_MESSAGES));
            messageIdSet.current = new Set(initial.slice(-MAX_MESSAGES).map((m) => m.id));
          } else if (payload.type === "newMessages") {
            const newMessages = applyBlacklist(payload.data || []);
            const uniqueNewMessages = newMessages.filter((msg) => !messageIdSet.current.has(msg.id));

            if (uniqueNewMessages.length > 0) {
              // TTS is time-sensitive and should be queued immediately, not buffered.
              queueTtsAudio(uniqueNewMessages);

              // Add new messages to a buffer instead of setting state directly.
              messageBuffer.current.push(...uniqueNewMessages);

              // If a timeout isn't already set, set one to process the buffer.
              if (!batchTimeout.current) {
                batchTimeout.current = setTimeout(() => {
                  console.log("Processing message buffer at ", new Date().toISOString());
                  const buffered = messageBuffer.current;
                  messageBuffer.current = [];
                  batchTimeout.current = null;

                  buffered.forEach((msg) => messageIdSet.current.add(msg.id));

                  setMessages((prev) =>
                    [...prev, ...buffered]
                      .sort((a, b) => {
                        const tsA = new Date(a.timestamp).getTime();
                        const tsB = new Date(b.timestamp).getTime();
                        if (tsA !== tsB) return tsA - tsB;
                        return a.id.localeCompare(b.id);
                      })
                      .slice(-MAX_MESSAGES),
                  );
                }, MESSAGE_BATCH_INTERVAL_MS);
              }
            }
          } else if (payload.type === "deleteMessages") {
            const idsToDelete: string[] = payload.data || [];
            if (idsToDelete.length > 0) {
              const idSetToDelete = new Set(idsToDelete);
              idSetToDelete.forEach((id) => messageIdSet.current.delete(id));
              setMessages((prev) => prev.filter((m) => !idSetToDelete.has(m.id)));
            }
          }
        } catch (err) {
          logError("Failed to parse message:", err);
        }
      };

      ws.current.onerror = (err) => {
        logError("WS error:", err);
        ws.current?.close();
      };

      ws.current.onclose = (event) => {
        log(`WS closed. Code: ${event.code}, Reason: ${event.reason}`);
        setIsConnected(false);

        if (!ws.current) return;

        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current++;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          log(`Reconnecting attempt #${reconnectAttempts.current} in ${delay}ms...`);
          setTimeout(connect, delay);
        } else {
          logError("Max reconnect attempts reached.");
        }
      };
    };

    if (document.readyState === "complete") {
      connect();
    } else {
      window.addEventListener("load", connect, { once: true });
    }
    return () => {
      window.removeEventListener("load", connect);

      if (ws.current) {
        ws.current.onclose = null;
        ws.current.close();
        ws.current = null;
      }
      if (batchTimeout.current) {
        clearTimeout(batchTimeout.current);
      }
    };
  }, [config, error]);

  if (error || !config) {
    return (
      <IFramePortal styles="">
        <div id="widgetErrorMessage" style={{ display: "block" }}>
          Something is wrong, check your widget link.
          <br />
          Check documentation at https://streamdotfun.gitbook.io/streamdotfun
        </div>
      </IFramePortal>
    );
  }

  return (
    <ChatCard
      messages={messages}
      setMessages={setMessages}
      config={config}
      isConnected={isConnected}
      hasReceivedInitialMessages={hasReceivedInitialMessages}
    />
  );
};
