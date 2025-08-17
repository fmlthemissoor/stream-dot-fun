import { useEffect, useRef, useState, useMemo } from "react";

export type LastMessage = { user?: string; text?: string; ts?: number };

// Opens a lightweight chat relay connection per visible token key and exposes
// - lastMessages: last message per key
// - isLoading: whether we're awaiting initial history
// - hasAnyMessage: whether any message exists for that key (after init)
// Event handling mirrors ChatWidget types: initialMessages, newMessage, messageDeleted, chatWiped
export const useChatRelayPreview = (
  visibleKeys: string[], 
  persistentKeys: string[],
  relayBase = "wss://api.streamdotfun.com/v1",
  markPersistent?: (key: string) => void
) => {
  const [lastMessages, setLastMessages] = useState<Record<string, LastMessage>>({});
  const [isLoading, setIsLoading] = useState<Record<string, boolean>>({});
  const [hasAnyMessage, setHasAnyMessage] = useState<Record<string, boolean>>({});

  const wsMapRef = useRef<Record<string, WebSocket>>({});
  const firstSeenRef = useRef<Record<string, boolean>>({});
  const timeoutRef = useRef<Record<string, number>>({});
  const hasLoadedOnceRef = useRef<Record<string, boolean>>({});
  const persistentKeysRef = useRef<Set<string>>(new Set());

  // Combine visible and persistent keys for the complete set
  const allKeys = useMemo(() => {
    const combined = new Set([...visibleKeys, ...persistentKeys]);
    return Array.from(combined);
  }, [visibleKeys, persistentKeys]);

  useEffect(() => {
    const desired = new Set(visibleKeys.filter(Boolean)); // Only visible keys get WebSocket connections
    const current = new Set(Object.keys(wsMapRef.current));

    // Close stale connections (keys no longer visible)
    for (const key of current) {
      if (!desired.has(key)) {
        try {
          wsMapRef.current[key]?.close();
        } catch {}
        delete wsMapRef.current[key];
        setIsLoading((prev) => ({ ...prev, [key]: false }));
        if (timeoutRef.current[key]) {
          clearTimeout(timeoutRef.current[key]);
          delete timeoutRef.current[key];
        }
        delete firstSeenRef.current[key];
        // Don't delete hasLoadedOnceRef - keep this for cached messages
      }
    }

    // Open missing connections for currently visible keys
    for (const key of desired) {
      if (wsMapRef.current[key]) continue; // Already connected
      
      try {
        // If this is a persistent key (previously loaded), show cached message immediately
        if (hasLoadedOnceRef.current[key]) {
          // Don't show loading state for previously loaded chats
          setIsLoading((prev) => ({ ...prev, [key]: false }));
        } else {
          // Only set loading to true if this is the first time loading this chat
          setIsLoading((prev) => ({ ...prev, [key]: true }));
        }

        firstSeenRef.current[key] = false;
        const ws = new WebSocket(`${relayBase}/chat/${key}`);

        // Fallback timeout: if nothing arrives, stop loading and mark empty
        if (timeoutRef.current[key]) clearTimeout(timeoutRef.current[key]);
        timeoutRef.current[key] = window.setTimeout(() => {
          if (!firstSeenRef.current[key]) {
            setIsLoading((prev) => ({ ...prev, [key]: false }));
            setHasAnyMessage((prev) => ({ ...prev, [key]: false }));
            hasLoadedOnceRef.current[key] = true;
            persistentKeysRef.current.add(key);
            // Mark this key as persistent so it stays in persistentKeys
            markPersistent?.(key);
          }
        }, 3000);

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            const setFromMessages = (msgs: any[]) => {
              if (!Array.isArray(msgs)) return;
              setIsLoading((prev) => ({ ...prev, [key]: false }));
              firstSeenRef.current[key] = true;
              hasLoadedOnceRef.current[key] = true;
              persistentKeysRef.current.add(key);
              // Mark this key as persistent so it stays in persistentKeys
              markPersistent?.(key);
              if (timeoutRef.current[key]) {
                clearTimeout(timeoutRef.current[key]);
                delete timeoutRef.current[key];
              }
              if (msgs.length === 0) {
                setHasAnyMessage((prev) => ({ ...prev, [key]: false }));
                return;
              }
              const m = msgs[msgs.length - 1];
              const text = m?.text ?? m?.message ?? m?.content ?? "";
              const user = m?.username ?? m?.user ?? m?.name ?? "";
              const ts = m?.timestamp ?? m?.ts ?? Date.now();
              setHasAnyMessage((prev) => ({ ...prev, [key]: true }));
              setLastMessages((prev) => ({ ...prev, [key]: { user, text, ts } }));
            };

            if (data?.type === "initialMessages") setFromMessages(data.data);
            else if (data?.type === "newMessage") setFromMessages([data.data]);
            else if (data?.type === "messageDeleted") {
              const msgId = data?.data?.messageId;
              if (msgId && lastMessages[key]?.ts === msgId) {
                setLastMessages((prev) => {
                  const next = { ...prev };
                  delete next[key];
                  return next;
                });
                setHasAnyMessage((prev) => ({ ...prev, [key]: false }));
              }
            } else if (data?.type === "chatWiped") {
              setLastMessages((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
              });
              setHasAnyMessage((prev) => ({ ...prev, [key]: false }));
              firstSeenRef.current[key] = true;
              setIsLoading((prev) => ({ ...prev, [key]: false }));
            }
          } catch {}
        };

        ws.onclose = () => {
          delete wsMapRef.current[key];
          if (timeoutRef.current[key]) {
            clearTimeout(timeoutRef.current[key]);
            delete timeoutRef.current[key];
          }
        };
        ws.onerror = () => {
          try {
            ws.close();
          } catch {}
        };
        wsMapRef.current[key] = ws;
      } catch {}
    }

    return () => {
      // No-op on dependency change; full cleanup on unmount
    };
  }, [visibleKeys.join("|"), markPersistent]);

  // Initialize loading state for new keys (only if never loaded before)
  useEffect(() => {
    const newKeys = allKeys.filter(Boolean).filter(key => !(key in isLoading) && !hasLoadedOnceRef.current[key]);
    if (newKeys.length > 0) {
      setIsLoading(prev => {
        const next = { ...prev };
        for (const key of newKeys) {
          next[key] = true;
        }
        return next;
      });
    }
  }, [allKeys, isLoading]);

  useEffect(() => {
    return () => {
      for (const key of Object.keys(wsMapRef.current)) {
        try {
          wsMapRef.current[key]?.close();
        } catch {}
        delete wsMapRef.current[key];
        if (timeoutRef.current[key]) {
          clearTimeout(timeoutRef.current[key]);
          delete timeoutRef.current[key];
        }
      }
    };
  }, []);

  return { lastMessages, isLoading, hasAnyMessage } as const;
};


