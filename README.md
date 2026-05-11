# Mubashir Weather App

A responsive weather app built with HTML, CSS, and vanilla JavaScript.

## Features

- Search weather by city name
- Press Enter or click the search button to fetch weather
- Current temperature, humidity, wind speed, and weather condition
- 5-day forecast with daily high and low temperatures
- Forecast date filter
- City coordinate caching for faster repeated searches
- Uses Open-Meteo weather and geocoding APIs

## Run Locally

Open `index.html` in a browser.

For a local server, from this folder you can run:

```bash
npx serve .
```

## Deploy

This is a static website. You can deploy the folder directly.

### Netlify

1. Go to Netlify and create a new site.
2. Drag and drop this project folder.
3. No build command is required.
4. Publish directory: `.`

### Vercel

1. Import the project into Vercel.
2. Framework preset: Other.
3. No build command is required.
4. Output directory: `.`

### GitHub Pages

1. Push these files to a GitHub repository.
2. Open repository Settings.
3. Go to Pages.
4. Deploy from the main branch root folder.

## Notes

The app uses public API calls from the browser, so no secret API key is required.
