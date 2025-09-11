import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IFramePortal } from "../iframe/IFramePortal";
import chatWidgetStyles from "./chat-widget.css?raw";

export interface ChatMessageData {
  id: string;
  username: string;
  message: string;
  profile_image?: string;
  replyPreview?: string;
  timestamp: string;
  colorClass: string;
}

interface ChatCardProps {
  messages: ChatMessageData[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessageData[]>>;
  config: {
    style: "classic" | "pump-fun";
    removeAvatars: boolean;
    width: string;
    height: string;
  };
  isConnected: boolean;
  hasReceivedInitialMessages: boolean;
}

const MessageWithMentions = ({ text }: { text: string }) => {
  const mentionRegex = /^@(\w+)/;
  const match = text.match(mentionRegex);

  if (match) {
    const mentionUsername = match[1].length > 10 ? `${match[1].substring(0, 6)}...` : match[1];
    const restOfMessage = text.substring(match[0].length);
    return (
      <>
        <span className="mention">@{mentionUsername}</span>
        {restOfMessage}
      </>
    );
  }
  return <>{text}</>;
};

const FallbackAvatar = ({ username, size }: { username: string; size: "large" | "small" }) => {
  const initial = (username || "U").charAt(0).toUpperCase();
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  const color = `hsl(${hue}, 50%, 50%)`;
  return (
    <div className={`fallback-avatar ${size}`} style={{ backgroundColor: color }}>
      <div>{initial}</div>
    </div>
  );
};

const Avatar = ({
  profile_image,
  username,
  size,
}: {
  profile_image?: string;
  username: string;
  size: "large" | "small";
}) => {
  const [hasError, setHasError] = useState(!profile_image);

  useEffect(() => {
    setHasError(!profile_image);
  }, [profile_image]);

  if (hasError) {
    return <FallbackAvatar username={username} size={size} />;
  }

  return <img src={profile_image} alt={username} className={`avatar ${size}`} onError={() => setHasError(true)} />;
};

const ChatMessage = ({
  msg,
  style,
  removeAvatars,
}: {
  msg: ChatMessageData;
  style: "classic" | "pump-fun";
  removeAvatars: boolean;
}) => {
  const displayUsername = msg.username.length >= 43 ? msg.username.substring(0, 6) : msg.username;

  return (
    <div className={`chat-message ${style}`} data-timestamp={msg.timestamp}>
      {!removeAvatars && (
        <Avatar
          profile_image={msg.profile_image}
          username={msg.username}
          size={style === "classic" ? "small" : "large"}
        />
      )}
      <div className="message-content">
        {msg.replyPreview && style !== "classic" && <div className="reply-preview">{msg.replyPreview}</div>}
        <div className="message-header">
          <span className={`username ${msg.colorClass}`}>{displayUsername}</span>
          {style === "classic" && <span className="message-separator">:</span>}
        </div>
        <div className="message-text">
          <MessageWithMentions text={msg.message} />
        </div>
      </div>
    </div>
  );
};

export const ChatCard = ({ messages, setMessages, config, isConnected, hasReceivedInitialMessages }: ChatCardProps) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const iframeBaseStyles = `
    html, body {
      margin: 0;
      overflow: hidden;
      background: transparent;
      font-family: sans-serif;
      position: relative;
    }
  `;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container) {
      // Trim messages that overflow the container
      if (container.scrollHeight > container.clientHeight) {
        setMessages((prev) => prev.slice(1));
      }
    }
  }, [messages, setMessages]);

  return (
    <IFramePortal styles={iframeBaseStyles} width={`${config.width}px`} height={`${config.height}px`}>
      <style>{chatWidgetStyles}</style>
      <div id="chat-container" ref={containerRef}>
        {messages.map((msg) => (
          <ChatMessage key={msg.timestamp} msg={msg} style={config.style} removeAvatars={config.removeAvatars} />
        ))}
      </div>
      {!hasReceivedInitialMessages && !isConnected && (
        <div id="connectingMessage" style={{ display: "block" }}>
          Connecting to chat...
        </div>
      )}
    </IFramePortal>
  );
};
