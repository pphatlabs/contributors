// Works out a country from the free text people put in their GitHub location.

const CODES =
	"AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PR PS PT PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");

/** Other names for the country itself, its regions, and its own-language name. */
const NAMES: Record<string, string> = {
	AE: "uae|emirates", AT: "österreich", AU: "new south wales|queensland|tasmania|western australia|south australia", BA: "bosnia", BE: "belgique|belgië",
	BR: "brasil", CA: "ontario|quebec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|newfoundland", CD: "dr congo|democratic republic of the congo",
	CG: "congo|republic of the congo", CH: "schweiz|suisse|svizzera", CI: "ivory coast", CN: "prc|中国", CZ: "czech republic|česko", DE: "deutschland|bavaria", DK: "danmark", ES: "españa|catalonia",
	FI: "suomi", GB: "uk|great britain|england|scotland|wales|northern ireland", GR: "hellas", HK: "hong kong|香港", HU: "magyarország",
	IN: "bharat|karnataka|kerala|maharashtra|tamil nadu|telangana|gujarat|west bengal|uttar pradesh", IT: "italia", JP: "nippon|日本", KH: "កម្ពុជា|kampuchea",
	KR: "korea|republic of korea|한국|대한민국", LA: "lao", MK: "macedonia", MM: "burma|myanmar burma", MO: "macau", MX: "méxico", NL: "the netherlands|holland|nederland", NO: "norge",
	PL: "polska", PS: "palestine", RU: "russian federation|россия", SE: "sverige", TR: "turkey|türkiye", TW: "台灣|台湾", UA: "україна", VN: "viet nam|việt nam",
	US: "usa|united states of america|new england|silicon valley|bay area|washington dc|washington d c",
};

/** Places people often give without the country. */
const CITIES: Record<string, string> = {
	AE: "dubai|abu dhabi", AM: "yerevan", AR: "buenos aires", AT: "vienna|wien", AU: "sydney|melbourne|brisbane|perth|adelaide|canberra", BD: "dhaka", BE: "brussels|ghent|antwerp", BG: "sofia",
	BR: "sao paulo|rio de janeiro|belo horizonte|curitiba|porto alegre|brasilia|florianopolis", BY: "minsk", CA: "toronto|vancouver|montreal|ottawa|calgary|edmonton", CH: "zurich|geneva|basel|bern|lausanne",
	CL: "santiago", CN: "beijing|shanghai|shenzhen|hangzhou|guangzhou|chengdu|nanjing|wuhan|xi an|suzhou|北京|上海|深圳|杭州|广州|成都", CO: "bogota|medellin", CZ: "prague|praha|brno",
	DE: "berlin|munich|münchen|hamburg|cologne|köln|frankfurt|stuttgart|dusseldorf|leipzig|karlsruhe|dresden", DK: "copenhagen|aarhus", EE: "tallinn", EG: "cairo", ES: "madrid|barcelona|valencia|seville", FI: "helsinki",
	FR: "paris|lyon|toulouse|nantes|bordeaux|lille|marseille|grenoble", GB: "london|manchester|edinburgh|bristol|cambridge|oxford|glasgow|leeds|oxfordshire", GE: "tbilisi", GH: "accra", GR: "athens|thessaloniki", HR: "zagreb", HU: "budapest",
	ID: "jakarta|bandung|yogyakarta|surabaya|bali", IE: "dublin", IL: "tel aviv|jerusalem|haifa", IN: "bangalore|bengaluru|mumbai|delhi|new delhi|hyderabad|chennai|pune|kolkata|ahmedabad|noida|gurgaon|gurugram|jaipur|kochi",
	IR: "tehran", IT: "milan|milano|rome|roma|turin|bologna|naples", JP: "tokyo|osaka|kyoto|fukuoka|nagoya|yokohama|東京|東京都|大阪", KE: "nairobi", KH: "phnom penh|siem reap|battambang|sihanoukville|kampong cham|kampot|ភ្នំពេញ",
	KR: "seoul|busan|서울", KZ: "almaty|astana", LA: "vientiane", LK: "colombo", LT: "vilnius|kaunas", LV: "riga", MA: "casablanca|rabat", MM: "yangon", MX: "mexico city|guadalajara|monterrey", MY: "kuala lumpur|penang",
	NG: "lagos|abuja", NL: "amsterdam|rotterdam|utrecht|eindhoven|the hague|delft", NO: "oslo|bergen|trondheim", NP: "kathmandu", NZ: "auckland|wellington|christchurch", PE: "lima", PH: "manila|cebu", PK: "karachi|lahore|islamabad",
	PL: "warsaw|warszawa|krakow|wroclaw|gdansk|poznan", PT: "lisbon|lisboa|porto", RO: "bucharest|cluj|cluj napoca", RS: "belgrade|novi sad", RU: "moscow|saint petersburg|st petersburg|novosibirsk|москва", SA: "riyadh|jeddah",
	SE: "stockholm|gothenburg|malmo", SI: "ljubljana", SK: "bratislava", TH: "bangkok|chiang mai", TN: "tunis", TR: "istanbul|ankara|izmir", TW: "taipei|hsinchu|taichung|kaohsiung|台北", UA: "kyiv|kiev|lviv|kharkiv|odesa",
	US: "san francisco|sf|new york city|nyc|brooklyn|los angeles|seattle|boston|chicago|austin|atlanta|denver|houston|dallas|philadelphia|pittsburgh|san diego|san jose|palo alto|stanford|mountain view|oakland|berkeley|miami|detroit|minneapolis|phoenix|las vegas|salt lake city",
	UY: "montevideo", VN: "ho chi minh|ho chi minh city|saigon|hanoi|ha noi|da nang|hà nội", ZA: "cape town|johannesburg|pretoria",
};

