// Convert the selected location's rendered schedule to one row per weekday.
export function centralSchedule(text) {
  const rows = [];
  let active = false,
    weekday = "";
  for (const line of text
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)) {
    if (/SESSION|REGISTER NOW/i.test(line)) active = false;
    if (/^[A-Za-z]{3,9} \d{1,2} to [A-Za-z]{3,9} \d{1,2}$/i.test(line)) {
      rows.push("<h2>" + line + "</h2>");
      active = false;
    }
    if (/^Central - 2766 Lancaster Rd/i.test(line)) {
      active = true;
      weekday = "";
      rows.push("<h3>Central - 2766 Lancaster Rd</h3>");
    }
    if (!active) continue;
    if (
      /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i.test(line)
    )
      weekday = line;
    if (weekday && /^\d{1,2}:\d{2} [AP]M$/i.test(line))
      rows.push("<p>" + weekday + " " + line + "</p>");
  }
  return rows.join("");
}
