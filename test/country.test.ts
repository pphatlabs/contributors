import { expect, it } from "vitest";
import { countryOf } from "../src/country";

it.each([
	["Cambodia", "KH"], ["Phnom Penh", "KH"], ["Phnom Penh, Cambodia", "KH"], ["phnom penh cambodia", "KH"], ["ភ្នំពេញ", "KH"], ["🇰🇭", "KH"], ["Somewhere 🇫🇷", "FR"],
	["Portland, OR", "US"], ["Hillsborough, CA", "US"], ["San Francisco, CA", "US"], ["NYC", "US"], ["Seattle, WA, U.S.A.", "US"], ["United States", "US"], ["Paris, Texas", "US"], ["New Mexico", "US"], ["Santa Fe, New Mexico, USA", "US"],
	["Berlin, DE", "DE"], ["Bangalore, IN", "IN"], ["Gary, IN", "US"], ["Toronto, CA", "CA"], ["London, ON", "CA"], ["London", "GB"], ["Oxfordshire", "GB"], ["Stanford", "US"], ["London, UK", "GB"], ["Annecy, FR", "FR"],
	["Atlanta, Georgia", "US"], ["Tbilisi, Georgia", "GE"], ["Georgia", "GE"], ["Papua New Guinea", "PG"], ["Belfast, Northern Ireland", "GB"], ["Dublin, Ireland", "IE"], ["Guinea-Bissau", "GW"],
	["São Paulo", "BR"], ["Kraków", "PL"], ["Türkiye", "TR"], ["Côte d'Ivoire", "CI"], ["Zürich", "CH"], ["München", "DE"], ["Hong Kong", "HK"], ["Seoul, South Korea", "KR"], ["Viet Nam", "VN"], ["Đà Nẵng, Việt Nam", "VN"], ["中国 北京", "CN"], ["Singapore", "SG"], ["Trinidad and Tobago", "TT"], ["Myanmar", "MM"],
])("places %s in %s", (location, code) => expect(countryOf(location)).toBe(code));

it.each([null, "", "Earth", "Remote", "127.0.0.1", "the internet", "here with us", "/dev/null", "Everywhere", "AI", "In the cloud", "Planet Earth, Milky Way"])("doesn't guess at %s", (location) => expect(countryOf(location)).toBeNull());
