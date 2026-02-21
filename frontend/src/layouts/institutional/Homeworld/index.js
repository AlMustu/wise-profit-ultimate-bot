/**
 * HOMEWORLD (GOD MODE) - Command & Control Center
 * 
 * Purpose: Single-pane-of-glass view for complete system control.
 * - Real-time system status and health
 * - Quick action controls (Start/Stop, Kill Switch)
 * - Portfolio and risk overview
 * - AI engine status
 * - Live trading activity
 */

import React, { useState, useEffect, useCallback } from "react";
import { Grid, Card, Box, Chip, IconButton, Tooltip, LinearProgress, Switch, CircularProgress } from "@mui/material";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import { 
    IoPlay, IoStop, IoSkull, IoRefresh, IoFlash, IoShield, 
    IoWallet, IoTrendingUp, IoTrendingDown, IoPulse, IoSettings,
    IoCheckmarkCircle, IoWarning, IoAlertCircle, IoStatsChart,
    IoServer, IoCloud, IoCube, IoTime, IoSync
} from "react-icons/io5";
import { API_CONFIG } from "config/api";

const API_BASE = API_CONFIG.BASE_URL;

// ========== STYLED CARD COMPONENT ==========
const GlassCard = ({ children, glow, sx = {} }) => (
    <Card sx={{
        background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
        backdropFilter: "blur(20px)",
        border: glow ? `1px solid ${glow}40` : "1px solid rgba(255,255,255,0.1)",
        borderRadius: "16px",
        boxShadow: glow ? `0 0 20px ${glow}30` : "none",
        height: "100%",
        ...sx
    }}>
        {children}
    </Card>
);

