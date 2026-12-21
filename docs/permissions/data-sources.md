# News data sources: terms of use

Checked on 2026-12-21 for #145. GDACS has its own file with their written reply: [gdacs.md](gdacs.md).

| Source                               | What we use                                                                           | Terms                                                   | Credit we show                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| USGS Earthquake Hazards Program      | `significant_month.geojson` feed: magnitude, place, time, link                        | U.S. public domain; credit requested                    | "Earthquakes: U.S. Geological Survey"                        |
| NASA EONET                           | Storms and volcanoes: name, position, dates, source link                              | No licence or attribution terms; a disclaimer only      | "Storms and volcanoes: NASA EONET"                           |
| Smithsonian Global Volcanism Program | Indirectly: EONET's volcano events come from it, and our links open its volcano pages | **Not verified yet**: its pages refuse automated access | "volcano data from the Smithsonian Global Volcanism Program" |
| NOAA Climate Prediction Center       | The El Niño status, read from the monthly ENSO discussion, with a link to it          | U.S. public domain, with conditions                     | "El Niño: NOAA Climate Prediction Center"                    |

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

To do by hand (`volcano.si.edu` and `si.edu` answer 403 to scripts): read the GVP citation page (`volcano.si.edu/gvp_citation.cfm`) and the [Smithsonian terms of use](https://www.si.edu/termsofuse), then record here:

- whether names and activity of volcanoes, received through EONET, may be shown with a link to the volcano page;
- the citation wording they ask for;
- any restriction on use or on linking.

Names and dates are facts, and we copy no text or images from their pages, so the risk is low; the credit line is added in the meantime.

## NOAA Climate Prediction Center

- NWS web information is "in the public domain, unless specifically noted otherwise" and "may be used without charge for any lawful purpose so long as you do not" claim it as your own, imply endorsement or affiliation, or modify it and present it as official government material. ([NWS disclaimer](https://www.weather.gov/disclaimer))
- The NWS name and identifier are trademarks: we name NOAA as the source and link to the report, without logos.
- Our status text is our own short summary next to a link to the dated report, and the page says it isn't an official warning service.
- Abuse rules: "Know your data refresh frequency", "Request only the data that you need". The report is monthly; we read it at most every 15 minutes through the CDN cache.
