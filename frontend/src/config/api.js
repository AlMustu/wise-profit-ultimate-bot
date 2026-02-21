/**
 * API Configuration for Wise Profit Ultimate Bot
 * 
 * Centralized configuration for all backend API calls.
 * Change BASE_URL to switch between development and production.
 */

// Environment-based configuration
const isDevelopment = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

// Base URLs
export const API_CONFIG = {
  // Primary API URL - Change this for different environments
  BASE_URL: process.env.REACT_APP_API_URL || 'http://localhost:8000',
  
  // WebSocket URL for real-time data
  WS_URL: process.env.REACT_APP_WS_URL || 'ws://localhost:8000',
  
  // Timeout settings (in milliseconds)
  TIMEOUT: 30000,
  
  // Retry settings
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,
};

// API Endpoints
export const ENDPOINTS = {
  // Authentication
  AUTH: {
    LOGIN: '/api/auth/token',
    REGISTER: '/api/auth/register',
    REFRESH: '/api/auth/refresh',
  },
  
  // Dashboard
  DASHBOARD: {
    KPI: '/api/dashboard/kpis',
    STATS: '/api/dashboard/stats',
    AUDIT: '/api/dashboard/audit',
    AUDIT_EVENTS: '/api/dashboard/audit/events',
    STEALTH: '/api/dashboard/stealth',
    STEALTH_LOGS: '/api/dashboard/stealth/logs',
    RISK_ALIGNMENT: '/api/dashboard/risk/alignment',
    EQUITY_CURVE: '/api/dashboard/equity-curve',
  },
  
  // Crypto Trading
  CRYPTO: {
    ANALYZE: (symbol) => `/api/crypto/analyze/${encodeURIComponent(symbol)}`,
    OHLCV: (symbol) => `/api/crypto/ohlcv/${encodeURIComponent(symbol)}`,
    BACKTEST: (symbol) => `/api/crypto/backtest/${encodeURIComponent(symbol)}`,
    PRICE: (symbol) => `/api/crypto/price/${encodeURIComponent(symbol)}`,
    MARKETS: '/api/crypto/markets',
    SETTINGS: '/api/crypto/settings',
    TRADES: '/api/crypto/trades',
    EXECUTE: '/api/crypto/execute',
  },
  
  // Scanner
  SCANNER: {
    SCAN: '/api/scanner/scan',
    SIGNALS: '/api/scanner/signals',
    CACHE: '/api/scanner/cache',
  },
  
  // Portfolio
  PORTFOLIO: {
    BASE: '/api/portfolio',
    HOLDINGS: '/api/portfolio/holdings',
    SUMMARY: '/api/portfolio/summary',
    REBALANCE: '/api/portfolio/rebalance',
    HISTORY: '/api/portfolio/history',
    METRICS: '/api/portfolio/metrics',
    DRAWDOWN: '/api/portfolio/drawdown',
    CORRELATION: '/api/portfolio/correlation-matrix',
    SECTOR_BREAKDOWN: '/api/portfolio/sector-breakdown',
    RISK_ANALYSIS: '/api/portfolio/risk-analysis',
    ALERTS: '/api/portfolio/alerts',
  },
  
  // Risk Management
  RISK: {
    SETTINGS: '/api/risk/settings',
    EXPOSURE: '/api/risk/exposure',
    VAR: '/api/risk/var',
    POSITION_SIZE: '/api/risk/position-size',
    CHECK_TRADE: '/api/risk/check-trade',
    CIRCUIT_BREAKER: '/api/risk/circuit-breaker/status',
    CIRCUIT_BREAKER_RESET: '/api/risk/circuit-breaker/reset',
    CIRCUIT_BREAKER_HALT: '/api/risk/circuit-breaker/halt',
    CIRCUIT_BREAKER_RESUME: '/api/risk/circuit-breaker/resume',
    CIRCUIT_BREAKER_METRICS: '/api/risk/circuit-breaker/metrics',
  },

  // Backtest Engine
  BACKTEST: {
    RUN: '/api/backtest/run',
    STRATEGIES: '/api/backtest/strategies',
    HISTORY: '/api/backtest/history',
    RESULTS: (id) => `/api/backtest/results/${id}`,
    ANALYZE: (id) => `/api/backtest/analyze/${id}`,
    REPORT: (id) => `/api/backtest/report/${id}`,
    CSV: (id) => `/api/backtest/csv/${id}`,
  },
  
  // Order Manager
  ORDERS: {
    HISTORY: '/api/orders/history',
    SCHEDULED: '/api/orders/scheduled',
    PARTIAL_TP_SETTINGS: '/api/orders/partial-tp/settings',
    PARTIAL_TP_CONFIGURE: (tradeId) => `/api/orders/partial-tp/configure/${tradeId}`,
    TWAP_CREATE: '/api/orders/twap',
    TWAP_STATUS: (orderId) => `/api/orders/twap/${orderId}`,
    TWAP_CANCEL: (orderId) => `/api/orders/twap/${orderId}`,
    SCHEDULE_CREATE: '/api/orders/schedule',
    SCHEDULE_CANCEL: (orderId) => `/api/orders/schedule/${orderId}`,
    LIMIT: '/api/orders/limit',
    STOP: '/api/orders/stop',
    BRACKET: '/api/orders/bracket',
    OCO: '/api/orders/oco',
  },

  // Settings
  SETTINGS: {
    BASE: '/api/settings/',
    PATCH: '/api/settings',          // PATCH /{section}/{key}
    PREDATOR_TARGET: '/api/settings/predator/target',
    API_KEYS: '/api/settings/api-keys',
    API_KEY_DELETE: '/api/settings/api-keys',   // + /{key_id}
    API_KEY_TEST: '/api/settings/api-keys',     // + /{key_id}/test
    TRADING_MODE: '/api/settings/trading-mode',
    PANIC: '/api/settings/panic',
    RESUME: '/api/settings/resume',
    STATUS: '/api/settings/status',
    EXPORT: '/api/settings/export',
    IMPORT: '/api/settings/import',
    RESET: '/api/settings/reset',
  },
  
  // WiseProfit Intelligence
  WISEPROFIT: {
    STATUS: '/api/wiseprofit/status',
    OVERLORD: '/api/wiseprofit/overlord',
    GENESIS: '/api/wiseprofit/genesis/create',
    GENESIS_LIST: '/api/wiseprofit/genesis/strategies',
    SWARM: '/api/wiseprofit/swarm/consensus',
    GHOST: '/api/wiseprofit/ghost/update',
  },
  
  // Wealth Manager
  WEALTH: {
    STATUS: '/api/wealth/status',
    MODE: '/api/wealth/mode',
    SUMMARY: '/api/wealth/summary',
    TARGET: '/api/wealth/target',
    SYNC: '/api/wealth/sync',
  },
  
  // Prediction Engine
  INTELLIGENCE: {
    PREDICT: '/api/intelligence/predict',
    LSTM: '/api/intelligence/lstm',
    ENSEMBLE: '/api/intelligence/ensemble',
    OHLCV: '/api/intelligence/ohlcv',
    HISTORY: '/api/intelligence/history',
    ACCURACY: '/api/intelligence/accuracy',
  },

  // Alpha Research
  ALPHA: {
    BRIEFING: '/api/alpha/briefing',
    WHALE_ALERTS: '/api/alpha/whale-alerts',
    FACTOR_ANALYSIS: '/api/alpha/factor-analysis',
    CORRELATION: '/api/alpha/correlation-matrix',
    SENTIMENT: '/api/alpha/sentiment-aggregate',
    REGIME: '/api/alpha/regime-detection',
    DRAWDOWN: '/api/alpha/drawdown-analysis',
    NEWS_TICKER: '/api/alpha/news/ticker',
    TRADES: '/api/alpha/trades',
    TRADE: (id) => `/api/alpha/trades/${id}`,
  },

  // Trade Operations (via crypto router)
  TRADES: {
    LIST: '/api/alpha/trades',
    UPDATE: (id) => `/api/alpha/trades/${id}`,
    CLOSE: (id) => `/api/crypto/trades/${id}`,
    PRICE: (symbol) => `/api/crypto/price/${encodeURIComponent(symbol)}`,
  },

  // Data Feeds Health
  FEEDS: {
    HEALTH: '/api/health',
    CRYPTO_MARKETS: '/api/crypto/markets',
    CRYPTO_SETTINGS: '/api/crypto/settings',
    CFD_STATUS: '/api/cfd/status',
    NEWS: '/api/news/',
    ALPHA_BRIEFING: '/api/alpha/briefing',
    EQUITY_CURVE: '/api/equity/curve',
    SCANNER_SIGNALS: '/api/scanner/signals',
    SETTINGS: '/api/settings',
  },
  
  // Reporting
  REPORTS: {
    JOURNAL_LIST: '/api/reports/journal',
    JOURNAL_ENTRY: '/api/reports/journal',
    JOURNAL_DELETE: '/api/reports/journal',
    JOURNAL_INSIGHTS: '/api/reports/journal/insights',
    PERF_SUMMARY: '/api/reports/performance/summary',
    PERF_HISTORY: '/api/reports/performance/history',
    PERF_DAILY: '/api/reports/performance/daily',
    PERF_WEEKLY: '/api/reports/performance/weekly',
    PERF_MONTHLY: '/api/reports/performance/monthly',
    TAX: '/api/reports/tax',
    TAX_EXPORT: '/api/reports/tax/export',
    BENCHMARK: '/api/reports/benchmark',
    ACCOUNTS: '/api/reports/accounts',
    REBALANCE_CONFIG: '/api/reports/rebalance/config',
    REBALANCE_CHECK: '/api/reports/rebalance/check',
  },
  
  // WebSocket
  WEBSOCKET: {
    SUPREME: '/api/ws/supreme',
    PRICES: '/api/ws/prices',
    PREDICTIONS: '/api/intelligence/ws',
  },

  // Advanced Features
  ADVANCED: {
    AUDIT_LOG: '/api/advanced/audit-log',
    HEALTH: '/api/advanced/health',
    HEALTH_DETAILED: '/api/advanced/health/detailed',
    ALERTS_CONFIG: '/api/advanced/alerts/config',
    ALERTS_HISTORY: '/api/advanced/alerts/history',
    ALERTS_SEND: '/api/advanced/alerts/send',
    ALERTS_TEST: '/api/advanced/alerts/test',
    WEBHOOKS_CONFIG: '/api/advanced/webhooks/config',
    WEBHOOKS_HISTORY: '/api/advanced/webhooks/history',
    WEBHOOKS_RECEIVE: '/api/advanced/webhooks/receive',
    BOTS_DCA_CREATE: '/api/advanced/bots/dca/create',
    BOTS_DCA_LIST: '/api/advanced/bots/dca',
    BOTS_DCA: (id) => `/api/advanced/bots/dca/${id}`,
    BOTS_DCA_TOGGLE: (id) => `/api/advanced/bots/dca/${id}/toggle`,
    BOTS_DCA_DELETE: (id) => `/api/advanced/bots/dca/${id}`,
    BOTS_GRID_CREATE: '/api/advanced/bots/grid/create',
    BOTS_GRID_LIST: '/api/advanced/bots/grid',
    BOTS_GRID: (id) => `/api/advanced/bots/grid/${id}`,
    PAPER_TRADING: '/api/advanced/paper-trading',
    PAPER_TRADING_TRADE: '/api/advanced/paper-trading/trade',
    COPY_TRADING: '/api/advanced/copy-trading',
    COPY_LEADERBOARD: '/api/advanced/copy-trading/leaderboard',
    STRATEGY_TEMPLATES: '/api/advanced/strategy-builder/templates',
    STRATEGY_SAVE: '/api/advanced/strategy-builder/save',
    STRATEGY_SAVED: '/api/advanced/strategy-builder/saved',
    CORRELATION: '/api/advanced/correlation',
  },
};

