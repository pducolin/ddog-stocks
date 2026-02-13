// Script to fetch and store 5 years of DDOG stock data and USD/EUR rates locally
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STOCK_DATA_FILE = path.join(DATA_DIR, 'ddog-stock-data.json');
const EXCHANGE_RATES_FILE = path.join(DATA_DIR, 'usd-eur-rates.json');

// Fetch DDOG stock data for the past 5 years
async function fetchStockData() {
    console.log('📊 Fetching DDOG stock data...');

    const endDate = new Date();
    const startDate = new Date();
    startDate.setFullYear(startDate.getFullYear() - 5);

    const period1 = Math.floor(startDate.getTime() / 1000);
    const period2 = Math.floor(endDate.getTime() / 1000);

    const url = `https://query2.finance.yahoo.com/v8/finance/chart/DDOG?period1=${period1}&period2=${period2}&interval=1d`;

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to fetch stock data: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        const result = data.chart.result[0];
        const timestamps = result.timestamp;
        const quotes = result.indicators.quote[0];

        // Process and format the data
        const stockData = timestamps.map((timestamp, index) => ({
            date: new Date(timestamp * 1000).toISOString().split('T')[0],
            timestamp: timestamp,
            open: quotes.open[index],
            high: quotes.high[index],
            low: quotes.low[index],
            close: quotes.close[index],
            volume: quotes.volume[index]
        })).filter(item => item.close !== null);

        console.log(`✅ Fetched ${stockData.length} days of DDOG stock data`);
        console.log(`   Date range: ${stockData[0].date} to ${stockData[stockData.length - 1].date}`);

        return {
            symbol: 'DDOG',
            currency: 'USD',
            fetchedAt: new Date().toISOString(),
            dataPoints: stockData.length,
            startDate: stockData[0].date,
            endDate: stockData[stockData.length - 1].date,
            data: stockData
        };
    } catch (error) {
        console.error('❌ Error fetching stock data:', error.message);
        throw error;
    }
}

// Fetch historical USD to EUR exchange rates
async function fetchExchangeRates() {
    console.log('💱 Fetching USD to EUR exchange rates...');

    const endDate = new Date();
    const startDate = new Date();
    startDate.setFullYear(startDate.getFullYear() - 5);

    try {
        // Use exchangerate.host API for historical data (free, no API key required)
        const ratesData = {};

        // Fetch current rate
        const currentResponse = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
        if (!currentResponse.ok) {
            throw new Error(`Failed to fetch current exchange rate: ${currentResponse.status}`);
        }
        const currentData = await currentResponse.json();
        const currentRate = currentData.rates.EUR;

        console.log(`✅ Current USD/EUR rate: ${currentRate.toFixed(4)}`);

        // For historical rates, we'll use a simplified approach:
        // Fetch rates for key dates and interpolate for missing dates
        const dates = [];
        let currentDate = new Date(startDate);

        // Sample every 30 days to avoid rate limiting
        while (currentDate <= endDate) {
            dates.push(new Date(currentDate));
            currentDate.setDate(currentDate.getDate() + 30);
        }

        console.log(`📅 Fetching rates for ${dates.length} sample dates...`);

        // Fetch rates for sample dates with delay to avoid rate limiting
        for (let i = 0; i < dates.length; i++) {
            const date = dates[i];
            const dateStr = date.toISOString().split('T')[0];

            try {
                // Use frankfurter.app for historical rates (free, no API key)
                const url = `https://api.frankfurter.app/${dateStr}?from=USD&to=EUR`;
                const response = await fetch(url);

                if (response.ok) {
                    const data = await response.json();
                    ratesData[dateStr] = data.rates.EUR;
                    process.stdout.write(`\r   Progress: ${i + 1}/${dates.length} dates fetched`);
                }

                // Add delay to respect rate limits
                await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
                console.error(`\n⚠️  Failed to fetch rate for ${dateStr}:`, error.message);
            }
        }

        console.log('\n✅ Exchange rates fetched successfully');

        return {
            baseCurrency: 'USD',
            targetCurrency: 'EUR',
            fetchedAt: new Date().toISOString(),
            currentRate: currentRate,
            historicalRates: ratesData,
            dataPoints: Object.keys(ratesData).length
        };
    } catch (error) {
        console.error('❌ Error fetching exchange rates:', error.message);
        throw error;
    }
}

// Ensure data directory exists
async function ensureDataDirectory() {
    try {
        await fs.mkdir(DATA_DIR, { recursive: true });
        console.log('📁 Data directory ready');
    } catch (error) {
        console.error('❌ Error creating data directory:', error);
        throw error;
    }
}

// Save data to JSON files
async function saveData(stockData, exchangeRates) {
    try {
        await fs.writeFile(STOCK_DATA_FILE, JSON.stringify(stockData, null, 2));
        console.log(`💾 Stock data saved to: ${STOCK_DATA_FILE}`);

        await fs.writeFile(EXCHANGE_RATES_FILE, JSON.stringify(exchangeRates, null, 2));
        console.log(`💾 Exchange rates saved to: ${EXCHANGE_RATES_FILE}`);

        // Create a metadata file
        const metadata = {
            lastUpdated: new Date().toISOString(),
            stockDataPoints: stockData.dataPoints,
            exchangeRateDataPoints: exchangeRates.dataPoints,
            dateRange: {
                start: stockData.startDate,
                end: stockData.endDate
            }
        };

        await fs.writeFile(
            path.join(DATA_DIR, 'metadata.json'),
            JSON.stringify(metadata, null, 2)
        );
        console.log('📋 Metadata saved');
    } catch (error) {
        console.error('❌ Error saving data:', error);
        throw error;
    }
}

// Main execution
async function main() {
    console.log('🚀 Starting data fetch process...\n');

    try {
        await ensureDataDirectory();

        const [stockData, exchangeRates] = await Promise.all([
            fetchStockData(),
            fetchExchangeRates()
        ]);

        await saveData(stockData, exchangeRates);

        console.log('\n✨ Data fetch completed successfully!');
        console.log(`\n📊 Summary:`);
        console.log(`   Stock data: ${stockData.dataPoints} days`);
        console.log(`   Exchange rates: ${exchangeRates.dataPoints} sample dates`);
        console.log(`   Date range: ${stockData.startDate} to ${stockData.endDate}`);
        console.log(`\n💡 Run 'yarn start' to use the cached data`);
    } catch (error) {
        console.error('\n❌ Data fetch failed:', error.message);
        process.exit(1);
    }
}

// Run if executed directly
if (require.main === module) {
    main();
}

module.exports = { fetchStockData, fetchExchangeRates };
