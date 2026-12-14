import { useEffect } from "react";
export function useOutingsInstall() {
  useEffect(() => {
    const title = document.title;
    document.title = "Little Outings – Ottawa";
    const tags = [
      ["link", { rel: "manifest", href: "/manifest.webmanifest" }],
      [
        "link",
        { rel: "apple-touch-icon", sizes: "180x180", href: "/outings-180.png" },
      ],
      ["link", { rel: "icon", href: "/outings.svg" }],
      ["meta", { name: "theme-color", content: "#145951" }],
      ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
      [
        "meta",
        { name: "apple-mobile-web-app-title", content: "Little Outings" },
      ],
    ] as const;
    const nodes = tags.map(([tag, props]) => {
      const node = Object.assign(document.createElement(tag), props);
      document.head.appendChild(node);
      return node;
    });
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => console.warn("Offline app files unavailable"));
    return () => {
      document.title = title;
      nodes.forEach((node) => node.remove());
    };
  }, []);
}
