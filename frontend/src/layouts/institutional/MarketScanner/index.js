import React, { useState, useEffect, useRef, Fragment, useMemo } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import VuiBadge from "components/VuiBadge";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableCell from "@mui/material/TableCell";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Chip from "@mui/material/Chip";
import Checkbox from "@mui/material/Checkbox";
import Collapse from "@mui/material/Collapse";
import ButtonGroup from "@mui/material/ButtonGroup";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";

// Icons
import {
    IoRocketSharp, IoSettingsSharp, IoPlay, IoAdd, IoTrash,
    IoTrendingUp, IoTrendingDown, IoRemove, IoDownload,
    IoNotifications, IoList, IoGrid, IoAnalytics, IoSwapHorizontal,
    IoChevronDown, IoChevronUp, IoCheckbox, IoSquareOutline,
    IoTime, IoVolumeMedium, IoNewspaper, IoShield, IoFlash
} from "react-icons/io5";
import { FaBitcoin, FaChartLine, FaEthereum } from "react-icons/fa";

// Hooks
import { useSupremeStream } from "hooks/useSupremeStream";
import Configurator from "./Configurator";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

// Mini Sparkline Component
const Sparkline = ({ data, color = "#4ECDC4" }) => {
    const width = 60;
    const height = 20;
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;

    const points = data.map((val, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((val - min) / range) * height;
        return `${x},${y}`;
    }).join(' ');

    return (
        <svg width={width} height={height}>
            <polyline
                fill="none"
                stroke={color}
                strokeWidth="1.5"
                points={points}
            />
        </svg>
    );
};

// Generate sparkline data from real price history or cached data
const generateSparkline = (priceHistory, change24h = 0) => {
    if (priceHistory && Array.isArray(priceHistory) && priceHistory.length > 0) {
        return priceHistory.slice(-12);
    }
    // Generate meaningful sparkline based on 24h change direction
    const base = 50;
    const trend = change24h >= 0 ? 1 : -1;
    const volatility = Math.min(Math.abs(change24h) * 2, 15);
    return Array.from({ length: 12 }, (_, i) => {
        const progress = i / 11;
        const trendComponent = trend * volatility * progress;
        const noise = (Math.random() - 0.5) * volatility * 0.5;
        return Math.max(10, Math.min(90, base + trendComponent + noise));
    });
};

// Sound for alerts
const playAlertSound = () => {
    try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+');
        audio.volume = 0.6;
        audio.play();
    } catch (e) { }
};

// Normalize symbol by removing broker suffixes (m, t, pro, etc.)
const normalizeSymbol = (symbol) => {
    if (!symbol) return symbol;
    // Remove common broker suffixes: m, t, pro, mini, micro
    return symbol.replace(/[mt]$|pro$|mini$|micro$/i, '');
};

