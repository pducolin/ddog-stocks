// Script to fetch and store DDOG stock data and USD/EUR rates locally
// Supports both full fetch (5 years) and incremental updates (only new days)
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STOCK_DATA_FILE = path.join(DATA_DIR, 'ddog-stock-data.json');
const EXCHANGE_RATES_FILE = path.join(DATA_DIR, 'usd-eur-rates.json');

// Check if data files exist
async function dataExists() {
    try {
        await fs.access(STOCK_DATA_FILE);
        await fs.access(EXCHANGE_RATES_FILE);
        return true;
    } catch {
        return false;
    }
}

// Load existing data
async function loadExistingData() {
    try {
        const stockDataJson = await fs.readFile(STOCK_DATA_FILE, 'utf-8');
        const ratesJson = await fs.readFile(EXCHANGE_RATES_FILE, 'utf-8');
        return {
            stockData: JSON.parse(stockDataJson),
            exchangeRates: JSON.parse(ratesJson)
        };
    } catch (error) {
        return null;
    }
}

// Fetch DDOG stock data for a date range
async function fetchStockData(startDate, endDate, isIncremental = false) {
    if (isIncremental) {
        console.log('📊 Fetching new DDOG stock data...');
    } else {
        console.log('📊 Fetching 5 years of DDOG stock data...');
    }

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
        if (stockData.length > 0) {
            console.log(`   Date range: ${stockData[0].date} to ${stockData[stockData.length - 1].date}`);
        }

        return stockData;
    } catch (error) {
        console.error('❌ Error fetching stock data:', error.message);
        throw error;
    }
}

