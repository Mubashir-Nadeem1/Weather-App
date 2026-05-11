const refreshInterval = 10 * 60 * 1000;
const preferredCountry = "PK";
const locationStorageKey = "weatherLocationCache";

/* =========================
   ELEMENTS
========================= */
const cityInput = document.getElementById("cityInput");
const searchForm = document.getElementById("searchForm");
const searchBtn = document.getElementById("searchBtn");
const statusMessage = document.getElementById("statusMessage");

const cityName = document.getElementById("cityName");
const displayDate = document.getElementById("displayDate");

const tempEl = document.querySelector(".temp h1");
const iconEl = document.querySelector(".temp img");
const conditionEl = document.querySelector(".condition");

const humidityEl = document.querySelector(".stats div:nth-child(1) b");
const windEl = document.querySelector(".stats div:nth-child(2) b");

const forecastContainer = document.getElementById("forecastContainer");
const dateInput = document.getElementById("weatherDate");

/* store forecast globally */
let forecastCache = null;
let activeCity = "";
let refreshTimer = null;
let activeRequest = null;
const locationCache = loadLocationCache();

/* =========================
   SEARCH EVENT
========================= */
searchForm.addEventListener("submit", function (event) {
  event.preventDefault();
  getWeather();
});

/* =========================
   MAIN FETCH FUNCTION
========================= */
async function getWeather() {

  const city = cityInput.value.trim();
  if (!city) return;

  await fetchWeather(city);
}

async function fetchWeather(city, isAutoRefresh = false) {

  if (activeRequest) {
    activeRequest.abort();
  }

  activeRequest = new AbortController();

  const fetchOptions = {
    cache: "no-store",
    signal: activeRequest.signal
  };

  try {

    if (!isAutoRefresh) {
      setLoading(true);
    }

    const location = await getLocation(city, fetchOptions);

    if (!location) {
      showMessage("City not found. Try a nearby city or check spelling.", "error");
      return;
    }

    const weatherURL =
      `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean` +
      `&temperature_unit=celsius&wind_speed_unit=kmh&forecast_days=5&timezone=${encodeURIComponent(location.timezone || "auto")}`;

    const weatherRes = await fetch(weatherURL, fetchOptions);
    const weather = await weatherRes.json();

    if (weather.error || !weather.current) {
      showMessage(weather.reason || "Weather data not found", "error");
      return;
    }

    updateCurrentUI(weather, location);
    buildForecast(weather);
    syncDateInput(weather);
    showMessage(`Showing latest weather for ${location.name}, ${location.country}.`);

    activeCity = city;
    startAutoRefresh();
    forecastCache = weather;

  } catch (err) {
    if (err.name === "AbortError") return;

    showMessage("Unable to fetch live weather. Please check your internet connection.", "error");
  } finally {
    if (!isAutoRefresh) {
      setLoading(false);
    }
  }
}

async function getLocation(city, fetchOptions) {

  const cacheKey = city.toLowerCase();

  if (locationCache.has(cacheKey)) {
    return locationCache.get(cacheKey);
  }

  const encodedCity = encodeURIComponent(city);
  const geocodeURL =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodedCity}&count=10&language=en&format=json`;

  const geocodeRes = await fetch(geocodeURL, fetchOptions);
  const geocodeData = await geocodeRes.json();
  const location = selectBestLocation(geocodeData.results);

  if (location) {
    locationCache.set(cacheKey, location);
    saveLocationCache();
  }

  return location;
}

function selectBestLocation(results) {

  if (!results || !results.length) return null;

  return results.find(location => location.country_code === preferredCountry) || results[0];
}

function setLoading(isLoading) {

  searchBtn.disabled = isLoading;
  searchBtn.innerHTML = isLoading
    ? `<i class="fa fa-spinner fa-spin"></i>`
    : `<i class="fa fa-search"></i>`;

  if (isLoading) {
    displayDate.textContent = "Loading latest weather...";
    showMessage("Fetching latest weather...");
  }
}

function showMessage(message, type = "") {

  statusMessage.textContent = message;
  statusMessage.className = type ? `status-message ${type}` : "status-message";
}

function loadLocationCache() {

  try {
    const savedCache = JSON.parse(localStorage.getItem(locationStorageKey)) || {};

    return new Map(Object.entries(savedCache));
  } catch (err) {
    return new Map();
  }
}

function saveLocationCache() {

  try {
    localStorage.setItem(
      locationStorageKey,
      JSON.stringify(Object.fromEntries(locationCache))
    );
  } catch (err) {
    // Ignore storage errors; caching is only a speed improvement.
  }
}

/* =========================
   CURRENT WEATHER UI
========================= */
function updateCurrentUI(data, location) {

  cityName.textContent = location.name;

  tempEl.textContent = Math.round(data.current.temperature_2m) + "°C";

  conditionEl.textContent = getWeatherInfo(data.current.weather_code).description;

  humidityEl.textContent = Math.round(data.current.relative_humidity_2m) + "%";
  windEl.textContent = Math.round(data.current.wind_speed_10m) + " km/h";

  iconEl.src =
    `https://openweathermap.org/img/wn/${getWeatherInfo(data.current.weather_code, data.current.is_day).icon}@4x.png`;
  iconEl.alt = conditionEl.textContent;

  displayDate.textContent = "Updated " + formatWeatherTime(data.current.time);
}

