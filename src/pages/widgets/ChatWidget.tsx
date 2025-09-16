import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IFramePortal } from "../../components/iframe/IFramePortal";
import { ChatCard, ChatMessageData } from "../../components/widget-cards/ChatCard";
import { parseChatWidgetConfig } from "../../utils/parsers";

const MAX_RECONNECT_ATTEMPTS = 10;
const usernameColors = [
  "username-color-0",
  "username-color-1",
  "username-color-2",
  "username-color-3",
  "username-color-4",
  "username-color-5",
  "username-color-6",
  "username-color-7",
];

const audioQueue = new (class AudioQueue {
  private queue: string[] = [];
  private isPlaying = false;

  add(audioData: string) {
    this.queue.push(audioData);
    this.process();
  }

  private process() {
    if (this.isPlaying || this.queue.length === 0) {
      return;
    }
    this.isPlaying = true;
    const audioData = this.queue.shift();
    if (audioData) {
      this.playAudio(audioData).finally(() => {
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
  const userColorMap = useRef<Record<string, string>>({});
  const nextColorIndex = useRef(0);

  const { error, config } = useMemo(() => parseChatWidgetConfig(searchParams), [searchParams]);

  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [hasReceivedInitialMessages, setHasReceivedInitialMessages] = useState(false);

  // Track IDs to avoid accidental duplicates on flaky networks/reconnects.
  const messageIdSet = useRef<Set<string>>(new Set());

  const getColorForUser = (username: string) => {
    if (!userColorMap.current[username]) {
      userColorMap.current[username] = usernameColors[nextColorIndex.current % usernameColors.length];
      nextColorIndex.current++;
    }
    return userColorMap.current[username];
  };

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

          // Make sure each message has a username color + apply blacklist
          const processMessages = (msgs: any[]): ChatMessageData[] =>
            msgs
              .filter((msg) => !isMessageBlacklisted(msg, config.blacklist))
              .map((msg) => {
                if (msg.audio && config.ttsEnabled) {
                  const balance = msg.author_token_balance || 0;
                  if (balance >= config.minTokenAmount) {
                    audioQueue.add(msg.audio);
                  }
                }
                return { ...msg, colorClass: getColorForUser(msg.username) };
              });

          if (payload.type === "initialMessages") {
            const initial = processMessages(payload.data || []);
            // Reset color map only if you want fresh colors per session; keep as-is otherwise
            // userColorMap.current = {}; nextColorIndex.current = 0;  // optional
            setMessages(initial);
            // Rebuild the ID set
            messageIdSet.current = new Set(initial.map((m) => m.id));
          } else if (payload.type === "newMessage") {
            const incoming = processMessages([payload.data]).filter(Boolean);
            if (incoming.length > 0) {
              const msg = incoming[0];
              if (!messageIdSet.current.has(msg.id)) {
                messageIdSet.current.add(msg.id);
                setMessages((prev) =>
                  [...prev, msg].sort((a, b) => {
                    const tsA = new Date(a.timestamp).getTime();
                    const tsB = new Date(b.timestamp).getTime();
                    if (tsA !== tsB) return tsA - tsB;
                    return a.id.localeCompare(b.id);
                  }),
                );
              }
            }
          } else if (payload.type === "messageDeleted") {
            const mid: string | undefined = payload.data?.messageId;
            if (mid) {
              messageIdSet.current.delete(mid);
              setMessages((prev) => prev.filter((m) => m.id !== mid));
            }
          } else if (payload.type === "chatWiped") {
            // Server sends a full refreshed window after a user wipe
            userColorMap.current = {};
            nextColorIndex.current = 0;
            const refreshed = processMessages(payload.data || []);
            setMessages(refreshed);
            messageIdSet.current = new Set(refreshed.map((m) => m.id));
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