// ========== SYSTEM STATUS HEADER ==========
function SystemStatusHeader() {
    const [status, setStatus] = useState({
        mode: "DEMO",
        killSwitch: false,
        scanner: false,
        health: "LOADING"
    });

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                // Fetch multiple status APIs in parallel
                const [terminalRes, killRes, healthRes] = await Promise.all([
                    fetch(`${API_BASE}/api/dashboard/terminal/status`).catch(() => null),
                    fetch(`${API_BASE}/api/settings/killswitch/status`).catch(() => null),
                    fetch(`${API_BASE}/api/advanced/health`).catch(() => null)
                ]);

                const terminal = terminalRes?.ok ? await terminalRes.json() : {};
                const kill = killRes?.ok ? await killRes.json() : {};
                const health = healthRes?.ok ? await healthRes.json() : {};

                setStatus({
                    mode: terminal.mode || "DEMO",
                    killSwitch: kill.kill_switch_active || false,
                    scanner: terminal.scanner_active || false,
                    health: health.status || "UNKNOWN"
                });
            } catch (e) {
                console.error("Status fetch error:", e);
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 5000);
        return () => clearInterval(interval);
    }, []);

    const getHealthColor = () => {
        if (status.health === "healthy") return "#01B574";
        if (status.health === "degraded") return "#FFB547";
        return "#E03C31";
    };

    return (
        <GlassCard glow={status.killSwitch ? "#FF4444" : "#0075FF"}>
            <VuiBox p={3}>
                <Grid container spacing={3} alignItems="center">
                    {/* Title */}
                    <Grid item xs={12} md={4}>
                        <VuiBox display="flex" alignItems="center" gap={2}>
                            <VuiBox
                                sx={{
                                    width: 60,
                                    height: 60,
                                    borderRadius: "16px",
                                    background: "linear-gradient(135deg, #0075FF 0%, #00D4FF 100%)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                <IoShield size={32} color="white" />
                            </VuiBox>
                            <VuiBox>
                                <VuiTypography variant="h4" color="white" fontWeight="bold">
                                    GOD MODE
                                </VuiTypography>
                                <VuiTypography variant="caption" color="text">
                                    Command & Control Center
                                </VuiTypography>
                            </VuiBox>
                        </VuiBox>
                    </Grid>

                    {/* Status Indicators */}
                    <Grid item xs={12} md={8}>
                        <VuiBox display="flex" gap={2} flexWrap="wrap" justifyContent={{ xs: "flex-start", md: "flex-end" }}>
                            <Chip
                                icon={<IoPulse size={14} />}
                                label={status.mode}
                                sx={{
                                    backgroundColor: status.mode === "LIVE" ? "rgba(1, 181, 116, 0.2)" : "rgba(255, 181, 71, 0.2)",
                                    color: status.mode === "LIVE" ? "#01B574" : "#FFB547",
                                    fontWeight: "bold",
                                    px: 1
                                }}
                            />
                            <Chip
                                icon={<IoCheckmarkCircle size={14} />}
                                label={`HEALTH: ${status.health.toUpperCase()}`}
                                sx={{
                                    backgroundColor: `${getHealthColor()}20`,
                                    color: getHealthColor(),
                                    fontWeight: "bold"
                                }}
                            />
                            <Chip
                                icon={status.scanner ? <IoPlay size={14} /> : <IoStop size={14} />}
                                label={status.scanner ? "SCANNER ACTIVE" : "SCANNER IDLE"}
                                sx={{
                                    backgroundColor: status.scanner ? "rgba(0, 117, 255, 0.2)" : "rgba(255,255,255,0.1)",
                                    color: status.scanner ? "#0075FF" : "#a0aec0"
                                }}
                            />
                            {status.killSwitch && (
                                <Chip
                                    icon={<IoSkull size={14} />}
                                    label="KILL SWITCH ACTIVE"
                                    sx={{
                                        backgroundColor: "rgba(255, 68, 68, 0.3)",
                                        color: "#FF4444",
                                        fontWeight: "bold",
                                        animation: "pulse 1s infinite"
                                    }}
                                />
                            )}
                        </VuiBox>
                    </Grid>
                </Grid>
            </VuiBox>
        </GlassCard>
    );
}

// ========== QUICK ACTIONS PANEL ==========
function QuickActions() {
    const [loading, setLoading] = useState({});
    const [scannerActive, setScannerActive] = useState(false);
    const [killActive, setKillActive] = useState(false);

    useEffect(() => {
        // Check initial states
        const checkStates = async () => {
            try {
                const [terminalRes, killRes] = await Promise.all([
                    fetch(`${API_BASE}/api/dashboard/terminal/status`),
                    fetch(`${API_BASE}/api/settings/killswitch/status`)
                ]);
                if (terminalRes.ok) {
                    const data = await terminalRes.json();
                    setScannerActive(data.scanner_active || false);
                }
                if (killRes.ok) {
                    const data = await killRes.json();
                    setKillActive(data.kill_switch_active || false);
                }
            } catch (e) {}
        };
        checkStates();
    }, []);

    const handleAction = async (action) => {
        setLoading(prev => ({ ...prev, [action]: true }));
        try {
            switch (action) {
                case "startScanner":
                    await fetch(`${API_BASE}/api/scanner/start`, { method: "POST" });
                    setScannerActive(true);
                    break;
                case "stopScanner":
                    await fetch(`${API_BASE}/api/scanner/stop`, { method: "POST" });
                    setScannerActive(false);
                    break;
                case "killSwitch":
                    if (killActive) {
                        await fetch(`${API_BASE}/api/settings/killswitch/disable`, { method: "POST" });
                        setKillActive(false);
                    } else {
                        await fetch(`${API_BASE}/api/settings/killswitch/trigger`, { method: "POST" });
                        setKillActive(true);
                    }
                    break;
                case "refresh":
                    window.location.reload();
                    break;
            }
        } catch (e) {
            console.error(`Action ${action} failed:`, e);
        } finally {
            setLoading(prev => ({ ...prev, [action]: false }));
        }
    };

    return (
        <GlassCard>
            <VuiBox p={3}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>
                    <IoFlash style={{ marginRight: 8, verticalAlign: "middle" }} />
                    Quick Actions
                </VuiTypography>

                <Grid container spacing={2}>
                    {/* Scanner Control */}
                    <Grid item xs={6}>
                        <VuiButton
                            fullWidth
                            variant="contained"
                            color={scannerActive ? "error" : "success"}
                            onClick={() => handleAction(scannerActive ? "stopScanner" : "startScanner")}
                            disabled={loading.startScanner || loading.stopScanner}
                            sx={{ py: 1.5 }}
                        >
                            {loading.startScanner || loading.stopScanner ? (
                                <CircularProgress size={20} color="inherit" />
                            ) : scannerActive ? (
                                <><IoStop style={{ marginRight: 8 }} /> Stop Scanner</>
                            ) : (
                                <><IoPlay style={{ marginRight: 8 }} /> Start Scanner</>
                            )}
                        </VuiButton>
                    </Grid>

                    {/* Refresh */}
                    <Grid item xs={6}>
                        <VuiButton
                            fullWidth
                            variant="outlined"
                            color="info"
                            onClick={() => handleAction("refresh")}
                            sx={{ py: 1.5 }}
                        >
                            <IoRefresh style={{ marginRight: 8 }} /> Refresh All
                        </VuiButton>
                    </Grid>

                    {/* Kill Switch */}
                    <Grid item xs={12}>
                        <VuiButton
                            fullWidth
                            variant="contained"
                            onClick={() => handleAction("killSwitch")}
                            disabled={loading.killSwitch}
                            sx={{
                                py: 2,
                                backgroundColor: killActive ? "#333" : "#E03C31",
                                "&:hover": {
                                    backgroundColor: killActive ? "#444" : "#FF4444"
                                }
                            }}
                        >
                            {loading.killSwitch ? (
                                <CircularProgress size={20} color="inherit" />
                            ) : (
                                <>
                                    <IoSkull style={{ marginRight: 8 }} />
                                    {killActive ? "RESUME TRADING" : "EMERGENCY KILL SWITCH"}
                                </>
                            )}
                        </VuiButton>
                    </Grid>
                </Grid>
            </VuiBox>
        </GlassCard>
    );
}

// ========== PORTFOLIO OVERVIEW ==========
function PortfolioOverview() {
    const [portfolio, setPortfolio] = useState({
        totalValue: 0,
        pnlToday: 0,
        pnlPercent: 0,
        openPositions: 0,
        winRate: 0
    });

    useEffect(() => {
        const fetchPortfolio = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/dashboard/kpis`);
                if (res.ok) {
                    const data = await res.json();
                    setPortfolio({
                        totalValue: data.total_exposure?.value || 0,
                        pnlToday: data.pnl_today?.value || 0,
                        pnlPercent: parseFloat(data.pnl_today?.change || "0"),
                        openPositions: data.open_positions || 0,
                        winRate: data.win_rate || 0
                    });
                }
            } catch (e) {
                console.error("Portfolio fetch error:", e);
            }
        };

        fetchPortfolio();
        const interval = setInterval(fetchPortfolio, 10000);
        return () => clearInterval(interval);
    }, []);

    const isProfitable = portfolio.pnlToday >= 0;

    return (
        <GlassCard glow={isProfitable ? "#01B574" : "#E03C31"}>
            <VuiBox p={3}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>
                    <IoWallet style={{ marginRight: 8, verticalAlign: "middle" }} />
                    Portfolio Overview
                </VuiTypography>

                <Grid container spacing={2}>
                    <Grid item xs={6}>
                        <VuiBox
                            sx={{
                                p: 2,
                                borderRadius: "12px",
                                background: "rgba(0,0,0,0.2)"
                            }}
                        >
                            <VuiTypography variant="caption" color="text">Total Exposure</VuiTypography>
                            <VuiTypography variant="h5" color="white" fontWeight="bold">
                                ${portfolio.totalValue.toLocaleString()}
                            </VuiTypography>
                        </VuiBox>
                    </Grid>
                    <Grid item xs={6}>
                        <VuiBox
                            sx={{
                                p: 2,
                                borderRadius: "12px",
                                background: isProfitable ? "rgba(1, 181, 116, 0.1)" : "rgba(224, 60, 49, 0.1)"
                            }}
                        >
                            <VuiTypography variant="caption" color="text">Today's P&L</VuiTypography>
                            <VuiBox display="flex" alignItems="center" gap={1}>
                                {isProfitable ? <IoTrendingUp color="#01B574" /> : <IoTrendingDown color="#E03C31" />}
                                <VuiTypography variant="h5" color={isProfitable ? "success" : "error"} fontWeight="bold">
                                    ${Math.abs(portfolio.pnlToday).toLocaleString()}
                                </VuiTypography>
                                <Chip
                                    label={`${portfolio.pnlPercent >= 0 ? "+" : ""}${portfolio.pnlPercent}%`}
                                    size="small"
                                    sx={{
                                        backgroundColor: isProfitable ? "rgba(1, 181, 116, 0.2)" : "rgba(224, 60, 49, 0.2)",
                                        color: isProfitable ? "#01B574" : "#E03C31",
                                        fontSize: "10px"
                                    }}
                                />
                            </VuiBox>
                        </VuiBox>
                    </Grid>
                    <Grid item xs={6}>
                        <VuiBox sx={{ p: 2, borderRadius: "12px", background: "rgba(0,0,0,0.2)" }}>
                            <VuiTypography variant="caption" color="text">Open Positions</VuiTypography>
                            <VuiTypography variant="h5" color="info" fontWeight="bold">
                                {portfolio.openPositions}
                            </VuiTypography>
                        </VuiBox>
                    </Grid>
                    <Grid item xs={6}>
                        <VuiBox sx={{ p: 2, borderRadius: "12px", background: "rgba(0,0,0,0.2)" }}>
                            <VuiTypography variant="caption" color="text">Win Rate</VuiTypography>
                            <VuiTypography variant="h5" color="warning" fontWeight="bold">
                                {portfolio.winRate}%
                            </VuiTypography>
                        </VuiBox>
                    </Grid>
                </Grid>
            </VuiBox>
        </GlassCard>
    );
}

// ========== AI ENGINE STATUS ==========
function AIEngineStatus() {
    const [engines, setEngines] = useState({});
    const [dominant, setDominant] = useState("--");

    useEffect(() => {
        const fetchEngines = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/dashboard/swarm/consensus`);
                if (res.ok) {
                    const data = await res.json();
                    setEngines(data.votes || {});
                    setDominant(data.dominant_agent || "--");
                }
            } catch (e) {
                console.error("Engine fetch error:", e);
            }
        };

        fetchEngines();
        const interval = setInterval(fetchEngines, 5000);
        return () => clearInterval(interval);
    }, []);

    const engineList = [
        { key: "Technical", icon: IoStatsChart, color: "#0075FF" },
        { key: "Fundamental", icon: IoCube, color: "#FFB547" },
        { key: "Sentiment", icon: IoPulse, color: "#01B574" },
        { key: "Fractal", icon: IoCloud, color: "#E03C31" },
        { key: "AltData", icon: IoServer, color: "#7B68EE" }
    ];

    return (
        <GlassCard>
            <VuiBox p={3}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">
                        <IoCube style={{ marginRight: 8, verticalAlign: "middle" }} />
                        AI Swarm Engines
                    </VuiTypography>
                    <Chip
                        label={`Lead: ${dominant}`}
                        size="small"
                        sx={{ backgroundColor: "rgba(0, 117, 255, 0.2)", color: "#0075FF" }}
                    />
                </VuiBox>

                {engineList.map(({ key, icon: Icon, color }) => {
                    const score = engines[key] || 0;
                    return (
                        <VuiBox key={key} mb={2}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                                <VuiBox display="flex" alignItems="center" gap={1}>
                                    <Icon size={16} color={color} />
                                    <VuiTypography variant="caption" color="white">{key}</VuiTypography>
                                </VuiBox>
                                <VuiTypography variant="caption" color={score > 60 ? "success" : "text"} fontWeight="bold">
                                    {score}%
                                </VuiTypography>
                            </VuiBox>
                            <LinearProgress
                                variant="determinate"
                                value={score}
                                sx={{
                                    height: 6,
                                    borderRadius: 3,
                                    backgroundColor: "rgba(255,255,255,0.1)",
                                    "& .MuiLinearProgress-bar": {
                                        backgroundColor: score > 60 ? color : "rgba(255,255,255,0.3)",
                                        borderRadius: 3
                                    }
                                }}
                            />
                        </VuiBox>
                    );
                })}
            </VuiBox>
        </GlassCard>
    );
}

