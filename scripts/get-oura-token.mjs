import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
const { OURA_CLIENT_ID: client_id, OURA_CLIENT_SECRET: client_secret } =
  process.env;
if (!client_id || !client_secret)
  throw Error("Set OURA_CLIENT_ID and OURA_CLIENT_SECRET locally.");
const redirect_uri = "http://127.0.0.1:8787/callback",
  state = randomUUID();
const url = new URL("https://cloud.ouraring.com/oauth/authorize");
url.search = new URLSearchParams({
  client_id,
  redirect_uri,
  response_type: "code",
  scope: "daily workout tag spo2",
  state,
}).toString();
const server = createServer(async (req, res) => {
  const callback = new URL(req.url, redirect_uri);
  if (
    callback.pathname !== "/callback" ||
    callback.searchParams.get("state") !== state ||
    !callback.searchParams.get("code")
  ) {
    res.writeHead(400).end("Invalid callback.");
    return;
  }
  server.close();
  try {
    const r = await fetch("https://api.ouraring.com/oauth/token", {
      method: "POST",
      headers: { "User-Agent": "FlexSpaceOura/1.0" },
      redirect: "error",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id,
        client_secret,
        redirect_uri,
        code: callback.searchParams.get("code"),
      }),
    });
    if (!r.ok) throw Error();
    const { refresh_token } = await r.json();
    if (!refresh_token) throw Error();
    const file = ".env.oura-token-" + randomUUID();
    await writeFile(file, refresh_token, { flag: "wx", mode: 0o600 });
    console.log("Refresh token saved to", file);
    res.end("Authorization complete. Return to your terminal.");
  } catch {
    process.exitCode = 1;
    res
      .writeHead(502)
      .end("Authorization failed. Restart the helper and try again.");
  }
});
server.listen(8787, "127.0.0.1", () =>
  console.log("Open this link in the ring owner's browser:\n" + url),
);
