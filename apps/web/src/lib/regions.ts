// Countries by region, after the UN M49 standard (unstats.un.org/unsd/methodology/m49).
// Africa and Latin America use its intermediate regions, which are closer to how people name them.
// Taiwan, missing from M49, is in Eastern Asia.

export const REGIONS = {
  northernAfrica: 'DZ EG EH LY MA SD TN',
  westernAfrica: 'BF BJ CI CV GH GM GN GW LR ML MR NE NG SH SL SN TG',
  middleAfrica: 'AO CD CF CG CM GA GQ ST TD',
  easternAfrica: 'BI DJ ER ET IO KE KM MG MU MW MZ RE RW SC SO SS TF TZ UG YT ZM ZW',
  southernAfrica: 'BW LS NA SZ ZA',
  northernAmerica: 'BM CA GL PM US',
  centralAmerica: 'BZ CR GT HN MX NI PA SV',
  caribbean: 'AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI',
  southAmerica: 'AR BO BR BV CL CO EC FK GF GS GY PE PY SR UY VE',
  centralAsia: 'KG KZ TJ TM UZ',
  easternAsia: 'CN HK JP KP KR MN MO TW',
  southEasternAsia: 'BN ID KH LA MM MY PH SG TH TL VN',
  southernAsia: 'AF BD BT IN IR LK MV NP PK',
  westernAsia: 'AE AM AZ BH CY GE IL IQ JO KW LB OM PS QA SA SY TR YE',
  easternEurope: 'BG BY CZ HU MD PL RO RU SK UA',
  northernEurope: 'AX DK EE FI FO GB GG IE IM IS JE LT LV NO SE SJ',
  southernEurope: 'AD AL BA ES GI GR HR IT ME MK MT PT RS SI SM VA',
  westernEurope: 'AT BE CH DE FR LI LU MC NL',
  australiaAndNewZealand: 'AU CC CX HM NF NZ',
  melanesia: 'FJ NC PG SB VU',
  micronesia: 'FM GU KI MH MP NR PW UM',
  polynesia: 'AS CK NU PF PN TK TO TV WF WS'
} as const;

export type Region = keyof typeof REGIONS;

let regionOfCountry: Map<string, Region> | undefined;

/** The region of an ISO 3166 country code, if it has one. */
export function regionOf(code: string): Region | undefined {
  regionOfCountry ??= new Map(
    Object.entries(REGIONS).flatMap(([region, codes]) =>
      codes.split(' ').map(country => [country, region as Region] as const)
    )
  );
  return regionOfCountry.get(code);
}
