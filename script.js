const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// Open-Meteo describes conditions with WMO weather codes: [label, icon]
const WEATHER_CODES = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Freezing fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Light freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Light freezing rain", "🌧️"],
  67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Light snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm, hail", "⛈️"],
  99: ["Thunderstorm, heavy hail", "⛈️"],
};

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const statusText = document.getElementById("status");
const result = document.getElementById("result");
const forecastList = document.getElementById("forecast");
const dayTemplate = document.getElementById("day-template");

// Lets us cancel a search that is still running when a new one starts
let currentSearch = null;

form.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the browser reloading the page
  searchWeather(input.value.trim());
});

async function searchWeather(cityName) {
  if (currentSearch) currentSearch.abort();

  if (!cityName) {
    showStatus("Enter a city name to search.", "error");
    return;
  }

  const search = new AbortController();
  currentSearch = search;
  showStatus("Loading weather…", "loading");

  try {
    const city = await findCity(cityName, search.signal);
    if (!city) {
      showStatus(`City not found: “${cityName}”. Check the spelling and try again.`, "error");
      return;
    }

    const weather = await getWeather(city, search.signal);
    showWeather(city, weather);
  } catch (error) {
    // A newer search replaced this one, so there is nothing to report
    if (search.signal.aborted) return;

    console.error(error);
    showStatus("Couldn’t load the weather. Check your connection and try again.", "error");
  }
}

// ---------- API calls ----------

async function fetchJson(url, params, signal) {
  // URLSearchParams safely encodes spaces and accents, e.g. "São Paulo"
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, { signal });

  // fetch only rejects on network failure, so check for HTTP errors ourselves
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return response.json();
}

// The forecast API needs coordinates, so turn the city name into a place first.
// Returns undefined if nothing matches: the API then leaves out "results".
async function findCity(name, signal) {
  const data = await fetchJson(GEOCODING_URL, { name, count: 1, language: "en" }, signal);
  return data.results?.[0];
}

function getWeather(city, signal) {
  return fetchJson(FORECAST_URL, {
    latitude: city.latitude,
    longitude: city.longitude,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto", // use the city's own timezone for its days
    forecast_days: 5,
  }, signal);
}

// ---------- Updating the page ----------

// type is "loading" or "error"
function showStatus(message, type) {
  result.hidden = true;
  statusText.hidden = false;
  statusText.className = type;
  statusText.textContent = message;
}

function showWeather(city, { current, daily }) {
  const [label, icon] = describe(current.weather_code, current.is_day === 1);

  setText("place", city.name);
  setText("region", [city.admin1, city.country].filter(Boolean).join(", "));
  setText("temperature", degrees(current.temperature_2m));
  setText("condition", `${icon} ${label}`);
  setText("feels-like", degrees(current.apparent_temperature));
  setText("humidity", `${current.relative_humidity_2m}%`);
  setText("wind", `${Math.round(current.wind_speed_10m)} km/h`);

  // The API returns one array per measurement; the same index is the same day
  const days = daily.time.map((date, i) => createDay({
    name: i === 0 ? "Today" : weekday(date),
    code: daily.weather_code[i],
    high: daily.temperature_2m_max[i],
    low: daily.temperature_2m_min[i],
    rain: daily.precipitation_probability_max[i],
  }));
  forecastList.replaceChildren(...days);

  statusText.hidden = true;
  result.hidden = false;
}

function createDay({ name, code, high, low, rain }) {
  const day = dayTemplate.content.cloneNode(true);
  const [label, icon] = describe(code);

  day.querySelector(".day-name").textContent = name;
  day.querySelector(".day-icon").textContent = icon;
  day.querySelector(".day-label").textContent = label;
  day.querySelector(".day-high").textContent = degrees(high);
  day.querySelector(".day-low").textContent = degrees(low);
  day.querySelector(".day-rain").textContent = rain === null ? "" : `${rain}% rain`;
  return day;
}

// ---------- Helpers ----------

// textContent (not innerHTML) means API text can never run as HTML
function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function describe(code, isDay = true) {
  const [label, icon] = WEATHER_CODES[code] ?? ["Unknown", "❔"];
  // No sun in the icon at night
  return [label, !isDay && code <= 1 ? "🌙" : icon];
}

function degrees(value) {
  // "+ 0" turns -0 into 0, so -0.3 doesn't show as "-0°C"
  return `${Math.round(value) + 0}°C`;
}

function weekday(date) {
  // "2026-12-25" is parsed as UTC, so format in UTC to keep the same day
  return new Date(date).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" });
}
