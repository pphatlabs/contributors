// Makes public/land.js, the dots of the globe behind the hero. Only needed again to change their spacing.
// The packages aren't dependencies of this project, so run it from a folder that has them:
//   npm i world-atlas topojson-client d3-geo world-countries && node <here>/make-land.mjs > <here>/../public/land.js
import { createRequire } from "node:module";
const require = createRequire(`${process.cwd()}/`);
const { feature } = require("topojson-client");
const { geoBounds, geoContains } = await import(require.resolve("d3-geo"));
const countries = require("world-countries");

const STEP = 2.1;
const codes = new Map(countries.map((c) => [c.ccn3, c.cca2]));
const world = require("world-atlas/countries-50m.json");
const shapes = feature(world, world.objects.countries).features
	.map((shape) => ({ shape, code: codes.get(shape.id) ?? (shape.properties.name === "Kosovo" ? "XK" : ""), bounds: geoBounds(shape) }))
	.filter(({ code }) => code !== "AQ");
const inside = ([[west, south], [east, north]], lon, lat) => lat >= south && lat <= north && (west <= east ? lon >= west && lon <= east : lon >= west || lon <= east);

const land = {};
for (let lat = -56; lat <= 80; lat += STEP) {
	const count = Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP);
	for (let i = 0; i < count; i++) {
		const lon = -180 + (360 * (i + 0.5)) / count;
		const found = shapes.find(({ shape, bounds }) => inside(bounds, lon, lat) && geoContains(shape, [lon, lat]));
		if (found) (land[found.code] ??= []).push(+lat.toFixed(1), +lon.toFixed(1));
	}
}
// Too small for the grid, like Singapore: one dot in the middle.
for (const { cca2, latlng } of countries) if (cca2 !== "AQ") land[cca2] ??= latlng.map(Math.round);

console.log(`// Made by scripts/make-land.mjs from Natural Earth (public domain). Land as dots: latitude, longitude, ... for each country.\nexport default ${JSON.stringify(land)};`);
