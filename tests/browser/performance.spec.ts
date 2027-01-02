import {test,expect} from "@playwright/test";
test("switching related views reuses Firestore queries",async({page})=>{
 await page.addInitScript(()=>{
   for(const kind of ["listen","query"])window.addEventListener("fixture:"+kind,e=>{
     const key=kind+":"+(e as CustomEvent<string>).detail;
     sessionStorage.setItem(key,String(Number(sessionStorage.getItem(key))+1));
   });
 });
 const count=(key:string)=>page.evaluate(k=>Number(sessionStorage.getItem(k)),key);
 await page.goto("/oura/");
 await expect(page.getByText("No readings in this range")).toBeVisible();
 await page.getByRole("button",{name:"90D"}).click();
 await expect(page.getByText("No readings in this range")).toBeVisible();
 const ouraKey="query:oura_users/browser-test-user/oura_daily";
 const reads=await count(ouraKey);
 await page.getByRole("button",{name:"14D"}).click();
 await expect(page.getByText("No readings in this range")).toBeVisible();
 expect(await count(ouraKey)).toBe(reads);
 await page.goto("/niro/");
 await page.getByRole("tab",{name:"Trends"}).click();
 await expect(page.getByLabel("Period")).toBeVisible();
 const subscriptions=await count("listen:ev_history");
 await page.getByRole("tab",{name:"Trips"}).click();
 await expect(page.getByRole("heading",{name:"Distance between vehicle readings"})).toBeVisible();
 expect(await count("listen:ev_history")).toBe(subscriptions);
 await page.goto("/outings/");
 await page.getByRole("button",{name:"Today",exact:true}).waitFor();
 const weeks=await count("listen:events");
 await page.getByRole("button",{name:"Week",exact:true}).click();
 expect(await count("listen:events")).toBe(weeks);
 await page.goto("/weather/");
 await page.getByRole("button",{name:"Forecast drift",exact:true}).waitFor();
 expect(await count("query:weather_snapshots")).toBe(0);
 await page.getByRole("button",{name:"Forecast drift",exact:true}).click();
 await expect.poll(()=>count("query:weather_snapshots")).toBe(1);
 await page.getByRole("button",{name:"Outlook",exact:true}).click();
 await page.getByRole("button",{name:"Accuracy",exact:true}).click();
 expect(await count("query:weather_snapshots")).toBe(1);
});
