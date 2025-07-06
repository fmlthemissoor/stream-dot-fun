import { useEffect, useLayoutEffect, useRef, useState } from "react";

type MockMessage = {
  id: number;
  username: string;
  message: string;
  profile_image: string;
  timestamp: string;
  replyPreview?: string;
  animate?: boolean;
  isAnimatingOut?: boolean;
};

const mockMessages: MockMessage[] = [
  {
    id: 1,
    username: "WhaleWatcher",
    message: "Big buy just came in! 🐳",
    profile_image: "https://i.pravatar.cc/150?u=WhaleWatcher",
    timestamp: new Date(Date.now() - 160000).toISOString(),
  },
  {
    id: 2,
    username: "NoobTrader",
    message: "Is this a good time to buy?",
    profile_image: "https://i.pravatar.cc/150?u=NoobTrader",
    timestamp: new Date(Date.now() - 150000).toISOString(),
  },
  {
    id: 3,
    username: "degen_neko",
    message: "@NoobTrader nfa, but I just bought more :3",
    replyPreview: "NoobTrader: Is this a good time to buy?",
    profile_image: "",
    timestamp: new Date(Date.now() - 140000).toISOString(),
  },
  {
    id: 4,
    username: "ChartWizard",
    message: "The chart is forming a classic bull flag pattern. Textbook.",
    profile_image: "https://i.pravatar.cc/150?u=ChartWizard",
    timestamp: new Date(Date.now() - 130000).toISOString(),
  },
  {
    id: 5,
    username: "FUDster",
    message: "This is a scam, get out while you can!",
    profile_image: "",
    timestamp: new Date(Date.now() - 120000).toISOString(),
  },
  {
    id: 6,
    username: "SolanaQueen",
    message: "@FUDster Ignore the FUD. Team is solid.",
    replyPreview: "FUDster: This is a scam, get out while...",
    profile_image: "https://i.pravatar.cc/150?u=SolanaQueen",
    timestamp: new Date(Date.now() - 110000).toISOString(),
  },
  {
    id: 7,
    username: "MemeLord",
    message: "The memes for this are top tier.",
    profile_image: "https://i.pravatar.cc/150?u=MemeLord",
    timestamp: new Date(Date.now() - 100000).toISOString(),
  },
  {
    id: 8,
    username: "GigaBrain",
    message:
      "The tokenomics are actually genius if you take a closer look. The deflationary mechanism is well-designed.",
    profile_image: "https://i.pravatar.cc/150?u=GigaBrain",
    timestamp: new Date(Date.now() - 90000).toISOString(),
  },
  {
    id: 9,
    username: "PaperHands",
    message: "I sold, can't take the stress.",
    profile_image: "https://i.pravatar.cc/150?u=PaperHands",
    timestamp: new Date(Date.now() - 80000).toISOString(),
  },
  {
    id: 10,
    username: "DiamondHands",
    message: "@PaperHands You will regret this.",
    replyPreview: "PaperHands: I sold, can't take the stress.",
    profile_image: "https://i.pravatar.cc/150?u=DiamondHands",
    timestamp: new Date(Date.now() - 70000).toISOString(),
  },
  {
    id: 11,
    username: "degen_neko",
    message: "kawaiii >.<",
    profile_image: "",
    timestamp: new Date(Date.now() - 60000).toISOString(),
  },
  {
    id: 12,
    username: "9hAv86YoE2t2GkG7h5iJ3kL1mN0bV9cZ8xY7w6v5u4t3",
    message: "Just aped in, send it",
    profile_image: "https://i.pravatar.cc/150?u=9hAv86YoE",
    timestamp: new Date(Date.now() - 50000).toISOString(),
  },
  {
    id: 13,
    username: "MoonBoi",
    message: "We are so back!!!",
    profile_image: "https://i.pravatar.cc/150?u=MoonBoi",
    timestamp: new Date(Date.now() - 40000).toISOString(),
  },
  // --- Additional mock messages to double the data ---
  {
    id: 14,
    username: "SolanaQueen",
    message: "Solana season is here!",
    profile_image: "https://i.pravatar.cc/150?u=SolanaQueen",
    timestamp: new Date(Date.now() - 30000).toISOString(),
  },
  {
    id: 15,
    username: "BagHolder42",
    message: "Still holding from the top 😅",
    profile_image: "",
    timestamp: new Date(Date.now() - 20000).toISOString(),
  },
  {
    id: 16,
    username: "MemeLord",
    message: "Check out this new meme coin!",
    profile_image: "https://i.pravatar.cc/150?u=MemeLord",
    timestamp: new Date(Date.now() - 10000).toISOString(),
  },
  {
    id: 17,
    username: "CryptoChad",
    message: "@BagHolder42 You got this!",
    replyPreview: "BagHolder42: Still holding from the top 😅",
    profile_image: "",
    timestamp: new Date(Date.now()).toISOString(),
  },
  {
    id: 18,
    username: "AirdropHunter",
    message: "When airdrop ser?",
    profile_image: "https://i.pravatar.cc/150?u=AirdropHunter",
    timestamp: new Date(Date.now() + 10000).toISOString(),
  },
  {
    id: 19,
    username: "PepeLover",
    message: "Pepe to $1 soon!",
    profile_image: "https://i.pravatar.cc/150?u=PepeLover",
    timestamp: new Date(Date.now() + 20000).toISOString(),
  },
  {
    id: 20,
    username: "DiamondHands",
    message: "Paper hands get rekt.",
    profile_image: "https://i.pravatar.cc/150?u=DiamondHands",
    timestamp: new Date(Date.now() + 30000).toISOString(),
  },
  {
    id: 21,
    username: "CryptoChad",
    message: `\
This project is absolutely going to the moon! I have never been more certain of anything in my entire life. To the \
moon and beyond, folks!`,
    profile_image: "",
    timestamp: new Date(Date.now() + 40000).toISOString(),
  },
  {
    id: 22,
    username: "4q2Xp1aT9cR8eF6gH5jK4L3mN2bV1cZ9xY8w7v6u5t4s",
    message: "LFG!",
    profile_image: "https://i.pravatar.cc/150?u=4q2Xp1aT9",
    timestamp: new Date(Date.now() + 50000).toISOString(),
  },
  {
    id: 23,
    username: "DiamondHands",
    message: `\
Never selling. I have diamond hands and I will hold this token until it reaches at least a 1 billion market cap. We \
are so, so back.`,
    profile_image: "https://i.pravatar.cc/150?u=DiamondHands",
    timestamp: new Date(Date.now() + 60000).toISOString(),
  },
  {
    id: 24,
    username: "PepeLover",
    message: `\
@DiamondHands I agree! The community is strong and the chart looks incredibly bullish. This is a long-term hold for \
me.`,
    replyPreview: "DiamondHands: Never selling. I have diamond hands...",
    profile_image: "https://i.pravatar.cc/150?u=PepeLover",
    timestamp: new Date(Date.now() + 70000).toISOString(),
  },
  {
    id: 25,
    username: "MoonBoi",
    message: "@SolanaQueen Let's go!",
    replyPreview: "SolanaQueen: Solana season is here!",
    profile_image: "https://i.pravatar.cc/150?u=MoonBoi",
    timestamp: new Date(Date.now() + 80000).toISOString(),
    animate: true,
  },
];

