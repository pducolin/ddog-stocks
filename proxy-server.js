// Proxy server that serves locally cached stock data
const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { main: fetchData, dataExists } = require('./fetch-data');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const STOCK_DATA_FILE = path.join(DATA_DIR, 'ddog-stock-data.json');
const EXCHANGE_RATES_FILE = path.join(DATA_DIR, 'usd-eur-rates.json');

// Serve static files
app.use(express.static(__dirname));

// CORS middleware
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// Load cached data
let cachedStockData = null;
let cachedExchangeRates = null;

async function loadCachedData() {
    try {
        const stockDataJson = await fs.readFile(STOCK_DATA_FILE, 'utf-8');
        cachedStockData = JSON.parse(stockDataJson);
        console.log(`✅ Loaded ${cachedStockData.dataPoints} days of stock data from cache`);

        const ratesJson = await fs.readFile(EXCHANGE_RATES_FILE, 'utf-8');
        cachedExchangeRates = JSON.parse(ratesJson);
        console.log(`✅ Loaded ${cachedExchangeRates.dataPoints} exchange rate data points from cache`);

        return true;
    } catch (error) {
        console.error('⚠️  No cached data found. Run "yarn fetch-data" to download data.');
        return false;
    }
}

// Get exchange rate for a specific date (with interpolation)
function getExchangeRateForDate(dateStr) {
    if (!cachedExchangeRates) {
        return cachedExchangeRates?.currentRate || 0.92; // Fallback
    }

    const historicalRates = cachedExchangeRates.historicalRates;

    // If we have exact rate for this date
    if (historicalRates[dateStr]) {
        return historicalRates[dateStr];
    }

    // Find closest dates and interpolate
    const dates = Object.keys(historicalRates).sort();
    const targetDate = new Date(dateStr);

    let beforeDate = null;
    let afterDate = null;

    for (const date of dates) {
        const currentDate = new Date(date);
        if (currentDate <= targetDate) {
            beforeDate = date;
        }
        if (currentDate >= targetDate && !afterDate) {
            afterDate = date;
            break;
        }
    }

    // If date is before all our data, use first rate
    if (!beforeDate && afterDate) {
        return historicalRates[afterDate];
    }

    // If date is after all our data, use current rate
    if (beforeDate && !afterDate) {
        return cachedExchangeRates.currentRate;
    }

    // Interpolate between two dates
    if (beforeDate && afterDate) {
        const beforeRate = historicalRates[beforeDate];
        const afterRate = historicalRates[afterDate];

        const beforeTime = new Date(beforeDate).getTime();
        const afterTime = new Date(afterDate).getTime();
        const targetTime = targetDate.getTime();

        const ratio = (targetTime - beforeTime) / (afterTime - beforeTime);
        return beforeRate + (afterRate - beforeRate) * ratio;
    }

    return cachedExchangeRates.currentRate; // Ultimate fallback
}

// API endpoint for stock data with exchange rate conversion
app.get('/api/stock/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { period1, period2 } = req.query;

        if (symbol !== 'DDOG') {
            return res.status(400).json({ error: 'Only DDOG symbol is supported' });
        }

        if (!cachedStockData) {
            return res.status(503).json({
                error: 'No cached data available. Run "yarn fetch-data" first.'
            });
        }

        // Filter data based on requested time range
        const startTimestamp = parseInt(period1);
        const endTimestamp = parseInt(period2);

        const filteredData = cachedStockData.data.filter(item => {
            return item.timestamp >= startTimestamp && item.timestamp <= endTimestamp;
        });

        // Convert to EUR
        const convertedData = filteredData.map(item => {
            const exchangeRate = getExchangeRateForDate(item.date);
            return {
                date: item.date,
                timestamp: item.timestamp,
                open: item.open * exchangeRate,
                high: item.high * exchangeRate,
                low: item.low * exchangeRate,
                close: item.close * exchangeRate,
                volume: item.volume,
                exchangeRate: exchangeRate
            };
        });

        res.json({
            symbol: 'DDOG',
            currency: 'EUR',
            dataPoints: convertedData.length,
            data: convertedData,
            cached: true,
            cacheDate: cachedStockData.fetchedAt
        });
    } catch (error) {
        console.error('Error serving stock data:', error);
        res.status(500).json({ error: 'Failed to serve stock data' });
    }
});

// API endpoint for current exchange rate
app.get('/api/exchange-rate', async (req, res) => {
    try {
        if (!cachedExchangeRates) {
            return res.status(503).json({
                error: 'No cached exchange rate data available. Run "yarn fetch-data" first.'
            });
        }

        res.json({
            base: 'USD',
            rates: {
                EUR: cachedExchangeRates.currentRate
            },
            cached: true,
            cacheDate: cachedExchangeRates.fetchedAt
        });
    } catch (error) {
        console.error('Error serving exchange rate:', error);
        res.status(500).json({ error: 'Failed to serve exchange rate' });
    }
});

// API endpoint to check cache status
app.get('/api/cache-status', async (req, res) => {
    try {
        const metadataPath = path.join(DATA_DIR, 'metadata.json');
        const metadataJson = await fs.readFile(metadataPath, 'utf-8');
        const metadata = JSON.parse(metadataJson);

        res.json({
            cached: true,
            ...metadata
        });
    } catch (error) {
        res.json({
            cached: false,
            message: 'No cached data available. Run "yarn fetch-data" to download data.'
        });
    }
});

// Start server
app.listen(PORT, async () => {
    console.log(`\n🚀 DDOG Stock Viewer Server`);
    console.log(`📍 Server running at http://localhost:${PORT}`);
    console.log(`📊 Open http://localhost:${PORT}/index.html to view the app\n`);

    // Check if data exists
    const exists = await dataExists();

    if (!exists) {
        console.log('📥 No data found. Fetching initial data (this may take a minute)...\n');
        const result = await fetchData({ silent: false });

        if (result.success) {
            await loadCachedData();
            console.log(`\n✨ Ready to serve cached data!`);
            console.log(`   Date range: ${cachedStockData.startDate} to ${cachedStockData.endDate}`);
            console.log(`   Stock data points: ${cachedStockData.dataPoints}`);
            console.log(`   Exchange rate points: ${cachedExchangeRates.dataPoints}\n`);
        } else {
            console.log(`\n❌ Failed to fetch data. Please run "yarn fetch-data" manually.\n`);
        }
    } else {
        // Data exists, try to update it
        console.log('🔄 Checking for updates...\n');
        await fetchData({ silent: true });

        const loaded = await loadCachedData();

        if (loaded) {
            console.log(`\n✨ Ready to serve cached data!`);
            console.log(`   Date range: ${cachedStockData.startDate} to ${cachedStockData.endDate}`);
            console.log(`   Stock data points: ${cachedStockData.dataPoints}`);
            console.log(`   Exchange rate points: ${cachedExchangeRates.dataPoints}\n`);
        }
    }
});
