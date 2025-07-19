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
    if (regex.test(lowerCaseMessage)) {
      return true;
    }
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

      console.log("🔗 Chat Widget: Connecting to relay server", config.relayUrl, config.token);
      ws.current = new WebSocket(`${config.relayUrl}/chat/${config.token}`);
      setHasReceivedInitialMessages(false);

      ws.current.onopen = () => {
        console.log("⚡ Chat Widget: Connected to relay server");
        setIsConnected(true);
        reconnectAttempts.current = 0;
      };

      ws.current.onmessage = (event) => {
        setHasReceivedInitialMessages(true);
        try {
          const data = JSON.parse(event.data);
          const processMessages = (msgs: any[]): ChatMessageData[] =>
            msgs
              .filter((msg) => !isMessageBlacklisted(msg, config.blacklist))
              .map((msg) => ({ ...msg, colorClass: getColorForUser(msg.username) }));

          if (data.type === "initialMessages") {
            const newMessages = processMessages(data.data);
            setMessages(newMessages);
          } else if (data.type === "newMessage") {
            const newMessages = processMessages([data.data]);
            if (newMessages.length > 0) {
              setMessages((prev) => [...prev, ...newMessages]);
            }
          } else if (data.type === "messageDeleted") {
            setMessages((prev) => prev.filter((m) => m.timestamp !== data.data.messageId));
          } else if (data.type === "chatWiped") {
            userColorMap.current = {};
            nextColorIndex.current = 0;
            const newMessages = processMessages(data.data);
            setMessages(newMessages);
          }
        } catch (err) {
          console.error("Chat Widget: Failed to parse message:", err);
        }
      };

      ws.current.onerror = (err) => {
        console.error("❌ Chat Widget: WS error:", err);
        ws.current?.close();
      };

      ws.current.onclose = () => {
        console.log("🚪 Chat Widget: WS closed");
        setIsConnected(false);

        if (!ws.current) {
          return;
        }

        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current++;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          setTimeout(connect, delay);
        } else {
          console.error("Chat Widget: Max reconnect attempts reached.");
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
          Something is wrong with your widget setup. Please check the token parameter.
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
