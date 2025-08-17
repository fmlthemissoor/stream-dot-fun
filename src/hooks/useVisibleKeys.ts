import { useEffect, useMemo, useRef, useState } from "react";

// Observe which keyed elements are visible on screen and return their keys.
// Usage:
//   const { getRefForKey, visibleKeys, persistentKeys, markPersistent } = useVisibleKeys();
//   <div ref={getRefForKey(key)}>...</div>
export const useVisibleKeys = (options?: IntersectionObserverInit) => {
  const visibleSetRef = useRef<Set<string>>(new Set());
  const [visibleKeys, setVisibleKeys] = useState<string[]>([]);
  const [persistentKeys, setPersistentKeys] = useState<string[]>([]);
  const elementToKeyRef = useRef<WeakMap<Element, string>>(new WeakMap());
  const observerRef = useRef<IntersectionObserver | null>(null);
  const pendingKeysRef = useRef<Set<string>>(new Set());
  const isObservingRef = useRef(false);
  const keyOrderRef = useRef<string[]>([]);
  const persistentKeysRef = useRef<Set<string>>(new Set());

  const observerOptions: IntersectionObserverInit = useMemo(
    () => ({ root: null, rootMargin: "0px", threshold: 0.2, ...(options || {}) }),
    [options],
  );

  useEffect(() => {
    // Start observing after a short delay to allow initial elements to be considered visible
    const startObserving = () => {
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        let changed = false;
        for (const entry of entries) {
          const key = elementToKeyRef.current.get(entry.target);
          if (!key) continue;
          if (entry.isIntersecting) {
            if (!visibleSetRef.current.has(key)) {
              visibleSetRef.current.add(key);
              changed = true;
            }
          } else if (visibleSetRef.current.delete(key)) {
            changed = true;
          }
        }
        if (changed) {
          // Only return currently visible keys (not persistent ones)
          setVisibleKeys(Array.from(visibleSetRef.current));
        }
      }, observerOptions);

      // Now observe all pending elements
      for (const key of pendingKeysRef.current) {
        // Find the element for this key by checking all elements in the DOM
        const elements = document.querySelectorAll('[data-visible-key]');
        for (const element of elements) {
          if (element.getAttribute('data-visible-key') === key) {
            if (observerRef.current) {
              observerRef.current.observe(element);
            }
            break;
          }
        }
      }
      isObservingRef.current = true;
    };

    // Start observing after 100ms to allow initial render
    const timer = setTimeout(startObserving, 100);

    return () => {
      clearTimeout(timer);
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = null;
      visibleSetRef.current.clear();
      setVisibleKeys([]);
      setPersistentKeys([]);
      isObservingRef.current = false;
    };
  }, [observerOptions]);

  const getRefForKey = (key: string) => (el: Element | null) => {
    if (el) {
      elementToKeyRef.current.set(el, key);
      pendingKeysRef.current.add(key);
      
      // Add a data attribute to help find the element later
      el.setAttribute('data-visible-key', key);
      
      // Track the order of keys as they're added
      if (!keyOrderRef.current.includes(key)) {
        keyOrderRef.current.push(key);
      }
      
      // Only make the first 8 elements visible initially
      const keyIndex = keyOrderRef.current.indexOf(key);
      if (keyIndex < 8) {
        if (!visibleSetRef.current.has(key)) {
          visibleSetRef.current.add(key);
          setVisibleKeys(Array.from(visibleSetRef.current));
        }
      }

      // Start observing if the observer is ready
      if (isObservingRef.current && observerRef.current) {
        observerRef.current.observe(el);
      }
    }
  };

  // Function to mark a key as persistent (should always be considered visible)
  const markPersistent = (key: string) => {
    persistentKeysRef.current.add(key);
    // Update persistent keys
    setPersistentKeys(Array.from(persistentKeysRef.current));
  };

  return { getRefForKey, visibleKeys, persistentKeys, markPersistent } as const;
};


