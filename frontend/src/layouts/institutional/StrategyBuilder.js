import React, { useState, useEffect } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import Chip from "@mui/material/Chip";
import { IoCube, IoAdd, IoPlay, IoSave, IoRefresh, IoCopy, IoSettings, IoPeople, IoTrendingUp, IoDownload } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function StrategyBuilder() {
    const [activeTab, setActiveTab] = useState(0);

    // Strategy Builder
    const [templates, setTemplates] = useState([]);
    const [savedStrategies, setSavedStrategies] = useState([]);
    const [newStrategy, setNewStrategy] = useState({
        name: "",
        description: "",
        entry_conditions: "",
        exit_conditions: "",
        risk_per_trade: 1,
        stop_loss_pct: 2,
        take_profit_pct: 4
    });

    // Copy Trading
    const [copyConfig, setCopyConfig] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);

    // Portfolio Optimizer
    const [optimizeAssets, setOptimizeAssets] = useState("BTC,ETH,SOL,USDT");
    const [riskTolerance, setRiskTolerance] = useState("moderate");
    const [optimizationResult, setOptimizationResult] = useState(null);

    const cardStyle = {
        background: 'linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)',
        p: 3, height: '100%'
    };

    const inputStyle = {
        '& .MuiInputBase-input': { color: 'white', fontSize: '0.9rem' },
        '& .MuiOutlinedInput-root': {
            bgcolor: 'rgba(255,255,255,0.05)', borderRadius: '8px',
            '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' }
        }
    };

    const selectStyle = {
        minWidth: 140,
        color: 'white !important',
        backgroundColor: '#0f1535 !important',
        borderRadius: '10px',
        '& .MuiSelect-select': { color: 'white !important', backgroundColor: 'transparent !important', fontWeight: 'bold' },
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.3)' },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0075FF' },
        '& .MuiSvgIcon-root': { color: 'white' },
        '& .MuiInputBase-input': { backgroundColor: 'transparent !important', color: 'white !important' }
    };

    const menuProps = { PaperProps: { sx: { bgcolor: '#1a1f37', color: 'white', '& .MuiMenuItem-root': { color: 'white', '&:hover': { bgcolor: 'rgba(0,117,255,0.2)' }, '&.Mui-selected': { bgcolor: 'rgba(0,117,255,0.3)' } } } } };

    const fetchData = async () => {
        try {
            const [templatesRes, savedRes, copyRes, leaderRes] = await Promise.all([
                fetch(`${API_BASE}/api/advanced/strategy-builder/templates`),
                fetch(`${API_BASE}/api/advanced/strategy-builder/saved`),
                fetch(`${API_BASE}/api/advanced/copy-trading`),
                fetch(`${API_BASE}/api/advanced/copy-trading/leaderboard`)
            ]);

            if (templatesRes.ok) setTemplates((await templatesRes.json()).templates || []);
            if (savedRes.ok) setSavedStrategies((await savedRes.json()).strategies || []);
            if (copyRes.ok) setCopyConfig(await copyRes.json());
            if (leaderRes.ok) setLeaderboard((await leaderRes.json()).traders || []);
        } catch (e) {
            console.error("Failed to fetch:", e);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const saveStrategy = async () => {
        if (!newStrategy.name) return alert("Enter a strategy name");
        const params = new URLSearchParams(newStrategy);
        const res = await fetch(`${API_BASE}/api/advanced/strategy-builder/save?${params}`, { method: 'POST' });
        if (res.ok) {
            alert("Strategy saved!");
            setNewStrategy({ name: "", description: "", entry_conditions: "", exit_conditions: "", risk_per_trade: 1, stop_loss_pct: 2, take_profit_pct: 4 });
            fetchData();
        }
    };

    const toggleCopyTrading = async () => {
        await fetch(`${API_BASE}/api/advanced/copy-trading?enabled=${!copyConfig?.enabled}`, { method: 'PUT' });
        fetchData();
    };

    const optimizePortfolio = async () => {
        const params = new URLSearchParams({ assets: optimizeAssets, risk_tolerance: riskTolerance });
        const res = await fetch(`${API_BASE}/api/advanced/portfolio/optimize?${params}`, { method: 'POST' });
        if (res.ok) setOptimizationResult(await res.json());
    };

    const getRiskColor = (score) => {
        if (score <= 2) return '#01B574';
        if (score <= 3) return '#FFD700';
        return '#FF6B6B';
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
                            <IoCube size={28} color="#FFD700" />
                            Strategy Lab
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">Build strategies, copy traders, and optimize your portfolio</VuiTypography>
                    </VuiBox>
                </VuiBox>

                {/* Tabs */}
                <Tabs
                    value={activeTab}
                    onChange={(e, v) => setActiveTab(v)}
                    sx={{
                        mb: 3, px: 2, pt: 1,
                        background: 'transparent !important',
                        '& .MuiTab-root': { background: 'transparent', color: 'rgba(255,255,255,0.6)', fontWeight: 'bold', minWidth: 100, textTransform: 'none', '&.Mui-selected': { color: 'white' } }
                    }}
                    TabIndicatorProps={{ style: { backgroundColor: '#FFD700', height: 3 } }}
                >
                    <Tab label="Strategy Builder" icon={<IoCube size={16} />} iconPosition="start" />
                    <Tab label="Copy Trading" icon={<IoPeople size={16} />} iconPosition="start" />
                    <Tab label="Portfolio Optimizer" icon={<IoTrendingUp size={16} />} iconPosition="start" />
                </Tabs>

                {/* Strategy Builder Tab */}
                {activeTab === 0 && (
                    <Grid container spacing={3}>
                        {/* Templates */}
                        <Grid item xs={12}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Strategy Templates</VuiTypography>
                                <Grid container spacing={2}>
                                    {templates.map((template, idx) => (
                                        <Grid item xs={12} md={3} key={idx}>
                                            <VuiBox
                                                p={2}
                                                bgcolor="rgba(255,255,255,0.03)"
                                                borderRadius={2}
                                                sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}
                                                onClick={() => setNewStrategy({ ...newStrategy, name: template.name, description: template.description })}
                                            >
                                                <VuiTypography variant="button" color="white" fontWeight="bold">{template.name}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block" mb={1}>{template.description}</VuiTypography>
                                                <VuiBox display="flex" gap={1}>
                                                    {template.indicators?.map((ind, i) => (
                                                        <Chip key={i} label={ind} size="small" sx={{ bgcolor: 'rgba(0,117,255,0.1)', color: '#0075FF', height: 20 }} />
                                                    ))}
                                                </VuiBox>
                                            </VuiBox>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Card>
                        </Grid>

                        {/* Create Strategy */}
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Create Custom Strategy</VuiTypography>
                                <Grid container spacing={2}>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Strategy Name</VuiTypography>
                                        <TextField value={newStrategy.name} onChange={(e) => setNewStrategy({ ...newStrategy, name: e.target.value })} fullWidth size="small" placeholder="My Momentum Strategy" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Description</VuiTypography>
                                        <TextField value={newStrategy.description} onChange={(e) => setNewStrategy({ ...newStrategy, description: e.target.value })} fullWidth multiline rows={2} sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Entry Conditions</VuiTypography>
                                        <TextField value={newStrategy.entry_conditions} onChange={(e) => setNewStrategy({ ...newStrategy, entry_conditions: e.target.value })} fullWidth placeholder="RSI < 30 AND MACD bullish crossover" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Exit Conditions</VuiTypography>
                                        <TextField value={newStrategy.exit_conditions} onChange={(e) => setNewStrategy({ ...newStrategy, exit_conditions: e.target.value })} fullWidth placeholder="RSI > 70 OR hit take profit" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={4}>
                                        <VuiTypography variant="caption" color="text">Risk %: {newStrategy.risk_per_trade}%</VuiTypography>
                                        <Slider value={newStrategy.risk_per_trade} onChange={(e, v) => setNewStrategy({ ...newStrategy, risk_per_trade: v })} min={0.5} max={5} step={0.5} sx={{ color: '#FFD700' }} />
                                    </Grid>
                                    <Grid item xs={4}>
                                        <VuiTypography variant="caption" color="text">SL: {newStrategy.stop_loss_pct}%</VuiTypography>
                                        <Slider value={newStrategy.stop_loss_pct} onChange={(e, v) => setNewStrategy({ ...newStrategy, stop_loss_pct: v })} min={0.5} max={10} step={0.5} sx={{ color: '#FF6B6B' }} />
                                    </Grid>
                                    <Grid item xs={4}>
                                        <VuiTypography variant="caption" color="text">TP: {newStrategy.take_profit_pct}%</VuiTypography>
                                        <Slider value={newStrategy.take_profit_pct} onChange={(e, v) => setNewStrategy({ ...newStrategy, take_profit_pct: v })} min={1} max={20} step={0.5} sx={{ color: '#01B574' }} />
                                    </Grid>
                                </Grid>
                                <VuiButton fullWidth variant="contained" color="success" sx={{ mt: 2 }} onClick={saveStrategy} startIcon={<IoSave />}>
                                    Save Strategy
                                </VuiButton>
                            </Card>
                        </Grid>

                        {/* Saved Strategies */}
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Saved Strategies ({savedStrategies.length})</VuiTypography>
                                {savedStrategies.length === 0 ? (
                                    <VuiTypography variant="button" color="text">No strategies saved yet</VuiTypography>
                                ) : (
                                    savedStrategies.map((strat, idx) => (
                                        <VuiBox key={idx} p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                                <VuiTypography variant="button" color="white" fontWeight="bold">{strat.name}</VuiTypography>
                                                <VuiBox display="flex" gap={1}>
                                                    <Chip label={strat.active ? "ACTIVE" : "INACTIVE"} size="small" sx={{ bgcolor: strat.active ? 'rgba(1,181,116,0.2)' : 'rgba(255,255,255,0.1)', color: strat.active ? '#01B574' : '#888' }} />
                                                    <Chip label={strat.backtested ? "TESTED" : "UNTESTED"} size="small" sx={{ bgcolor: strat.backtested ? 'rgba(0,117,255,0.2)' : 'rgba(255,215,0,0.2)', color: strat.backtested ? '#0075FF' : '#FFD700' }} />
                                                </VuiBox>
                                            </VuiBox>
                                            <VuiTypography variant="caption" color="text">{strat.description}</VuiTypography>
                                            <VuiBox display="flex" gap={2} mt={1}>
                                                <VuiTypography variant="caption" color="error">SL: {strat.stop_loss_pct}%</VuiTypography>
                                                <VuiTypography variant="caption" color="success">TP: {strat.take_profit_pct}%</VuiTypography>
                                            </VuiBox>
                                        </VuiBox>
                                    ))
                                )}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Copy Trading Tab */}
                {activeTab === 1 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={4}>
                            <Card sx={cardStyle}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                    <VuiTypography variant="h6" color="white" fontWeight="bold">Copy Trading</VuiTypography>
                                    <Switch checked={copyConfig?.enabled || false} onChange={toggleCopyTrading} />
                                </VuiBox>

                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Copy Percentage: {copyConfig?.copy_percentage || 100}%</VuiTypography>
                                    <Slider value={copyConfig?.copy_percentage || 100} disabled sx={{ color: '#0075FF' }} />
                                </VuiBox>

                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Max Position Size: ${copyConfig?.max_position_size || 500}</VuiTypography>
                                </VuiBox>

                                <VuiBox p={2} bgcolor="rgba(0,117,255,0.1)" borderRadius={2}>
                                    <VuiTypography variant="caption" color="info">
                                        💡 Copy trading automatically mirrors trades from top performers. Enable and select a trader from the leaderboard.
                                    </VuiTypography>
                                </VuiBox>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={8}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>🏆 Trader Leaderboard</VuiTypography>
                                {leaderboard.map((trader, idx) => (
                                    <VuiBox key={idx} p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                        <Grid container alignItems="center">
                                            <Grid item xs={3}>
                                                <VuiTypography variant="button" color="white" fontWeight="bold">{trader.name}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block">{trader.followers} followers</VuiTypography>
                                            </Grid>
                                            <Grid item xs={2} textAlign="center">
                                                <VuiTypography variant="caption" color="text">Win Rate</VuiTypography>
                                                <VuiTypography variant="h6" color="success">{trader.win_rate}%</VuiTypography>
                                            </Grid>
                                            <Grid item xs={2} textAlign="center">
                                                <VuiTypography variant="caption" color="text">Monthly</VuiTypography>
                                                <VuiTypography variant="h6" color="info">+{trader.monthly_return}%</VuiTypography>
                                            </Grid>
                                            <Grid item xs={2} textAlign="center">
                                                <VuiTypography variant="caption" color="text">Risk</VuiTypography>
                                                <VuiBox display="flex" justifyContent="center" gap={0.5}>
                                                    {[1, 2, 3, 4, 5].map(i => (
                                                        <VuiBox key={i} sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: i <= trader.risk_score ? getRiskColor(trader.risk_score) : 'rgba(255,255,255,0.1)' }} />
                                                    ))}
                                                </VuiBox>
                                            </Grid>
                                            <Grid item xs={3} textAlign="right">
                                                <VuiButton variant="outlined" color="info" size="small" startIcon={<IoCopy />}>
                                                    Copy
                                                </VuiButton>
                                            </Grid>
                                        </Grid>
                                    </VuiBox>
                                ))}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Portfolio Optimizer Tab */}
                {activeTab === 2 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={5}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Portfolio Optimizer</VuiTypography>
                                <VuiTypography variant="caption" color="text" display="block" mb={2}>
                                    Using Modern Portfolio Theory to optimize your asset allocation for maximum Sharpe Ratio.
                                </VuiTypography>

                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Assets (comma-separated)</VuiTypography>
                                    <TextField value={optimizeAssets} onChange={(e) => setOptimizeAssets(e.target.value)} fullWidth size="small" sx={inputStyle} />
                                </VuiBox>

                                <VuiBox mb={3}>
                                    <VuiTypography variant="caption" color="text">Risk Tolerance</VuiTypography>
                                    <Select value={riskTolerance} onChange={(e) => setRiskTolerance(e.target.value)} fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                                        <MenuItem value="conservative">Conservative (Low Risk)</MenuItem>
                                        <MenuItem value="moderate">Moderate (Balanced)</MenuItem>
                                        <MenuItem value="aggressive">Aggressive (High Risk)</MenuItem>
                                    </Select>
                                </VuiBox>

                                <VuiButton fullWidth variant="contained" color="info" onClick={optimizePortfolio} startIcon={<IoPlay />}>
                                    Optimize Portfolio
                                </VuiButton>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={7}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Optimization Result</VuiTypography>
                                {optimizationResult ? (
                                    <>
                                        <VuiTypography variant="caption" color="text" mb={2} display="block">
                                            Recommended allocation for {optimizationResult.risk_tolerance} risk profile:
                                        </VuiTypography>

                                        <Grid container spacing={2} mb={3}>
                                            {Object.entries(optimizationResult.optimized_weights || {}).map(([asset, weight]) => (
                                                <Grid item xs={6} md={3} key={asset}>
                                                    <VuiBox p={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2} textAlign="center">
                                                        <VuiTypography variant="button" color="white" fontWeight="bold">{asset}</VuiTypography>
                                                        <VuiTypography variant="h4" color="info">{weight}%</VuiTypography>
                                                    </VuiBox>
                                                </Grid>
                                            ))}
                                        </Grid>

                                        <Grid container spacing={2}>
                                            <Grid item xs={4}>
                                                <VuiBox p={2} bgcolor="rgba(1,181,116,0.1)" borderRadius={2} textAlign="center">
                                                    <VuiTypography variant="caption" color="text">Expected Return</VuiTypography>
                                                    <VuiTypography variant="h5" color="success">{optimizationResult.expected_annual_return}%</VuiTypography>
                                                </VuiBox>
                                            </Grid>
                                            <Grid item xs={4}>
                                                <VuiBox p={2} bgcolor="rgba(255,215,0,0.1)" borderRadius={2} textAlign="center">
                                                    <VuiTypography variant="caption" color="text">Volatility</VuiTypography>
                                                    <VuiTypography variant="h5" sx={{ color: '#FFD700' }}>{optimizationResult.expected_volatility}%</VuiTypography>
                                                </VuiBox>
                                            </Grid>
                                            <Grid item xs={4}>
                                                <VuiBox p={2} bgcolor="rgba(0,117,255,0.1)" borderRadius={2} textAlign="center">
                                                    <VuiTypography variant="caption" color="text">Sharpe Ratio</VuiTypography>
                                                    <VuiTypography variant="h5" color="info">{optimizationResult.sharpe_ratio}</VuiTypography>
                                                </VuiBox>
                                            </Grid>
                                        </Grid>

                                        <VuiBox mt={2} p={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                            <VuiTypography variant="caption" color="text">
                                                📊 {optimizationResult.efficient_frontier_point}
                                            </VuiTypography>
                                        </VuiBox>
                                    </>
                                ) : (
                                    <VuiTypography variant="button" color="text">Click "Optimize Portfolio" to get allocation recommendations</VuiTypography>
                                )}
                            </Card>
                        </Grid>
                    </Grid>
                )}
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default StrategyBuilder;
