import {lazy,Suspense,useState} from "react";
import "./styles.css";
const CarMatch=lazy(()=>import("./CarMatch"));
const Oura=lazy(()=>import("./oura/Oura"));
const Niro=lazy(()=>import("./Niro"));
const ForecastTracker = lazy(() => import("./weather/ForecastTracker"));
const Outings = lazy(() => import("./Outings"));
const FlowBudget = lazy(() => import("./budget/FlowBudget"));
type WorkspaceApp="Oura"|"AppSelection"|"Niro"|"Weather"|"FlowBudget"|"Outings"|"CarMatch";
const routes:Record<string,WorkspaceApp>={oura:"Oura",budget:"FlowBudget",weather:"Weather",outings:"Outings",niro:"Niro"};
export default function App(){
 const route=location.pathname.split("/")[1]||new URLSearchParams(location.search).get("app")||"";
 const [active,select]=useState<WorkspaceApp>(routes[route]??"AppSelection");
 function open(app:WorkspaceApp){
 const url=new URL(location.href);url.pathname="/";url.searchParams.delete("app");
 const key=Object.keys(routes).find(k=>routes[k]===app);if(key)url.searchParams.set("app",key);
 history.replaceState(null,"",url);select(app);
 }
 const back=()=>open("AppSelection");
 return <Suspense fallback={<p>Opening app…</p>}>{active==="Oura"?<Oura back={back}/>:active==="CarMatch"?<CarMatch back={back}/>:active==="Niro"?<Niro back={back}/>:active==="Weather"?<ForecastTracker back={back}/>:active==="Outings"?<Outings back={back}/>:active==="FlowBudget"?<FlowBudget onSwitchApp={back}/>:<AppSelectionPage onSelectApp={open}/>}</Suspense>
}
function AppSelectionPage({
  onSelectApp,
}: {
  onSelectApp: (app: WorkspaceApp) => void;
}) {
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
<button onClick={()=>onSelectApp("Oura")}><strong>Oura Journal</strong><span>Sleep, recovery and personal trends</span></button>
<button onClick={()=>onSelectApp("Niro")}><strong>My Niro EV</strong><span>Charge, range and vehicle controls</span></button>
          <button type="button" onClick={() => onSelectApp("FlowBudget")}>
            <strong>FlowBudget</strong>
            <span>
              Plan bills, track spending, and see your future cash flow.
            </span>
            <small>Open FlowBudget</small>
          </button>
          <button type="button" onClick={() => onSelectApp("Outings")}>
            <strong>Little Outings</strong>
            <span>Find toddler swims and gymnastics drop-ins in Ottawa.</span>
            <small>Open Little Outings</small>
          </button>
          <button type="button" onClick={() => onSelectApp("Weather")}>
            <strong>EWO</strong>
            <span>
              Compare seven-day forecasts, track changes and see which models
              are most accurate.
            </span>
            <small>Open EWO</small>
          </button>
        </div>
      <details><summary>App archive</summary><div className="app-tiles">          <button type="button" onClick={() => onSelectApp("CarMatch")}>
            <strong>CarMatch</strong>
            <span>
              Vehicle research, scoring, notes, quotes, and test-drive planning.
            </span>
            <small>Open existing app</small>
          </button>
</div></details></section>
    </main>
  );
}