// ========== SYSTEM HEALTH ==========
function SystemHealth() {
    const [health, setHealth] = useState({
        api: { status: "checking", latency: 0 },
        database: { status: "checking" },
        scanner: { status: "checking" },
        broker: { status: "checking" }
    });

    useEffect(() => {
        const checkHealth = async () => {
            try {
                const startTime = Date.now();
                const res = await fetch(`${API_BASE}/api/advanced/health/detailed`);
                const latency = Date.now() - startTime;
                
                if (res.ok) {
                    const data = await res.json();
                    setHealth({
                        api: { status: "healthy", latency },
                        database: { status: data.database?.status || "unknown" },
                        scanner: { status: data.scanner?.status || "idle" },
                        broker: { status: data.broker?.status || "disconnected" }
                    });
                }
            } catch (e) {
                setHealth(prev => ({
                    ...prev,
                    api: { status: "error", latency: 0 }
                }));
            }
        };

        checkHealth();
        const interval = setInterval(checkHealth, 10000);
        return () => clearInterval(interval);
    }, []);

    const getStatusIcon = (status) => {
        switch (status) {
            case "healthy":
            case "connected":
            case "active":
                return <IoCheckmarkCircle color="#01B574" size={18} />;
            case "degraded":
            case "idle":
                return <IoWarning color="#FFB547" size={18} />;
            default:
                return <IoAlertCircle color="#E03C31" size={18} />;
        }
    };

    const components = [
        { name: "API Server", key: "api", extra: health.api.latency ? `${health.api.latency}ms` : null },
        { name: "Database", key: "database" },
        { name: "Scanner Engine", key: "scanner" },
        { name: "Broker Connection", key: "broker" }
    ];

    return (
        <GlassCard>
            <VuiBox p={3}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>
                    <IoServer style={{ marginRight: 8, verticalAlign: "middle" }} />
                    System Health
                </VuiTypography>

                {components.map(({ name, key, extra }) => (
                    <VuiBox
                        key={key}
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        py={1.5}
                        sx={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
                    >
                        <VuiTypography variant="button" color="white">{name}</VuiTypography>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                            {extra && (
                                <Chip
                                    label={extra}
                                    size="small"
                                    sx={{ backgroundColor: "rgba(255,255,255,0.1)", color: "#a0aec0", height: "20px", fontSize: "10px" }}
                                />
                            )}
                            {getStatusIcon(health[key]?.status)}
                        </VuiBox>
                    </VuiBox>
                ))}
            </VuiBox>
        </GlassCard>
    );
}

// ========== RECENT ACTIVITY ==========
function RecentActivity() {
    const [activities, setActivities] = useState([]);

    useEffect(() => {
        const fetchActivity = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/dashboard/stealth/logs`);
                if (res.ok) {
                    const data = await res.json();
                    setActivities((data.logs || []).slice(0, 6));
                }
            } catch (e) {
                console.error("Activity fetch error:", e);
            }
        };

        fetchActivity();
        const interval = setInterval(fetchActivity, 5000);
        return () => clearInterval(interval);
    }, []);

    const getTypeColor = (type) => {
        switch (type?.toLowerCase()) {
            case "signal": return "#0075FF";
            case "trade": return "#01B574";
            case "alert": return "#FFB547";
            case "error": return "#E03C31";
            default: return "#a0aec0";
        }
    };

    return (
        <GlassCard>
            <VuiBox p={3}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">
                        <IoTime style={{ marginRight: 8, verticalAlign: "middle" }} />
                        Recent Activity
                    </VuiTypography>
                    <Chip
                        icon={<IoSync size={12} />}
                        label="Live"
                        size="small"
                        sx={{ backgroundColor: "rgba(1, 181, 116, 0.2)", color: "#01B574" }}
                    />
                </VuiBox>

                <VuiBox sx={{ maxHeight: "250px", overflow: "auto" }}>
                    {activities.length > 0 ? activities.map((activity, idx) => (
                        <VuiBox
                            key={idx}
                            sx={{
                                p: 1.5,
                                mb: 1,
                                borderRadius: "8px",
                                background: "rgba(0,0,0,0.2)",
                                borderLeft: `3px solid ${getTypeColor(activity.type)}`
                            }}
                        >
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                <VuiTypography variant="caption" color="white" fontWeight="medium">
                                    {activity.message || activity.action}
                                </VuiTypography>
                                <VuiTypography variant="caption" color="text" sx={{ fontSize: "10px" }}>
                                    {activity.timestamp ? new Date(activity.timestamp).toLocaleTimeString() : ""}
                                </VuiTypography>
                            </VuiBox>
                        </VuiBox>
                    )) : (
                        <VuiTypography variant="caption" color="text">No recent activity</VuiTypography>
                    )}
                </VuiBox>
            </VuiBox>
        </GlassCard>
    );
}

// ========== RISK METRICS ==========
function RiskMetrics() {
    const [risk, setRisk] = useState({
        exposure: 0,
        maxExposure: 100000,
        drawdown: 0,
        dailyLimit: 500,
        dailyUsed: 0
    });

    useEffect(() => {
        const fetchRisk = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/dashboard/risk/alignment`);
                if (res.ok) {
                    const data = await res.json();
                    setRisk({
                        exposure: data.current_exposure || 0,
                        maxExposure: data.max_exposure || 100000,
                        drawdown: data.drawdown || 0,
                        dailyLimit: data.daily_loss_limit || 500,
                        dailyUsed: data.daily_loss_used || 0
                    });
                }
            } catch (e) {
                console.error("Risk fetch error:", e);
            }
        };

        fetchRisk();
        const interval = setInterval(fetchRisk, 10000);
        return () => clearInterval(interval);
    }, []);

    const exposurePercent = (risk.exposure / risk.maxExposure) * 100;
    const lossPercent = (risk.dailyUsed / risk.dailyLimit) * 100;

    return (
        <GlassCard glow={lossPercent > 80 ? "#E03C31" : null}>
            <VuiBox p={3}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>
                    <IoShield style={{ marginRight: 8, verticalAlign: "middle" }} />
                    Risk Metrics
                </VuiTypography>

                <VuiBox mb={3}>
                    <VuiBox display="flex" justifyContent="space-between" mb={1}>
                        <VuiTypography variant="caption" color="text">Exposure</VuiTypography>
                        <VuiTypography variant="caption" color="white">
                            ${risk.exposure.toLocaleString()} / ${risk.maxExposure.toLocaleString()}
                        </VuiTypography>
                    </VuiBox>
                    <LinearProgress
                        variant="determinate"
                        value={Math.min(exposurePercent, 100)}
                        sx={{
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: "rgba(255,255,255,0.1)",
                            "& .MuiLinearProgress-bar": {
                                backgroundColor: exposurePercent > 80 ? "#E03C31" : exposurePercent > 50 ? "#FFB547" : "#01B574",
                                borderRadius: 4
                            }
                        }}
                    />
                </VuiBox>

                <VuiBox mb={3}>
                    <VuiBox display="flex" justifyContent="space-between" mb={1}>
                        <VuiTypography variant="caption" color="text">Daily Loss Limit</VuiTypography>
                        <VuiTypography variant="caption" color={lossPercent > 80 ? "error" : "white"}>
                            ${risk.dailyUsed.toLocaleString()} / ${risk.dailyLimit.toLocaleString()}
                        </VuiTypography>
                    </VuiBox>
                    <LinearProgress
                        variant="determinate"
                        value={Math.min(lossPercent, 100)}
                        sx={{
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: "rgba(255,255,255,0.1)",
                            "& .MuiLinearProgress-bar": {
                                backgroundColor: lossPercent > 80 ? "#E03C31" : lossPercent > 50 ? "#FFB547" : "#01B574",
                                borderRadius: 4
                            }
                        }}
                    />
                </VuiBox>

                <VuiBox display="flex" justifyContent="space-between" p={2} sx={{ background: "rgba(0,0,0,0.2)", borderRadius: "8px" }}>
                    <VuiTypography variant="caption" color="text">Max Drawdown</VuiTypography>
                    <VuiTypography variant="button" color={risk.drawdown > 10 ? "error" : "success"} fontWeight="bold">
                        {risk.drawdown.toFixed(2)}%
                    </VuiTypography>
                </VuiBox>
            </VuiBox>
        </GlassCard>
    );
}

// ========== MAIN HOMEWORLD COMPONENT ==========
function Homeworld() {
    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                <Grid container spacing={3}>
                    {/* Status Header - Full Width */}
                    <Grid item xs={12}>
                        <SystemStatusHeader />
                    </Grid>

                    {/* Quick Actions */}
                    <Grid item xs={12} md={4}>
                        <QuickActions />
                    </Grid>

                    {/* Portfolio Overview */}
                    <Grid item xs={12} md={8}>
                        <PortfolioOverview />
                    </Grid>

                    {/* AI Engines */}
                    <Grid item xs={12} md={4}>
                        <AIEngineStatus />
                    </Grid>

                    {/* Risk Metrics */}
                    <Grid item xs={12} md={4}>
                        <RiskMetrics />
                    </Grid>

                    {/* System Health */}
                    <Grid item xs={12} md={4}>
                        <SystemHealth />
                    </Grid>

                    {/* Recent Activity - Full Width */}
                    <Grid item xs={12}>
                        <RecentActivity />
                    </Grid>
                </Grid>
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default Homeworld;
