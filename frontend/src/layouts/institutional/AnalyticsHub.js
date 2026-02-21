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
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Tooltip from "@mui/material/Tooltip";
import { IoAnalytics, IoRefresh, IoGrid, IoEye, IoWater, IoTrendingUp, IoWarning, IoFlash } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function AnalyticsHub() {
    const [activeTab, setActiveTab] = useState(0);
    const [loading, setLoading] = useState(false);

    // Correlation
    const [correlationAssets, setCorrelationAssets] = useState("BTC,ETH,SOL,ADA,XRP");
    const [correlationData, setCorrelationData] = useState(null);

    // Patterns
    const [patternSymbol, setPatternSymbol] = useState("BTC/USDT");
    const [patterns, setPatterns] = useState(null);

    // Whales
    const [whaleAlerts, setWhaleAlerts] = useState([]);

    // Funding Rates
    const [fundingRates, setFundingRates] = useState(null);

    // Liquidations
    const [liquidationData, setLiquidationData] = useState(null);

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

    const fetchCorrelation = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/correlation?assets=${correlationAssets}`);
        if (res.ok) setCorrelationData(await res.json());
    };

    const fetchPatterns = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/patterns/${encodeURIComponent(patternSymbol)}`);
        if (res.ok) setPatterns(await res.json());
    };

    const fetchWhales = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/whales`);
        if (res.ok) setWhaleAlerts((await res.json()).alerts || []);
    };

    const fetchFunding = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/funding-rates`);
        if (res.ok) setFundingRates(await res.json());
    };

    const fetchLiquidations = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/liquidations?symbol=BTC/USDT`);
        if (res.ok) setLiquidationData(await res.json());
    };

    useEffect(() => {
        fetchCorrelation();
        fetchPatterns();
        fetchWhales();
        fetchFunding();
        fetchLiquidations();
    }, []);

    const getCorrelationColor = (value) => {
        if (value >= 0.8) return '#FF6B6B';
        if (value >= 0.6) return '#FFD700';
        if (value >= 0.4) return '#0075FF';
        return '#01B574';
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
                            <IoAnalytics size={28} color="#0075FF" />
                            Analytics Hub
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">Correlation, Patterns, Whale Tracking, Funding Rates, Liquidations</VuiTypography>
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
                    TabIndicatorProps={{ style: { backgroundColor: '#0075FF', height: 3 } }}
                >
                    <Tab label="Correlation Matrix" icon={<IoGrid size={16} />} iconPosition="start" />
                    <Tab label="Pattern Detection" icon={<IoEye size={16} />} iconPosition="start" />
                    <Tab label="Whale Tracker" icon={<IoWater size={16} />} iconPosition="start" />
                    <Tab label="Funding Rates" icon={<IoTrendingUp size={16} />} iconPosition="start" />
                    <Tab label="Liquidations" icon={<IoFlash size={16} />} iconPosition="start" />
                </Tabs>

                {/* Correlation Matrix Tab */}
                {activeTab === 0 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12}>
                            <Card sx={cardStyle}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                    <VuiTypography variant="h6" color="white" fontWeight="bold">Asset Correlation Matrix</VuiTypography>
                                    <VuiBox display="flex" gap={2}>
                                        <TextField
                                            value={correlationAssets}
                                            onChange={(e) => setCorrelationAssets(e.target.value)}
                                            placeholder="BTC,ETH,SOL,..."
                                            size="small" sx={{ ...inputStyle, width: 250 }}
                                        />
                                        <VuiButton variant="contained" color="info" onClick={fetchCorrelation}>Analyze</VuiButton>
                                    </VuiBox>
                                </VuiBox>

                                {correlationData && (
                                    <>
                                        {/* Correlation Heatmap */}
                                        <VuiBox overflow="auto">
                                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                                <thead>
                                                    <tr>
                                                        <th style={{ padding: '12px', color: '#888' }}></th>
                                                        {correlationData.assets.map(asset => (
                                                            <th key={asset} style={{ padding: '12px', color: 'white', fontWeight: 'bold' }}>{asset}</th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {correlationData.assets.map(asset1 => (
                                                        <tr key={asset1}>
                                                            <td style={{ padding: '12px', color: 'white', fontWeight: 'bold' }}>{asset1}</td>
                                                            {correlationData.assets.map(asset2 => {
                                                                const value = correlationData.matrix[asset1]?.[asset2] || 0;
                                                                return (
                                                                    <td key={asset2} style={{ padding: '8px', textAlign: 'center' }}>
                                                                        <Tooltip title={`${asset1}/${asset2}: ${value}`}>
                                                                            <VuiBox
                                                                                sx={{
                                                                                    bgcolor: getCorrelationColor(value),
                                                                                    opacity: Math.abs(value),
                                                                                    borderRadius: '4px',
                                                                                    p: 1,
                                                                                    color: 'white',
                                                                                    fontWeight: 'bold'
                                                                                }}
                                                                            >
                                                                                {value.toFixed(2)}
                                                                            </VuiBox>
                                                                        </Tooltip>
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </VuiBox>

                                        {/* High Correlation Warnings */}
                                        {correlationData.high_correlations?.length > 0 && (
                                            <VuiBox mt={3} p={2} bgcolor="rgba(255,107,107,0.1)" borderRadius={2}>
                                                <VuiTypography variant="button" color="error" display="flex" alignItems="center" gap={1}>
                                                    <IoWarning /> High Correlation Warnings
                                                </VuiTypography>
                                                <VuiBox mt={1} display="flex" gap={1} flexWrap="wrap">
                                                    {correlationData.high_correlations.map((hc, idx) => (
                                                        <Chip key={idx} label={`${hc.pair}: ${hc.correlation}`} sx={{ bgcolor: 'rgba(255,107,107,0.2)', color: '#FF6B6B' }} />
                                                    ))}
                                                </VuiBox>
                                            </VuiBox>
                                        )}
                                    </>
                                )}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Pattern Detection Tab */}
                {activeTab === 1 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>AI Pattern Recognition</VuiTypography>
                                <VuiBox display="flex" gap={2} mb={3}>
                                    <TextField
                                        value={patternSymbol}
                                        onChange={(e) => setPatternSymbol(e.target.value)}
                                        placeholder="BTC/USDT"
                                        size="small" sx={inputStyle}
                                    />
                                    <VuiButton variant="contained" color="info" onClick={fetchPatterns}>Scan</VuiButton>
                                </VuiBox>

                                {patterns && (
                                    <VuiBox>
                                        <VuiTypography variant="caption" color="text" mb={2} display="block">
                                            {patterns.patterns_detected} pattern(s) detected for {patterns.symbol}
                                        </VuiTypography>
                                        {patterns.patterns?.length > 0 ? (
                                            patterns.patterns.map((p, idx) => (
                                                <VuiBox key={idx} p={2} mb={2} bgcolor={p.direction === 'BULLISH' ? 'rgba(1,181,116,0.1)' : 'rgba(255,107,107,0.1)'} borderRadius={2}>
                                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                                        <VuiTypography variant="button" color="white" fontWeight="bold">{p.pattern}</VuiTypography>
                                                        <Chip label={p.direction} size="small" sx={{ bgcolor: p.direction === 'BULLISH' ? 'rgba(1,181,116,0.3)' : 'rgba(255,107,107,0.3)', color: p.direction === 'BULLISH' ? '#01B574' : '#FF6B6B' }} />
                                                    </VuiBox>
                                                    <VuiBox display="flex" justifyContent="space-between" mt={1}>
                                                        <VuiTypography variant="caption" color="text">Confidence: {p.confidence}%</VuiTypography>
                                                        <VuiTypography variant="caption" color={p.direction === 'BULLISH' ? 'success' : 'error'}>Target: {p.target}</VuiTypography>
                                                    </VuiBox>
                                                    <LinearProgress variant="determinate" value={p.confidence} sx={{ mt: 1, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: p.direction === 'BULLISH' ? '#01B574' : '#FF6B6B' } }} />
                                                </VuiBox>
                                            ))
                                        ) : (
                                            <VuiTypography variant="button" color="text">No significant patterns detected</VuiTypography>
                                        )}
                                    </VuiBox>
                                )}
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Pattern Types</VuiTypography>
                                {['Double Bottom', 'Double Top', 'Head & Shoulders', 'Ascending Triangle', 'Descending Triangle', 'Bull Flag', 'Bear Flag', 'Cup & Handle', 'RSI Divergence', 'MACD Crossover'].map((pattern, idx) => (
                                    <VuiBox key={idx} display="flex" justifyContent="space-between" alignItems="center" p={1} borderBottom="1px solid rgba(255,255,255,0.05)">
                                        <VuiTypography variant="button" color="text">{pattern}</VuiTypography>
                                        <Chip label="Scanning" size="small" sx={{ bgcolor: 'rgba(0,117,255,0.1)', color: '#0075FF', height: 20 }} />
                                    </VuiBox>
                                ))}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Whale Tracker Tab */}
                {activeTab === 2 && (
                    <Card sx={cardStyle}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold">🐋 Whale Movements (24h)</VuiTypography>
                            <VuiButton variant="outlined" color="info" onClick={fetchWhales} startIcon={<IoRefresh />}>Refresh</VuiButton>
                        </VuiBox>

                        <Grid container spacing={2}>
                            {whaleAlerts.slice(0, 12).map((alert, idx) => (
                                <Grid item xs={12} md={6} lg={4} key={idx}>
                                    <VuiBox p={2} bgcolor={alert.type === 'EXCHANGE_INFLOW' ? 'rgba(255,107,107,0.1)' : 'rgba(1,181,116,0.1)'} borderRadius={2}>
                                        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                            <Chip
                                                label={alert.type.replace('_', ' ')}
                                                size="small"
                                                sx={{
                                                    bgcolor: alert.type === 'EXCHANGE_INFLOW' ? 'rgba(255,107,107,0.3)' : 'rgba(1,181,116,0.3)',
                                                    color: alert.type === 'EXCHANGE_INFLOW' ? '#FF6B6B' : '#01B574',
                                                    fontSize: '10px'
                                                }}
                                            />
                                            <Chip label={alert.significance} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#888', height: 18 }} />
                                        </VuiBox>
                                        <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                            <VuiTypography variant="button" color="white" fontWeight="bold">{alert.amount} {alert.symbol}</VuiTypography>
                                            <VuiTypography variant="caption" color="text">${(alert.amount_usd / 1000000).toFixed(1)}M</VuiTypography>
                                        </VuiBox>
                                        <VuiTypography variant="caption" color="text" display="block" mt={1}>
                                            {alert.from} → {alert.to}
                                        </VuiTypography>
                                    </VuiBox>
                                </Grid>
                            ))}
                        </Grid>
                    </Card>
                )}

                {/* Funding Rates Tab */}
                {activeTab === 3 && (
                    <Card sx={cardStyle}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold">Perpetual Funding Rates</VuiTypography>
                            <VuiTypography variant="caption" color="text">Next Funding: {fundingRates?.next_funding}</VuiTypography>
                        </VuiBox>

                        <Grid container spacing={2}>
                            {fundingRates && Object.entries(fundingRates.rates || {}).map(([symbol, data], idx) => (
                                <Grid item xs={12} md={6} lg={4} key={idx}>
                                    <VuiBox p={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                            <VuiTypography variant="button" color="white" fontWeight="bold">{symbol}</VuiTypography>
                                            <Chip
                                                label={data.direction === 'LONG_PAY' ? 'Longs Pay' : 'Shorts Pay'}
                                                size="small"
                                                sx={{
                                                    bgcolor: data.direction === 'LONG_PAY' ? 'rgba(255,107,107,0.2)' : 'rgba(1,181,116,0.2)',
                                                    color: data.direction === 'LONG_PAY' ? '#FF6B6B' : '#01B574'
                                                }}
                                            />
                                        </VuiBox>
                                        <Grid container spacing={1}>
                                            <Grid item xs={4}>
                                                <VuiTypography variant="caption" color="text">Rate</VuiTypography>
                                                <VuiTypography variant="button" sx={{ color: data.rate >= 0 ? '#01B574' : '#FF6B6B' }}>
                                                    {(data.rate * 100).toFixed(3)}%
                                                </VuiTypography>
                                            </Grid>
                                            <Grid item xs={4}>
                                                <VuiTypography variant="caption" color="text">Predicted</VuiTypography>
                                                <VuiTypography variant="button" color="white">{(data.predicted * 100).toFixed(3)}%</VuiTypography>
                                            </Grid>
                                            <Grid item xs={4}>
                                                <VuiTypography variant="caption" color="text">APR</VuiTypography>
                                                <VuiTypography variant="button" color="info">{data.apr}%</VuiTypography>
                                            </Grid>
                                        </Grid>
                                    </VuiBox>
                                </Grid>
                            ))}
                        </Grid>

                        {/* Arbitrage Opportunities */}
                        {fundingRates?.opportunities?.length > 0 && (
                            <VuiBox mt={3}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>💰 Arbitrage Opportunities</VuiTypography>
                                <Grid container spacing={2}>
                                    {fundingRates.opportunities.map((opp, idx) => (
                                        <Grid item xs={12} md={4} key={idx}>
                                            <VuiBox p={2} bgcolor="rgba(255,215,0,0.1)" borderRadius={2}>
                                                <VuiTypography variant="button" color="white">{opp.symbol}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block">Strategy: {opp.strategy}</VuiTypography>
                                                <VuiTypography variant="h6" sx={{ color: '#FFD700' }}>Est. APR: {opp.expected_apr}%</VuiTypography>
                                            </VuiBox>
                                        </Grid>
                                    ))}
                                </Grid>
                            </VuiBox>
                        )}
                    </Card>
                )}

                {/* Liquidations Tab */}
                {activeTab === 4 && (
                    <Card sx={cardStyle}>
                        <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>🔥 Liquidation Heatmap - {liquidationData?.symbol}</VuiTypography>

                        {liquidationData && (
                            <>
                                <VuiBox textAlign="center" mb={3}>
                                    <VuiTypography variant="caption" color="text">Current Price</VuiTypography>
                                    <VuiTypography variant="h4" color="white">${liquidationData.current_price?.toLocaleString()}</VuiTypography>
                                </VuiBox>

                                <Grid container spacing={1}>
                                    {liquidationData.liquidation_levels?.slice(0, 10).map((level, idx) => (
                                        <Grid item xs={12} key={idx}>
                                            <VuiBox display="flex" alignItems="center" gap={2}>
                                                <VuiBox flex={1} textAlign="right">
                                                    <VuiTypography variant="button" color="white">${level.price.toLocaleString()}</VuiTypography>
                                                </VuiBox>
                                                <VuiBox flex={3}>
                                                    <VuiBox
                                                        sx={{
                                                            height: '24px',
                                                            width: `${Math.min(level.volume_millions * 3, 100)}%`,
                                                            bgcolor: level.direction === 'LONG' ? 'rgba(1,181,116,0.8)' : 'rgba(255,107,107,0.8)',
                                                            borderRadius: '4px',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            pl: 1
                                                        }}
                                                    >
                                                        <VuiTypography variant="caption" color="white">${level.volume_millions}M</VuiTypography>
                                                    </VuiBox>
                                                </VuiBox>
                                                <VuiBox width={80}>
                                                    <Chip
                                                        label={level.direction}
                                                        size="small"
                                                        sx={{
                                                            bgcolor: level.direction === 'LONG' ? 'rgba(1,181,116,0.2)' : 'rgba(255,107,107,0.2)',
                                                            color: level.direction === 'LONG' ? '#01B574' : '#FF6B6B',
                                                            width: '100%'
                                                        }}
                                                    />
                                                </VuiBox>
                                            </VuiBox>
                                        </Grid>
                                    ))}
                                </Grid>

                                {/* High Risk Zones */}
                                <VuiBox mt={3} p={2} bgcolor="rgba(255,107,107,0.1)" borderRadius={2}>
                                    <VuiTypography variant="button" color="error" display="flex" alignItems="center" gap={1}>
                                        <IoWarning /> High Risk Liquidation Zones
                                    </VuiTypography>
                                    <VuiBox display="flex" gap={2} mt={1} flexWrap="wrap">
                                        {liquidationData.high_risk_zones?.map((zone, idx) => (
                                            <Chip
                                                key={idx}
                                                label={`$${zone.price.toLocaleString()} (${zone.volume_millions}M ${zone.direction})`}
                                                sx={{ bgcolor: 'rgba(255,107,107,0.2)', color: '#FF6B6B' }}
                                            />
                                        ))}
                                    </VuiBox>
                                </VuiBox>
                            </>
                        )}
                    </Card>
                )}
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default AnalyticsHub;