const usernameColors = [
  "text-[#8dff9d]",
  "text-[#ffd700]",
  "text-[#ff69b4]",
  "text-[#87ceeb]",
  "text-[#ffa500]",
  "text-[#da70d6]",
  "text-[#98fb98]",
  "text-[#f0e68c]",
];

const MessageWithMentions = ({ text }: { text: string }) => {
  const mentionRegex = /^@(\w+)/;
  const match = text.match(mentionRegex);

  if (match) {
    const mentionUsername = match[1];
    const restOfMessage = text.substring(match[0].length);

    return (
      <>
        <span className="font-medium text-sky-400">@{mentionUsername}</span>
        {restOfMessage}
      </>
    );
  }

  return <>{text}</>;
};

const FallbackAvatar = ({ username, size = 6 }: { username: string; size?: number }) => {
  const initial = (username || "U").charAt(0).toUpperCase();
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  const color = `hsl(${hue}, 50%, 50%)`;

  return (
    <div
      className={`flex h-${size} w-${size} aspect-square shrink-0 items-center justify-center rounded-full
        text-${size === 6 ? "sm" : "xs"} font-bold [text-shadow:none]`}
      style={{ backgroundColor: color }}
    >
      <div className={`${size == 6 ? "-mt-0.375" : ""}`}>{initial}</div>
    </div>
  );
};

const Avatar = ({ profile_image, username, size = 6 }: { profile_image: string; username: string; size?: number }) => {
  const [hasError, setHasError] = useState(!profile_image);

  useEffect(() => {
    setHasError(!profile_image);
  }, [profile_image]);

  if (hasError) {
    return <FallbackAvatar username={username} size={size} />;
  }

  return (
    <img
      src={profile_image}
      alt={username}
      className={`h-${size} w-${size} shrink-0 rounded-full bg-[#444]`}
      onError={() => setHasError(true)}
    />
  );
};

