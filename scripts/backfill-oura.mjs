import { main } from "./sync-oura.mjs";
const args = process.argv.slice(2);
if (!["--start=", "--end="].every((k) => args.some((a) => a.startsWith(k))))
  throw Error("Pass --start=YYYY-MM-DD and --end=YYYY-MM-DD");
await main(args).catch(() => {
  console.error(
    "Backfill incomplete. Verify the range, owner credentials and sync state.",
  );
  process.exitCode = 1;
});
