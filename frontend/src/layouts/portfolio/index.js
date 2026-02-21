import React, { useState, useEffect, useCallback } from 'react';
import { Card, Grid, Stack, CircularProgress, LinearProgress, Tabs, Tab, IconButton, Tooltip, Chip, Skeleton } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiButton from 'components/VuiButton';
import VuiInput from 'components/VuiInput';
import DashboardLayout from 'examples/LayoutContainers/DashboardLayout';
import DashboardNavbar from 'examples/Navbars/DashboardNavbar';
import Footer from 'examples/Footer';
import Table from 'examples/Tables/Table';
import {
    IoPieChart, IoTrendingUp, IoTrendingDown, IoSwapHorizontal, IoWallet,
    IoStatsChart, IoShieldCheckmark, IoFlag, IoCalendar, IoWarning,
    IoCheckmarkCircle, IoAlertCircle, IoRefresh, IoSync, IoFlash,
    IoRocket, IoBarChart, IoTime, IoLayers, IoGrid
} from 'react-icons/io5';
import ApexCharts from 'react-apexcharts';
import { API_CONFIG } from 'config/api';

const API_BASE = API_CONFIG.BASE_URL;

// ========== STYLED GLASS CARD ==========
const GlassCard = ({ children, glow, sx = {} }) => (
    <Card sx={{
        background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
        backdropFilter: "blur(20px)",
        border: glow ? `1px solid ${glow}40` : "1px solid rgba(255,255,255,0.08)",
        borderRadius: "20px",
        boxShadow: glow ? `0 0 30px ${glow}20` : "0 8px 32px rgba(0,0,0,0.3)",
        height: "100%",
        overflow: "hidden",
        ...sx
    }}>
        {children}
    </Card>
);