const ChatMessage = ({
  msg,
  style,
  removeAvatars,
  animate,
  colorClass,
  isAnimatingOut,
}: {
  msg: MockMessage;
  style: "pump-fun" | "classic";
  removeAvatars: boolean;
  animate: boolean;
  colorClass: string;
  isAnimatingOut?: boolean;
}) => {
  const displayUsername = msg.username.length >= 43 ? msg.username.substring(0, 6) : msg.username;
  const animationClass = isAnimatingOut ? "animate-slideOut" : animate ? "animate-slideIn" : "";

  if (style === "classic") {
    return (
      <div
        className={`flex max-w-full items-center gap-2 bg-transparent px-2 py-1 font-bold
          [text-shadow:1px_1px_3px_rgb(0_0_0_/_80%)] ${animationClass}`}
      >
        {!removeAvatars && <Avatar profile_image={msg.profile_image} username={msg.username} size={4} />}
        <div className="min-w-0 leading-4">
          <span className={`${colorClass} whitespace-nowrap font-bold`}>{displayUsername}</span>
          {" : "}
          <span className="font-bold">
            <MessageWithMentions text={msg.message} />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mt-1.5 flex max-w-[90%] items-start gap-2 self-start break-words rounded-2xl bg-[#2d2d2d] p-3
        [hyphens:auto] ${animationClass}`}
    >
      {!removeAvatars && <Avatar profile_image={msg.profile_image} username={msg.username} />}
      <div className="min-w-0 flex-1">
        {msg.replyPreview && (
          <div
            className="mb-2.5 break-words rounded-lg border-l-2 border-[#b0b0b0] bg-white/10 p-1 px-2 text-sm italic
              text-[#aaa]"
          >
            {msg.replyPreview}
          </div>
        )}
        <div className="flex items-baseline gap-2">
          <span className={`${colorClass} text-sm font-bold`}>{displayUsername}</span>
        </div>
        <div className="mt-1.5 break-words leading-tight [hyphens:auto]">
          <MessageWithMentions text={msg.message} />
        </div>
      </div>
    </div>
  );
};

export const ChatPreview = ({
  style,
  removeAvatars,
  dimensions,
}: {
  style: "pump-fun" | "classic";
  removeAvatars: boolean;
  dimensions: { width: string; height: string };
}) => {
  const [messages, setMessages] = useState<MockMessage[]>(mockMessages.slice(0, -1));
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const chatWrapperRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const userColorMap = useRef<Record<string, string>>({});
  const nextColorIndex = useRef(0);
  const nextMessageId = useRef(mockMessages.length + 1);
  const animationTimeoutIds = useRef<NodeJS.Timeout[]>([]);

  const getColorForUser = (username: string) => {
    if (!userColorMap.current[username]) {
      userColorMap.current[username] = usernameColors[nextColorIndex.current % usernameColors.length];
      nextColorIndex.current++;
    }
    return userColorMap.current[username];
  };

  useEffect(() => {
    const updateScale = () => {
      if (previewContainerRef.current) {
        const computedStyle = getComputedStyle(previewContainerRef.current);
        const paddingX = parseFloat(computedStyle.paddingLeft) + parseFloat(computedStyle.paddingRight);
        const availableWidth = previewContainerRef.current.clientWidth - paddingX;
        const scaleValue = availableWidth / 1000;
        setScale(scaleValue);
      }
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  useLayoutEffect(() => {
    const container = chatContainerRef.current;
    if (!container) return;

    if (container.scrollHeight > container.clientHeight) {
      if (messages.length > 1) {
        setMessages((prev) => prev.slice(1));
      }
    }
  }, [messages, dimensions, style, removeAvatars, scale]);

  useLayoutEffect(() => {
    const container = chatContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    const runAnimationCycle = () => {
      const lastMessage = mockMessages[mockMessages.length - 1];
      const messageId = nextMessageId.current++;

      const t1 = setTimeout(() => {
        setMessages((prev) => [...prev, { ...lastMessage, id: messageId, animate: true }]);

        const t2 = setTimeout(() => {
          setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, isAnimatingOut: true } : m)));

          const t3 = setTimeout(() => {
            setMessages(mockMessages.slice(0, -1));
            runAnimationCycle(); // loop
          }, 300); // slide out animation duration

          animationTimeoutIds.current.push(t3);
        }, 60000); // time message is visible

        animationTimeoutIds.current.push(t2);
      }, 2000); // time between messages

      animationTimeoutIds.current.push(t1);
    };

    runAnimationCycle();

    const timeouts = animationTimeoutIds;
    return () => {
      timeouts.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    setMessages(mockMessages.slice(0, -1));
  }, [style, removeAvatars]);

  const width = Number(dimensions.width) || 600;
  const height = Number(dimensions.height) || 600;

  return (
    <>
      <style>
        {`
          @keyframes slideIn {
            from { opacity: 0; transform: translateX(-100%); }
            to { opacity: 1; transform: translateX(0); }
          }
          .animate-slideIn { animation: slideIn 0.3s ease-out; }

          @keyframes slideOut {
            from { opacity: 1; transform: translateX(0); }
            to { opacity: 0; transform: translateX(-100%); }
          }
          .animate-slideOut { animation: slideOut 0.3s ease-out forwards; }
        `}
      </style>
      <div
        ref={previewContainerRef}
        className="relative mx-auto w-full overflow-hidden rounded-lg border-2 border-custom-pink bg-white p-4"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <div
          ref={chatWrapperRef}
          style={{
            width: `${width}px`,
            height: `${height}px`,
            transform: `scale(${scale})`,
          }}
          className="origin-top-left overflow-hidden text-base"
        >
          <div
            id="chat-container"
            ref={chatContainerRef}
            className="box-border flex h-full w-full flex-col overflow-y-auto pr-2"
          >
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                msg={msg}
                style={style}
                removeAvatars={removeAvatars}
                animate={!!msg.animate}
                colorClass={getColorForUser(msg.username)}
                isAnimatingOut={msg.isAnimatingOut}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};
