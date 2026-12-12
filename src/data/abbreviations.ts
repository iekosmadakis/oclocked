/**
 * Time zone abbreviations by UTC offset ("-300 EST -240 EDT"), from the CLDR short names browsers
 * ship for English and a few local locales. Keyed by offset, so a zone that changes its rules
 * shows no abbreviation rather than a wrong one. Zones without a common abbreviation are absent.
 */
const ABBREVIATIONS: Record<string, string> = {
  '-180 BRT': 'America/Araguaina America/Bahia America/Belem America/Fortaleza America/Maceio America/Recife America/Santarem America/Sao_Paulo',
  '-180 PMST -120 PMDT': 'America/Miquelon',
  '-210 NST -150 NDT': 'America/St_Johns',
  '-240 AMT': 'America/Boa_Vista America/Campo_Grande America/Cuiaba America/Manaus America/Porto_Velho',
  '-240 AST': 'America/Anguilla America/Antigua America/Aruba America/Barbados America/Blanc-Sablon America/Curacao America/Dominica America/Grenada America/Guadeloupe America/Kralendijk America/Lower_Princes America/Marigot America/Martinique America/Montserrat America/Port_of_Spain America/Puerto_Rico America/Santo_Domingo America/St_Barthelemy America/St_Kitts America/St_Lucia America/St_Thomas America/St_Vincent America/Tortola',
  '-240 AST -180 ADT': 'America/Glace_Bay America/Goose_Bay America/Halifax America/Moncton America/Thule Atlantic/Bermuda',
  '-300 ACT': 'America/Eirunepe America/Rio_Branco',
  '-300 EST': 'America/Atikokan America/Cancun America/Cayman America/Jamaica America/Panama',
  '-300 EST -240 EDT': 'America/Detroit America/Grand_Turk America/Indiana/Indianapolis America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Indiana/Vincennes America/Indiana/Winamac America/Iqaluit America/Kentucky/Louisville America/Kentucky/Monticello America/Nassau America/New_York America/Port-au-Prince America/Toronto',
  '-360 CST': 'America/Bahia_Banderas America/Belize America/Chihuahua America/Costa_Rica America/El_Salvador America/Guatemala America/Managua America/Merida America/Mexico_City America/Monterrey America/Regina America/Swift_Current America/Tegucigalpa',
  '-360 CST -300 CDT': 'America/Chicago America/Indiana/Knox America/Indiana/Tell_City America/Matamoros America/Menominee America/North_Dakota/Beulah America/North_Dakota/Center America/North_Dakota/New_Salem America/Ojinaga America/Rankin_Inlet America/Resolute America/Winnipeg',
  '-420 MST': 'America/Creston America/Dawson_Creek America/Fort_Nelson America/Phoenix',
  '-420 MST -360 MDT': 'America/Boise America/Cambridge_Bay America/Ciudad_Juarez America/Denver America/Edmonton America/Inuvik',
  '-480 PST -420 PDT': 'America/Los_Angeles America/Tijuana America/Vancouver',
  '-540 AKST -480 AKDT': 'America/Anchorage America/Juneau America/Metlakatla America/Nome America/Sitka America/Yakutat',
  '-600 HAST -540 HADT': 'America/Adak',
  '-600 HST': 'Pacific/Honolulu',
  '0 GMT': 'Africa/Abidjan Africa/Accra Africa/Bamako Africa/Banjul Africa/Bissau Africa/Conakry Africa/Dakar Africa/Freetown Africa/Lome Africa/Monrovia Africa/Nouakchott Africa/Ouagadougou Africa/Sao_Tome America/Danmarkshavn Antarctica/Troll Atlantic/Reykjavik Atlantic/St_Helena Europe/Guernsey Europe/Isle_of_Man Europe/Jersey',
  '0 GMT 60 BST': 'Europe/London',
  '0 GMT 60 IST': 'Europe/Dublin',
  '0 UTC': 'UTC',
  '0 WET': 'Africa/Casablanca Africa/El_Aaiun',
  '0 WET 60 WEST': 'Atlantic/Canary Atlantic/Faroe Atlantic/Madeira Europe/Lisbon',
  '120 CAT': 'Africa/Blantyre Africa/Bujumbura Africa/Gaborone Africa/Harare Africa/Juba Africa/Khartoum Africa/Kigali Africa/Lubumbashi Africa/Lusaka Africa/Maputo Africa/Windhoek',
  '120 EET': 'Africa/Tripoli Europe/Kaliningrad',
  '120 EET 180 EEST': 'Africa/Cairo Asia/Beirut Asia/Famagusta Asia/Gaza Asia/Hebron Asia/Nicosia Europe/Athens Europe/Bucharest Europe/Chisinau Europe/Helsinki Europe/Kyiv Europe/Mariehamn Europe/Riga Europe/Sofia Europe/Tallinn Europe/Vilnius',
  '120 SAST': 'Africa/Johannesburg Africa/Maseru Africa/Mbabane',
  '180 EAT': 'Africa/Addis_Ababa Africa/Asmara Africa/Dar_es_Salaam Africa/Djibouti Africa/Kampala Africa/Mogadishu Africa/Nairobi Indian/Antananarivo Indian/Comoro Indian/Mayotte',
  '240 GST': 'Asia/Dubai Asia/Muscat',
  '330 IST': 'Asia/Colombo Asia/Kolkata',
  '420 WIB': 'Asia/Jakarta Asia/Pontianak',
  '480 AWST': 'Antarctica/Casey Australia/Perth',
  '480 HKT': 'Asia/Hong_Kong',
  '480 MYT': 'Asia/Kuala_Lumpur Asia/Kuching',
  '480 SGT': 'Asia/Singapore',
  '480 WITA': 'Asia/Makassar',
  '525 ACWST': 'Australia/Eucla',
  '540 JST': 'Asia/Tokyo',
  '540 WIT': 'Asia/Jayapura',
  '570 ACST': 'Australia/Darwin',
  '570 ACST 630 ACDT': 'Australia/Adelaide Australia/Broken_Hill',
  '60 CET': 'Africa/Algiers Africa/Tunis',
  '60 CET 120 CEST': 'Africa/Ceuta Arctic/Longyearbyen Europe/Amsterdam Europe/Andorra Europe/Belgrade Europe/Berlin Europe/Bratislava Europe/Brussels Europe/Budapest Europe/Busingen Europe/Copenhagen Europe/Gibraltar Europe/Ljubljana Europe/Luxembourg Europe/Madrid Europe/Malta Europe/Monaco Europe/Oslo Europe/Paris Europe/Podgorica Europe/Prague Europe/Rome Europe/San_Marino Europe/Sarajevo Europe/Skopje Europe/Stockholm Europe/Tirane Europe/Vaduz Europe/Vatican Europe/Vienna Europe/Warsaw Europe/Zagreb Europe/Zurich',
  '60 WAT': 'Africa/Bangui Africa/Brazzaville Africa/Douala Africa/Kinshasa Africa/Lagos Africa/Libreville Africa/Luanda Africa/Malabo Africa/Ndjamena Africa/Niamey Africa/Porto-Novo',
  '600 AEST': 'Australia/Brisbane Australia/Lindeman',
  '600 AEST 660 AEDT': 'Antarctica/Macquarie Australia/Hobart Australia/Melbourne Australia/Sydney',
  '630 LHST 660 LHDT': 'Australia/Lord_Howe',
  '720 NZST 780 NZDT': 'Antarctica/McMurdo Pacific/Auckland',
}

const abbreviations = new Map<string, Map<number, string>>()
for (const [spec, zones] of Object.entries(ABBREVIATIONS)) {
  const tokens = spec.split(' ')
  const byOffset = new Map<number, string>()
  for (let i = 0; i < tokens.length; i += 2) byOffset.set(Number(tokens[i]), tokens[i + 1])
  for (const zone of zones.split(' ')) abbreviations.set(zone, byOffset)
}

/** Common abbreviation for a zone at a UTC offset ("America/New_York", -240 -> "EDT"), if it has one. */
export function abbreviationFor(zone: string, offset: number): string | undefined {
  return abbreviations.get(zone)?.get(offset)
}

/** Every abbreviation a zone goes by over the year ("America/New_York" -> ["EST", "EDT"]). */
export function abbreviationsOf(zone: string): string[] {
  return [...(abbreviations.get(zone)?.values() ?? [])]
}
