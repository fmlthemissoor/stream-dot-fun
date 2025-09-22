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
  audio?: string;
  author_token_balance?: number;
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

// ChatCard.tsx — add near the top (after imports)

const PINATA_ORIGIN = "https://pump.mypinata.cloud";

const resolveIpfsAvatarUrl = (url?: string, size: "large" | "small" = "large"): string | undefined => {
  if (!url) return undefined;

  // Pick a sensible width; match your UI sizes.
  const width = size === "large" ? 96 : 40;
  const dpr = Math.min(Math.max(Math.round(window.devicePixelRatio || 1), 1), 3);

  const addParams = (base: string) => `${base}?img-width=${width}&img-dpr=${dpr}&img-onerror=redirect`;

  // ipfs://CID[/path]
  if (url.startsWith("ipfs://")) {
    const rest = url.slice("ipfs://".length).replace(/^ipfs\//, "");
    return addParams(`${PINATA_ORIGIN}/ipfs/${rest}`);
  }

  // .../ipfs/CID[/path][?...]
  const idx = url.indexOf("/ipfs/");
  if (idx !== -1) {
    const after = url.slice(idx + "/ipfs/".length);
    const cidPath = after.split("?")[0];
    return addParams(`${PINATA_ORIGIN}/ipfs/${cidPath}`);
  }

  // Already pinata? ensure params exist/override width/dpr
  if (url.startsWith(PINATA_ORIGIN)) {
    return addParams(url.split("?")[0]);
  }

  // Non-IPFS http(s) image—leave as-is
  return url;
};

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
  const [src, setSrc] = useState<string | undefined>(() => resolveIpfsAvatarUrl(profile_image, size));
  const [hasError, setHasError] = useState(!profile_image);

  useEffect(() => {
    setHasError(!profile_image);
    setSrc(resolveIpfsAvatarUrl(profile_image, size));
  }, [profile_image, size]);

  if (hasError || !src) {
    return <FallbackAvatar username={username} size={size} />;
  }

  return (
    <img
      src={src}
      crossOrigin="anonymous"
      alt={username}
      className={`avatar ${size}`}
      onError={() => setHasError(true)}
    />
  );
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