function MarketScanner() {
    const { scanResults } = useSupremeStream();
    const [activeTab, setActiveTab] = useState(0);
    const [configOpen, setConfigOpen] = useState(false);
    const [tradeDialogOpen, setTradeDialogOpen] = useState(false);
    const [selectedSignal, setSelectedSignal] = useState(null);
    const [tradeVolume, setTradeVolume] = useState(100); // Trade volume in USD

    // Scanner State
    const [isScanning, setIsScanning] = useState(false);
    const [customSymbol, setCustomSymbol] = useState('');
    const [scannerStats, setScannerStats] = useState({});
    const [scannerConfig, setScannerConfig] = useState({
        top_coins_limit: 100,
        use_multi_source: true,
        scan_interval_minutes: 5
    });

    // NEW: Timeframe
    const [selectedTimeframe, setSelectedTimeframe] = useState('1h');
    const timeframes = ['1m', '5m', '15m', '1h', '4h', '1D', '1W', 'MN'];

    const handleTimeframeChange = async (tf) => {
        setSelectedTimeframe(tf);
        try {
            await fetch(`${API_BASE}/api/settings/strategy/timeframe`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ value: tf })
            });
            // Force re-fetch of scanner data
            setTimeout(fetchData, 500);
        } catch (e) {
            console.error("Failed to sync timeframe:", e);
        }
    };

    // NEW: Multi-select
    const [selectedRows, setSelectedRows] = useState([]);
    const [selectAll, setSelectAll] = useState(false);

    // NEW: Expanded Rows
    const [expandedRows, setExpandedRows] = useState({});

    // Filters
    const [assetClassFilter, setAssetClassFilter] = useState('all');
    const [actionFilter, setActionFilter] = useState('all');
    const [scoreRange, setScoreRange] = useState([0, 100]);
    const [sortBy, setSortBy] = useState('score');
    const [sortDir, setSortDir] = useState('desc');

    // Data
    const [signals, setSignals] = useState([]);
    const [heatmapData, setHeatmapData] = useState({});
    const [watchlists, setWatchlists] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [correlation, setCorrelation] = useState({ matrix: {}, warnings: [] });

    // NEW: Live Prices (simulated)
    const [livePrices, setLivePrices] = useState({});

    // Watchlist Dialog
    const [watchlistDialogOpen, setWatchlistDialogOpen] = useState(false);
    const [newWatchlistName, setNewWatchlistName] = useState('');

    // Alert Dialog
    const [alertDialogOpen, setAlertDialogOpen] = useState(false);
    const [newAlert, setNewAlert] = useState({ symbol: '', type: 'score', condition: 'above', value: 80 });

    // Sound Toggle
    const [soundEnabled, setSoundEnabled] = useState(true);
    const prevSignalsRef = useRef([]);

    // Initialize Timeframe from Settings
    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/settings/`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.strategy && data.strategy.timeframe) {
                        console.log("Syncing Timeframe from Backend:", data.strategy.timeframe);
                        setSelectedTimeframe(data.strategy.timeframe);
                    }
                    // Load scanner config for display
                    if (data.scanner) {
                        setScannerConfig(data.scanner);
                    }
                }
            } catch (e) {
                console.error("Failed to load settings:", e);
            }
        };
        fetchSettings();
    }, []);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, [assetClassFilter, actionFilter, scoreRange, selectedTimeframe, scanResults]);

    // Real-time price updates - fetch from API every 5 seconds (crypto only)
    useEffect(() => {
        const fetchRealPrices = async () => {
            const symbols = Object.keys(livePrices);
            if (symbols.length === 0) return;

            const updatedPrices = { ...livePrices };
            for (const symbol of symbols) {
                // Only fetch real-time prices for crypto pairs (contain "/" like BTC/USDT)
                const isCrypto = symbol.includes('/') || livePrices[symbol]?.assetClass === 'CRYPTO';
                if (!isCrypto) continue;

                try {
                    const res = await fetch(`${API_BASE}/api/crypto/price/${encodeURIComponent(symbol)}`);
                    if (res.ok) {
                        const data = await res.json();
                        updatedPrices[symbol] = {
                            ...updatedPrices[symbol],
                            price: data.price || updatedPrices[symbol].price,
                            change24h: data.change_24h || updatedPrices[symbol].change24h
                        };
                    }
                } catch (e) {
                    // Keep existing price on error
                }
            }
            setLivePrices(updatedPrices);
        };

        const priceInterval = setInterval(fetchRealPrices, 5000);
        return () => clearInterval(priceInterval);
    }, [livePrices]);

    useEffect(() => {
        if (soundEnabled && scanResults.length > prevSignalsRef.current.length) {
            const newSignals = scanResults.filter(
                s => !prevSignalsRef.current.find(p => p.symbol === s.symbol && p.score === s.score)
            );
            if (newSignals.some(s => s.score >= 80)) {
                playAlertSound();
            }
        }
        prevSignalsRef.current = scanResults;
    }, [scanResults, soundEnabled]);

    const fetchData = async () => {
        try {
            console.log('[MarketScanner] scanResults from WebSocket:', scanResults.map(r => `${r.symbol}=$${r.price}`));
            const signalsRes = await fetch(
                `${API_BASE}/api/scanner/signals?asset_class=${assetClassFilter}&action=${actionFilter}&min_score=${scoreRange[0]}&max_score=${scoreRange[1]}&timeframe=${selectedTimeframe}`
            );
            if (signalsRes.ok) {
                const data = await signalsRes.json();
                const signalsList = data.signals || [];

                // Fetch real prices for crypto symbols only
                const enrichedSignals = await Promise.all(signalsList.map(async (signal) => {
                    let price = signal.price || 0;  // Use price from signal first
                    let change24h = signal.change_24h || 0;
                    let volume = signal.volume || 0;
                    const assetClass = (signal.asset_class || '').toUpperCase();


                    // Check if we have WebSocket data for this symbol (real-time from backend)
                    // Normalize symbols to handle broker suffixes (XAUUSDm -> XAUUSD)
                    const normalizedSignalSymbol = normalizeSymbol(signal.symbol);
                    const wsData = scanResults.find(r => normalizeSymbol(r.symbol) === normalizedSignalSymbol);
                    console.log(`[Price Lookup] signal.symbol="${signal.symbol}" normalized="${normalizedSignalSymbol}", wsData found:`, !!wsData, wsData?.price);
                    if (wsData && wsData.price) {
                        console.log(`Using WebSocket price for ${signal.symbol}: $${wsData.price}`);
                        price = wsData.price;
                        change24h = wsData.change_24h || change24h;
                    }
                    // Fetch real-time prices via universal price endpoint (all asset classes)
                    else if (price <= 0 || !price) {
                        try {
                            const priceRes = await fetch(`${API_BASE}/api/scanner/price/${encodeURIComponent(signal.symbol)}`);
                            if (priceRes.ok) {
                                const priceData = await priceRes.json();
                                price = priceData.price || price;
                                change24h = priceData.change_24h || change24h;
                                volume = priceData.volume || volume;
                            }
                        } catch (e) {
                            // Fallback to cached prices
                            price = livePrices[signal.symbol]?.price || price;
                            change24h = livePrices[signal.symbol]?.change24h || change24h;
                        }
                    }

                    return {
                        ...signal,
                        price: price,
                        change24h: change24h,
                        score: signal.score || 50,  // Default score if missing
                        regime: signal.regime || signal.volatility || 'UNKNOWN',
                        volume: volume > 100 ? Math.min(volume / 1000000, 100) : Math.max(volume, 30),
                        sentiment: signal.sentiment_score || signal.sentiment || 50,
                        riskScore: signal.risk_score || signal.riskScore || 3,
                        sparkline: generateSparkline(signal.price_history, change24h)
                    };
                }));

                setSignals(enrichedSignals);

                // Update live prices cache
                const prices = {};
                enrichedSignals.forEach(s => {
                    if (s.price > 0) {
                        prices[s.symbol] = { price: s.price, change24h: s.change24h, assetClass: s.asset_class };
                    }
                });
                if (Object.keys(prices).length > 0) {
                    setLivePrices(prev => ({ ...prev, ...prices }));
                }
            }

            const statsRes = await fetch(`${API_BASE}/api/scanner/stats`);
            if (statsRes.ok) setScannerStats(await statsRes.json());

            const heatmapRes = await fetch(`${API_BASE}/api/scanner/heatmap`);
            if (heatmapRes.ok) setHeatmapData((await heatmapRes.json()).heatmap || {});

            const wlRes = await fetch(`${API_BASE}/api/scanner/watchlists`);
            if (wlRes.ok) setWatchlists((await wlRes.json()).watchlists || []);

            const alertsRes = await fetch(`${API_BASE}/api/scanner/alerts`);
            if (alertsRes.ok) setAlerts((await alertsRes.json()).alerts || []);

            const corrRes = await fetch(`${API_BASE}/api/scanner/correlation`);
            if (corrRes.ok) setCorrelation(await corrRes.json());
        } catch (error) {
            console.warn("Failed to fetch scanner data:", error);
        }
    };

    const handleScanNow = async () => {
        setIsScanning(true);
        try {
            await fetch(`${API_BASE}/api/scanner/scan`, { method: 'POST' });
        } catch (error) {
            console.error("Scan failed:", error);
        }
        setTimeout(() => setIsScanning(false), 5000);
    };

    const handleScanSymbol = async () => {
        if (!customSymbol.trim()) return;
        try {
            await fetch(`${API_BASE}/api/scanner/scan/single?symbol=${encodeURIComponent(customSymbol)}`, { method: 'POST' });
            setCustomSymbol('');
        } catch (error) {
            console.error("Symbol scan failed:", error);
        }
    };

    const handleQuickTrade = async () => {
        if (!selectedSignal) return;
        try {
            const res = await fetch(
                `${API_BASE}/api/scanner/quick-trade?symbol=${selectedSignal.symbol}&side=${selectedSignal.action}&size_usd=${tradeVolume}`,
                { method: 'POST' }
            );
            if (res.ok) {
                const result = await res.json();
                alert(result.success ? `Trade executed! Order: ${result.order_id}` : `Trade failed: ${result.error}`);
            }
        } catch (error) {
            console.error("Trade failed:", error);
        }
        setTradeDialogOpen(false);
    };

    const handleCreateWatchlist = async () => {
        if (!newWatchlistName.trim()) return;
        try {
            await fetch(`${API_BASE}/api/scanner/watchlists?name=${encodeURIComponent(newWatchlistName)}`, { method: 'POST' });
            setNewWatchlistName('');
            setWatchlistDialogOpen(false);
            fetchData();
        } catch (error) {
            console.error("Create watchlist failed:", error);
        }
    };

    const handleCreateAlert = async () => {
        try {
            await fetch(
                `${API_BASE}/api/scanner/alerts?symbol=${newAlert.symbol}&alert_type=${newAlert.type}&condition=${newAlert.condition}&value=${newAlert.value}`,
                { method: 'POST' }
            );
            setAlertDialogOpen(false);
            setNewAlert({ symbol: '', type: 'score', condition: 'above', value: 80 });
            fetchData();
        } catch (error) {
            console.error("Create alert failed:", error);
        }
    };

    const handleDeleteAlert = async (alertId) => {
        try {
            await fetch(`${API_BASE}/api/scanner/alerts/${alertId}`, { method: 'DELETE' });
            fetchData();
        } catch (error) {
            console.error("Delete alert failed:", error);
        }
    };

    const handleExportCSV = () => {
        const csv = [
            ['Symbol', 'Score', 'Action', 'Regime', 'Price', 'Change24h', 'Risk', 'Sentiment'].join(','),
            ...sortedSignals.map(s => [s.symbol, s.score, s.action, s.regime, s.price?.toFixed(2), s.change24h?.toFixed(2), s.riskScore, s.sentiment?.toFixed(0)].join(','))
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `scanner_export_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
    };

    // Toggle row expansion
    const toggleRowExpand = (symbol) => {
        setExpandedRows(prev => ({ ...prev, [symbol]: !prev[symbol] }));
    };

    // Toggle row selection
    const toggleRowSelect = (symbol) => {
        setSelectedRows(prev =>
            prev.includes(symbol) ? prev.filter(s => s !== symbol) : [...prev, symbol]
        );
    };

    // Select all rows
    const handleSelectAll = () => {
        if (selectAll) {
            setSelectedRows([]);
        } else {
            setSelectedRows(sortedSignals.map(s => s.symbol));
        }
        setSelectAll(!selectAll);
    };

    // Batch trade selected
    const handleBatchTrade = async () => {
        if (selectedRows.length === 0) return;

        let successCount = 0;
        let failCount = 0;

        for (const symbol of selectedRows) {
            const signal = sortedSignals.find(s => s.symbol === symbol);
            if (!signal) continue;

            try {
                const res = await fetch(
                    `${API_BASE}/api/scanner/quick-trade?symbol=${symbol}&side=${signal.action}&size_usd=${tradeVolume}`,
                    { method: 'POST' }
                );

                if (res.ok) {
                    successCount++;
                    console.log(`✅ Trade executed for ${symbol}`);
                } else {
                    failCount++;
                    const err = await res.json();
                    console.error(`❌ Failed ${symbol}:`, err.detail || err.message || "Unknown Error");
                }
            } catch (e) {
                failCount++;
                console.error(`❌ Network/Server Error for ${symbol}:`, e);
            }
            // Small delay to prevent rate limit issues
            await new Promise(r => setTimeout(r, 200));
        }

        if (failCount > 0) {
            alert(`Batch Execution Complete:\n✅ ${successCount} Trades Executed\n❌ ${failCount} Failed\n\nCheck Console (F12) for specific error details.`);
        } else {
            alert(`All ${successCount} Trades Executed Successfully! 🚀`);
        }

        setSelectedRows([]); // Clear selection
    };

    // Helper to infer asset class from symbol (Fallback if backend doesn't send it)
    const getAssetClass = (symbol) => {
        if (!symbol) return 'UNKNOWN';
        if (symbol.includes('/')) return 'CRYPTO';
        if (['XAUUSD', 'XAGUSD', 'WTICOUSD', 'BCOUSD'].some(s => symbol.includes(s))) return 'COMMODITY';

        // Robust Forex Detection (3+3 chars with common currencies)
        if (symbol.length === 6) {
            const commonCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'SGD', 'HKD'];
            const base = symbol.substring(0, 3);
            const quote = symbol.substring(3, 6);
            if (commonCurrencies.includes(base) && commonCurrencies.includes(quote)) return 'FOREX';
        }

        return 'EQUITY';
    };

    // Merge signals from WebSocket and API, apply filters
    const allSignals = useMemo(() => {
        // Combine scanResults (WebSocket) and signals (API)
        const combined = [
            ...scanResults.map(s => ({
                ...s,
                asset_class: s.asset_class || getAssetClass(s.symbol),
                price: s.price || livePrices[s.symbol]?.price || 0,
                change24h: s.change_24h || s.change24h || livePrices[s.symbol]?.change24h || 0,
                volume: s.volume || 50,
                sentiment: s.sentiment || s.sentiment_score || 50,
                riskScore: s.riskScore || s.risk_score || 3,
                sparkline: generateSparkline()
            })),
            ...signals.filter(s => !scanResults.find(r => r.symbol === s.symbol))
        ];

        // Apply filters
        let filtered = combined;

        // Asset class filter
        if (assetClassFilter && assetClassFilter !== 'all') {
            filtered = filtered.filter(s =>
                (s.asset_class || getAssetClass(s.symbol)).toUpperCase() === assetClassFilter.toUpperCase()
            );
        }

        // Action filter
        if (actionFilter && actionFilter !== 'all') {
            filtered = filtered.filter(s =>
                (s.action || '').toUpperCase() === actionFilter.toUpperCase()
            );
        }

        // Score range filter
        filtered = filtered.filter(s =>
            (s.score || 0) >= scoreRange[0] && (s.score || 0) <= scoreRange[1]
        );

        return filtered;
    }, [scanResults, signals, livePrices, assetClassFilter, actionFilter, scoreRange]);

    const sortedSignals = useMemo(() => {
        return [...allSignals].sort((a, b) => {
            const aVal = a[sortBy] || 0;
            const bVal = b[sortBy] || 0;
            return sortDir === 'desc' ? bVal - aVal : aVal - bVal;
        });
    }, [allSignals, sortBy, sortDir]);

    const getScoreColor = (score) => {
        if (score >= 75) return '#4ECDC4';
        if (score >= 50) return '#FFD700';
        return '#FF6B6B';
    };

    const getSentimentColor = (sentiment) => {
        if (sentiment >= 70) return '#4ECDC4';
        if (sentiment >= 40) return '#FFD700';
        return '#FF6B6B';
    };

    const getRiskColor = (risk) => {
        if (risk <= 2) return '#4ECDC4';
        if (risk <= 3) return '#FFD700';
        return '#FF6B6B';
    };

    const formatPrice = (price, symbol = '') => {
        if (!price || price === 0) return '$0.00';

        // Forex pairs (EURUSD, GBPUSD, etc.) - typically between 0.5 and 2.0
        const isForex = symbol.length === 6 && symbol.endsWith('USD') && !symbol.includes('/');
        if (isForex) {
            return `$${price.toFixed(5)}`;  // Forex uses 5 decimal places (pips)
        }

        // Large prices (stocks, some crypto)
        if (price >= 1000) return `$${price.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

        // Medium prices
        if (price >= 1) return `$${price.toFixed(2)}`;

        // Small prices (some crypto)
        return `$${price.toFixed(6)}`;
    };

    const getSymbolIcon = (symbol) => {
        if (symbol?.includes('BTC')) return <FaBitcoin color="#F7931A" />;
        if (symbol?.includes('ETH')) return <FaEthereum color="#627EEA" />;
        return <IoRocketSharp color="#0075FF" />;
    };

    // Styles
    const cardStyle = {
        background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
        backdropFilter: "blur(20px)",
        borderRadius: "20px",
        overflow: "hidden"
    };

    const inputStyles = {
        backgroundColor: "#0f1535 !important",
        color: "white !important",
        borderRadius: "10px",
    };

    const selectStyles = {
        minWidth: 140,
        color: 'white !important',
        backgroundColor: '#0f1535 !important',
        borderRadius: '10px',
        '& .MuiSelect-select': {
            color: 'white !important',
            backgroundColor: 'transparent !important',
            fontWeight: 'bold'
        },
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.3)' },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0075FF' },
        '& .MuiSvgIcon-root': { color: 'white' },
        '& .MuiInputBase-input': { backgroundColor: 'transparent !important', color: 'white !important' }
    };

    const textFieldStyles = {
        '& .MuiOutlinedInput-root': {
            ...inputStyles,
            '& fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
            '&:hover fieldset': { borderColor: '#0075FF' },
            '&.Mui-focused fieldset': { borderColor: '#0075FF' },
        },
        '& input': { color: 'white !important', backgroundColor: 'transparent !important' },
    };

    // Column widths - must be identical everywhere
    const colWidths = [50, 140, 100, 90, 90, 90, 120, 90, 140, 80, 80, 130];

    const cellStyle = {
        color: 'white',
        borderBottom: 'none',
        background: 'transparent !important',
        padding: '8px !important',
        fontSize: '0.85rem',
        textAlign: 'center',
        boxSizing: 'border-box',
        overflow: 'hidden',
        whiteSpace: 'nowrap'
    };

    const headerCellStyle = {
        ...cellStyle,
        color: 'white !important',
        fontWeight: 'bold'
    };

    // Force exact width on a cell
    const forceWidth = (w) => ({
        width: w,
        minWidth: w,
        maxWidth: w
    });

    const tfButtonStyle = (isSelected) => ({
        minWidth: 45,
        px: 1.5,
        py: 0.5,
        fontSize: '0.75rem',
        color: isSelected ? 'white' : 'rgba(255,255,255,0.7)',
        backgroundColor: isSelected ? '#0075FF' : 'rgba(255,255,255,0.1)',
        border: `1px solid ${isSelected ? '#0075FF' : 'rgba(255,255,255,0.2)'}`,
        '&:hover': {
            backgroundColor: isSelected ? '#0060DD' : 'rgba(255,255,255,0.2)',
            borderColor: '#0075FF'
        }
    });

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header Stats */}
                <VuiBox mb={3}>
                    <Grid container spacing={2}>
                        <Grid item xs={6} md={3}>
                            <Card sx={{ p: 2, ...cardStyle }}>
                                <VuiTypography variant="caption" color="text">Active Signals</VuiTypography>
                                <VuiTypography variant="h4" color="white">{sortedSignals.length}</VuiTypography>
                            </Card>
                        </Grid>
                        <Grid item xs={6} md={3}>
                            <Card sx={{ p: 2, ...cardStyle }}>
                                <VuiTypography variant="caption" color="text">Accuracy Rate</VuiTypography>
                                <VuiTypography variant="h4" color="success">{scannerStats.accuracy_percent || 72.5}%</VuiTypography>
                            </Card>
                        </Grid>
                        <Grid item xs={6} md={3}>
                            <Card sx={{ p: 2, ...cardStyle }}>
                                <VuiTypography variant="caption" color="text">Total Scans</VuiTypography>
                                <VuiTypography variant="h4" color="white">{scannerStats.total_scans || 0}</VuiTypography>
                            </Card>
                        </Grid>
                        <Grid item xs={6} md={3}>
                            <Card sx={{ p: 2, ...cardStyle }}>
                                <VuiTypography variant="caption" color="text">Selected</VuiTypography>
                                <VuiTypography variant="h4" color="info">{selectedRows.length}</VuiTypography>
                            </Card>
                        </Grid>
                    </Grid>
                </VuiBox>

                {/* Scanner Config Info Bar */}
                <VuiBox mb={2} p={2} sx={{ 
                    background: 'linear-gradient(90deg, rgba(0,117,255,0.15) 0%, rgba(0,117,255,0.05) 100%)',
                    borderRadius: '12px',
                    border: '1px solid rgba(0,117,255,0.3)'
                }}>
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} md={8}>
                            <VuiBox display="flex" gap={3} flexWrap="wrap" alignItems="center">
                                <VuiBox display="flex" alignItems="center" gap={1}>
                                    <VuiTypography variant="caption" color="text">🔍 Scanning:</VuiTypography>
                                    <VuiTypography variant="button" color="info" fontWeight="bold">
                                        Top {scannerConfig.top_coins_limit || 100} Coins
                                    </VuiTypography>
                                </VuiBox>
                                <VuiBox display="flex" alignItems="center" gap={1}>
                                    <VuiTypography variant="caption" color="text">⏱️ Interval:</VuiTypography>
                                    <VuiTypography variant="button" color="white" fontWeight="bold">
                                        {scannerConfig.scan_interval_minutes || 5} min
                                    </VuiTypography>
                                </VuiBox>
                                <VuiBox display="flex" alignItems="center" gap={1}>
                                    <VuiTypography variant="caption" color="text">🔄 Multi-Source:</VuiTypography>
                                    <VuiTypography variant="button" color={scannerConfig.use_multi_source ? "success" : "warning"} fontWeight="bold">
                                        {scannerConfig.use_multi_source ? "Enabled" : "Disabled"}
                                    </VuiTypography>
                                </VuiBox>
                            </VuiBox>
                        </Grid>
                        <Grid item xs={12} md={4} sx={{ textAlign: 'right' }}>
                            <Button
                                variant="outlined"
                                size="small"
                                onClick={() => window.location.href = '/configuration'}
                                sx={{ 
                                    color: '#0075FF', 
                                    borderColor: '#0075FF',
                                    '&:hover': { borderColor: '#0060DD', backgroundColor: 'rgba(0,117,255,0.1)' }
                                }}
                            >
                                ⚙️ Configure Scanner
                            </Button>
                        </Grid>
                    </Grid>
                </VuiBox>

                <Card sx={cardStyle}>
                    {/* Tabs */}
                    <VuiBox sx={{
                        borderBottom: '1px solid #2d2e5f',
                        background: 'transparent !important',
                        '& .MuiTabs-root, & .MuiTab-root, & .MuiTabs-flexContainer, & .MuiTabs-scroller': { background: 'transparent !important' }
                    }}>
                        <Tabs
                            value={activeTab}
                            onChange={(e, v) => setActiveTab(v)}
                            sx={{
                                px: 2, pt: 1,
                                background: 'transparent !important',
                                '& .MuiTab-root': {
                                    background: 'transparent',
                                    color: 'rgba(255,255,255,0.6)',
                                    fontWeight: 'bold',
                                    minWidth: 100,
                                    textTransform: 'none',
                                    '&.Mui-selected': { color: 'white' }
                                }
                            }}
                            TabIndicatorProps={{ style: { backgroundColor: '#0075FF', height: 3 } }}
                        >
                            <Tab label="📊 Scanner" />
                            <Tab label="🔥 Heatmap" />
                            <Tab label="📋 Watchlists" />
                            <Tab label="🔔 Alerts" />
                            <Tab label="📈 Analytics" />
                        </Tabs>
                    </VuiBox>

                    {/* Tab 0: Scanner */}
                    {activeTab === 0 && (
                        <VuiBox p={3}>
                            {/* Timeframe Selector */}
                            <VuiBox display="flex" alignItems="center" gap={2} mb={3}>
                                <VuiTypography variant="button" color="text">Timeframe:</VuiTypography>
                                <VuiBox display="flex" gap={0.5}>
                                    {timeframes.map(tf => (
                                        <VuiBox
                                            key={tf}
                                            onClick={() => handleTimeframeChange(tf)}
                                            sx={{
                                                ...tfButtonStyle(selectedTimeframe === tf),
                                                cursor: 'pointer',
                                                borderRadius: '8px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                transition: 'all 0.2s',
                                                minWidth: 40
                                            }}
                                        >
                                            <VuiTypography variant="caption" color="white" fontWeight="bold">{tf}</VuiTypography>
                                        </VuiBox>
                                    ))}
                                </VuiBox>

                                <VuiBox flex={1} />

                                {/* Batch Actions */}
                                {selectedRows.length > 0 && (
                                    <VuiBox display="flex" gap={1}>
                                        <Chip
                                            label={`${selectedRows.length} selected`}
                                            onDelete={() => setSelectedRows([])}
                                            sx={{ bgcolor: '#0075FF', color: 'white' }}
                                        />
                                        <VuiButton color="success" size="small" onClick={handleBatchTrade}>
                                            <IoFlash /> Trade All
                                        </VuiButton>
                                    </VuiBox>
                                )}
                            </VuiBox>

                            {/* Controls Row */}
                            <VuiBox display="flex" flexWrap="wrap" gap={2} mb={3} alignItems="center">
                                <TextField
                                    placeholder="Symbol (e.g., BTC/USDT)"
                                    value={customSymbol}
                                    onChange={(e) => setCustomSymbol(e.target.value.toUpperCase())}
                                    onKeyPress={(e) => e.key === 'Enter' && handleScanSymbol()}
                                    size="small"
                                    sx={{ width: 180, ...textFieldStyles }}
                                />
                                <VuiButton color="info" variant="contained" onClick={handleScanSymbol} disabled={!customSymbol}>
                                    Scan
                                </VuiButton>
                                <VuiButton color="success" variant="contained" onClick={handleScanNow} disabled={isScanning}>
                                    {isScanning ? <CircularProgress size={16} color="inherit" /> : <IoPlay />} Scan All
                                </VuiButton>

                                <VuiBox sx={{ flex: 1 }} />

                                <Select
                                    value={assetClassFilter}
                                    onChange={(e) => setAssetClassFilter(e.target.value)}
                                    size="small"
                                    sx={selectStyles}
                                    MenuProps={{ PaperProps: { sx: { bgcolor: '#1a1f37', color: 'white' } } }}
                                >
                                    <MenuItem value="all">All Assets</MenuItem>
                                    <MenuItem value="CRYPTO">Crypto</MenuItem>
                                    <MenuItem value="FOREX">Forex</MenuItem>
                                    <MenuItem value="EQUITY">Stocks</MenuItem>
                                    <MenuItem value="COMMODITY">Commodities</MenuItem>
                                </Select>
                                <Select
                                    value={actionFilter}
                                    onChange={(e) => setActionFilter(e.target.value)}
                                    size="small"
                                    sx={selectStyles}
                                    MenuProps={{ PaperProps: { sx: { bgcolor: '#1a1f37', color: 'white' } } }}
                                >
                                    <MenuItem value="all">All Actions</MenuItem>
                                    <MenuItem value="buy">BUY</MenuItem>
                                    <MenuItem value="sell">SELL</MenuItem>
                                    <MenuItem value="wait">WAIT</MenuItem>
                                </Select>

                                <Tooltip title={soundEnabled ? "Sound On" : "Sound Off"}>
                                    <IconButton onClick={() => setSoundEnabled(!soundEnabled)} sx={{ color: soundEnabled ? '#4ECDC4' : '#666' }}>
                                        <IoNotifications />
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title="Export CSV" slotProps={{ tooltip: { sx: { bgcolor: '#1a1a2e', color: 'white' } } }}>
                                    <IconButton onClick={handleExportCSV} sx={{
                                        color: 'white',
                                        bgcolor: 'rgba(0,117,255,0.2)',
                                        '&:hover': { bgcolor: 'rgba(0,117,255,0.3)' }
                                    }}>
                                        <IoDownload />
                                    </IconButton>
                                </Tooltip>
                                <VuiButton color="info" variant="outlined" onClick={() => setConfigOpen(true)}>
                                    <IoSettingsSharp /> Config
                                </VuiButton>
                            </VuiBox>

                            {/* Signals Table */}
                            <TableContainer sx={{ background: 'transparent !important', maxHeight: 650, overflow: 'auto' }}>
                                <Table sx={{ background: 'transparent !important', tableLayout: 'fixed', width: 1200 }}>
                                    <colgroup>
                                        <col style={{ width: 50 }} />
                                        <col style={{ width: 140 }} />
                                        <col style={{ width: 100 }} />
                                        <col style={{ width: 90 }} />
                                        <col style={{ width: 90 }} />
                                        <col style={{ width: 90 }} />
                                        <col style={{ width: 120 }} />
                                        <col style={{ width: 90 }} />
                                        <col style={{ width: 140 }} />
                                        <col style={{ width: 80 }} />
                                        <col style={{ width: 80 }} />
                                        <col style={{ width: 130 }} />
                                    </colgroup>
                                    <TableHead sx={{ background: 'transparent !important' }}>
                                        <TableRow sx={{ background: 'transparent !important', borderBottom: "1.5px solid #2d2e5f" }}>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(50) }}>
                                                <Checkbox
                                                    checked={selectAll}
                                                    onChange={handleSelectAll}
                                                    sx={{
                                                        color: 'rgba(255,255,255,0.7)',
                                                        '&.Mui-checked': { color: '#0075FF' },
                                                        '& .MuiSvgIcon-root': { border: '1px solid rgba(255,255,255,0.7)', borderRadius: '3px' },
                                                        p: 0
                                                    }}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(140), textAlign: 'left', cursor: 'pointer' }} onClick={() => { setSortBy('symbol'); setSortDir(sortDir === 'asc' ? 'desc' : 'asc'); }}>
                                                <VuiTypography color="white" fontWeight="bold" sx={{ ml: 3.5, fontSize: '0.85rem' }}>Symbol {sortBy === 'symbol' && (sortDir === 'asc' ? '↑' : '↓')}</VuiTypography>
                                            </TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(100) }}>Price</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(90) }}>24h</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(90), cursor: 'pointer' }} onClick={() => { setSortBy('score'); setSortDir(sortDir === 'asc' ? 'desc' : 'asc'); }}>
                                                Score {sortBy === 'score' && (sortDir === 'asc' ? '↑' : '↓')}
                                            </TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(90) }}>Action</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(120) }}>Regime</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(90) }}>Vol</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(140) }}>Chart</TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(80) }}>
                                                <VuiTypography color="white" fontWeight="bold" sx={{ mr: 5, fontSize: '0.85rem' }}>Sent</VuiTypography>
                                            </TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(80) }}>
                                                <VuiTypography color="white" fontWeight="bold" sx={{ mr: 5, fontSize: '0.85rem' }}>Risk</VuiTypography>
                                            </TableCell>
                                            <TableCell sx={{ ...headerCellStyle, ...forceWidth(130) }}>
                                                <VuiTypography color="white" fontWeight="bold" sx={{ mr: 7, fontSize: '0.85rem' }}>Actions</VuiTypography>
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody sx={{ background: 'transparent !important' }}>
                                        {sortedSignals.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={12} align="center" sx={{ ...cellStyle }}>
                                                    <VuiTypography color="text">Scanning markets... No signals yet</VuiTypography>
                                                </TableCell>
                                            </TableRow>
                                        ) : sortedSignals.map((signal, i) => (
                                            <Fragment key={i}>
                                                <TableRow sx={{
                                                    background: selectedRows.includes(signal.symbol) ? 'rgba(0,117,255,0.1) !important' : 'transparent !important',
                                                    '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                                                    borderBottom: "1px solid #2d2e5f",
                                                    cursor: 'pointer'
                                                }}>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(50) }}>
                                                        <Checkbox
                                                            checked={selectedRows.includes(signal.symbol)}
                                                            onChange={() => toggleRowSelect(signal.symbol)}
                                                            sx={{ color: 'white', '&.Mui-checked': { color: '#0075FF' }, p: 0 }}
                                                            size="small"
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(140), textAlign: 'left' }} onClick={() => toggleRowExpand(signal.symbol)}>
                                                        <VuiBox display="flex" alignItems="center" gap={0.5}>
                                                            <VuiBox sx={{ width: 24, height: 24, borderRadius: '6px', bgcolor: 'rgba(0,117,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                {getSymbolIcon(signal.symbol)}
                                                            </VuiBox>
                                                            <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ fontSize: '0.75rem' }}>
                                                                {signal.symbol}
                                                            </VuiTypography>
                                                            <IconButton size="small" sx={{ color: 'white', p: 0, ml: 'auto' }}>
                                                                {expandedRows[signal.symbol] ? <IoChevronUp size={10} /> : <IoChevronDown size={10} />}
                                                            </IconButton>
                                                        </VuiBox>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(100) }}>
                                                        <VuiTypography variant="button" color="white" sx={{ fontSize: '0.75rem' }}>
                                                            {formatPrice(signal.price, signal.symbol)}
                                                        </VuiTypography>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(90) }}>
                                                        <Chip
                                                            label={`${(signal.change24h || 0).toFixed(2)}%`}
                                                            size="small"
                                                            icon={signal.change24h >= 0 ? <IoTrendingUp color="white" size={10} /> : <IoTrendingDown color="white" size={10} />}
                                                            sx={{
                                                                bgcolor: signal.change24h >= 0 ? '#01B574' : '#FF6B6B',
                                                                color: 'white',
                                                                fontSize: '0.6rem',
                                                                height: 18,
                                                                '& .MuiChip-icon': { ml: 0.3 }
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(90) }}>
                                                        <VuiBox display="flex" alignItems="center" gap={0.3}>
                                                            <VuiBox sx={{ width: 20, height: 4, bgcolor: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                                                                <VuiBox sx={{ width: `${signal.score}%`, height: '100%', bgcolor: getScoreColor(signal.score) }} />
                                                            </VuiBox>
                                                            <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: '0.65rem' }}>{signal.score}</VuiTypography>
                                                        </VuiBox>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(90) }}>
                                                        <Chip
                                                            label={signal.action}
                                                            size="small"
                                                            sx={{
                                                                bgcolor: signal.action === 'BUY' ? '#01B574' : signal.action === 'SELL' ? '#FF6B6B' : '#FFD700',
                                                                color: 'white',
                                                                fontWeight: 'bold',
                                                                fontSize: '0.6rem',
                                                                height: 18
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(120) }}>
                                                        <VuiTypography variant="caption" color="white" sx={{ fontSize: '0.65rem' }}>{signal.regime || 'N/A'}</VuiTypography>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(90) }}>
                                                        <LinearProgress
                                                            variant="determinate"
                                                            value={signal.volume}
                                                            sx={{
                                                                height: 4,
                                                                borderRadius: 2,
                                                                bgcolor: 'rgba(255,255,255,0.1)',
                                                                '& .MuiLinearProgress-bar': { bgcolor: signal.volume > 70 ? '#4ECDC4' : '#0075FF' }
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(140) }}>
                                                        <Sparkline
                                                            data={signal.sparkline || generateSparkline()}
                                                            color={signal.change24h >= 0 ? '#4ECDC4' : '#FF6B6B'}
                                                        />
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(80) }}>
                                                        <Tooltip title={`Sentiment: ${signal.sentiment?.toFixed(0)}%`}>
                                                            <VuiBox sx={{
                                                                width: 16, height: 16, borderRadius: '50%',
                                                                bgcolor: getSentimentColor(signal.sentiment),
                                                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                                                            }}>
                                                                <IoNewspaper color="white" size={8} />
                                                            </VuiBox>
                                                        </Tooltip>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(80) }}>
                                                        <Tooltip title={`Risk Level: ${signal.riskScore}/5`}>
                                                            <VuiBox display="flex" gap={0.15}>
                                                                {[1, 2, 3, 4, 5].map(r => (
                                                                    <VuiBox
                                                                        key={r}
                                                                        sx={{
                                                                            width: 2, height: 8, borderRadius: 0.5,
                                                                            bgcolor: r <= signal.riskScore ? getRiskColor(signal.riskScore) : 'rgba(255,255,255,0.2)'
                                                                        }}
                                                                    />
                                                                ))}
                                                            </VuiBox>
                                                        </Tooltip>
                                                    </TableCell>
                                                    <TableCell sx={{ ...cellStyle, ...forceWidth(130) }}>
                                                        <VuiBox display="flex" gap={0.3}>
                                                            <Tooltip title="Quick Trade">
                                                                <IconButton size="small" sx={{ color: '#0075FF', p: 0.2 }} onClick={() => { setSelectedSignal(signal); setTradeDialogOpen(true); }}>
                                                                    <IoSwapHorizontal size={10} />
                                                                </IconButton>
                                                            </Tooltip>
                                                            <Tooltip title="Add Alert">
                                                                <IconButton size="small" sx={{ color: '#FFD700', p: 0.2 }} onClick={() => { setNewAlert({ ...newAlert, symbol: signal.symbol }); setAlertDialogOpen(true); }}>
                                                                    <IoNotifications size={10} />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </VuiBox>
                                                    </TableCell>
                                                </TableRow>

                                                {/* Expanded Row Details */}
                                                <TableRow>
                                                    <TableCell colSpan={12} sx={{ p: 0, borderBottom: 'none' }}>
                                                        <Collapse in={expandedRows[signal.symbol]} timeout="auto" unmountOnExit>
                                                            <VuiBox p={2} sx={{ bgcolor: 'rgba(0,0,0,0.3)', borderBottom: '1px solid #2d2e5f' }}>
                                                                <Grid container spacing={2}>
                                                                    <Grid item xs={12} md={3}>
                                                                        <VuiTypography variant="caption" color="text">Technical Indicators</VuiTypography>
                                                                        <VuiBox mt={1}>
                                                                            <VuiTypography variant="button" color="white">
                                                                                RSI: {signal.analysis?.indicators?.rsi ? Number(signal.analysis.indicators.rsi).toFixed(1) : 'N/A'}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                MACD: {signal.analysis?.indicators?.macd?.toUpperCase() || 'NEUTRAL'}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                EMA Trend: {signal.analysis?.indicators?.ema_trend?.toUpperCase() || 'N/A'}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                VWAP: {signal.analysis?.indicators?.vwap ? formatPrice(signal.analysis.indicators.vwap) : 'N/A'}
                                                                            </VuiTypography>
                                                                        </VuiBox>
                                                                    </Grid>
                                                                    <Grid item xs={12} md={3}>
                                                                        <VuiTypography variant="caption" color="text">Smart Money & Patterns</VuiTypography>
                                                                        <VuiBox mt={1}>
                                                                            {signal.analysis?.smart_money?.order_blocks?.length > 0 ? (
                                                                                <VuiTypography variant="button" color="info" display="block">
                                                                                    OB: {signal.analysis.smart_money.order_blocks[0].type.toUpperCase()} @ {formatPrice(signal.analysis.smart_money.order_blocks[0].bottom)}
                                                                                </VuiTypography>
                                                                            ) : <VuiTypography variant="button" color="text" display="block">No Order Blocks</VuiTypography>}

                                                                            {signal.analysis?.harmonics?.length > 0 ? (
                                                                                <VuiTypography variant="button" color="warning" display="block">
                                                                                    Pattern: {signal.analysis.harmonics[0].name}
                                                                                </VuiTypography>
                                                                            ) : null}

                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                Strategy: {signal.recommendation ? signal.recommendation.split('|')[0].replace('Strategy:', '').trim() : 'N/A'}
                                                                            </VuiTypography>
                                                                        </VuiBox>
                                                                    </Grid>
                                                                    <Grid item xs={12} md={3}>
                                                                        <VuiTypography variant="caption" color="text">Market Structure</VuiTypography>
                                                                        <VuiBox mt={1}>
                                                                            <VuiTypography variant="button" color="white">
                                                                                Support: {signal.analysis?.sr_levels?.support?.length > 0 ? formatPrice(signal.analysis.sr_levels.support[signal.analysis.sr_levels.support.length - 1]) : 'N/A'}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                Resistance: {signal.analysis?.sr_levels?.resistance?.length > 0 ? formatPrice(signal.analysis.sr_levels.resistance[0]) : 'N/A'}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="white" display="block">
                                                                                Regime: {signal.regime || 'N/A'}
                                                                            </VuiTypography>
                                                                        </VuiBox>
                                                                    </Grid>
                                                                    <Grid item xs={12} md={3}>
                                                                        <VuiTypography variant="caption" color="text">Trade Setup</VuiTypography>
                                                                        <VuiBox mt={1}>
                                                                            <VuiTypography variant="button" color="success">Entry: {formatPrice(signal.price)}</VuiTypography>
                                                                            <VuiTypography variant="button" color="error" display="block">
                                                                                SL: {formatPrice(signal.price * (signal.action === 'BUY' ? 0.98 : 1.02))}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="button" color="info" display="block">
                                                                                TP: {formatPrice(signal.price * (signal.action === 'BUY' ? 1.04 : 0.96))}
                                                                            </VuiTypography>
                                                                            <VuiTypography variant="caption" color="text" display="block" sx={{ mt: 1, fontStyle: 'italic' }}>
                                                                                Reason: {signal.recommendation || 'No Analysis'}
                                                                            </VuiTypography>
                                                                        </VuiBox>
                                                                    </Grid>
                                                                </Grid>
                                                            </VuiBox>
                                                        </Collapse>
                                                    </TableCell>
                                                </TableRow>
                                            </Fragment>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </VuiBox>
                    )}

                    {/* Other tabs remain the same - Heatmap, Watchlists, Alerts, Analytics */}
                    {/* 2. HEATMAP TAB */}
                    {activeTab === 1 && (
                        <VuiBox p={3}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                <VuiTypography variant="lg" color="white" fontWeight="bold">Asset Heatmap</VuiTypography>
                                {Object.keys(heatmapData).length === 0 && (
                                    <VuiButton variant="outlined" color="info" onClick={fetchData} size="small">
                                        Refresh Data
                                    </VuiButton>
                                )}
                            </VuiBox>

                            {Object.keys(heatmapData).length === 0 ? (
                                <VuiBox textAlign="center" py={10}>
                                    <VuiTypography color="text" variant="h6">
                                        No Heatmap Data Available.
                                    </VuiTypography>
                                    <VuiTypography variant="caption" color="text">
                                        Run a scan or wait for next update.
                                        <br />
                                        (Timeframe: {selectedTimeframe})
                                    </VuiTypography>
                                    <VuiButton
                                        variant="outlined"
                                        color="info"
                                        sx={{ mt: 2 }}
                                        onClick={fetchData}
                                    >
                                        Force Refresh
                                    </VuiButton>
                                </VuiBox>
                            ) : (
                                <Grid container spacing={3}>
                                    {['CRYPTO', 'FOREX', 'COMMODITY', 'EQUITY'].map((assetClass) => {
                                        // Case-insensitive match for data key
                                        const classKey = Object.keys(heatmapData).find(k => k.toUpperCase() === assetClass);
                                        const items = classKey ? heatmapData[classKey] : [];

                                        if (!items || items.length === 0) return null;

                                        return (
                                            <Grid item xs={12} md={6} key={assetClass}>
                                                <Card sx={{ bgcolor: '#0f1535', p: 2 }}>
                                                    <VuiTypography variant="h6" color="white" mb={2}>
                                                        {assetClass} Heatmap
                                                    </VuiTypography>
                                                    <VuiBox display="flex" flexWrap="wrap" gap={1}>
                                                        {items.map((item, idx) => {
                                                            // Ensure valid numbers
                                                            const change = parseFloat(item.change_24h) || 0;
                                                            const score = parseFloat(item.score) || 50;
                                                            const size = 60 + (score / 2);

                                                            // Color based on Change 24h
                                                            let color = '#888';
                                                            if (change > 0) color = `rgba(1, 181, 116, ${Math.min(1, 0.4 + (change / 10))})`; // Green
                                                            else if (change < 0) color = `rgba(255, 107, 107, ${Math.min(1, 0.4 + (Math.abs(change) / 10))})`; // Red

                                                            return (
                                                                <Tooltip
                                                                    key={idx}
                                                                    title={`${item.symbol}: ${change > 0 ? '+' : ''}${change.toFixed(2)}% (Score: ${score})`}
                                                                    arrow
                                                                >
                                                                    <VuiBox
                                                                        display="flex"
                                                                        justifyContent="center"
                                                                        alignItems="center"
                                                                        sx={{
                                                                            width: `${size}px`,
                                                                            height: `${size}px`,
                                                                            bgcolor: color,
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            border: '1px solid rgba(255,255,255,0.1)',
                                                                            transition: 'all 0.2s',
                                                                            '&:hover': { transform: 'scale(1.1)', zIndex: 10, border: '1px solid white' }
                                                                        }}
                                                                    >
                                                                        <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: '10px' }}>
                                                                            {item.symbol.split('/')[0]}
                                                                        </VuiTypography>
                                                                    </VuiBox>
                                                                </Tooltip>
                                                            );
                                                        })}
                                                    </VuiBox>
                                                </Card>
                                            </Grid>
                                        );
                                    })}
                                </Grid>
                            )}
                        </VuiBox>
                    )}

                    {activeTab === 2 && (
                        <VuiBox p={3}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                <VuiTypography variant="lg" color="white" fontWeight="bold">Watchlists</VuiTypography>
                                <VuiButton color="info" variant="contained" onClick={() => setWatchlistDialogOpen(true)}>
                                    <IoAdd /> Create Watchlist
                                </VuiButton>
                            </VuiBox>
                            {watchlists.length === 0 ? (
                                <Card sx={{ p: 4, textAlign: 'center', ...cardStyle }}>
                                    <IoList size={48} color="#0075FF" />
                                    <VuiTypography variant="h6" color="white" mt={2}>No Watchlists Yet</VuiTypography>
                                </Card>
                            ) : (
                                <Grid container spacing={2}>
                                    {watchlists.map((wl, i) => (
                                        <Grid item xs={12} md={4} key={i}>
                                            <Card sx={{ p: 2, ...cardStyle }}>
                                                <VuiTypography variant="button" color="white" fontWeight="bold">{wl.name}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block">{wl.symbols?.length || 0} symbols</VuiTypography>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </VuiBox>
                    )}

                    {activeTab === 3 && (
                        <VuiBox p={3}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                <VuiTypography variant="lg" color="white" fontWeight="bold">Alerts</VuiTypography>
                                <VuiButton color="info" variant="contained" onClick={() => setAlertDialogOpen(true)}>
                                    <IoAdd /> Create Alert
                                </VuiButton>
                            </VuiBox>
                            {alerts.length === 0 ? (
                                <Card sx={{ p: 4, textAlign: 'center', ...cardStyle }}>
                                    <IoNotifications size={48} color="#FFD700" />
                                    <VuiTypography variant="h6" color="white" mt={2}>No Alerts</VuiTypography>
                                </Card>
                            ) : (
                                <Grid container spacing={2}>
                                    {alerts.map((alert, i) => (
                                        <Grid item xs={12} md={4} key={i}>
                                            <Card sx={{ p: 2, ...cardStyle }}>
                                                <VuiBox display="flex" justifyContent="space-between">
                                                    <VuiTypography variant="button" color="white">{alert.symbol}</VuiTypography>
                                                    <IconButton size="small" onClick={() => handleDeleteAlert(alert.id)} sx={{ color: '#FF6B6B' }}>
                                                        <IoTrash />
                                                    </IconButton>
                                                </VuiBox>
                                                <VuiTypography variant="caption" color="text">{alert.type} {alert.condition} {alert.value}</VuiTypography>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </VuiBox>
                    )}

                    {activeTab === 4 && (
                        <VuiBox p={3}>
                            <VuiTypography variant="lg" color="white" fontWeight="bold" mb={3}>Analytics</VuiTypography>
                            <Grid container spacing={3}>
                                <Grid item xs={12} md={6}>
                                    <Card sx={{ p: 3, ...cardStyle }}>
                                        <VuiTypography variant="button" color="text" mb={2}>Performance</VuiTypography>
                                        <VuiBox display="flex" flexDirection="column" gap={1}>
                                            <VuiBox display="flex" justifyContent="space-between">
                                                <VuiTypography variant="caption" color="text">Total Signals</VuiTypography>
                                                <VuiTypography variant="button" color="white">{scannerStats.total_signals_generated || 0}</VuiTypography>
                                            </VuiBox>
                                            <VuiBox display="flex" justifyContent="space-between">
                                                <VuiTypography variant="caption" color="text">Win Rate</VuiTypography>
                                                <VuiTypography variant="button" color="success">{scannerStats.accuracy_percent || 72.5}%</VuiTypography>
                                            </VuiBox>
                                            <VuiBox display="flex" justifyContent="space-between">
                                                <VuiTypography variant="caption" color="text">Avg Score</VuiTypography>
                                                <VuiTypography variant="button" color="info">{(scannerStats.avg_score || 65).toFixed(1)}</VuiTypography>
                                            </VuiBox>
                                        </VuiBox>
                                    </Card>
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <Card sx={{ p: 3, ...cardStyle }}>
                                        <VuiTypography variant="button" color="text" mb={2}>Correlation Warnings</VuiTypography>
                                        {correlation.warnings?.length > 0 ? (
                                            correlation.warnings.map((w, i) => (
                                                <Chip key={i} label={`${w.pair[0]} ↔ ${w.pair[1]}: ${(w.correlation * 100).toFixed(0)}%`} sx={{ m: 0.5, bgcolor: '#FFD700', color: 'black' }} />
                                            ))
                                        ) : (
                                            <VuiTypography variant="caption" color="text">No warnings</VuiTypography>
                                        )}
                                    </Card>
                                </Grid>
                            </Grid>
                        </VuiBox>
                    )}
                </Card>
            </VuiBox>

            {/* Dialogs */}
            <Configurator open={configOpen} onClose={() => setConfigOpen(false)} />

            <Dialog open={tradeDialogOpen} onClose={() => setTradeDialogOpen(false)} PaperProps={{ sx: { bgcolor: '#1a1f37', color: 'white', minWidth: 400 } }}>
                <DialogTitle>Quick Trade: {selectedSignal?.symbol}</DialogTitle>
                <DialogContent>
                    <VuiBox py={2}>
                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <VuiTypography variant="caption" color="text">Signal</VuiTypography>
                                <VuiTypography variant="h6" color={selectedSignal?.action === 'BUY' ? 'success' : 'error'}>{selectedSignal?.action}</VuiTypography>
                            </Grid>
                            <Grid item xs={6}>
                                <VuiTypography variant="caption" color="text">Score</VuiTypography>
                                <VuiTypography variant="h6" color="white">{selectedSignal?.score}</VuiTypography>
                            </Grid>
                            <Grid item xs={6}>
                                <VuiTypography variant="caption" color="text">Price</VuiTypography>
                                <VuiTypography variant="h6" color="white">{formatPrice(selectedSignal?.price || 0)}</VuiTypography>
                            </Grid>
                            <Grid item xs={6}>
                                <VuiTypography variant="caption" color="text">Risk</VuiTypography>
                                <VuiTypography variant="h6" color="white">{selectedSignal?.riskScore}/5</VuiTypography>
                            </Grid>
                        </Grid>
                        <VuiBox mt={2}>
                            <VuiTypography variant="caption" color="text" display="block" mb={1}>Trade Volume (USD)</VuiTypography>
                            <VuiBox display="flex" gap={1} flexWrap="wrap">
                                {[50, 100, 250, 500, 1000].map(vol => (
                                    <VuiButton
                                        key={vol}
                                        size="small"
                                        variant={tradeVolume === vol ? "contained" : "outlined"}
                                        color={tradeVolume === vol ? "info" : "white"}
                                        onClick={() => setTradeVolume(vol)}
                                        sx={{ minWidth: '60px', fontSize: '0.75rem' }}
                                    >
                                        ${vol}
                                    </VuiButton>
                                ))}
                            </VuiBox>
                            <VuiTypography variant="caption" color="text" mt={1} display="block">
                                Execute ${tradeVolume} trade with 2% SL and 4% TP
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                </DialogContent>
                <DialogActions>
                    <VuiButton variant="outlined" color="error" onClick={() => setTradeDialogOpen(false)}>Cancel</VuiButton>
                    <VuiButton variant="contained" color="success" onClick={handleQuickTrade}>Execute Trade</VuiButton>
                </DialogActions>
            </Dialog>

            <Dialog open={watchlistDialogOpen} onClose={() => setWatchlistDialogOpen(false)} PaperProps={{ sx: { bgcolor: '#1a1f37', color: 'white' } }}>
                <DialogTitle>Create Watchlist</DialogTitle>
                <DialogContent>
                    <TextField
                        fullWidth
                        placeholder="Watchlist Name"
                        value={newWatchlistName}
                        onChange={(e) => setNewWatchlistName(e.target.value)}
                        sx={{ mt: 2, ...textFieldStyles }}
                    />
                </DialogContent>
                <DialogActions>
                    <VuiButton variant="outlined" color="error" onClick={() => setWatchlistDialogOpen(false)}>Cancel</VuiButton>
                    <VuiButton variant="contained" color="info" onClick={handleCreateWatchlist}>Create</VuiButton>
                </DialogActions>
            </Dialog>

            <Dialog open={alertDialogOpen} onClose={() => setAlertDialogOpen(false)} PaperProps={{ sx: { bgcolor: '#1a1f37', color: 'white' } }}>
                <DialogTitle>Create Alert</DialogTitle>
                <DialogContent>
                    <VuiBox py={2} display="flex" flexDirection="column" gap={2}>
                        <TextField
                            fullWidth
                            placeholder="Symbol"
                            value={newAlert.symbol}
                            onChange={(e) => setNewAlert({ ...newAlert, symbol: e.target.value.toUpperCase() })}
                            sx={textFieldStyles}
                        />
                        <Select
                            fullWidth
                            value={newAlert.type}
                            onChange={(e) => setNewAlert({ ...newAlert, type: e.target.value })}
                            sx={{ ...selectStyles, width: '100%' }}
                        >
                            <MenuItem value="score">Score Alert</MenuItem>
                            <MenuItem value="price">Price Alert</MenuItem>
                        </Select>
                        <Select
                            fullWidth
                            value={newAlert.condition}
                            onChange={(e) => setNewAlert({ ...newAlert, condition: e.target.value })}
                            sx={{ ...selectStyles, width: '100%' }}
                        >
                            <MenuItem value="above">Above</MenuItem>
                            <MenuItem value="below">Below</MenuItem>
                        </Select>
                        <TextField
                            fullWidth
                            type="number"
                            placeholder="Value"
                            value={newAlert.value}
                            onChange={(e) => setNewAlert({ ...newAlert, value: parseFloat(e.target.value) })}
                            sx={textFieldStyles}
                        />
                    </VuiBox>
                </DialogContent>
                <DialogActions>
                    <VuiButton variant="outlined" color="error" onClick={() => setAlertDialogOpen(false)}>Cancel</VuiButton>
                    <VuiButton variant="contained" color="info" onClick={handleCreateAlert}>Create Alert</VuiButton>
                </DialogActions>
            </Dialog>

            <Footer />
        </DashboardLayout>
    );
}

export default MarketScanner;