// Fetch historical USD to EUR exchange rates
async function fetchExchangeRates(startDate, endDate, isIncremental = false) {
    if (isIncremental) {
        console.log('💱 Fetching new USD to EUR exchange rates...');
    } else {
        console.log('💱 Fetching USD to EUR exchange rates...');
    }

    try {
        // Fetch current rate
        const currentResponse = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
        if (!currentResponse.ok) {
            throw new Error(`Failed to fetch current exchange rate: ${currentResponse.status}`);
        }
        const currentData = await currentResponse.json();
        const currentRate = currentData.rates.EUR;

        console.log(`✅ Current USD/EUR rate: ${currentRate.toFixed(4)}`);

        // For historical rates, sample every 30 days
        const dates = [];
        let currentDate = new Date(startDate);

        while (currentDate <= endDate) {
            dates.push(new Date(currentDate));
            currentDate.setDate(currentDate.getDate() + 30);
        }

        // Add end date if not already included
        if (dates.length === 0 || dates[dates.length - 1].getTime() !== endDate.getTime()) {
            dates.push(new Date(endDate));
        }

        console.log(`📅 Fetching rates for ${dates.length} sample dates...`);

        const ratesData = {};

        // Fetch rates for sample dates with delay to avoid rate limiting
        for (let i = 0; i < dates.length; i++) {
            const date = dates[i];
            const dateStr = date.toISOString().split('T')[0];

            try {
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
            currentRate: currentRate,
            historicalRates: ratesData,
            dataPoints: Object.keys(ratesData).length
        };
    } catch (error) {
        console.error('❌ Error fetching exchange rates:', error.message);
        throw error;
    }
}

// Merge new data with existing data
function mergeStockData(existingData, newData) {
    const existingDates = new Set(existingData.map(item => item.date));
    const merged = [...existingData];

    for (const item of newData) {
        if (!existingDates.has(item.date)) {
            merged.push(item);
        }
    }

    // Sort by timestamp
    merged.sort((a, b) => a.timestamp - b.timestamp);

    return merged;
}

function mergeExchangeRates(existingRates, newRates) {
    return {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        fetchedAt: new Date().toISOString(),
        currentRate: newRates.currentRate,
        historicalRates: {
            ...existingRates.historicalRates,
            ...newRates.historicalRates
        },
        dataPoints: Object.keys({
            ...existingRates.historicalRates,
            ...newRates.historicalRates
        }).length
    };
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
        const stockDataToSave = {
            symbol: 'DDOG',
            currency: 'USD',
            fetchedAt: new Date().toISOString(),
            dataPoints: stockData.length,
            startDate: stockData[0].date,
            endDate: stockData[stockData.length - 1].date,
            data: stockData
        };

        await fs.writeFile(STOCK_DATA_FILE, JSON.stringify(stockDataToSave, null, 2));
        console.log(`💾 Stock data saved to: ${STOCK_DATA_FILE}`);

        const exchangeRatesToSave = {
            baseCurrency: 'USD',
            targetCurrency: 'EUR',
            fetchedAt: new Date().toISOString(),
            currentRate: exchangeRates.currentRate,
            historicalRates: exchangeRates.historicalRates,
            dataPoints: exchangeRates.dataPoints
        };

        await fs.writeFile(EXCHANGE_RATES_FILE, JSON.stringify(exchangeRatesToSave, null, 2));
        console.log(`💾 Exchange rates saved to: ${EXCHANGE_RATES_FILE}`);

        // Create a metadata file
        const metadata = {
            lastUpdated: new Date().toISOString(),
            stockDataPoints: stockData.length,
            exchangeRateDataPoints: exchangeRates.dataPoints,
            dateRange: {
                start: stockData[0].date,
                end: stockData[stockData.length - 1].date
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
async function main(options = {}) {
    const silent = options.silent || false;

    if (!silent) {
        console.log('🚀 Starting data fetch process...\n');
    }

    try {
        await ensureDataDirectory();

        const exists = await dataExists();
        const existing = exists ? await loadExistingData() : null;

        let stockData, exchangeRates;

        if (!exists || options.force) {
            // Full fetch - get 5 years of data
            if (!silent) {
                console.log('📥 No existing data found. Fetching 5 years of historical data...\n');
            }

            const endDate = new Date();
            const startDate = new Date();
            startDate.setFullYear(startDate.getFullYear() - 5);

            const [newStockData, newExchangeRates] = await Promise.all([
                fetchStockData(startDate, endDate, false),
                fetchExchangeRates(startDate, endDate, false)
            ]);

            stockData = newStockData;
            exchangeRates = newExchangeRates;
        } else {
            // Incremental fetch - only get new data
            const lastDate = new Date(existing.stockData.endDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (lastDate >= today) {
                if (!silent) {
                    console.log('✅ Data is already up to date!');
                    console.log(`   Last update: ${existing.stockData.endDate}\n`);
                }
                return;
            }

            if (!silent) {
                console.log(`📥 Updating data from ${existing.stockData.endDate} to today...\n`);
            }

            // Fetch only new data
            const startDate = new Date(lastDate);
            startDate.setDate(startDate.getDate() + 1); // Start from day after last date

            const [newStockData, newExchangeRates] = await Promise.all([
                fetchStockData(startDate, today, true),
                fetchExchangeRates(startDate, today, true)
            ]);

            // Merge with existing data
            stockData = mergeStockData(existing.stockData.data, newStockData);
            exchangeRates = mergeExchangeRates(existing.exchangeRates, newExchangeRates);
        }

        await saveData(stockData, exchangeRates);

        if (!silent) {
            console.log('\n✨ Data fetch completed successfully!');
            console.log(`\n📊 Summary:`);
            console.log(`   Stock data: ${stockData.length} days`);
            console.log(`   Exchange rates: ${exchangeRates.dataPoints} sample dates`);
            console.log(`   Date range: ${stockData[0].date} to ${stockData[stockData.length - 1].date}`);
        }

        return {
            success: true,
            stockDataPoints: stockData.length,
            dateRange: {
                start: stockData[0].date,
                end: stockData[stockData.length - 1].date
            }
        };
    } catch (error) {
        console.error('\n❌ Data fetch failed:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// Run if executed directly
if (require.main === module) {
    main().then(result => {
        if (!result.success) {
            process.exit(1);
        }
    });
}

module.exports = { main, dataExists };