const STATES =
	"alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming";
const STATE_CODES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));
const PROVINCE_CODES = new Set("ON QC BC AB MB SK NS NB NL PE".split(" "));

/** Lower case, no accents, and one space between words. */
const plain = (text: string) =>
	text
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/ł/g, "l")
		.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
		.trim();

const index = (...tables: Record<string, string>[]) => tables.flatMap((table) => Object.entries(table).flatMap(([code, names]) => names.split("|").map((name) => [plain(name), code] as const)));

const english = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = index(Object.fromEntries(CODES.map((code) => [code, english.of(code)!.replace(/ SAR China$| \(.*\)$/, "").replace(/&/g, "and")])), NAMES, { US: STATES });
const PLACES = index(CITIES);

/** The name nearest the end, as in "city, country". Of names that end together the longest: "New Mexico", not "Mexico". */
function find(text: string, names: (readonly [string, string])[]) {
	const padded = ` ${text} `;
	let best = { end: -1, length: 0, code: null as string | null };
	for (const [name, code] of names) {
		const at = padded.lastIndexOf(` ${name} `);
		if (at < 0) continue;
		const end = at + name.length;
		if (end > best.end || (end === best.end && name.length > best.length)) best = { end, length: name.length, code };
	}
	return best.code;
}

/** The ISO code of the country a location is in, or null if it doesn't say. */
export function countryOf(location: string | null): string | null {
	if (!location) return null;
	const flag = location.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u)?.[0];
	if (flag) {
		const code = String.fromCharCode(...[...flag].map((letter) => letter.codePointAt(0)! - 0x1f1e6 + 65));
		if (CODES.includes(code)) return code;
	}

	const text = plain(location);
	const city = find(text, PLACES);
	const country = find(text, COUNTRIES);
	// Georgia is a state as well.
	if (country && !(country === "GE" && city === "US")) return country;
	if (/\bU\.?S\.?(A\.?)?(?![\p{L}])/u.test(location)) return "US";

	// "Portland, OR", but also "Berlin, DE", where DE isn't Delaware.
	const code = location.match(/[\s,]([A-Z]{2})\W*$/)?.[1];
	if (code && code !== city) {
		if (STATE_CODES.has(code)) return "US";
		if (PROVINCE_CODES.has(code)) return "CA";
		if (!city && CODES.includes(code)) return code;
	}
	return city;
}

export const isCountry = (code: string) => CODES.includes(code);

/** Whether `country` is in a list like "AA,BB". A visitor whose country isn't known isn't banned. */
export const isBanned = (list: string | undefined, country: unknown) => typeof country === "string" && country !== "" && (list ?? "").toUpperCase().split(/[\s,]+/).includes(country);

/** How far each of a country's time zones is from UTC, in minutes, as getTimezoneOffset() has it: less than 0 to the east. @param zone One that it has for sure. */
export function offsetsOf(country: string, zone: string | undefined, at: Date): number[] {
	const locale = new Intl.Locale("und", { region: country }) as Intl.Locale & { getTimeZones?: () => string[] | undefined; timeZones?: string[] };
	const zones = [...(locale.getTimeZones?.() ?? locale.timeZones ?? []), ...(zone ? [zone] : [])];
	return [...new Set(zones.flatMap((timeZone) => {
		try {
			const name = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" }).formatToParts(at).find(({ type }) => type === "timeZoneName")!.value;
			const [, sign, hours, minutes] = /([+-])(\d+):(\d+)/.exec(name) ?? ["", "+", "0", "0"];
			return [(Number(hours) * 60 + Number(minutes)) * (sign === "+" ? -1 : 1) || 0];
		} catch {
			// A zone that isn't known here.
			return [];
		}
	}))];
}
