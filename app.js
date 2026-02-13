let chart = null;
let currentData = null;
let currentDataUSD = null;
let currentExchangeRate = null;
let currentTimeRange = 30; // Default to 1 month
let showUSD = false;

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    // Set up time range button listeners
    const timeButtons = document.querySelectorAll('.time-btn:not(#toggleUSD)');
    timeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all buttons
            timeButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            btn.classList.add('active');
            // Update current time range
            currentTimeRange = parseInt(btn.dataset.days);
            // Load new data
            loadStockData();
        });
    });

    // Set up USD toggle button
    document.getElementById('toggleUSD').addEventListener('click', () => {
        showUSD = !showUSD;
        const btn = document.getElementById('toggleUSD');
        btn.textContent = showUSD ? '- USD' : '+ USD';
        btn.style.background = showUSD ? '#1a73e8' : '#f8f9fa';
        btn.style.color = showUSD ? '#fff' : '#5f6368';

        if (currentData && currentDataUSD) {
            updateChart(currentData, currentDataUSD);
            updatePriceDisplay(currentData, currentDataUSD);
            updateStats(currentData, currentDataUSD, currentExchangeRate);
        }
    });

    // Initial load
    loadStockData();
});

async function loadStockData() {
    const loadingEl = document.getElementById('loading');
    const errorEl = document.getElementById('error');

    loadingEl.style.display = 'block';
    errorEl.style.display = 'none';

    try {
        // Calculate date range
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - currentTimeRange);

        // Fetch stock data and exchange rate in parallel
        const [stockData, exchangeRate] = await Promise.all([
            fetchStockData('DDOG', startDate, endDate),
            fetchExchangeRate()
        ]);

        // Data is already in EUR from the backend
        currentData = stockData.eur;
        currentDataUSD = stockData.usd;
        currentExchangeRate = exchangeRate;

        // Update chart and stats
        updateChart(currentData, currentDataUSD);
        updatePriceDisplay(currentData, currentDataUSD);
        updateStats(currentData, currentDataUSD, exchangeRate);

        loadingEl.style.display = 'none';
    } catch (error) {
        console.error('Error loading stock data:', error);
        errorEl.textContent = `Error: ${error.message}`;
        errorEl.style.display = 'block';
        loadingEl.style.display = 'none';
    }
}

async function fetchStockData(symbol, startDate, endDate) {
    // Using local backend with cached data
    const period1 = Math.floor(startDate.getTime() / 1000);
    const period2 = Math.floor(endDate.getTime() / 1000);

    const url = `/api/stock/${symbol}?period1=${period1}&period2=${period2}`;

    const response = await fetch(url);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch stock data');
    }

    const data = await response.json();

    // Store last update time
    document.getElementById('lastUpdate').textContent = new Date(data.cacheDate).toLocaleString();

    // Return both EUR and USD data
    const eurData = data.data.map(item => ({
        date: item.date,
        price: item.close, // Already in EUR
        open: item.open,
        high: item.high,
        low: item.low,
        exchangeRate: item.exchangeRate
    }));

    const usdData = data.data.map(item => ({
        date: item.date,
        price: item.close / item.exchangeRate, // Convert back to USD
        open: item.open / item.exchangeRate,
        high: item.high / item.exchangeRate,
        low: item.low / item.exchangeRate
    }));

    return {
        eur: eurData,
        usd: usdData
    };
}

async function fetchExchangeRate() {
    // Using local backend with cached data
    const response = await fetch('/api/exchange-rate');

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch exchange rate');
    }

    const data = await response.json();
    return data.rates.EUR;
}

