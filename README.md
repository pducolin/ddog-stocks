# DDOG Stock Price Viewer (EUR)

A web application that displays Datadog (DDOG) stock prices over time, converted to EUR using locally cached historical data.

## Features

- 📈 Interactive line chart showing DDOG stock prices in EUR
- 📊 Key statistics: current price, change, high/low, average
- 🕐 Multiple time ranges with Google Finance-style buttons: 1W, 1M, 3M, 6M, 1Y, 5Y
- 💱 Historical USD to EUR conversion with intelligent interpolation
- 💾 **Local data storage** - 5 years of historical data cached locally
- 🚀 **Fast loading** - no API rate limits or network delays
- 📴 Works offline after initial data download
- 🎨 Beautiful, responsive design with smooth animations

## Quick Start

### 1. Install Dependencies

```bash
cd ~/apps/ddog-stocks
yarn install
```

### 2. Download Historical Data (Required First Time)

Download 5 years of DDOG stock data and USD/EUR exchange rates:

```bash
yarn fetch-data
```

**What this does:**
- Fetches 5 years of daily DDOG stock prices from Yahoo Finance
- Downloads historical USD to EUR exchange rates
- Stores everything locally in `data/` directory
- Takes about 30-60 seconds
- Only needs to be run once (or when you want to update data)

**Output example:**
```
📊 Fetching DDOG stock data...
✅ Fetched 1,260 days of DDOG stock data
💱 Fetching USD to EUR exchange rates...
✅ Exchange rates fetched successfully
💾 Stock data saved to: data/ddog-stock-data.json
💾 Exchange rates saved to: data/usd-eur-rates.json
```

### 3. Start the Server

```bash
yarn start
```

Then open: **`http://localhost:3000`**

The server will automatically load the cached data and serve it to the frontend.

## How It Works

### Architecture

```
┌─────────────────┐
│   Frontend      │
│   (Browser)     │
│   - Chart.js    │
│   - Time btns   │
└────────┬────────┘
         │
         │ HTTP GET /api/stock/DDOG
         │ HTTP GET /api/exchange-rate
         │
┌────────▼────────┐
│  Proxy Server   │
│  (Express)      │
│  - Serves data  │
│  - Applies EUR  │
└────────┬────────┘
         │
         │ Read JSON
         │
┌────────▼────────┐
│   data/         │
│   ├── ddog-     │
│   │   stock-    │
│   │   data.json │
│   └── usd-eur-  │
│       rates.json│
└─────────────────┘
```

### Data Flow

1. **Frontend** requests stock data for a specific time range (e.g., "Last 3 months")
2. **Proxy server** reads from cached JSON files
3. **Server filters** data to the requested time range
4. **Server applies** USD to EUR conversion using historical rates (with interpolation for missing dates)
5. **Frontend receives** pre-converted EUR prices and displays them

### Exchange Rate Interpolation

The exchange rate system is smart:
- Stores rates for ~60 sample dates (every 30 days) to minimize API calls
- Interpolates rates for dates between samples
- Falls back to current rate for recent dates

## Scripts

| Script | Command | Description |
|--------|---------|-------------|
| **fetch-data** | `yarn fetch-data` | Download 5 years of stock data and exchange rates |
| **start** | `yarn start` | Start the proxy server (default: port 3000) |
| **dev** | `yarn dev` | Same as start (alias) |

## API Endpoints

The proxy server exposes these endpoints:

| Endpoint | Description |
|----------|-------------|
| `GET /api/stock/:symbol?period1=X&period2=Y` | Get stock data in EUR for date range |
| `GET /api/exchange-rate` | Get current USD to EUR rate |
| `GET /api/cache-status` | Check if data is cached and last update time |

## Data Storage

Data is stored in the `data/` directory:

```
data/
├── ddog-stock-data.json     # 5 years of DDOG prices (USD)
├── usd-eur-rates.json       # Historical USD/EUR rates
└── metadata.json            # Cache metadata (update times, counts)
```

**File sizes:**
- `ddog-stock-data.json`: ~500 KB
- `usd-eur-rates.json`: ~10 KB
- Total: ~510 KB

## Updating Data

To refresh the data with latest prices:

```bash
yarn fetch-data
```

Then restart the server:

```bash
yarn start
```

**Recommendation:** Update data weekly or monthly to keep prices current.

## Customization

### Change Stock Symbol

Edit `fetch-data.js` and `proxy-server.js` to support additional symbols:

```javascript
// In fetch-data.js, modify the URL
const url = `https://query2.finance.yahoo.com/v8/finance/chart/YOUR_SYMBOL?...`;
```

### Change Time Ranges

Edit `index.html` to modify the time range buttons:

```html
<button class="time-btn" data-days="14">2W</button>
<button class="time-btn" data-days="60">2M</button>
```

### Change Colors

Update CSS in `index.html`:

```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

## Troubleshooting

### "No cached data available"

**Problem:** Server starts but shows "No cached data found" error.

**Solution:** Run `yarn fetch-data` first to download the data.

### "Failed to fetch stock data"

**Problem:** fetch-data script fails during download.

**Possible causes:**
- Network connection issues
- Yahoo Finance API rate limiting
- Exchange rate API rate limiting

**Solution:**
- Check your internet connection
- Wait a few minutes and try again
- The script has built-in delays to respect rate limits

### Port 3000 already in use

**Problem:** Another service is using port 3000.

**Solution:** Edit `proxy-server.js` and change the port:

```javascript
const PORT = 3001; // Or any available port
```

## Data Sources

- **Stock prices:** [Yahoo Finance](https://finance.yahoo.com) (free, no API key)
- **Exchange rates:**
  - Current: [ExchangeRate-API](https://www.exchangerate-api.com/) (free)
  - Historical: [Frankfurter](https://www.frankfurter.app/) (free, open source)

## Browser Compatibility

Works in all modern browsers:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Chart.js
- **Backend:** Node.js, Express
- **Data:** JSON files
- **Dependencies:** express, node-fetch

## Future Enhancements

- [ ] Multiple stock symbols support
- [ ] Export data to CSV
- [ ] Technical indicators (SMA, EMA, RSI)
- [ ] Dark mode toggle
- [ ] Mobile app (PWA)
- [ ] Auto-update data on schedule
- [ ] Database storage (SQLite)
- [ ] Candlestick charts

## Contributing

We welcome contributions! 🎉

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on:
- Reporting issues
- Submitting pull requests
- Development setup
- Code style

Quick start for contributors:
```bash
# Fork and clone the repo
git clone https://github.com/YOUR_USERNAME/ddog-stocks.git
cd ddog-stocks

# Install and run
yarn install
yarn start
```

## License

MIT - Feel free to use and modify!

## Performance

- Initial load: ~50ms (serving from local cache)
- Data size: ~500 KB cached
- Memory usage: ~50 MB
- No external API calls after initial download
- Works completely offline

## Security

- No API keys stored
- No sensitive data
- Read-only access to public market data
- Local-only data storage
