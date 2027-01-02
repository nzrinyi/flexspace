import { useEffect } from "react";

export function useInstall(app: "weather" | "outings" | "niro" | "oura") {
  useEffect(() => {
    // Give links from the hub and old query-string bookmarks the same
    // installation scope as direct visits to the standalone entry pages.
    const url = new URL(location.href);
    url.pathname = "/" + app + "/";
    url.searchParams.delete("app");
    history.replaceState(history.state, "", url);
    const weather = app === "weather";
    const name =
      app === "oura"
        ? "Oura Journal"
        : app === "niro"
          ? "Flex Space"
          : weather
            ? "EWO"
            : "Little Outings";
    const icon =
      app === "oura"
        ? "/oura"
        : app === "niro"
          ? "/niro"
          : weather
            ? "/ewo"
            : "/outings";
    document.title = app !== "outings" ? name : "Little Outings – Ottawa";
    const tags = [
      [
        "link",
        {
          rel: "manifest",
          href:
            app === "oura"
              ? "/oura.webmanifest"
              : app === "niro"
                ? "/niro.webmanifest"
                : weather
                  ? "/ewo.webmanifest"
                  : "/manifest.webmanifest",
        },
      ],
      [
        "link",
        { rel: "apple-touch-icon", sizes: "180x180", href: icon + "-180.png" },
      ],
      ["link", { rel: "icon", href: icon + ".svg" }],
      [
        "meta",
        {
          name: "theme-color",
          content: app === "oura" ? "#14191a" : weather ? "#104751" : "#145951",
        },
      ],
      ["meta", { name: "mobile-web-app-capable", content: "yes" }],
      ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
      ["meta", { name: "apple-mobile-web-app-title", content: name }],
    ] as const;
    const nodes = tags.map(([tag, props]) => {
      const node = document.createElement(tag);
      for (const [key, value] of Object.entries(props))
        node.setAttribute(key, value);
      document.head.appendChild(node);
      return node;
    });
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      void navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.active?.postMessage({ type: "cache-app", app }))
        .catch(() => console.warn("Offline app files unavailable"));
    return () => {
      document.title = "Flexspace";
      nodes.forEach((node) => node.remove());
    };
  }, [app]);
}