function updatePriceDisplay(dataEUR, dataUSD) {
    const pricesEUR = dataEUR.map(item => item.price);
    const currentPriceEUR = pricesEUR[pricesEUR.length - 1];
    const firstPriceEUR = pricesEUR[0];
    const changeEUR = currentPriceEUR - firstPriceEUR;
    const changePercentEUR = (changeEUR / firstPriceEUR) * 100;

    // Update current price - show both EUR and USD if enabled
    if (showUSD && dataUSD) {
        const pricesUSD = dataUSD.map(item => item.price);
        const currentPriceUSD = pricesUSD[pricesUSD.length - 1];
        document.getElementById('currentPrice').textContent = '€' + currentPriceEUR.toFixed(2) + ' / $' + currentPriceUSD.toFixed(2);
    } else {
        document.getElementById('currentPrice').textContent = '€' + currentPriceEUR.toFixed(2);
    }

    // Update price change
    const priceChangeEl = document.getElementById('priceChange');
    const changeArrowEl = document.getElementById('changeArrow');
    const changeAmountEl = document.getElementById('changeAmount');
    const changePercentEl = document.getElementById('changePercent');

    if (changeEUR >= 0) {
        priceChangeEl.className = 'price-change positive';
        changeArrowEl.textContent = '▲';
        changeAmountEl.textContent = '€' + changeEUR.toFixed(2);
    } else {
        priceChangeEl.className = 'price-change negative';
        changeArrowEl.textContent = '▼';
        changeAmountEl.textContent = '€' + Math.abs(changeEUR).toFixed(2);
    }

    changePercentEl.textContent = '(' + Math.abs(changePercentEUR).toFixed(2) + '%)';
}

