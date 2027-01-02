import { lazy, Suspense, useState, useEffect, type MouseEvent } from "react";
import "./styles.css";
const CarMatch = lazy(() => import("./CarMatch"));
const Oura = lazy(() => import("./oura/Oura"));
const Niro = lazy(() => import("./Niro"));
const ForecastTracker = lazy(() => import("./weather/ForecastTracker"));
const Outings = lazy(() => import("./Outings"));
const FlowBudget = lazy(() => import("./budget/FlowBudget"));
type WorkspaceApp =
  | "Oura"
  | "AppSelection"
  | "Niro"
  | "Weather"
  | "FlowBudget"
  | "Outings"
  | "CarMatch";
const paths = {
  Oura: "/oura/",
  Niro: "/niro/",
  Weather: "/weather/",
  FlowBudget: "/budget/",
  Outings: "/outings/",
  CarMatch: "/carmatch/",
} as const;
type AppName = keyof typeof paths;
function currentApp(): WorkspaceApp {
  const slug =
    location.pathname.split("/")[1] ||
    new URLSearchParams(location.search).get("app");
  if (slug === "ewo") return "Weather";
  return (
    (Object.keys(paths) as AppName[]).find(
      (name) => paths[name] === "/" + slug + "/",
    ) ?? "AppSelection"
  );
}
export default function App() {
  const [active, select] = useState<WorkspaceApp>(currentApp);
  useEffect(() => {
    const sync = () => select(currentApp());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function open(app: WorkspaceApp) {
    const url = new URL(location.href);
    url.pathname = app === "AppSelection" ? "/" : paths[app];
    url.searchParams.delete("app");
    url.hash = "";
    if (app !== "CarMatch") url.searchParams.delete("session");
    history.pushState(null, "", url);
    select(app);
  }
  const back = () => open("AppSelection");
  return (
    <Suspense fallback={<p>Opening app…</p>}>
      {active === "Oura" ? (
        <Oura back={back} />
      ) : active === "CarMatch" ? (
        <CarMatch back={back} />
      ) : active === "Niro" ? (
        <Niro back={back} />
      ) : active === "Weather" ? (
        <ForecastTracker back={back} />
      ) : active === "Outings" ? (
        <Outings back={back} />
      ) : active === "FlowBudget" ? (
        <FlowBudget onSwitchApp={back} />
      ) : (
        <AppSelectionPage onSelectApp={open} />
      )}
    </Suspense>
  );
}
function AppSelectionPage({
  onSelectApp,
}: {
  onSelectApp: (app: WorkspaceApp) => void;
}) {
  function card(
    name: AppName,
    title: string,
    description: string,
    caption?: string,
  ) {
    function navigate(e: MouseEvent<HTMLAnchorElement>) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)
        return;
      e.preventDefault();
      onSelectApp(name);
    }
    return (
      <a href={paths[name]} onClick={navigate}>
        <strong>{title}</strong>
        <span>{description}</span>
        {caption && <small>{caption}</small>}
      </a>
    );
  }
  return (
    <main className="shell app-selector-shell">
      <section className="card app-selector">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Workspace</p>
            <h2>Choose an app</h2>
          </div>
          <span>Use the Flex Space button to return here.</span>
        </div>
        <div className="app-tiles">
          {card("Oura", "Oura Journal", "Sleep, recovery and personal trends")}
          {card("Niro", "My Niro EV", "Charge, range and vehicle controls")}
          {card(
            "FlowBudget",
            "FlowBudget",
            "Plan bills, track spending, and see your future cash flow.",
            "Open FlowBudget",
          )}
          {card(
            "Outings",
            "Little Outings",
            "Find toddler swims and gymnastics drop-ins in Ottawa.",
            "Open Little Outings",
          )}
          {card(
            "Weather",
            "EWO",
            "Compare seven-day forecasts, track changes and see which models are most accurate.",
            "Open EWO",
          )}
        </div>
        <details>
          <summary>App archive</summary>
          <div className="app-tiles">
            {card(
              "CarMatch",
              "CarMatch",
              "Vehicle research, scoring, notes, quotes, and test-drive planning.",
              "Open existing app",
            )}
          </div>
        </details>
      </section>
    </main>
  );
}
