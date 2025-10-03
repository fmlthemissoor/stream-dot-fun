import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface IFramePortalProps {
  children: ReactNode;
  styles: string;
  headLinks?: string[];
  headPreconnect?: boolean;
  width?: string;
  height?: string;
}

export const IFramePortal = ({
  children,
  styles,
  headLinks = [],
  headPreconnect = false,
  width = "600px",
  height = "600px",
}: IFramePortalProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // 1. Get the iframe DOM element
    const iframeNode = iframeRef.current;
    if (!iframeNode) return;

    // 2. Define what to do when the iframe finishes loading
    const onIframeLoad = () => {
      if (!iframeNode.contentWindow) {
        return;
      }

      // 3. Access the iframe's internal document
      const doc = iframeNode.contentWindow.document;

      // Set both html and body to unset
      doc.documentElement.style.background = "unset";
      doc.body.style.margin = "0";
      doc.body.style.overflow = "hidden";
      doc.body.style.background = "unset";

      // Add meta tags to prevent browser auto-theming in dark mode
      if (!doc.head.querySelector('meta[name="color-scheme"]')) {
        const colorSchemeMeta = doc.createElement("meta");
        colorSchemeMeta.name = "color-scheme";
        colorSchemeMeta.content = "light dark";
        doc.head.appendChild(colorSchemeMeta);
      }

      if (!doc.head.querySelector('meta[name="supported-color-schemes"]')) {
        const supportedColorSchemesMeta = doc.createElement("meta");
        supportedColorSchemesMeta.name = "supported-color-schemes";
        supportedColorSchemesMeta.content = "light dark";
        doc.head.appendChild(supportedColorSchemesMeta);
      }

      if (headPreconnect) {
        const preconnectUrls = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

        preconnectUrls.forEach((url) => {
          if (!doc.head.querySelector(`link[rel="preconnect"][href="${url}"]`)) {
            const link = doc.createElement("link");
            link.rel = "preconnect";
            link.href = url;
            link.crossOrigin = "anonymous";
            doc.head.appendChild(link);
          }
        });
      }

      if (Array.isArray(headLinks)) {
        headLinks.forEach((href) => {
          if (!href) return;

          const exists = Array.from(doc.head.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")).some(
            (link: HTMLLinkElement) => link.href === href,
          );
          if (!exists) {
            const linkEl = doc.createElement("link");
            linkEl.rel = "stylesheet";
            linkEl.href = href;
            linkEl.crossOrigin = "anonymous";
            doc.head.appendChild(linkEl);
          }
        });
      }

      if (styles) {
        const styleEl = doc.createElement("style");
        styleEl.textContent = styles;
        doc.head.appendChild(styleEl);
      }

      // 5. Signal that the iframe is ready by setting the mount node
      setMountNode(doc.body);
    };

    // 6. Handle the possibility of the iframe loading before the script runs
    if (iframeNode.contentWindow?.document.readyState === "complete") {
      onIframeLoad();
    } else {
      iframeNode.addEventListener("load", onIframeLoad);
    }

    // 7. Clean up the event listener when the component is removed
    return () => {
      iframeNode.removeEventListener("load", onIframeLoad);
    };
  }, [styles, headLinks, headPreconnect]);

  return (
    <iframe ref={iframeRef} title="widget-iframe" style={{ width, height, border: "none", background: "unset" }}>
      {mountNode && createPortal(children, mountNode)}
    </iframe>
  );
};