function updateChart(dataEUR, dataUSD) {
    const ctx = document.getElementById('stockChart').getContext('2d');

    if (chart) {
        chart.destroy();
    }

    const labels = dataEUR.map(item => item.date);
    const pricesEUR = dataEUR.map(item => item.price);
    const pricesUSD = dataUSD.map(item => item.price);

    // Determine if prices are going up or down for color
    const firstPrice = pricesEUR[0];
    const lastPrice = pricesEUR[pricesEUR.length - 1];
    const isPositive = lastPrice >= firstPrice;
    const lineColorEUR = isPositive ? '#0f9d58' : '#d93025';

    // Build datasets
    const datasets = [{
        label: 'EUR',
        data: pricesEUR,
        borderColor: lineColorEUR,
        backgroundColor: 'transparent',
        borderWidth: 2,
        fill: false,
        tension: 0,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: lineColorEUR,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2,
        yAxisID: 'y'
    }];

    // Add USD dataset if toggled
    if (showUSD) {
        datasets.push({
            label: 'USD',
            data: pricesUSD,
            borderColor: '#1a73e8',
            backgroundColor: 'transparent',
            borderWidth: 2,
            fill: false,
            tension: 0,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: '#1a73e8',
            pointHoverBorderColor: '#fff',
            pointHoverBorderWidth: 2,
            yAxisID: 'y1'
        });
    }

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    display: showUSD,
                    position: 'top',
                    align: 'end',
                    labels: {
                        boxWidth: 12,
                        boxHeight: 2,
                        padding: 15,
                        font: {
                            size: 12
                        },
                        color: '#5f6368',
                        usePointStyle: false
                    }
                },
                tooltip: {
                    enabled: true,
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(32, 33, 36, 0.95)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#5f6368',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: showUSD,
                    titleFont: {
                        size: 12,
                        weight: 'normal'
                    },
                    bodyFont: {
                        size: 14,
                        weight: 'bold'
                    },
                    callbacks: {
                        title: function(context) {
                            return new Date(context[0].label).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                            });
                        },
                        label: function(context) {
                            const currency = context.dataset.label === 'USD' ? '$' : '€';
                            return context.dataset.label + ': ' + currency + context.parsed.y.toFixed(2);
                        }
                    }
                }
            },
            scales: {
                y: {
                    display: true,
                    position: 'right',
                    beginAtZero: false,
                    ticks: {
                        callback: function(value) {
                            return '€' + value.toFixed(0);
                        },
                        font: {
                            size: 11
                        },
                        color: '#5f6368',
                        maxTicksLimit: 6
                    },
                    grid: {
                        color: '#f1f3f4',
                        drawBorder: false
                    }
                },
                y1: {
                    display: showUSD,
                    position: 'left',
                    beginAtZero: false,
                    ticks: {
                        callback: function(value) {
                            return '$' + value.toFixed(0);
                        },
                        font: {
                            size: 11
                        },
                        color: '#1a73e8',
                        maxTicksLimit: 6
                    },
                    grid: {
                        display: false
                    }
                },
                x: {
                    display: true,
                    ticks: {
                        maxTicksLimit: 8,
                        font: {
                            size: 11
                        },
                        color: '#5f6368',
                        callback: function(value, index) {
                            const date = new Date(this.getLabelForValue(value));
                            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

function updateStats(dataEUR, dataUSD, exchangeRate) {
    const pricesEUR = dataEUR.map(item => item.price);
    const opensEUR = dataEUR.map(item => item.open);
    const highsEUR = dataEUR.map(item => item.high);
    const lowsEUR = dataEUR.map(item => item.low);

    const currentPriceEUR = pricesEUR[pricesEUR.length - 1];
    const firstPriceEUR = pricesEUR[0];
    const changeEUR = currentPriceEUR - firstPriceEUR;
    const changePercentEUR = (changeEUR / firstPriceEUR) * 100;
    const highPriceEUR = Math.max(...highsEUR);
    const lowPriceEUR = Math.min(...lowsEUR);
    const avgPriceEUR = pricesEUR.reduce((sum, price) => sum + price, 0) / pricesEUR.length;
    const openPriceEUR = opensEUR[0];

    // Format stats with USD if enabled
    if (showUSD && dataUSD) {
        const pricesUSD = dataUSD.map(item => item.price);
        const opensUSD = dataUSD.map(item => item.open);
        const highsUSD = dataUSD.map(item => item.high);
        const lowsUSD = dataUSD.map(item => item.low);

        const currentPriceUSD = pricesUSD[pricesUSD.length - 1];
        const firstPriceUSD = pricesUSD[0];
        const changeUSD = currentPriceUSD - firstPriceUSD;
        const changePercentUSD = (changeUSD / firstPriceUSD) * 100;
        const highPriceUSD = Math.max(...highsUSD);
        const lowPriceUSD = Math.min(...lowsUSD);
        const avgPriceUSD = pricesUSD.reduce((sum, price) => sum + price, 0) / pricesUSD.length;
        const openPriceUSD = opensUSD[0];

        document.getElementById('statOpen').innerHTML = '€' + openPriceEUR.toFixed(2) + '<br><span style="color: #1a73e8;">$' + openPriceUSD.toFixed(2) + '</span>';
        document.getElementById('statHigh').innerHTML = '€' + highPriceEUR.toFixed(2) + '<br><span style="color: #1a73e8;">$' + highPriceUSD.toFixed(2) + '</span>';
        document.getElementById('statLow').innerHTML = '€' + lowPriceEUR.toFixed(2) + '<br><span style="color: #1a73e8;">$' + lowPriceUSD.toFixed(2) + '</span>';
        document.getElementById('statAvg').innerHTML = '€' + avgPriceEUR.toFixed(2) + '<br><span style="color: #1a73e8;">$' + avgPriceUSD.toFixed(2) + '</span>';

        const periodChangeEl = document.getElementById('statPeriodChange');
        const changeTextEUR = (changeEUR >= 0 ? '+' : '') + '€' + changeEUR.toFixed(2) + ' (' + changePercentEUR.toFixed(2) + '%)';
        const changeTextUSD = (changeUSD >= 0 ? '+' : '') + '$' + changeUSD.toFixed(2) + ' (' + changePercentUSD.toFixed(2) + '%)';
        periodChangeEl.innerHTML = changeTextEUR + '<br><span style="color: #1a73e8;">' + changeTextUSD + '</span>';
        periodChangeEl.style.color = changeEUR >= 0 ? '#0f9d58' : '#d93025';
    } else {
        // EUR only
        document.getElementById('statOpen').textContent = '€' + openPriceEUR.toFixed(2);
        document.getElementById('statHigh').textContent = '€' + highPriceEUR.toFixed(2);
        document.getElementById('statLow').textContent = '€' + lowPriceEUR.toFixed(2);
        document.getElementById('statAvg').textContent = '€' + avgPriceEUR.toFixed(2);

        const periodChangeEl = document.getElementById('statPeriodChange');
        const changeText = (changeEUR >= 0 ? '+' : '') + '€' + changeEUR.toFixed(2) + ' (' + changePercentEUR.toFixed(2) + '%)';
        periodChangeEl.textContent = changeText;
        periodChangeEl.style.color = changeEUR >= 0 ? '#0f9d58' : '#d93025';
    }

    document.getElementById('statExchangeRate').textContent = exchangeRate.toFixed(4);
}
