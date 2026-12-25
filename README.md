# Weather app

Search for a city to see its current weather and a 5-day forecast.
Plain HTML, CSS and JavaScript, with no dependencies and no API key.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## What it demonstrates

- **fetch and async/await**: one request turns the city name into coordinates, a second gets the weather
- **Error handling**: separate messages for an empty search, an unknown city, and a failed request
- **Loading state**: a new search cancels any search still running
- **Responsive design**: forecast days are rows on phones and columns on wider screens

## Files

- `index.html`: page structure
- `style.css`: layout and styling
- `script.js`: API calls and page updates

Weather data by [Open-Meteo.com](https://open-meteo.com/).