// ========== KPI CARD COMPONENT ==========
const KPICard = ({ icon: Icon, label, value, subValue, color, trend }) => (
    <GlassCard glow={color}>
        <VuiBox p={2.5}>
            <VuiBox display="flex" alignItems="flex-start" justifyContent="space-between">
                <VuiBox
                    sx={{
                        width: 48,
                        height: 48,
                        borderRadius: "12px",
                        background: `linear-gradient(135deg, ${color}40 0%, ${color}20 100%)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: `1px solid ${color}40`,
                    }}
                >
                    <Icon size={22} color={color} />
                </VuiBox>
                {trend !== undefined && (
                    <Chip
                        size="small"
                        label={`${trend >= 0 ? "+" : ""}${trend}%`}
                        icon={trend >= 0 ? <IoTrendingUp size={12} /> : <IoTrendingDown size={12} />}
                        sx={{
                            backgroundColor: trend >= 0 ? "rgba(1, 181, 116, 0.15)" : "rgba(224, 60, 49, 0.15)",
                            color: trend >= 0 ? "#01B574" : "#E03C31",
                            fontWeight: "bold",
                            fontSize: "11px",
                            "& .MuiChip-icon": { color: "inherit" }
                        }}
                    />
                )}
            </VuiBox>
            <VuiBox mt={2}>
                <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="medium" letterSpacing="1px">
                    {label}
                </VuiTypography>
                <VuiTypography variant="h4" color="white" fontWeight="bold" mt={0.5}>
                    {value}
                </VuiTypography>
                {subValue && (
                    <VuiTypography variant="caption" color="text" mt={0.5}>
                        {subValue}
                    </VuiTypography>
                )}
            </VuiBox>
        </VuiBox>
    </GlassCard>
);

function Portfolio() {
    const [activeTab, setActiveTab] = useState(0);
    const [holdings, setHoldings] = useState([]);
    const [totalValue, setTotalValue] = useState(0);
    const [metrics, setMetrics] = useState({});
    const [equityCurve, setEquityCurve] = useState({ labels: [], values: [] });
    const [drawdownData, setDrawdownData] = useState({ labels: [], drawdowns: [] });
    const [correlationMatrix, setCorrelationMatrix] = useState({ assets: [], matrix: [] });
    const [riskAnalysis, setRiskAnalysis] = useState({});
    const [goals, setGoals] = useState({});
    const [dcaSchedules, setDcaSchedules] = useState([]);
    const [targetWeights, setTargetWeights] = useState("BTC:0.4, ETH:0.3, USDT:0.3");
    const [rebalanceOrders, setRebalanceOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [newGoal, setNewGoal] = useState({ target: 100000, date: "2026-12-31" });
    const [newDCA, setNewDCA] = useState({ asset: "BTC", amount: 100, frequency: "daily" });
    const [exchanges, setExchanges] = useState([]);
    const [taxLoss, setTaxLoss] = useState({ opportunities: [], total_harvestable_loss: 0 });
    const [milestones, setMilestones] = useState({ milestones: [] });
    const [alerts, setAlerts] = useState([]);
    const [lastUpdated, setLastUpdated] = useState(null);

    const fetchAllData = useCallback(async (showRefresh = false) => {
        if (showRefresh) setRefreshing(true);
        try {
            const [holdingsRes, metricsRes, equityRes, drawdownRes, corrRes, riskRes, goalsRes, dcaRes, exchRes, taxRes, mileRes, alertRes] = await Promise.all([
                fetch(`${API_BASE}/api/portfolio/holdings`),
                fetch(`${API_BASE}/api/portfolio/metrics`),
                fetch(`${API_BASE}/api/portfolio/equity-curve?days=30`),
                fetch(`${API_BASE}/api/portfolio/drawdown`),
                fetch(`${API_BASE}/api/portfolio/correlation-matrix`),
                fetch(`${API_BASE}/api/portfolio/risk-analysis`),
                fetch(`${API_BASE}/api/portfolio/goals`),
                fetch(`${API_BASE}/api/portfolio/dca/schedules`),
                fetch(`${API_BASE}/api/portfolio/exchanges`),
                fetch(`${API_BASE}/api/portfolio/tax-loss-harvesting`),
                fetch(`${API_BASE}/api/portfolio/milestones`),
                fetch(`${API_BASE}/api/portfolio/alerts`),
            ]);

            if (holdingsRes.ok) { const d = await holdingsRes.json(); setHoldings(Array.isArray(d?.holdings) ? d.holdings : []); setTotalValue(d?.total_value ?? 0); }
            if (metricsRes.ok) setMetrics(await metricsRes.json());
            if (equityRes.ok) { const d = await equityRes.json(); setEquityCurve({ labels: Array.isArray(d?.labels) ? d.labels : [], values: Array.isArray(d?.values) ? d.values : [], total_return: d?.total_return ?? 0 }); }
            if (drawdownRes.ok) { const d = await drawdownRes.json(); setDrawdownData({ labels: Array.isArray(d?.labels) ? d.labels : [], drawdowns: Array.isArray(d?.drawdowns) ? d.drawdowns : [], max_drawdown: d?.max_drawdown ?? 0 }); }
            if (corrRes.ok) { const d = await corrRes.json(); setCorrelationMatrix({ assets: Array.isArray(d?.assets) ? d.assets : [], matrix: Array.isArray(d?.matrix) ? d.matrix : [] }); }
            if (riskRes.ok) setRiskAnalysis(await riskRes.json());
            if (goalsRes.ok) setGoals(await goalsRes.json());
            if (dcaRes.ok) { const d = await dcaRes.json(); setDcaSchedules(Array.isArray(d) ? d : Array.isArray(d?.schedules) ? d.schedules : []); }
            if (exchRes.ok) { const d = await exchRes.json(); setExchanges(Array.isArray(d) ? d : Array.isArray(d?.exchanges) ? d.exchanges : []); }
            if (taxRes.ok) setTaxLoss(await taxRes.json());
            if (mileRes.ok) setMilestones(await mileRes.json());
            if (alertRes.ok) { const d = await alertRes.json(); setAlerts(Array.isArray(d) ? d : Array.isArray(d?.alerts) ? d.alerts : []); }
            setLastUpdated(new Date());
        } catch (error) {
            console.warn("Portfolio fetch failed:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchAllData();
        const interval = setInterval(() => fetchAllData(), 60000);
        return () => clearInterval(interval);
    }, [fetchAllData]);

    const handleRefresh = () => fetchAllData(true);

    const handleCalculateRebalance = async () => {
        const weights = {};
        targetWeights.split(',').forEach(pair => {
            const [asset, weight] = pair.trim().split(':');
            if (asset && weight) weights[asset.trim()] = parseFloat(weight.trim());
        });
        const res = await fetch(`${API_BASE}/api/portfolio/rebalance/calculate`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(weights),
        });
        if (res.ok) { const d = await res.json(); setRebalanceOrders(Array.isArray(d?.orders) ? d.orders : []); }
    };

    const handleSetGoal = async () => {
        const res = await fetch(`${API_BASE}/api/portfolio/goals/set?target_value=${newGoal.target}&target_date=${newGoal.date}`, { method: 'POST' });
        if (res.ok) setGoals(await res.json());
    };

    const handleCreateDCA = async () => {
        const res = await fetch(`${API_BASE}/api/portfolio/dca/create?asset=${newDCA.asset}&amount_usd=${newDCA.amount}&frequency=${newDCA.frequency}`, { method: 'POST' });
        if (res.ok) setDcaSchedules([...dcaSchedules, await res.json()]);
    };

    const handleConnectExchange = async (exchangeId) => {
        const res = await fetch(`${API_BASE}/api/portfolio/exchanges/${exchangeId}/connect`, { method: 'POST' });
        if (res.ok) {
            const data = await res.json();
            setExchanges(exchanges.map(ex => ex.id === exchangeId ? data.exchange : ex));
        }
    };

    const handleDisconnectExchange = async (exchangeId) => {
        const res = await fetch(`${API_BASE}/api/portfolio/exchanges/${exchangeId}/disconnect`, { method: 'POST' });
        if (res.ok) {
            const data = await res.json();
            setExchanges(exchanges.map(ex => ex.id === exchangeId ? data.exchange : ex));
        }
    };

    // Chart configurations
    const equityChartOptions = {
        chart: { type: 'area', toolbar: { show: false }, sparkline: { enabled: false } },
        stroke: { curve: 'smooth', width: 2 },
        fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0, stops: [0, 100] } },
        colors: ['#0075FF'],
        xaxis: { categories: Array.isArray(equityCurve.labels) ? equityCurve.labels : [], labels: { show: false } },
        yaxis: { labels: { style: { colors: '#a0aec0' } } },
        tooltip: { theme: 'dark' },
        grid: { borderColor: 'rgba(255,255,255,0.1)' },
    };

    const drawdownChartOptions = {
        chart: { type: 'area', toolbar: { show: false } },
        stroke: { curve: 'smooth', width: 2 },
        fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0 } },
        colors: ['#FF6B6B'],
        xaxis: { categories: Array.isArray(drawdownData.labels) ? drawdownData.labels : [], labels: { show: false } },
        yaxis: { labels: { style: { colors: '#a0aec0' }, formatter: (v) => v + '%' } },
        tooltip: { theme: 'dark' },
    };

    const allocationChartOptions = {
        chart: { type: 'donut' },
        labels: holdings.map(h => h.asset),
        colors: ['#0075FF', '#00E5FF', '#FFD700', '#FF6B6B', '#4ECDC4'],
        stroke: { show: false },
        legend: { show: false },
        plotOptions: { pie: { donut: { size: '75%', labels: { show: true, total: { show: true, label: 'Total', formatter: () => `$${totalValue.toLocaleString()}`, color: '#fff' } } } } },
    };

    // Holdings table
    const holdingsColumns = [
        { name: "asset", align: "left" },
        { name: "value", align: "center" },
        { name: "allocation", align: "center" },
        { name: "24h", align: "center" },
    ];
    const holdingsRows = holdings.map(h => ({
        asset: <VuiTypography variant="button" color="white" fontWeight="medium">{h.asset}</VuiTypography>,
        value: <VuiTypography variant="button" color="white" fontWeight="bold">${h.value.toLocaleString()}</VuiTypography>,
        allocation: (
            <VuiBox display="flex" alignItems="center" gap={1}>
                <VuiTypography variant="caption" color="white" fontWeight="bold">{h.allocation}%</VuiTypography>
                <CircularProgress variant="determinate" value={h.allocation} color="info" size={16} thickness={5} />
            </VuiBox>
        ),
        "24h": <VuiTypography variant="caption" color={h.change_24h >= 0 ? "success" : "error"} fontWeight="bold">{h.change_24h >= 0 ? "+" : ""}{h.change_24h}%</VuiTypography>,
    }));

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold">
                            Portfolio Hub
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">
                            {lastUpdated ? `Last updated: ${lastUpdated.toLocaleTimeString()}` : "Loading..."}
                        </VuiTypography>
                    </VuiBox>
                    <VuiBox display="flex" gap={2} alignItems="center">
                        <Chip
                            icon={<IoSync size={14} />}
                            label="Auto-refresh: 60s"
                            size="small"
                            sx={{ backgroundColor: "rgba(0, 117, 255, 0.15)", color: "#0075FF" }}
                        />
                        <Tooltip title="Refresh Data">
                            <IconButton 
                                onClick={handleRefresh}
                                sx={{ 
                                    backgroundColor: "rgba(255,255,255,0.05)",
                                    "&:hover": { backgroundColor: "rgba(255,255,255,0.1)" }
                                }}
                            >
                                <IoRefresh 
                                    size={20} 
                                    color="white" 
                                    style={{ 
                                        animation: refreshing ? "spin 1s linear infinite" : "none"
                                    }} 
                                />
                            </IconButton>
                        </Tooltip>
                    </VuiBox>
                </VuiBox>

                {/* KPI Row */}
                <VuiBox mb={3}>
                    <Grid container spacing={2}>
                        <Grid item xs={6} md={2.4}>
                            <KPICard
                                icon={IoWallet}
                                label="Total Value"
                                value={`$${totalValue.toLocaleString()}`}
                                color="#0075FF"
                            />
                        </Grid>
                        <Grid item xs={6} md={2.4}>
                            <KPICard
                                icon={IoStatsChart}
                                label="Win Rate"
                                value={`${metrics.win_rate || 0}%`}
                                subValue={`${metrics.total_trades || 0} total trades`}
                                color="#00E5FF"
                            />
                        </Grid>
                        <Grid item xs={6} md={2.4}>
                            <KPICard
                                icon={(metrics.total_pnl || 0) >= 0 ? IoTrendingUp : IoTrendingDown}
                                label="Total P&L"
                                value={`$${Math.abs(metrics.total_pnl || 0).toLocaleString()}`}
                                trend={metrics.total_pnl ? ((metrics.total_pnl / Math.max(totalValue - metrics.total_pnl, 1)) * 100).toFixed(1) : 0}
                                color={(metrics.total_pnl || 0) >= 0 ? "#01B574" : "#E03C31"}
                            />
                        </Grid>
                        <Grid item xs={6} md={2.4}>
                            <KPICard
                                icon={IoShieldCheckmark}
                                label="VaR (95%)"
                                value={`$${(riskAnalysis.var_95_1d || 0).toLocaleString()}`}
                                subValue={`${riskAnalysis.var_95_1d_pct || 0}% of portfolio`}
                                color="#FFD700"
                            />
                        </Grid>
                        <Grid item xs={6} md={2.4}>
                            <KPICard
                                icon={IoFlag}
                                label="Goal Progress"
                                value={`${(goals.progress_pct || 0).toFixed(1)}%`}
                                subValue={`${goals.days_remaining || 0} days left`}
                                color="#9B59B6"
                            />
                        </Grid>
                    </Grid>
                </VuiBox>

                {/* Tabs */}
                <VuiBox mb={3}>
                    <GlassCard>
                        <Tabs
                            value={activeTab}
                            onChange={(e, v) => setActiveTab(v)}
                            variant="scrollable"
                            scrollButtons="auto"
                            sx={{
                                padding: '8px',
                                '& .MuiTabs-indicator': {
                                    background: 'linear-gradient(90deg, #0075FF 0%, #00D4FF 100%)',
                                    height: '3px',
                                    borderRadius: '3px',
                                },
                                '& .MuiTabs-flexContainer': {
                                    gap: '4px',
                                },
                                '& .MuiTab-root': {
                                    color: 'rgba(255,255,255,0.5)',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    minHeight: '48px',
                                    borderRadius: '10px',
                                    transition: 'all 0.2s ease',
                                    '&:hover': {
                                        color: 'white',
                                        backgroundColor: 'rgba(255,255,255,0.05)',
                                    },
                                },
                                '& .Mui-selected': {
                                    color: 'white !important',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(0, 117, 255, 0.1)',
                                }
                            }}
                        >
                            <Tab icon={<IoLayers size={16} />} iconPosition="start" label="Overview" />
                            <Tab icon={<IoShieldCheckmark size={16} />} iconPosition="start" label="Risk Analysis" />
                            <Tab icon={<IoFlag size={16} />} iconPosition="start" label="Goals & DCA" />
                            <Tab icon={<IoSwapHorizontal size={16} />} iconPosition="start" label="Rebalancing" />
                            <Tab icon={<IoGrid size={16} />} iconPosition="start" label="Exchanges" />
                            <Tab icon={<IoWarning size={16} />} iconPosition="start" label="Tax & Alerts" />
                        </Tabs>
                    </GlassCard>
                </VuiBox>

                {/* Tab Panels */}
                {activeTab === 0 && (
                    <Grid container spacing={3}>
                        {/* Equity Curve */}
                        <Grid item xs={12} lg={8}>
                            <GlassCard glow="#0075FF">
                                <VuiBox p={3}>
                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                        <VuiBox>
                                            <VuiBox display="flex" alignItems="center" gap={1} mb={0.5}>
                                                <IoBarChart size={20} color="#0075FF" />
                                                <VuiTypography variant="lg" color="white" fontWeight="bold">Equity Curve</VuiTypography>
                                            </VuiBox>
                                            <VuiTypography variant="caption" color="text">30-Day Performance</VuiTypography>
                                        </VuiBox>
                                        <Chip
                                            icon={equityCurve.total_return >= 0 ? <IoTrendingUp size={14} /> : <IoTrendingDown size={14} />}
                                            label={`${equityCurve.total_return >= 0 ? "+" : ""}${equityCurve.total_return || 0}%`}
                                            sx={{
                                                backgroundColor: equityCurve.total_return >= 0 ? "rgba(1, 181, 116, 0.15)" : "rgba(224, 60, 49, 0.15)",
                                                color: equityCurve.total_return >= 0 ? "#01B574" : "#E03C31",
                                                fontWeight: "bold",
                                                fontSize: "14px",
                                                "& .MuiChip-icon": { color: "inherit" }
                                            }}
                                        />
                                    </VuiBox>
                                    <ApexCharts options={equityChartOptions} series={[{ name: 'Portfolio', data: Array.isArray(equityCurve.values) ? equityCurve.values : [] }]} type="area" height={280} />
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Allocation */}
                        <Grid item xs={12} lg={4}>
                            <GlassCard sx={{ height: '100%' }}>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                                        <IoPieChart size={20} color="#00E5FF" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Allocation</VuiTypography>
                                    </VuiBox>
                                    {holdings.length > 0 ? (
                                        <>
                                            <ApexCharts options={allocationChartOptions} series={holdings.map(h => h.value)} type="donut" height={200} />
                                            <VuiBox display="flex" flexWrap="wrap" gap={1} justifyContent="center" mt={2}>
                                                {holdings.map((h, i) => (
                                                    <Chip
                                                        key={i}
                                                        size="small"
                                                        label={`${h.asset} ${h.allocation}%`}
                                                        sx={{
                                                            backgroundColor: `${['#0075FF', '#00E5FF', '#FFD700', '#FF6B6B', '#4ECDC4'][i % 5]}20`,
                                                            color: ['#0075FF', '#00E5FF', '#FFD700', '#FF6B6B', '#4ECDC4'][i % 5],
                                                            fontWeight: 600,
                                                            fontSize: "11px"
                                                        }}
                                                    />
                                                ))}
                                            </VuiBox>
                                        </>
                                    ) : (
                                        <VuiBox display="flex" justifyContent="center" alignItems="center" height={200}>
                                            <CircularProgress color="info" />
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Holdings Table */}
                        <Grid item xs={12}>
                            <GlassCard>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                                        <IoWallet size={20} color="#FFD700" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Holdings</VuiTypography>
                                        <Chip 
                                            label={`${holdings.length} assets`} 
                                            size="small" 
                                            sx={{ ml: 1, backgroundColor: "rgba(255,255,255,0.05)", color: "#a0aec0" }}
                                        />
                                    </VuiBox>
                                    <Table columns={holdingsColumns} rows={holdingsRows} />
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}

                {activeTab === 1 && (
                    <Grid container spacing={3}>
                        {/* Drawdown Chart */}
                        <Grid item xs={12} lg={8}>
                            <GlassCard glow="#FF6B6B">
                                <VuiBox p={3}>
                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                        <VuiBox>
                                            <VuiBox display="flex" alignItems="center" gap={1} mb={0.5}>
                                                <IoTrendingDown size={20} color="#FF6B6B" />
                                                <VuiTypography variant="lg" color="white" fontWeight="bold">Drawdown Analysis</VuiTypography>
                                            </VuiBox>
                                            <VuiTypography variant="caption" color="text">Underwater Periods</VuiTypography>
                                        </VuiBox>
                                        <Chip
                                            label={`Max: ${drawdownData.max_drawdown || 0}%`}
                                            sx={{
                                                backgroundColor: "rgba(255, 107, 107, 0.15)",
                                                color: "#FF6B6B",
                                                fontWeight: "bold",
                                            }}
                                        />
                                    </VuiBox>
                                    <ApexCharts options={drawdownChartOptions} series={[{ name: 'Drawdown', data: Array.isArray(drawdownData.drawdowns) ? drawdownData.drawdowns : [] }]} type="area" height={280} />
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Risk Metrics */}
                        <Grid item xs={12} lg={4}>
                            <GlassCard sx={{ height: '100%' }}>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                                        <IoShieldCheckmark size={20} color="#FFD700" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Risk Metrics</VuiTypography>
                                    </VuiBox>
                                    {[
                                        { label: "Value at Risk (95%)", value: `$${riskAnalysis.var_95_1d || 0}`, color: "#FFD700" },
                                        { label: "Portfolio Volatility", value: `${riskAnalysis.portfolio_volatility || 0}%`, color: "#FF6B6B" },
                                        { label: "Beta to BTC", value: riskAnalysis.beta_to_btc || 0, color: "#F7931A" },
                                        { label: "Beta to ETH", value: riskAnalysis.beta_to_eth || 0, color: "#627EEA" },
                                        { label: "Diversification Score", value: `${riskAnalysis.diversification_score || 0}/100`, color: "#01B574" },
                                    ].map((m, i) => (
                                        <VuiBox key={i} display="flex" justifyContent="space-between" alignItems="center" mb={1.5} p={1.5} sx={{ background: 'rgba(255,255,255,0.02)', borderRadius: '10px', borderLeft: `3px solid ${m.color}` }}>
                                            <VuiTypography variant="caption" color="text">{m.label}</VuiTypography>
                                            <VuiTypography variant="button" color="white" fontWeight="bold">{m.value}</VuiTypography>
                                        </VuiBox>
                                    ))}
                                    <VuiBox mt={2} p={2} sx={{ background: riskAnalysis.concentration_risk === "HIGH" ? 'rgba(255,107,107,0.15)' : riskAnalysis.concentration_risk === "MEDIUM" ? 'rgba(255,193,7,0.15)' : 'rgba(78,205,196,0.15)', borderRadius: '12px', border: `1px solid ${riskAnalysis.concentration_risk === "HIGH" ? 'rgba(255,107,107,0.3)' : riskAnalysis.concentration_risk === "MEDIUM" ? 'rgba(255,193,7,0.3)' : 'rgba(78,205,196,0.3)'}` }}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            {riskAnalysis.concentration_risk === "HIGH" ? <IoAlertCircle color="#FF6B6B" size={20} /> : riskAnalysis.concentration_risk === "MEDIUM" ? <IoWarning color="#FFC107" size={20} /> : <IoCheckmarkCircle color="#4ECDC4" size={20} />}
                                            <VuiBox>
                                                <VuiTypography variant="caption" color="text">Concentration Risk</VuiTypography>
                                                <VuiTypography variant="button" color={riskAnalysis.concentration_risk === "HIGH" ? "error" : riskAnalysis.concentration_risk === "MEDIUM" ? "warning" : "success"} fontWeight="bold" display="block">
                                                    {riskAnalysis.concentration_risk || "N/A"}
                                                </VuiTypography>
                                            </VuiBox>
                                        </VuiBox>
                                    </VuiBox>
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Correlation Matrix */}
                        <Grid item xs={12}>
                            <GlassCard>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={3}>
                                        <IoGrid size={20} color="#9B59B6" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Asset Correlation Matrix</VuiTypography>
                                    </VuiBox>
                                    <VuiBox sx={{ overflowX: 'auto' }}>
                                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '4px' }}>
                                            <thead>
                                                <tr>
                                                    <th style={{ padding: '12px', color: '#a0aec0', textAlign: 'left' }}></th>
                                                    {correlationMatrix.assets.map(a => <th key={a} style={{ padding: '12px', color: 'white', fontWeight: 'bold' }}>{a}</th>)}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {correlationMatrix.matrix.map((row, i) => (
                                                    <tr key={i}>
                                                        <td style={{ padding: '12px', color: 'white', fontWeight: 'bold' }}>{correlationMatrix.assets[i]}</td>
                                                        {row.map((val, j) => {
                                                            const absVal = Math.abs(val);
                                                            const color = val >= 0 ? `rgba(0, 117, 255, ${absVal * 0.6})` : `rgba(255, 107, 107, ${absVal * 0.6})`;
                                                            return (
                                                                <td key={j} style={{ 
                                                                    padding: '12px', 
                                                                    textAlign: 'center', 
                                                                    background: color, 
                                                                    color: 'white', 
                                                                    borderRadius: '8px',
                                                                    fontWeight: val === 1 ? 'bold' : 'normal',
                                                                    fontSize: '13px'
                                                                }}>
                                                                    {val.toFixed(2)}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </VuiBox>
                                    {correlationMatrix.high_correlation_pairs && correlationMatrix.high_correlation_pairs.length > 0 && (
                                        <VuiBox mt={2} p={2} sx={{ background: "rgba(255, 193, 7, 0.1)", borderRadius: "10px", border: "1px solid rgba(255, 193, 7, 0.2)" }}>
                                            <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                                                <IoWarning color="#FFC107" size={18} />
                                                <VuiTypography variant="button" color="warning" fontWeight="bold">High Correlation Warning</VuiTypography>
                                            </VuiBox>
                                            <VuiTypography variant="caption" color="text">
                                                {correlationMatrix.high_correlation_pairs.map(p => `${p.pair}: ${p.correlation}`).join(" | ")}
                                            </VuiTypography>
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}

                {activeTab === 2 && (
                    <Grid container spacing={3}>
                        {/* Goals */}
                        <Grid item xs={12} lg={6}>
                            <GlassCard glow="#9B59B6">
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={3}>
                                        <IoFlag size={20} color="#9B59B6" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Portfolio Goal</VuiTypography>
                                    </VuiBox>
                                    <VuiBox mb={3}>
                                        <VuiBox display="flex" justifyContent="space-between" mb={1}>
                                            <VuiTypography variant="button" color="text">Progress to ${(goals.target_value || 0).toLocaleString()}</VuiTypography>
                                            <VuiTypography variant="button" color="white" fontWeight="bold">{(goals.progress_pct || 0).toFixed(1)}%</VuiTypography>
                                        </VuiBox>
                                        <LinearProgress variant="determinate" value={Math.min(goals.progress_pct || 0, 100)} sx={{ height: 12, borderRadius: 6, bgcolor: 'rgba(255,255,255,0.08)', '& .MuiLinearProgress-bar': { background: 'linear-gradient(90deg, #9B59B6 0%, #E056FD 100%)', borderRadius: 6 } }} />
                                    </VuiBox>
                                    <Grid container spacing={2} mb={3}>
                                        <Grid item xs={6}>
                                            <VuiBox p={2} sx={{ background: "rgba(155, 89, 182, 0.1)", borderRadius: "12px", border: "1px solid rgba(155, 89, 182, 0.2)" }}>
                                                <VuiTypography variant="caption" color="text">Current Value</VuiTypography>
                                                <VuiTypography variant="h5" color="white" fontWeight="bold">${(goals.current_value || 0).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <VuiBox p={2} sx={{ background: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                                                <VuiTypography variant="caption" color="text">Days Remaining</VuiTypography>
                                                <VuiTypography variant="h5" color="white" fontWeight="bold">{goals.days_remaining || 0}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                    </Grid>
                                    <VuiBox p={2} sx={{ background: 'rgba(0, 117, 255, 0.1)', borderRadius: '12px', border: '1px solid rgba(0, 117, 255, 0.2)' }} mb={3}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <IoRocket size={18} color="#0075FF" />
                                            <VuiTypography variant="caption" color="text">Required Daily Growth</VuiTypography>
                                        </VuiBox>
                                        <VuiTypography variant="h6" color="info" fontWeight="bold">{(goals.required_daily_growth_pct || 0).toFixed(3)}%</VuiTypography>
                                    </VuiBox>
                                    <Stack direction="row" spacing={1} mb={2}>
                                        <VuiInput type="number" placeholder="Target ($)" value={newGoal.target} onChange={e => setNewGoal({ ...newGoal, target: e.target.value })} sx={{ flex: 1 }} />
                                        <VuiInput type="date" value={newGoal.date} onChange={e => setNewGoal({ ...newGoal, date: e.target.value })} sx={{ flex: 1 }} />
                                    </Stack>
                                    <VuiButton variant="contained" color="info" fullWidth onClick={handleSetGoal}>
                                        <IoFlag style={{ marginRight: 8 }} /> Set New Goal
                                    </VuiButton>
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* DCA Scheduler */}
                        <Grid item xs={12} lg={6}>
                            <GlassCard glow="#01B574">
                                <VuiBox p={3} sx={{ height: '100%' }}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={3}>
                                        <IoCalendar size={20} color="#01B574" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">DCA Scheduler</VuiTypography>
                                    </VuiBox>
                                    <Stack direction="row" spacing={1} mb={2}>
                                        <VuiInput placeholder="Asset (BTC)" value={newDCA.asset} onChange={e => setNewDCA({ ...newDCA, asset: e.target.value })} sx={{ flex: 1 }} />
                                        <VuiInput type="number" placeholder="$ Amount" value={newDCA.amount} onChange={e => setNewDCA({ ...newDCA, amount: e.target.value })} sx={{ flex: 1 }} />
                                    </Stack>
                                    <VuiButton variant="contained" color="success" fullWidth onClick={handleCreateDCA} sx={{ mb: 3 }}>
                                        <IoFlash style={{ marginRight: 8 }} /> Create DCA Schedule
                                    </VuiButton>

                                    <VuiTypography variant="caption" color="text" fontWeight="medium" mb={1} display="block">
                                        Active Schedules ({dcaSchedules.length})
                                    </VuiTypography>
                                    {dcaSchedules.length > 0 ? (
                                        dcaSchedules.map((s, i) => (
                                            <VuiBox key={i} p={2} mb={1} sx={{ background: 'rgba(1, 181, 116, 0.1)', borderRadius: '12px', border: '1px solid rgba(1, 181, 116, 0.2)' }}>
                                                <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                                    <VuiBox>
                                                        <VuiTypography variant="button" color="white" fontWeight="bold">{s.asset}</VuiTypography>
                                                        <VuiTypography variant="caption" color="text" display="block">${s.amount_usd} / {s.frequency}</VuiTypography>
                                                    </VuiBox>
                                                    <Chip label="ACTIVE" size="small" sx={{ backgroundColor: "rgba(1, 181, 116, 0.2)", color: "#01B574", fontWeight: "bold" }} />
                                                </VuiBox>
                                            </VuiBox>
                                        ))
                                    ) : (
                                        <VuiBox p={3} sx={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", textAlign: "center" }}>
                                            <IoCalendar size={32} color="#a0aec0" style={{ marginBottom: 8 }} />
                                            <VuiTypography variant="button" color="text">No DCA schedules yet</VuiTypography>
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}

                {activeTab === 3 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} lg={6}>
                            <GlassCard>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                                        <IoSwapHorizontal size={20} color="#00E5FF" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Portfolio Rebalancing</VuiTypography>
                                    </VuiBox>
                                    <VuiTypography variant="caption" color="text" mb={2} display="block">Define target weights (e.g. BTC:0.4, ETH:0.3)</VuiTypography>
                                    <VuiBox mb={2}><VuiInput placeholder="BTC:0.4, ETH:0.3, USDT:0.3" value={targetWeights} onChange={e => setTargetWeights(e.target.value)} /></VuiBox>
                                    <VuiButton variant="contained" color="info" fullWidth onClick={handleCalculateRebalance}>
                                        <IoStatsChart style={{ marginRight: 8 }} /> Calculate Trades
                                    </VuiButton>
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                        <Grid item xs={12} lg={6}>
                            <GlassCard glow={rebalanceOrders.length > 0 ? "#FFD700" : null} sx={{ height: '100%' }}>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <IoFlash size={20} color="#FFD700" />
                                            <VuiTypography variant="lg" color="white" fontWeight="bold">Suggested Trades</VuiTypography>
                                        </VuiBox>
                                        {rebalanceOrders.length > 0 && (
                                            <Chip label={`${rebalanceOrders.length} trades`} size="small" sx={{ backgroundColor: "rgba(255, 215, 0, 0.15)", color: "#FFD700" }} />
                                        )}
                                    </VuiBox>
                                    {rebalanceOrders.length > 0 ? (
                                        <>
                                            {rebalanceOrders.map((o, i) => (
                                                <VuiBox key={i} display="flex" justifyContent="space-between" alignItems="center" p={2} mb={1} sx={{ background: o.side === 'BUY' ? 'rgba(1, 181, 116, 0.1)' : 'rgba(224, 60, 49, 0.1)', borderRadius: '12px', border: `1px solid ${o.side === 'BUY' ? 'rgba(1, 181, 116, 0.2)' : 'rgba(224, 60, 49, 0.2)'}` }}>
                                                    <VuiBox display="flex" alignItems="center" gap={2}>
                                                        <Chip label={o.side} size="small" sx={{ backgroundColor: o.side === 'BUY' ? 'rgba(1, 181, 116, 0.3)' : 'rgba(224, 60, 49, 0.3)', color: o.side === 'BUY' ? '#01B574' : '#E03C31', fontWeight: 'bold' }} />
                                                        <VuiTypography variant="button" color="white" fontWeight="bold">{o.symbol}</VuiTypography>
                                                    </VuiBox>
                                                    <VuiTypography variant="button" color="white" fontWeight="bold">${o.value}</VuiTypography>
                                                </VuiBox>
                                            ))}
                                            <VuiButton variant="contained" fullWidth sx={{ mt: 2, background: 'linear-gradient(90deg, #FFD700 0%, #FFA500 100%)', color: '#000', fontWeight: 'bold' }}>
                                                <IoRocket style={{ marginRight: 8 }} /> EXECUTE ALL TRADES
                                            </VuiButton>
                                        </>
                                    ) : (
                                        <VuiBox p={4} sx={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", textAlign: "center" }}>
                                            <IoSwapHorizontal size={40} color="#a0aec0" style={{ marginBottom: 12 }} />
                                            <VuiTypography variant="button" color="text">Click "Calculate Trades" to see rebalancing suggestions</VuiTypography>
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}

                {/* Tab 4: Exchanges */}
                {activeTab === 4 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12}>
                            <GlassCard>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <IoGrid size={20} color="#00E5FF" />
                                            <VuiTypography variant="lg" color="white" fontWeight="bold">Connected Exchanges</VuiTypography>
                                        </VuiBox>
                                        <Chip 
                                            label={`${exchanges.filter(e => e.status === 'connected').length} connected`}
                                            size="small"
                                            sx={{ backgroundColor: "rgba(1, 181, 116, 0.15)", color: "#01B574" }}
                                        />
                                    </VuiBox>
                                    <Grid container spacing={2}>
                                        {exchanges.map((ex, i) => (
                                            <Grid item xs={12} md={6} lg={3} key={i}>
                                                <VuiBox
                                                    p={2.5}
                                                    sx={{
                                                        background: ex.status === 'connected' ? 'linear-gradient(135deg, rgba(1, 181, 116, 0.1) 0%, rgba(1, 181, 116, 0.02) 100%)' : 'rgba(255,255,255,0.02)',
                                                        border: `1px solid ${ex.status === 'connected' ? 'rgba(1, 181, 116, 0.3)' : 'rgba(255,255,255,0.08)'}`,
                                                        borderRadius: '16px',
                                                        height: '100%',
                                                        transition: 'all 0.3s ease',
                                                        '&:hover': {
                                                            transform: 'translateY(-2px)',
                                                            boxShadow: ex.status === 'connected' ? '0 8px 25px rgba(1, 181, 116, 0.15)' : '0 8px 25px rgba(0,0,0,0.2)'
                                                        }
                                                    }}
                                                >
                                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                                        <VuiTypography variant="button" color="white" fontWeight="bold" fontSize="16px">{ex.name}</VuiTypography>
                                                        <VuiBox sx={{
                                                            width: 12, height: 12, borderRadius: '50%',
                                                            bgcolor: ex.status === 'connected' ? '#01B574' : '#FF6B6B',
                                                            boxShadow: ex.status === 'connected' ? '0 0 12px #01B574' : 'none'
                                                        }} />
                                                    </VuiBox>
                                                    {ex.status === 'connected' ? (
                                                        <>
                                                            <VuiTypography variant="h4" color="white" fontWeight="bold">${ex.balance.toLocaleString()}</VuiTypography>
                                                            <VuiTypography variant="caption" color="text" mb={2} display="block">Balance</VuiTypography>
                                                            {ex.is_primary && (
                                                                <Chip 
                                                                    label="PRIMARY" 
                                                                    size="small" 
                                                                    sx={{ backgroundColor: 'rgba(0, 117, 255, 0.2)', color: '#0075FF', fontWeight: 'bold', mb: 2 }}
                                                                />
                                                            )}
                                                            <VuiButton variant="outlined" color="error" size="small" fullWidth onClick={() => handleDisconnectExchange(ex.id)}>
                                                                Disconnect
                                                            </VuiButton>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <VuiTypography variant="caption" color="text" mb={2} display="block">Not connected</VuiTypography>
                                                            <VuiButton variant="contained" color="info" size="small" fullWidth onClick={() => handleConnectExchange(ex.id)}>
                                                                Connect
                                                            </VuiButton>
                                                        </>
                                                    )}
                                                </VuiBox>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                        <Grid item xs={12}>
                            <GlassCard glow="#0075FF">
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                                        <IoWallet size={20} color="#0075FF" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Aggregated Portfolio</VuiTypography>
                                    </VuiBox>
                                    <Grid container spacing={3}>
                                        <Grid item xs={12} md={6}>
                                            <VuiBox p={3} sx={{ background: "linear-gradient(135deg, rgba(0, 117, 255, 0.15) 0%, rgba(0, 117, 255, 0.05) 100%)", borderRadius: "16px", border: "1px solid rgba(0, 117, 255, 0.2)" }}>
                                                <VuiTypography variant="caption" color="text">Total Across Exchanges</VuiTypography>
                                                <VuiTypography variant="h3" color="white" fontWeight="bold">${exchanges.filter(e => e.status === 'connected').reduce((sum, e) => sum + e.balance, 0).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                        <Grid item xs={12} md={6}>
                                            <VuiBox p={3} sx={{ background: "rgba(255,255,255,0.02)", borderRadius: "16px" }}>
                                                <VuiTypography variant="caption" color="text">Connected Exchanges</VuiTypography>
                                                <VuiTypography variant="h3" color="white" fontWeight="bold">{exchanges.filter(e => e.status === 'connected').length} / {exchanges.length}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                    </Grid>
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}

                {/* Tab 5: Tax & Alerts */}
                {activeTab === 5 && (
                    <Grid container spacing={3}>
                        {/* Alerts */}
                        <Grid item xs={12}>
                            <GlassCard>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <IoAlertCircle size={20} color="#FFC107" />
                                            <VuiTypography variant="lg" color="white" fontWeight="bold">Portfolio Alerts</VuiTypography>
                                        </VuiBox>
                                        <Chip label={`${alerts.length} active`} size="small" sx={{ backgroundColor: alerts.length > 0 ? "rgba(255, 193, 7, 0.15)" : "rgba(255,255,255,0.05)", color: alerts.length > 0 ? "#FFC107" : "#a0aec0" }} />
                                    </VuiBox>
                                    {alerts.length > 0 ? (
                                        <Grid container spacing={2}>
                                            {alerts.map((a, i) => (
                                                <Grid item xs={12} md={6} key={i}>
                                                    <VuiBox p={2} sx={{
                                                        background: a.type === 'warning' ? 'rgba(255,193,7,0.08)' : a.type === 'success' ? 'rgba(1, 181, 116, 0.08)' : 'rgba(0,117,255,0.08)',
                                                        border: `1px solid ${a.type === 'warning' ? 'rgba(255,193,7,0.2)' : a.type === 'success' ? 'rgba(1, 181, 116, 0.2)' : 'rgba(0,117,255,0.2)'}`,
                                                        borderRadius: '12px',
                                                    }}>
                                                        <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                                                            {a.type === 'warning' ? <IoWarning color="#FFC107" size={18} /> : a.type === 'success' ? <IoCheckmarkCircle color="#01B574" size={18} /> : <IoAlertCircle color="#0075FF" size={18} />}
                                                            <VuiTypography variant="button" color={a.type === 'warning' ? 'warning' : a.type === 'success' ? 'success' : 'info'} fontWeight="bold">{a.title}</VuiTypography>
                                                        </VuiBox>
                                                        <VuiTypography variant="caption" color="text">{a.message}</VuiTypography>
                                                    </VuiBox>
                                                </Grid>
                                            ))}
                                        </Grid>
                                    ) : (
                                        <VuiBox p={4} sx={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", textAlign: "center" }}>
                                            <IoCheckmarkCircle size={40} color="#01B574" style={{ marginBottom: 12 }} />
                                            <VuiTypography variant="button" color="success">All clear! No active alerts</VuiTypography>
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Tax Loss Harvesting */}
                        <Grid item xs={12} lg={6}>
                            <GlassCard glow="#FF6B6B">
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                                        <IoTrendingDown size={20} color="#FF6B6B" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Tax Loss Harvesting</VuiTypography>
                                    </VuiBox>
                                    <VuiTypography variant="caption" color="text" mb={3} display="block">Potential tax savings from unrealized losses</VuiTypography>
                                    <Grid container spacing={2} mb={3}>
                                        <Grid item xs={6}>
                                            <VuiBox p={2} sx={{ background: "rgba(255, 107, 107, 0.1)", borderRadius: "12px", border: "1px solid rgba(255, 107, 107, 0.2)" }}>
                                                <VuiTypography variant="caption" color="text">Harvestable Losses</VuiTypography>
                                                <VuiTypography variant="h5" color="error" fontWeight="bold">${Math.abs(taxLoss.total_harvestable_loss || 0).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <VuiBox p={2} sx={{ background: "rgba(1, 181, 116, 0.1)", borderRadius: "12px", border: "1px solid rgba(1, 181, 116, 0.2)" }}>
                                                <VuiTypography variant="caption" color="text">Potential Tax Savings</VuiTypography>
                                                <VuiTypography variant="h5" color="success" fontWeight="bold">${(taxLoss.potential_tax_savings || 0).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                    </Grid>
                                    {taxLoss.opportunities && taxLoss.opportunities.length > 0 ? taxLoss.opportunities.map((o, i) => (
                                        <VuiBox key={i} display="flex" justifyContent="space-between" alignItems="center" p={2} mb={1} sx={{ background: 'rgba(255,107,107,0.08)', borderRadius: '12px', border: '1px solid rgba(255,107,107,0.15)' }}>
                                            <VuiBox>
                                                <VuiTypography variant="button" color="white" fontWeight="bold">{o.symbol}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block">Loss: ${Math.abs(o.unrealized_loss).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                            <VuiButton variant={o.recommendation === 'HARVEST' ? "contained" : "outlined"} color={o.recommendation === 'HARVEST' ? 'error' : 'warning'} size="small">
                                                {o.recommendation}
                                            </VuiButton>
                                        </VuiBox>
                                    )) : (
                                        <VuiBox p={3} sx={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", textAlign: "center" }}>
                                            <VuiTypography variant="button" color="text">No harvesting opportunities at this time</VuiTypography>
                                        </VuiBox>
                                    )}
                                </VuiBox>
                            </GlassCard>
                        </Grid>

                        {/* Milestones */}
                        <Grid item xs={12} lg={6}>
                            <GlassCard glow="#9B59B6" sx={{ height: '100%' }}>
                                <VuiBox p={3}>
                                    <VuiBox display="flex" alignItems="center" gap={1} mb={3}>
                                        <IoRocket size={20} color="#9B59B6" />
                                        <VuiTypography variant="lg" color="white" fontWeight="bold">Milestones</VuiTypography>
                                    </VuiBox>
                                    {milestones.milestones && milestones.milestones.map((m, i) => (
                                        <VuiBox key={i} mb={2.5}>
                                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                                <VuiBox display="flex" alignItems="center" gap={1}>
                                                    {m.completed ? <IoCheckmarkCircle size={18} color="#01B574" /> : <IoFlag size={18} color="#9B59B6" />}
                                                    <VuiTypography variant="button" color={m.completed ? 'success' : 'white'} fontWeight={m.completed ? 'bold' : 'medium'}>
                                                        ${m.target.toLocaleString()}
                                                    </VuiTypography>
                                                </VuiBox>
                                                <Chip 
                                                    label={m.completed ? "ACHIEVED" : `${m.progress.toFixed(0)}%`} 
                                                    size="small" 
                                                    sx={{ 
                                                        backgroundColor: m.completed ? "rgba(1, 181, 116, 0.2)" : "rgba(155, 89, 182, 0.2)", 
                                                        color: m.completed ? "#01B574" : "#9B59B6",
                                                        fontWeight: "bold"
                                                    }} 
                                                />
                                            </VuiBox>
                                            <LinearProgress variant="determinate" value={Math.min(m.progress, 100)} sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.05)', '& .MuiLinearProgress-bar': { background: m.completed ? '#01B574' : 'linear-gradient(90deg, #9B59B6 0%, #E056FD 100%)', borderRadius: 4 } }} />
                                        </VuiBox>
                                    ))}
                                    <VuiBox mt={3} p={2} sx={{ background: "rgba(155, 89, 182, 0.1)", borderRadius: "12px", border: "1px solid rgba(155, 89, 182, 0.2)" }}>
                                        <VuiTypography variant="caption" color="text">Next Milestone</VuiTypography>
                                        <VuiTypography variant="h6" color="white" fontWeight="bold">${(milestones.next_milestone || 0).toLocaleString()}</VuiTypography>
                                    </VuiBox>
                                </VuiBox>
                            </GlassCard>
                        </Grid>
                    </Grid>
                )}
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default Portfolio;