/**
 * Build full URL from endpoint
 * @param {string} endpoint - API endpoint
 * @returns {string} Full URL
 */
export const buildUrl = (endpoint) => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};

/**
 * Build WebSocket URL from endpoint
 * @param {string} endpoint - WebSocket endpoint
 * @returns {string} Full WebSocket URL
 */
export const buildWsUrl = (endpoint) => {
  return `${API_CONFIG.WS_URL}${endpoint}`;
};

/**
 * Standard fetch wrapper with error handling
 * @param {string} endpoint - API endpoint
 * @param {object} options - Fetch options
 * @returns {Promise} Response data
 */
export const apiFetch = async (endpoint, options = {}) => {
  const url = buildUrl(endpoint);
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
    },
  };
  
  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers,
    },
  };
  
  try {
    const response = await fetch(url, mergedOptions);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `HTTP ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error(`API Error [${endpoint}]:`, error.message);
    throw error;
  }
};

/**
 * GET request helper
 */
export const apiGet = (endpoint, params = {}) => {
  const queryString = new URLSearchParams(params).toString();
  const url = queryString ? `${endpoint}?${queryString}` : endpoint;
  return apiFetch(url, { method: 'GET' });
};

/**
 * POST request helper
 */
export const apiPost = (endpoint, data = {}) => {
  return apiFetch(endpoint, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

/**
 * PATCH request helper
 */
export const apiPatch = (endpoint, data = {}) => {
  return apiFetch(endpoint, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

/**
 * PUT request helper
 */
export const apiPut = (endpoint, data = {}) => {
  return apiFetch(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

/**
 * DELETE request helper
 */
export const apiDelete = (endpoint) => {
  return apiFetch(endpoint, { method: 'DELETE' });
};

export default API_CONFIG;