function startAutoRefresh() {
  clearInterval(refreshTimer);

  refreshTimer = setInterval(function () {
    if (activeCity) {
      fetchWeather(activeCity, true);
    }
  }, refreshInterval);
}

/* =========================
   REAL 5-DAY FORECAST
========================= */
function buildForecast(data) {

  forecastContainer.innerHTML = "";

  data.daily.time.forEach((date, index) => {
    createForecastRow(date, getDailyWeather(data, index));
  });
}

function syncDateInput(data) {

  dateInput.min = data.daily.time[0];
  dateInput.max = data.daily.time[data.daily.time.length - 1];

  if (!data.daily.time.includes(dateInput.value)) {
    dateInput.value = "";
  }
}

/* =========================
   CREATE FORECAST ROW
========================= */
function createForecastRow(date, data) {

  const row = document.createElement("div");
  row.className = "row";

  row.innerHTML = `
    <span>${formatDate(date)}</span>
    <img src="https://openweathermap.org/img/wn/${data.icon}@2x.png" alt="${data.description}">
    <b>${Math.round(data.tempMax)}°/${Math.round(data.tempMin)}°</b>
    <small>${Math.round(data.humidity)}%</small>
  `;

  forecastContainer.appendChild(row);
}

/* =========================
   DATE FILTER (FORECAST VIEW)
========================= */
dateInput.addEventListener("change", function () {

  if (!forecastCache) return;

  const selected = this.value;

  if (!selected) {
    buildForecast(forecastCache);
    return;
  }

  const index = forecastCache.daily.time.indexOf(selected);

  forecastContainer.innerHTML = "";

  if (index >= 0) {
    createForecastRow(selected, getDailyWeather(forecastCache, index));
  }
});

/* =========================
   FORMAT DATE
========================= */
function formatDate(dateStr) {

  const d = new Date(dateStr + "T00:00:00");

  const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

  return `${d.getDate()} ${days[d.getDay()]}`;
}

function formatWeatherTime(timeStr) {

  const localTime = new Date(timeStr);

  return localTime.toLocaleString("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getDailyWeather(data, index) {

  const weather = getWeatherInfo(data.daily.weather_code[index], 1);

  return {
    icon: weather.icon,
    description: weather.description,
    tempMax: data.daily.temperature_2m_max[index],
    tempMin: data.daily.temperature_2m_min[index],
    humidity: data.daily.relative_humidity_2m_mean[index]
  };
}

function getWeatherInfo(code, isDay = 1) {

  const dayNight = isDay ? "d" : "n";

  if (code === 0) {
    return { description: "clear sky", icon: `01${dayNight}` };
  }

  if ([1, 2].includes(code)) {
    return { description: "partly cloudy", icon: `02${dayNight}` };
  }

  if (code === 3) {
    return { description: "cloudy", icon: `04${dayNight}` };
  }

  if ([45, 48].includes(code)) {
    return { description: "fog", icon: `50${dayNight}` };
  }

  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67].includes(code)) {
    return { description: "rain", icon: `10${dayNight}` };
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { description: "snow", icon: `13${dayNight}` };
  }

  if ([80, 81, 82].includes(code)) {
    return { description: "showers", icon: `09${dayNight}` };
  }

  if ([95, 96, 99].includes(code)) {
    return { description: "thunderstorm", icon: `11${dayNight}` };
  }

  return { description: "weather data", icon: `03${dayNight}` };
}
