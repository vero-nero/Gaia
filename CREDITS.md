# Photography

The planner includes local copies of these photos under the [Unsplash License](https://unsplash.com/license).

| File in `public/photos` | Photo | Photographer |
| --- | --- | --- |
| `cover.jpg` | [Douro River panorama](https://unsplash.com/photos/vibrant-city-with-colorful-buildings-lining-a-wide-river-BD9MkKP5oTI) | Evgeni Gitlits |
| `porto.jpg` | [Ribeira waterfront](https://unsplash.com/photos/colorful-buildings-line-the-waterfront-of-a-european-city---tgBBoYgjY) | Pascal Bernardon |
| `lisbon.jpg` | [Lisbon tram](https://unsplash.com/photos/yellow-and-white-tram-on-road-during-daytime-ljhCEaHYWJ8) | Aayush Gupta |
| `seville.jpg` | [Plaza de España](https://unsplash.com/photos/plaza-de-espana-in-seville-VXHqJN52K6s) | Harrison Fitts |
| `granada.jpg` | [Alhambra and Sierra Nevada](https://unsplash.com/photos/aerial-photography-of-brown-castle-uDl5opHop7E) | Dimitry B |
| `barcelona.jpg` | [Sagrada Família](https://unsplash.com/photos/sagrada-familia-basilica-in-barcelona-YFaHAmDSWzA) | Jeffrey Eisen |
| `travel.jpg` | [Sunset from a plane](https://unsplash.com/photos/airplanes-window-view-of-sky-during-golden-hour-oCdVtGFeDC0) | Eva Darron |


# Map data

- Towns and city labels come from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The local search files contain selected fields and rounded coordinates.
- [Natural Earth](https://www.naturalearthdata.com/) provides the [public domain](https://www.naturalearthdata.com/about/terms-of-use/) coastlines, boundaries, lakes, rivers and transport networks. Regional vectors are clipped, simplified and projected to the map’s coordinates.
- The shaded relief in `public/relief.webp` is calculated from elevation and slope using [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) in Terrarium format, accessed 30 December 2026. See [terrain data attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data from the U.S. National Oceanic and Atmospheric Administration. Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers.

- Walking paths, roads and ferry lines are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL, found with the [FOSSGIS routing service](https://routing.openstreetmap.de/about.html) and the [Overpass API](https://overpass-api.de/).
- `public/rail-jp.js` is adapted from [National Land Numerical Information, Railway Data N02 (2025)](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html) by Japan’s Ministry of Land, Infrastructure, Transport and Tourism under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Gaia simplifies track geometry, merges platforms into a graph, adds selected English labels and estimates speeds. Timings and suggested transfers are Gaia’s estimates. To regenerate from the published archive, run `python tools/compile-rail.py path/to/N02-25_GML.zip` from the project directory.
- The optional street map loads tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/). It follows the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- [Leaflet](https://leafletjs.com/) 1.9.4 is bundled locally under the [BSD 2-Clause license](public/vendor/leaflet/LICENSE).

# Interface libraries

`public/htm-preact.js` bundles [Preact](https://preactjs.com/) under the MIT License and [htm](https://github.com/developit/htm) under the Apache License 2.0. Both [license texts](public/htm-preact-LICENSES.txt) are included.

# Typography

[DM Sans](https://fonts.google.com/specimen/DM+Sans) and [DM Serif Display](https://fonts.google.com/specimen/DM+Serif+Display) are bundled locally through Fontsource. The [DM Sans license](public/fonts/dm-sans-OFL.txt) and [DM Serif Display license](public/fonts/dm-serif-display-OFL.txt) accompany the fonts.
