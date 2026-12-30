# Gaia · Trip planner

Build an itinerary, explore the route on a map, schedule activities and keep track of bookings and costs.

It is a small web app that runs on your own computer, and can be opened from other devices on your home network. Your trips are kept in one JSON file. There is no account, no database and nothing to build.

**Contents:** [Start it](#start-it) · [Plan together](#plan-together) · [Plan a trip](#plan-a-trip) · [Your data](#your-data) · [Settings](#settings) · [Fix a problem](#fix-a-problem) · [How it works](#how-it-works) · [Limits](#limits) · [Credits](#credits) · [License](#license)

## Start it

**On Windows:**

1. On GitHub, choose **Code**, then **Download ZIP**.
2. Right-click the ZIP, choose **Extract All**, and open the new folder.
3. Double-click `quickstart.bat`.

The first time, it offers to install [Node.js](https://nodejs.org) if you need it, and asks whether to use the planner on your other devices too. Then it opens the planner in your browser. Next time, double-click it again. If Windows warns about an unknown publisher, choose **More info**, then **Run anyway**.

**On Mac or Linux, or from a terminal:** install [Node.js](https://nodejs.org) 18 or newer, run this in the project folder, then open <http://localhost:3000>.

```
node server.js
```

Keep the window open while you use the planner. To stop it, press `Ctrl+C` in that window or close it.

## Plan together

Someone on the same home network can use the planner from their own phone or computer.

1. Start the planner with `quickstart.bat` and answer **Y** when it asks about other devices. Its window shows a link such as `http://192.168.1.5:3000/?key=…`. If you said no before, delete `data/this-computer-only.txt` to be asked again.
2. If Windows Firewall asks about Node.js, choose **Allow**.
3. Send them the whole link. Their browser remembers the key after that.

<details>
<summary>Without the quickstart</summary>

Run `start.cmd` or `node server.js --share`. The first time, let the port through Windows Firewall by running this in PowerShell as administrator:

```powershell
New-NetFirewallRule -DisplayName "Gaia trip planner" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet
```

</details>

Your computer has to stay on with the planner running. You both see the same trips. Changes from the other person appear within a few seconds, but wait while you are typing or have a plan or idea open. If you both change a trip at once, both changes are kept. If you change the same detail, the last save wins. When the other person’s change arrives, your **Undo** history starts again.

Anyone on your network with the link can see, change and delete your trips. To make old links stop working, delete `data/share-key.txt` and start the planner again. To undo the firewall step, run `Remove-NetFirewallRule -DisplayName "Gaia trip planner"` as administrator.

`node server.js` without `--share` only answers this computer.

## Plan a trip

### Trips

Choose **My trips** at the top left, or tap the current trip name on a phone. Gaia remembers the last trip you opened in this browser. On the first visit, it opens the first trip in the data file.

Use **New trip** (the plus on small screens) to enter a name and a first stop. The start date defaults to today. Leave the budget blank if you don’t have a limit.

Select the title or dates on the itinerary photo to edit the trip. **Print itinerary** opens your browser’s print dialog with travel, stays, plans, booking status and costs. You can also use your browser’s Print command. **Delete this trip** asks for confirmation and can’t be undone.

Changes save automatically. Check the cloud icon beside **Undo** before closing the page. Use **Undo** or press Ctrl+Z (⌘Z on Mac) outside an editor to go back up to 50 steps. Switching trips or reloading resets this history.

### Stops

Choose **Add destination**, type a town and select it from the list. Adding the country or US state narrows common names like `valencia, ven` or `lisbon, me`. If a place is missing, paste its full Google Maps link. Short `goo.gl` links don't contain the location, so open them first and copy the full address.

In **Map**, select a stop in the itinerary or a numbered marker to open its local map. Select the pencil beside the stop, its timeline bar or **Edit stay** to edit the stop.

- Adjust the number of nights, move the stop earlier or later, or remove it.
- Record where you’re staying and the price per night.
- Add plans and select one to change its day or cost, mark that it needs a ticket, or remove it.

#### Local maps

Every overnight stop has its own map. Use the menu beside the city name to switch bases and **Trip map** to return to the whole trip. **Add place** accepts a town, coordinates in latitude, longitude order or a full Google Maps link. You can also drop a pin directly on the map. A place can have a note and a map day without adding a night or changing the calendar or budget.

Ideas and plans appear under their stop. **Locate** adds a missing pin. Scheduled plans follow their calendar date. A pin marked “Near” represents one point in a wider area. Use the pencil to move a pin or see its source when available.

**Nearby** shows pins within 20 km of the stop. **Day trips** shows more distant ones. **All** includes unpinned ideas. Search, filter by day or use the eye beside a place to narrow the route. These filters are temporary.

**Round trip** connects the base, the visible pins in order and the return to base. Choose **Driving**, **Walking** or **Public transport** in each stop’s local map. Tokyo starts in public transport mode. Other stops start in driving mode. Gaia remembers each selection in this browser.

Driving uses roads and walking uses pedestrian paths. Both show total distance and estimated time. A dashed straight line is a preview until the route loads. If the service is unavailable, choose **Retry**.

In Japan, **Public transport** uses an offline rail network. Blue lines follow the tracks. Dotted green lines show approximate walks to stations and between platforms. Open **Directions** for each leg, including the trip back. The estimates use typical speeds and a four-minute boarding allowance. The map does not model live departures, one-way services, station closures or buses. **Departures** opens Google Maps with the two endpoints for that leg. This option also works outside Japan and for places without a rail connection.

Use the arrows to change the order or **Shorten route** to try a shorter loop. This suggestion uses straight-line distances, so it may not reduce travel time. The distances beside individual places are measured directly from the base. The order saves with the stop. Driving and walking routes have separate browser caches.

#### Travel

Each journey has its own entry in the itinerary. Select it, or its icon on the map, to enter the travel method and fare and mark it as booked. If a flight lands at another stop, choose it under **Flight lands in**. The drive from there then gets its own entry.

All drives share one rental car, so they are either all booked or all still to book. Change it in any drive or under **Bookings**.

#### Parts

Split a longer trip into parts with their own names, such as *Tokyo*, *Island life* and *Roadtrip*. Open the stop where a part should begin and choose **Start a new part here**, then type its name.

Select a part's name in the itinerary to rename it, move the whole part, add a stop to it, or remove the part and keep its stops. When you move a stop past the edge of its part, it joins the next one.

#### Hiding things on the map

Select the eye next to an entry to hide it, and again to bring it back. Hidden entries stay in the itinerary, faded, and nothing else about the trip changes.

- **A stop:** hides only its marker. Its journeys stay.
- **A journey:** hides only that journey. Flights there and back share a line, so they are hidden and shown together.
- **A part:** hides or shows all stops and journeys listed under it, and the flight back from its stops when that shares a line.

On smaller screens, the itinerary is under **Stops**. You can also add a stop directly on the map.

### The route on the map

- **Drives and buses** follow real roads. Until you describe the travel yourself, the itinerary shows the road distance and driving time.
- **Ferries** follow the mapped ferry line. Use the word *ferry* in **Getting here**.
- **Flights** take the shortest way over the globe. Flights there and back share one line.
- **Trains** are straight lines.

Roads and ferry lines are looked up online the first time, which takes about a second for each journey, and then kept in your browser. A route that can't be found is drawn as a straight line.

### Map controls

Drag to pan. Scroll, pinch or use **+** and **−** to zoom. **Fit route** resets the view. With the map focused, use the arrow keys to pan, **+** or **−** to zoom, and **0** to reset.

- The layers button turns terrain on or off. It appears when a stop is in or around Spain, Portugal or France, where the map has more detail.
- Choose **Map**, **Streets** or **Satellite** at the top right of either map. **Map** uses the built-in atlas. **Streets** and **Satellite** need internet access. The selected style follows you between the trip and local maps until you reload.

The timeline shows the day each stop begins and ends. On narrow screens the bars may use stop numbers. Use the arrow at the right to collapse the timeline.

### Tabs

| Tab | What it shows |
| --- | --- |
| **Map** | Your route in order. A solid line is booked travel, a dashed line is still open. |
| **Calendar** | Choose a weekly grid or agenda. A narrow window automatically shows the agenda. |
| **Ideas** | Everything you might do, sorted by stop. Paste a link or type something like `Museum in Kyoto`. Ideas away from your route show the extra distance. |
| **Things to do** (or **Plans**) | Morning, afternoon and evening for each day at the selected stop. |
| **Bookings** | Filter travel, stays and tickets by status. Select an item to mark it booked or open. |
| **Budget** | Stays, travel, tickets and daily spending against your budget. |

### Fit ideas into your days

In **Things to do**, select a free slot to see which ideas fit, or select an idea to see when it works. The planner looks at opening days, time of day, what is already planned and the days you travel, and says why something doesn't fit.

- **Rain** marks a day as wet, so outdoor ideas are kept off it. You set this yourself. It is not a weather forecast.
- **Fill the gaps** places as many ideas as fit, and leaves a free part in every full day.
- Plans with a booked ticket stay where they are.

### How the budget adds up

| Part | Calculation |
| --- | --- |
| Stay | price per night × nights |
| Travel | the fare to each stop |
| Tickets | the cost of all plans |
| Daily | daily spend × nights |

## Your data

Every trip is in `data/trips.json`.

- **Back up:** copy that file somewhere safe.
- **Restore or move to another computer:** stop the planner, put your copy in the `data` folder, and start it again.
- **Start from nothing:** stop the planner and move the file away. A new one is made when you save a trip.
- **Update the app:** replace the other files, but keep your `data` folder.

Stop the planner before you edit the file by hand. If the file isn't valid JSON or isn't a collection of trips with stop lists, the server refuses to overwrite it.

<details>
<summary>What a saved trip looks like</summary>

The file holds one entry per trip, under the trip's id.

```json
{
  "japan2027": {
    "title": "Autumn in japan",
    "start": "2027-10-02",
    "budget": 2500,
    "daily": 60,
    "stops": [
      {
        "name": "Kyoto",
        "nights": 3,
        "c": 0,
        "stay": "Guesthouse in Gion",
        "stayOk": true,
        "rate": 80,
        "from": "home",
        "fare": 700,
        "plans": [
          { "d": 1, "s": 0, "name": "Temple visit", "cost": 10, "ok": false }
        ]
      }
    ],
    "places": { "Kyoto": { "at": [135.75, 35.02], "country": "Japan" } },
    "own": {},
    "rain": {}
  }
}
```

| Field | Meaning |
| --- | --- |
| `start` | First day, as year-month-day |
| `daily` | Daily spend in euros |
| `carOk` | `true` when the rental car for all drives is booked |
| `stops[].part` | Name of the part that starts at this stop. The stops after it belong to the same part. Left out everywhere else |
| `stops[].hidden` | `true` when the stop's marker is hidden from the map |
| `stops[].wayHidden`, `driveHidden` | The stop before it, when the journey from there, or the drive after its flight, is hidden from the map |
| `stops[].c` | Colour number, 0 to 7 |
| `stops[].stayOk` | `true` when the stay is booked |
| `stops[].rate`, `fare` | Price per night, and the fare to get there |
| `stops[].from` | The stop before it (`home` for the first) when that travel is booked, otherwise empty. Drives use `carOk` |
| `stops[].land` | The stop where the flight lands when it isn't this one, by the stop you come from |
| `stops[].way` | Your own text for how you get there, by the stop you come from |
| `plans[].d`, `s` | Day of the stay, from 0, and part of the day: 0 morning, 1 afternoon, 2 evening |
| `plans[].ok` | `true` for a booked ticket, `false` for one to book, left out when no ticket is needed |
| `places` | Longitude, latitude and country of places that aren't built in |
| `own` | Your own ideas, by place |
| `rain` | Days you marked as wet |

</details>

## Settings

Set these as environment variables before you start the planner.

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The port in the address |
| `TRIPS_FILE` | `data/trips.json` | Where trips are kept |

For example, in PowerShell:

```
$env:PORT = 4000; node server.js
```

`start.cmd` opens the configured port after the server starts. `quickstart.bat` always uses port 3000.

### Add built-in ideas

Edit `IDEAS` in `public/data.js`, then reload the page. A line looks like this:

```js
{ name: 'Fine Arts Museum', area: 'Centro', h: 2, s: [0, 1], shut: [1], cost: 10, tix: true },
```

`h` is hours, `s` the parts of the day that work, `shut` the weekdays it is closed (0 is Sunday), `only` the only weekdays it is open, `out` outdoors, `long` a full-day trip, `dates` the only dates it happens (such as `['2027-08-29']`), `note` a short description, `cost` euros, and `tix` that it needs a ticket. A new town must also be in `GEO` in the same file, with its longitude and latitude.

## Fix a problem

| What you see | What to do |
| --- | --- |
| "Install Node.js" when you open `start.cmd` | Install [Node.js](https://nodejs.org), then try again. |
| The page can't be reached | Check that the planner's window is still open. If it has only just started, reload the page. |
| Another device can't open the link | Check that you answered **Y** when `quickstart.bat` asked about other devices, that both devices are on the same network (not a guest network), and that Windows Firewall allows it (see [Plan together](#plan-together)). Your computer's address can change, so compare the link with the one in the planner's window. |
| "This planner is private" | Open the full link, including `?key=…`. |
| "Port 3000 is already in use" | The planner may already be running: open <http://localhost:3000>. Otherwise use another port. |
| "Not saved. Try again" | Start the planner again if it stopped, then select that message. Don't reload first, or you lose the unsaved change. |
| "Your saved trips couldn't be opened" | Check that the planner is running. If it is, `data/trips.json` may be damaged, so restore your backup. |

## How it works

The browser does all the planning. `server.js` only hands out the files and reads and writes your trips.

```
trip-planner/
├─ quickstart.bat       sets up and starts the planner on Windows
├─ start.cmd            starts it without the setup
├─ server.js            web server and storage
├─ merge.js             joins changes that two people make at once
├─ package.json
├─ tests/              planner and server checks
├─ data/
│  ├─ trips.json        your trips
│  └─ share-key.txt     key in the link for other devices
└─ public/
   ├─ index.html        page and local assets
   ├─ app.js            trip state, scheduling, budget and undo
   ├─ ui.js             navigation, itinerary, editors and print view
   ├─ planner.js        calendar, ideas, daily schedule, bookings and budget
   ├─ route.js          route, stops and place names on the map, and the timeline
   ├─ local.js          per-stop maps, local pins, filters and round trips
   ├─ transit.js        travel mode preferences and public transport directions
   ├─ rail-worker.js    offline train and subway route calculations
   ├─ rail-jp.js        Japanese railway network, loaded on demand
   ├─ local.css         local map controls
   ├─ japan.js          regional map detail loaded on demand
   ├─ atlas.js          map tiles, and the towns named on the map
   ├─ atlas-worker.js   draws the map tiles in the background
   ├─ *.css             interface, map and planner styles
   ├─ fonts/            DM Sans and DM Serif Display
   ├─ photos/           covers and destination photos
   ├─ gaia.svg          app icon
   ├─ store.js          talks to the server
   ├─ roads.js          looks up and keeps roads and ferry lines
   ├─ places.js         place search and route coordinates
   ├─ data.js           built-in places and ideas
   ├─ map.js            coastlines and borders around Iberia
   ├─ geography.js      regional roads, rivers and other features
   ├─ relief.webp       Iberian terrain shading
   ├─ world.json        outlines of the world's countries
   ├─ cities-large.txt  towns with 15,000 people or more
   ├─ cities-small.txt  smaller towns, from 500 people
   ├─ vendor/leaflet/   the Leaflet map library
   └─ htm-preact.js     the Preact and htm libraries
```

To change the app, edit a file in `public` and reload the page. After a change to `server.js`, restart the planner. Run `node --test` from the project folder for automated checks. The tests use temporary storage and in-memory trips.

### Loading and memory

- The browser keeps its copy of the app's files and only downloads the ones that changed.
- Detailed terrain for Iberia, detailed outlines of Japan and the Japanese railway network each load when a map first needs them.
- All local maps share one map and one drawing worker. The last eight cities keep their filters, hidden places and position until you reload the page.
- Up to 64 MB of recently drawn map tiles stay in memory. Street and satellite tiles are only kept by the browser's own cache, as long as each provider allows. The planner never downloads them in advance.
- Tiles and routes that are no longer needed are cancelled or skipped.

### Server addresses

| Request | What it does |
| --- | --- |
| `GET /api/trips` | Returns all trips, with their versions in the `X-Versions` header |
| `PUT /api/trips/<id>` | Saves one trip, replacing the one with that id. With `If-Match: <version>` it answers 409 if the trip changed since. With `{ base, trip }` as the body it joins your changes with the saved ones |
| `DELETE /api/trips/<id>` | Deletes one trip |

### Privacy and safety

The server answers this computer and, when shared, devices that have opened the link with the key. It refuses requests that come from other websites. Your trips are stored only on your computer. Fonts, photos, the standard map and town search are bundled locally. The following features use the internet.

- **Roads and ferries** use `routing.openstreetmap.de` for driving and walking and `overpass-api.de` for ferry lines. The main map sends two neighbouring stops’ coordinates. For driving or walking with **Round trip** on, a local map sends the base and visible pin coordinates in order to the [routing service](https://routing.openstreetmap.de/about.html). The requests omit names, dates and notes. Recent loops are cached in the browser for up to a week.
- **Public transport** calculates rail routes locally. Selecting **Departures** sends that leg’s coordinates to Google Maps.
- **Streets** downloads tiles for the visible area from OpenStreetMap.
- **Satellite** downloads tiles for the visible area from EOX. Japanese trips also use GSI aerial imagery at close zooms where available.

These services can see your internet address.

Opening an outside link from a saved idea takes you to that website.

The link is the only protection and the connection is not encrypted, so share the planner on a home network you trust. Don't put it on the internet or a public network.

## Limits

- Other devices can only use it on the same network, while your computer is running it.
- A trip can visit each town once.
- Costs are in euros, and distances are straight lines unless the road is known. Driving times leave out traffic and breaks.
- Built-in ideas exist only for some towns in Spain and Portugal. Their prices, durations and closing days, and the travel times between those towns, are samples that nobody has checked. Check them before you book.
- The route is an overview, not turn-by-turn directions. Nearby stops can overlap, so zoom in or use the itinerary. Detailed terrain and roads cover Iberia. Other regions use simpler country outlines and town labels.

## Credits

- Towns: [GeoNames](https://www.geonames.org), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Country outlines and Japan’s regional land, water, urban areas, [roads](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/roads/) and rail lines from [Natural Earth](https://www.naturalearthdata.com), public domain
- Street map and driving routes © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), routed with [OSRM](https://routing.openstreetmap.de/about.html)
- [EOxCloudless](https://cloudless.eox.at/) by [EOX IT Services GmbH](https://maps.eox.at/) contains modified Copernicus Sentinel data 2025, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The satellite layer is for noncommercial use.
- High-resolution Japan imagery from [GSI · 地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)
- [Leaflet](https://leafletjs.com) (BSD 2-Clause)
- [Preact](https://preactjs.com) (MIT) and [htm](https://github.com/developit/htm) (Apache 2.0)
- See [credits and licenses](CREDITS.md) for photos, local fonts and terrain data.

## License

Copyright (C) 2026 vero-nero

Gaia is free software: you can use, change and share it under the terms of the [GNU General Public License, version 3](LICENSE). If you share a changed version, you must make its source code available under the same license. It comes without any warranty.

This covers Gaia's own code. The photos, fonts, map data and bundled libraries keep their own licenses, listed in [CREDITS.md](CREDITS.md).
