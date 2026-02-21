/**
 * Global Search Component
 * Provides unified search across all pages, features, and quick actions.
 * Extensible for future upgrades - just add to searchableItems array.
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useHistory } from "react-router-dom";
import {
    Dialog,
    DialogContent,
    InputBase,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    Chip,
    Divider,
    Box,
    Typography,
    IconButton,
    Paper
} from "@mui/material";
import {
    IoSearch, IoHome, IoWallet, IoRocketSharp, IoShield, IoSettings,
    IoCube, IoDocument, IoFlash, IoAnalytics, IoNotifications, IoBuild,
    IoKey, IoCog, IoStatsChart, IoClose, IoTime, IoArrowForward,
    IoPlay, IoStop, IoPause, IoRefresh, IoDownload, IoCloudUpload
} from "react-icons/io5";

// ========== SEARCHABLE ITEMS CONFIG ==========
// Add new items here for future features - they will automatically be searchable

const getSearchableItems = () => [
    // --- PAGES ---
    { type: "page", name: "Dashboard", description: "Main dashboard with KPIs and metrics", route: "/dashboard", icon: IoHome, keywords: ["home", "main", "overview", "kpi"] },
    { type: "page", name: "Homeworld (God Mode)", description: "Complete trading control center", route: "/homeworld", icon: IoCube, keywords: ["god", "control", "homeworld", "master"] },
    { type: "page", name: "Portfolio Hub", description: "View and manage your portfolio holdings", route: "/portfolio", icon: IoWallet, keywords: ["holdings", "positions", "assets", "balance"] },
    { type: "page", name: "WISE PROFIT INTELLIGENCE", description: "AI-powered market intelligence", route: "/citadel", icon: IoCube, keywords: ["ai", "intelligence", "citadel", "wise"] },
    { type: "page", name: "Market Scanner", description: "Real-time market opportunity scanner", route: "/scanner", icon: IoRocketSharp, keywords: ["scan", "opportunities", "signals", "screener"] },
    { type: "page", name: "Prediction Engine", description: "AI predictions and forecasts", route: "/prediction", icon: IoRocketSharp, keywords: ["predict", "forecast", "ai", "future"] },
    { type: "page", name: "Wealth Manager", description: "Goal tracking and wealth building", route: "/wealth", icon: IoWallet, keywords: ["goals", "target", "wealth", "progress"] },
    { type: "page", name: "Alpha Research", description: "Research and analysis tools", route: "/research", icon: IoDocument, keywords: ["research", "analysis", "alpha", "study"] },
    { type: "page", name: "Trade History", description: "View all past trades", route: "/trades", icon: IoDocument, keywords: ["history", "trades", "logs", "past"] },
    { type: "page", name: "Data Feeds", description: "Configure market data sources", route: "/feeds", icon: IoStatsChart, keywords: ["data", "feeds", "sources", "api"] },
    { type: "page", name: "Risk Manager", description: "Risk controls and limits", route: "/risk", icon: IoShield, keywords: ["risk", "limits", "protection", "safety"] },
    { type: "page", name: "Backtest Engine", description: "Test strategies on historical data", route: "/backtest", icon: IoBuild, keywords: ["backtest", "test", "historical", "strategy"] },
    { type: "page", name: "Order Manager", description: "Manage open and pending orders", route: "/orders", icon: IoFlash, keywords: ["orders", "pending", "open", "execute"] },
    { type: "page", name: "Live AI Signals", description: "Real-time AI trading signals", route: "/crypto-trading", icon: IoRocketSharp, keywords: ["crypto", "signals", "live", "realtime"] },
    { type: "page", name: "Compliance Desk", description: "Regulatory compliance monitoring", route: "/compliance", icon: IoShield, keywords: ["compliance", "regulatory", "rules"] },
    { type: "page", name: "Reports & Analytics", description: "Generate performance reports", route: "/reports", icon: IoDocument, keywords: ["reports", "analytics", "pdf", "export"] },
    { type: "page", name: "Engine Settings", description: "Configure system settings", route: "/configuration", icon: IoSettings, keywords: ["settings", "config", "preferences", "options"] },
    { type: "page", name: "Performance Audit", description: "Audit trading performance", route: "/performance", icon: IoStatsChart, keywords: ["performance", "audit", "review"] },
    { type: "page", name: "Health Monitor", description: "System health and status", route: "/health", icon: IoBuild, keywords: ["health", "status", "system", "monitor"] },
    { type: "page", name: "API Management", description: "Manage API keys and connections", route: "/api-management", icon: IoKey, keywords: ["api", "keys", "broker", "connection"] },
    { type: "page", name: "Trading Bots", description: "Configure and manage trading bots", route: "/bots", icon: IoCog, keywords: ["bots", "automation", "auto", "robot"] },
    { type: "page", name: "Alert Center", description: "Manage alerts and notifications", route: "/alerts", icon: IoNotifications, keywords: ["alerts", "notifications", "warning"] },
    { type: "page", name: "Analytics Hub", description: "Advanced analytics dashboard", route: "/analytics", icon: IoAnalytics, keywords: ["analytics", "charts", "graphs"] },
    { type: "page", name: "Strategy Lab", description: "Build and test trading strategies", route: "/strategy", icon: IoCube, keywords: ["strategy", "build", "create", "lab"] },

    // --- QUICK ACTIONS ---
    { type: "action", name: "Start Scanner", description: "Start the market scanner", action: "start-scanner", icon: IoPlay, keywords: ["start", "run", "scanner", "begin"] },
    { type: "action", name: "Stop Scanner", description: "Stop the market scanner", action: "stop-scanner", icon: IoStop, keywords: ["stop", "halt", "scanner", "pause"] },
    { type: "action", name: "Refresh Data", description: "Refresh all market data", action: "refresh-data", icon: IoRefresh, keywords: ["refresh", "reload", "update", "sync"] },
    { type: "action", name: "Export Report", description: "Export performance report", action: "export-report", icon: IoDownload, keywords: ["export", "download", "report", "pdf"] },
    { type: "action", name: "Sync Broker", description: "Sync with broker account", action: "sync-broker", icon: IoCloudUpload, keywords: ["sync", "broker", "connection", "update"] },
    { type: "action", name: "Toggle Kill Switch", description: "Emergency stop all trading", action: "kill-switch", icon: IoStop, keywords: ["kill", "emergency", "stop", "halt"] },

    // --- FEATURES (Future extensibility) ---
    { type: "feature", name: "AI Analysis", description: "Run AI analysis on a symbol", route: "/citadel", icon: IoCube, keywords: ["ai", "analyze", "symbol", "stock"] },
    { type: "feature", name: "Price Prediction", description: "Get price prediction for a symbol", route: "/prediction", icon: IoRocketSharp, keywords: ["predict", "price", "forecast"] },
    { type: "feature", name: "Risk Assessment", description: "Assess portfolio risk", route: "/risk", icon: IoShield, keywords: ["risk", "assess", "portfolio", "danger"] },
];

// ========== MAIN COMPONENT ==========

function GlobalSearch({ open, onClose }) {
    const [query, setQuery] = useState("");
    const [recentSearches, setRecentSearches] = useState([]);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef(null);
    const history = useHistory();

    const searchableItems = useMemo(() => getSearchableItems(), []);

    // Load recent searches from localStorage
    useEffect(() => {
        const saved = localStorage.getItem("globalSearchRecent");
        if (saved) {
            setRecentSearches(JSON.parse(saved).slice(0, 5));
        }
    }, [open]);

    // Focus input when dialog opens
    useEffect(() => {
        if (open && inputRef.current) {
            setTimeout(() => inputRef.current.focus(), 100);
        }
        if (open) {
            setQuery("");
            setSelectedIndex(0);
        }
    }, [open]);

    // Filter results based on query
    const results = useMemo(() => {
        if (!query.trim()) {
            return recentSearches.length > 0
                ? recentSearches.map(r => searchableItems.find(i => i.name === r)).filter(Boolean)
                : searchableItems.slice(0, 8);
        }

        const q = query.toLowerCase();
        return searchableItems.filter(item => {
            const nameMatch = item.name.toLowerCase().includes(q);
            const descMatch = item.description.toLowerCase().includes(q);
            const keywordMatch = item.keywords?.some(k => k.includes(q));
            return nameMatch || descMatch || keywordMatch;
        }).slice(0, 10);
    }, [query, searchableItems, recentSearches]);

    // Save to recent searches
    const saveToRecent = (itemName) => {
        const updated = [itemName, ...recentSearches.filter(r => r !== itemName)].slice(0, 5);
        setRecentSearches(updated);
        localStorage.setItem("globalSearchRecent", JSON.stringify(updated));
    };

    // Handle item selection
    const handleSelect = async (item) => {
        saveToRecent(item.name);

        if (item.type === "page" || item.type === "feature") {
            history.push(item.route);
            onClose();
        } else if (item.type === "action") {
            await executeAction(item.action);
            onClose();
        }
    };

    // Execute quick actions
    const executeAction = async (action) => {
        const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

        try {
            switch (action) {
                case "start-scanner":
                    await fetch(`${API_BASE}/api/scanner/start`, { method: "POST" });
                    break;
                case "stop-scanner":
                    await fetch(`${API_BASE}/api/scanner/stop`, { method: "POST" });
                    break;
                case "refresh-data":
                    window.location.reload();
                    break;
                case "export-report":
                    history.push("/reports");
                    break;
                case "sync-broker":
                    await fetch(`${API_BASE}/api/broker/sync`, { method: "POST" });
                    break;
                case "kill-switch":
                    await fetch(`${API_BASE}/api/killswitch/toggle`, { method: "POST" });
                    break;
                default:
                    console.log("Unknown action:", action);
            }
        } catch (e) {
            console.error("Action failed:", e);
        }
    };

    // Keyboard navigation
    const handleKeyDown = (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex(i => Math.min(i + 1, results.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex(i => Math.max(i - 1, 0));
        } else if (e.key === "Enter" && results[selectedIndex]) {
            handleSelect(results[selectedIndex]);
        } else if (e.key === "Escape") {
            onClose();
        }
    };

    const getTypeColor = (type) => {
        switch (type) {
            case "page": return "#0075FF";
            case "action": return "#01B574";
            case "feature": return "#FFB547";
            default: return "#a0aec0";
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case "page": return "Page";
            case "action": return "Action";
            case "feature": return "Feature";
            default: return type;
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.98) 19.41%, rgba(10, 14, 35, 0.95) 76.65%)",
                    border: "1px solid rgba(0, 117, 255, 0.3)",
                    borderRadius: "16px",
                    backdropFilter: "blur(20px)",
                    maxHeight: "70vh",
                    mt: -10
                }
            }}
        >
            <DialogContent sx={{ p: 0 }}>
                {/* Search Input */}
                <Box sx={{
                    display: "flex",
                    alignItems: "center",
                    p: 2,
                    borderBottom: "1px solid rgba(255,255,255,0.1)"
                }}>
                    <IoSearch size={22} color="#0075FF" style={{ marginRight: 12 }} />
                    <InputBase
                        inputRef={inputRef}
                        placeholder="Search pages, actions, features..."
                        value={query}
                        onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
                        onKeyDown={handleKeyDown}
                        fullWidth
                        sx={{
                            color: "white",
                            fontSize: "16px",
                            "& input::placeholder": { color: "rgba(255,255,255,0.5)" }
                        }}
                    />
                    <Chip
                        label="ESC"
                        size="small"
                        sx={{
                            backgroundColor: "rgba(255,255,255,0.1)",
                            color: "rgba(255,255,255,0.5)",
                            fontSize: "10px",
                            height: "20px"
                        }}
                    />
                </Box>

                {/* Results */}
                <List sx={{ 
                    py: 1, 
                    maxHeight: "50vh", 
                    overflow: "auto",
                    /* Custom Scrollbar */
                    "&::-webkit-scrollbar": {
                        width: "8px"
                    },
                    "&::-webkit-scrollbar-track": {
                        background: "rgba(0, 0, 0, 0.2)",
                        borderRadius: "4px"
                    },
                    "&::-webkit-scrollbar-thumb": {
                        background: "linear-gradient(180deg, #0075FF 0%, #00D4FF 100%)",
                        borderRadius: "4px",
                        "&:hover": {
                            background: "linear-gradient(180deg, #0095FF 0%, #00E5FF 100%)"
                        }
                    }
                }}>
                    {!query && recentSearches.length > 0 && (
                        <Typography variant="caption" sx={{ px: 2, py: 1, color: "rgba(255,255,255,0.7)", display: "block", fontWeight: 600 }}>
                            <IoTime size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />
                            Recent Searches
                        </Typography>
                    )}

                    {results.map((item, index) => {
                        const IconComponent = item.icon;
                        const isSelected = index === selectedIndex;

                        return (
                            <ListItem
                                key={`${item.type}-${item.name}`}
                                onClick={() => handleSelect(item)}
                                sx={{
                                    cursor: "pointer",
                                    py: 1.5,
                                    px: 2,
                                    backgroundColor: isSelected ? "rgba(0, 117, 255, 0.15)" : "transparent",
                                    "&:hover": { backgroundColor: "rgba(0, 117, 255, 0.1)" },
                                    borderLeft: isSelected ? "3px solid #0075FF" : "3px solid transparent"
                                }}
                            >
                                <ListItemIcon sx={{ minWidth: 40 }}>
                                    <Box sx={{
                                        width: 32,
                                        height: 32,
                                        borderRadius: "8px",
                                        backgroundColor: `${getTypeColor(item.type)}20`,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center"
                                    }}>
                                        <IconComponent size={16} color={getTypeColor(item.type)} />
                                    </Box>
                                </ListItemIcon>
                                <ListItemText
                                    primary={
                                        <Typography variant="body2" sx={{ color: "#FFFFFF", fontWeight: 600, fontSize: "14px" }}>
                                            {item.name}
                                        </Typography>
                                    }
                                    secondary={
                                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontSize: "12px" }}>
                                            {item.description}
                                        </Typography>
                                    }
                                />
                                <Chip
                                    label={getTypeLabel(item.type)}
                                    size="small"
                                    sx={{
                                        backgroundColor: `${getTypeColor(item.type)}20`,
                                        color: getTypeColor(item.type),
                                        fontSize: "10px",
                                        height: "20px",
                                        mr: 1
                                    }}
                                />
                                <IoArrowForward size={14} color="rgba(255,255,255,0.3)" />
                            </ListItem>
                        );
                    })}

                    {results.length === 0 && query && (
                        <Box sx={{ textAlign: "center", py: 4 }}>
                            <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.7)" }}>
                                No results found for "{query}"
                            </Typography>
                        </Box>
                    )}
                </List>

                {/* Footer */}
                <Box sx={{
                    borderTop: "1px solid rgba(255,255,255,0.1)",
                    px: 2,
                    py: 1.5,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}>
                    <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.6)" }}>
                        <Chip label="↑↓" size="small" sx={{ backgroundColor: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)", height: "18px", mr: 0.5 }} />
                        Navigate
                        <Chip label="↵" size="small" sx={{ backgroundColor: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)", height: "18px", mx: 0.5 }} />
                        Select
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#0075FF", fontWeight: 600 }}>
                        Wise Profit Command Search
                    </Typography>
                </Box>
            </DialogContent>
        </Dialog>
    );
}

export default GlobalSearch;
