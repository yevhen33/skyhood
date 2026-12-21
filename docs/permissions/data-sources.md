# News data sources: terms of use

Checked on 2026-12-21 for #145. GDACS has its own file with their written reply: [gdacs.md](gdacs.md).

| Source                               | What we use                                                                           | Terms                                                                                                    | Credit we show                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| USGS Earthquake Hazards Program      | `significant_month.geojson` feed: magnitude, place, time, link                        | U.S. public domain; credit requested                                                                     | "Earthquakes: U.S. Geological Survey"                        |
| NASA EONET                           | Storms and volcanoes: name, position, dates, source link                              | No licence or attribution terms; a disclaimer only                                                       | "Storms and volcanoes: NASA EONET"                           |
| Smithsonian Global Volcanism Program | Indirectly: EONET's volcano events come from it, and our links open its volcano pages | Content on its sites is non-commercial use with credit and a link, unless marked CC0; we copy none of it | "volcano data from the Smithsonian Global Volcanism Program" |
| NOAA Climate Prediction Center       | The El Niño status, read from the monthly ENSO discussion, with a link to it          | U.S. public domain, with conditions                                                                      | "El Niño: NOAA Climate Prediction Center"                    |

## USGS

- "USGS-authored or produced data and information are considered to be in the U.S. Public Domain." ([Copyrights and credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits))
- "When using information from USGS information products, publications, or websites, we ask that proper credit be given." Suggested wording: "Credit: U.S. Geological Survey".
- "The USGS identifier is trademarked": we don't show the USGS logo.
- No rate limit or User-Agent rule was found. The feed is "Updated every minute"; Vercel's CDN keeps our combined answer for 15 minutes, so we ask far less often.
- Not read: the Feed Lifecycle Policy (`earthquake.usgs.gov/earthquakes/feed/policy.php` answered 404).

## NASA EONET

