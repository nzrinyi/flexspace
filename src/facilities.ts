export const home = [45.4375, -75.6579];
export const facilities = [
  [
    "st-laurent-complex",
    "St-Laurent Complex",
    "525 Coté St, Ottawa, ON",
    45.4357,
    -75.6433,
  ],
  [
    "canterbury-recreation-complex",
    "Canterbury Recreation Complex",
    "2185 Arch St, Ottawa, ON",
    45.3934,
    -75.6368,
  ],
  [
    "splash-wave-pool",
    "Splash Wave Pool",
    "2040 Ogilvie Rd, Gloucester, ON",
    45.4331,
    -75.6054,
  ],
  [
    "lowertown-community-centre-and-pool",
    "Lowertown Community Centre and Pool",
    "40 Cobourg St, Ottawa, ON",
    45.4316,
    -75.6788,
  ],
  [
    "starr-central",
    "Starr Gymnastics & Parkour – Central",
    "2766 Lancaster Rd, Ottawa, ON",
    45.3941,
    -75.6114,
  ],
  [
    "opl-st-laurent",
    "OPL – St-Laurent Branch",
    "515 Coté St, Ottawa, ON",
    45.4359,
    -75.6438,
  ],
  [
    "opl-vanier",
    "OPL – Vanier Branch",
    "310 Pères-Blancs Ave, Ottawa, ON",
    45.4352,
    -75.6626,
  ],
  [
    "opl-rideau",
    "OPL – Rideau Branch",
    "377 Rideau St, Ottawa, ON",
    45.4309,
    -75.6786,
  ],
  [
    "opl-elmvale-acres",
    "OPL – Elmvale Acres Branch",
    "1910 St. Laurent Blvd, Ottawa, ON",
    45.4015,
    -75.625,
  ],
].map((row) => {
  const [facilityId, facilityName, address] = row.map(String);
  const library = facilityId.startsWith("opl-");
  const gym = facilityId === "starr-central";
  const distanceKm =
    Math.round(
      13 * Math.hypot((+row[3] - home[0]) * 111, (+row[4] - home[1]) * 78),
    ) / 10;
  return {
    facilityId,
    facilityName,
    address,
    distanceKm,
    driveMinutes: Math.ceil(distanceKm * 1.7 + 1),
    category: library ? "library" : gym ? "gymnastics" : "swim",
    sourceUrl: library
      ? "https://booking.biblioottawalibrary.ca/program"
      : gym
        ? "https://www.starrgymnastics.ca/programs-drop-in-playtime.php"
        : "https://ottawa.ca/en/recreation-and-parks/facilities/place-listing/" +
          facilityId,
  };
});