- The only usage statement: "All EONET metadata and services are intended to be used for visualization and general information purposes only and should not be construed as "official" with regards to spatial or temporal extent." ([What is EONET](https://eonet.gsfc.nasa.gov/what-is-eonet))
- No API key, rate limit or attribution request in the [API docs](https://eonet.gsfc.nasa.gov/docs/v3).
- NASA's media guidance: content "used in a factual manner that does not imply endorsement may be used without needing explicit permission"; "The NASA Insignia, Logotype, identifiers, and imagery are not in the public domain." ([NASA images and media](https://www.nasa.gov/nasa-brand-center/images-and-media/)) We show no NASA logo or imagery.
- EONET doesn't cover the terms of its upstream sources. Ours: Smithsonian GVP (volcanoes, source id `SIVolcano`), JTWC and NHC (storms, U.S. government).

## Smithsonian Global Volcanism Program

Read by hand on 2026-12-21 (`si.edu` and `volcano.si.edu` answer 403 to scripts): [Smithsonian terms of use](https://www.si.edu/termsofuse), which cover the GVP website too.

- Content that isn't marked CC0 "may only be used for personal, educational, and other non-commercial uses", and users must "Cite the author and source of the Content" and "Cite and link to, when possible, the Website as the source of the Content."
- "You may not use any Content with usage conditions for commercial purposes, unless you have first obtained permission", and may not "use Content with usage conditions to promote or advertise products or services."
- Trademarks: "You may not use the Smithsonian trademarks to state or imply an association with or endorsement of your goods, services, or activities."

How this applies to us:

- We don't take content from their websites. Volcano names, countries and dates come through NASA EONET, and they are facts. The only thing we take from GVP is a link to the volcano's page.
- Even read strictly, our use fits: Skyhood is free and non-commercial, and the news page credits the source and links to it.
- We use the Smithsonian name only in the credit line, with no logo and nothing that suggests a partnership.
- **Recheck before adding ads or paid features.** Their terms limit commercial use of content with usage conditions. We copy none, but the question should be asked again then.
- Optional: the GVP citation page (`volcano.si.edu/gvp_citation.cfm`) has a formal citation of the Volcanoes of the World database, meant for publications. It isn't needed for a credit line.

## NOAA Climate Prediction Center

- NWS web information is "in the public domain, unless specifically noted otherwise" and "may be used without charge for any lawful purpose so long as you do not" claim it as your own, imply endorsement or affiliation, or modify it and present it as official government material. ([NWS disclaimer](https://www.weather.gov/disclaimer))
- The NWS name and identifier are trademarks: we name NOAA as the source and link to the report, without logos.
- Our status text is our own short summary next to a link to the dated report, and the page says it isn't an official warning service.
- Abuse rules: "Know your data refresh frequency", "Request only the data that you need". The report is monthly; we read it at most every 15 minutes through the CDN cache.

## NOAA Space Weather Prediction Center

Checked on 2026-12-21 for #162.

- What we use: `noaa-planetary-k-index-forecast.json`, the planetary Kp index for 3-hour periods (observed, estimated, predicted). `api/space-weather.ts` reads it at most every 15 minutes through the CDN cache; browsers never call NOAA.
- Terms: the same NWS/NOAA disclaimer as the Climate Prediction Center above: public domain, no implied endorsement, no logos.
- Credit we show: "Kp index, NOAA" on the card, and NOAA among the sources on the terms page.
- We show the level on the NOAA G scale and what it means for auroras, with no health claims.

# Weather and places

Checked on 2026-12-21.

| Source                               | What we use                                                                             | Terms                                                      | Credit we show                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Open-Meteo                           | Forecast and air quality, called from the browser                                       | Free API for non-commercial use only; data under CC BY 4.0 | Footer on every page: "Weather data by Open-Meteo.com"                                 |
| Open-Meteo Geocoding (GeoNames data) | City search, from the browser; city names for link previews, from `api/city-preview.ts` | GeoNames: CC BY, commercial use allowed                    | Footer: "places by GeoNames"                                                           |
| BigDataCloud                         | The name of the user's own place, from the coordinates the browser gives                | Free client-side API with a fair use policy                | None: they don't ask for it and don't allow their name on our site beyond what we need |

## Open-Meteo

- "You may only use the free API services for non-commercial purposes." Commercial includes "Websites or apps that have subscriptions or display advertisements." ([Terms](https://open-meteo.com/en/terms)) **Ads or subscriptions need a paid plan** (API key, `customer-api.open-meteo.com`).
- Limits: "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute", counted by IP address and application. Our forecast calls come from each visitor's browser, so they count per visitor. `api/city-preview.ts` calls the geocoding API from Vercel's shared addresses, but its answers stay in the CDN cache.
- "API data are offered under Attribution 4.0 International (CC BY 4.0)", with the credit "Weather data by Open-Meteo.com" linked to open-meteo.com: "You must include a link next to any location Open-Meteo data are displayed." ([Licence](https://open-meteo.com/en/licence)) Our footer is on every page.
- Air quality comes from Copernicus (CAMS) through Open-Meteo; the licence page lists the underlying sources and doesn't ask apps to name them.

## GeoNames

- The geocoding API says "Location data based on GeoNames". ([Geocoding API](https://open-meteo.com/en/docs/geocoding-api))
- "cc-by licence (creative commons attribution license). You should give credit to GeoNames when using data or web services with a link or another reference to GeoNames." "commercial usage is allowed". ([GeoNames export](https://www.geonames.org/export/))
- Added to the footer next to Open-Meteo, in every language.

## BigDataCloud

[Fair use policy](https://www.bigdatacloud.com/docs/article/fair-use-policy-for-free-client-side-reverse-geocoding-api), [Terms and conditions](https://www.bigdatacloud.com/terms-and-conditions).

- The API "must only be used to convert current geo-coordinates obtained with permission from the calling client device", from the HTML5 Geolocation API, called from that client, not from a server. "Pre-stored coordinates, or coordinates belonging to another client or user, must not be passed to this endpoint." A breach can ban the IP from all their free APIs.
- We call it from the browser with coordinates from `navigator.geolocation` (rounded). Never with searched or saved cities.
- **To fix:** after a language switch the app asks for the name again with the coordinates kept for the session, instead of asking the browser for the current position. See #149.
- No attribution is required, and "You may not use our name or logos or trademarks ... on any website of yours". The privacy page names them only as a service that receives the coordinates, with a link to their privacy policy, as the law requires; no logo.
- Commercial use of the free API isn't addressed: check with them before ads or paid features.
- Their privacy policy: coordinates are paired with the IP address to improve IP geolocation, "never associate[d] or store[d] ... with personal information". Our privacy page already says the coordinates go to them.
