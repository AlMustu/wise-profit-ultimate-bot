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
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import { IoCog, IoAdd, IoPlay, IoPause, IoTrash, IoRefresh, IoGrid, IoTrendingUp, IoLayers } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function TradingBots() {
    const [activeTab, setActiveTab] = useState(0);
    const [loading, setLoading] = useState(false);

    // DCA Bots
    const [dcaBots, setDcaBots] = useState([]);
    const [newDca, setNewDca] = useState({
        name: "",
        symbol: "BTC/USDT",
        investment_per_order: 50,
        frequency_hours: 24,
        total_orders: 30
    });

    // Grid Bots
    const [gridBots, setGridBots] = useState([]);
    const [newGrid, setNewGrid] = useState({
        name: "",
        symbol: "BTC/USDT",
        lower_price: 40000,
        upper_price: 50000,
        grid_count: 10,
        investment_total: 1000
    });

    // Paper Trading
    const [paperTrading, setPaperTrading] = useState(null);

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
        setLoading(true);
        try {
            const [dcaRes, gridRes, paperRes] = await Promise.all([
                fetch(`${API_BASE}/api/advanced/bots/dca`),
                fetch(`${API_BASE}/api/advanced/bots/grid`),
                fetch(`${API_BASE}/api/advanced/paper-trading`)
            ]);

            if (dcaRes.ok) setDcaBots((await dcaRes.json()).bots || []);
            if (gridRes.ok) setGridBots((await gridRes.json()).bots || []);
            if (paperRes.ok) setPaperTrading(await paperRes.json());
        } catch (e) {
            console.error("Failed to fetch bots:", e);
        }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, []);

    const createDcaBot = async () => {
        if (!newDca.name) return alert("Enter a bot name");
        const params = new URLSearchParams(newDca);
        const res = await fetch(`${API_BASE}/api/advanced/bots/dca/create?${params}`, { method: 'POST' });
        if (res.ok) {
            alert("DCA Bot created!");
            setNewDca({ name: "", symbol: "BTC/USDT", investment_per_order: 50, frequency_hours: 24, total_orders: 30 });
            fetchData();
        }
    };

    const createGridBot = async () => {
        if (!newGrid.name) return alert("Enter a bot name");
        const params = new URLSearchParams(newGrid);
        const res = await fetch(`${API_BASE}/api/advanced/bots/grid/create?${params}`, { method: 'POST' });
        if (res.ok) {
            alert("Grid Bot created!");
            setNewGrid({ name: "", symbol: "BTC/USDT", lower_price: 40000, upper_price: 50000, grid_count: 10, investment_total: 1000 });
            fetchData();
        }
    };

    const toggleDcaBot = async (botId) => {
        await fetch(`${API_BASE}/api/advanced/bots/dca/${botId}/toggle`, { method: 'POST' });
        fetchData();
    };

    const togglePaperTrading = async () => {
        const enabled = !paperTrading?.enabled;
        await fetch(`${API_BASE}/api/advanced/paper-trading?enabled=${enabled}`, { method: 'PUT' });
        fetchData();
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
                            <IoCog size={28} color="#01B574" />
                            Trading Bots
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">Automated DCA, Grid Trading, and Paper Trading</VuiTypography>
                    </VuiBox>
                    <VuiBox display="flex" gap={2}>
                        <IconButton onClick={fetchData} sx={{ color: '#0075FF' }}><IoRefresh size={20} /></IconButton>
                    </VuiBox>
                </VuiBox>

                {/* Paper Trading Toggle */}
                <Card sx={{ ...cardStyle, mb: 3, p: 2 }}>
                    <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiBox>
                            <VuiTypography variant="h6" color="white" display="flex" alignItems="center" gap={1}>
                                🧪 Paper Trading Mode
                                <Chip label={paperTrading?.enabled ? "ON" : "OFF"} size="small" sx={{ bgcolor: paperTrading?.enabled ? 'rgba(1,181,116,0.2)' : 'rgba(255,255,255,0.1)', color: paperTrading?.enabled ? '#01B574' : '#888' }} />
                            </VuiTypography>
                            <VuiTypography variant="caption" color="text">Practice trading without risking real money</VuiTypography>
                        </VuiBox>
                        <VuiBox display="flex" alignItems="center" gap={2}>
                            {paperTrading?.enabled && (
                                <VuiBox textAlign="right">
                                    <VuiTypography variant="caption" color="text">Virtual Balance</VuiTypography>
                                    <VuiTypography variant="h6" color="success">${paperTrading?.virtual_balance?.toLocaleString()}</VuiTypography>
                                </VuiBox>
                            )}
                            <Switch checked={paperTrading?.enabled || false} onChange={togglePaperTrading} />
                        </VuiBox>
                    </VuiBox>
                </Card>

                {/* Tabs */}
                <Tabs
                    value={activeTab}
                    onChange={(e, v) => setActiveTab(v)}
                    sx={{
                        mb: 3, px: 2, pt: 1,
                        background: 'transparent !important',
                        '& .MuiTab-root': { background: 'transparent', color: 'rgba(255,255,255,0.6)', fontWeight: 'bold', minWidth: 100, textTransform: 'none', '&.Mui-selected': { color: 'white' } }
                    }}
                    TabIndicatorProps={{ style: { backgroundColor: '#01B574', height: 3 } }}
                >
                    <Tab label="DCA Bots" icon={<IoTrendingUp size={16} />} iconPosition="start" />
                    <Tab label="Grid Bots" icon={<IoGrid size={16} />} iconPosition="start" />
                </Tabs>

                {/* DCA Bots Tab */}
                {activeTab === 0 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={5}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Create DCA Bot</VuiTypography>
                                <Grid container spacing={2}>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Bot Name</VuiTypography>
                                        <TextField value={newDca.name} onChange={(e) => setNewDca({ ...newDca, name: e.target.value })} fullWidth size="small" placeholder="My BTC DCA" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Symbol</VuiTypography>
                                        <TextField value={newDca.symbol} onChange={(e) => setNewDca({ ...newDca, symbol: e.target.value })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Per Order ($)</VuiTypography>
                                        <TextField type="number" value={newDca.investment_per_order} onChange={(e) => setNewDca({ ...newDca, investment_per_order: parseFloat(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Frequency (hours)</VuiTypography>
                                        <TextField type="number" value={newDca.frequency_hours} onChange={(e) => setNewDca({ ...newDca, frequency_hours: parseInt(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Total Orders</VuiTypography>
                                        <TextField type="number" value={newDca.total_orders} onChange={(e) => setNewDca({ ...newDca, total_orders: parseInt(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                </Grid>
                                <VuiBox p={2} bgcolor="rgba(1,181,116,0.1)" borderRadius={2} mt={2}>
                                    <VuiTypography variant="caption" color="success">
                                        Total Investment: ${newDca.investment_per_order * newDca.total_orders} over {Math.round(newDca.frequency_hours * newDca.total_orders / 24)} days
                                    </VuiTypography>
                                </VuiBox>
                                <VuiButton fullWidth variant="contained" color="success" sx={{ mt: 2 }} onClick={createDcaBot} startIcon={<IoAdd />}>
                                    Create DCA Bot
                                </VuiButton>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={7}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Active DCA Bots ({dcaBots.length})</VuiTypography>
                                {dcaBots.length === 0 ? (
                                    <VuiTypography variant="button" color="text">No DCA bots yet. Create one to start accumulating!</VuiTypography>
                                ) : (
                                    dcaBots.map((bot, idx) => (
                                        <VuiBox key={idx} p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                                <VuiBox>
                                                    <VuiTypography variant="button" color="white" fontWeight="bold">{bot.name}</VuiTypography>
                                                    <Chip label={bot.status} size="small" sx={{ ml: 1, bgcolor: bot.status === 'active' ? 'rgba(1,181,116,0.2)' : 'rgba(255,215,0,0.2)', color: bot.status === 'active' ? '#01B574' : '#FFD700' }} />
                                                </VuiBox>
                                                <VuiBox display="flex" gap={1}>
                                                    <IconButton size="small" onClick={() => toggleDcaBot(bot.id)} sx={{ color: bot.status === 'active' ? '#FFD700' : '#01B574' }}>
                                                        {bot.status === 'active' ? <IoPause /> : <IoPlay />}
                                                    </IconButton>
                                                </VuiBox>
                                            </VuiBox>
                                            <Grid container spacing={1}>
                                                <Grid item xs={4}>
                                                    <VuiTypography variant="caption" color="text">Symbol</VuiTypography>
                                                    <VuiTypography variant="button" color="white">{bot.symbol}</VuiTypography>
                                                </Grid>
                                                <Grid item xs={4}>
                                                    <VuiTypography variant="caption" color="text">Invested</VuiTypography>
                                                    <VuiTypography variant="button" color="info">${bot.total_invested}</VuiTypography>
                                                </Grid>
                                                <Grid item xs={4}>
                                                    <VuiTypography variant="caption" color="text">Progress</VuiTypography>
                                                    <VuiTypography variant="button" color="white">{bot.orders_executed}/{bot.total_orders}</VuiTypography>
                                                </Grid>
                                            </Grid>
                                            <LinearProgress
                                                variant="determinate"
                                                value={(bot.orders_executed / bot.total_orders) * 100}
                                                sx={{ mt: 1, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: '#01B574' } }}
                                            />
                                        </VuiBox>
                                    ))
                                )}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Grid Bots Tab */}
                {activeTab === 1 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={5}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Create Grid Bot</VuiTypography>
                                <Grid container spacing={2}>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Bot Name</VuiTypography>
                                        <TextField value={newGrid.name} onChange={(e) => setNewGrid({ ...newGrid, name: e.target.value })} fullWidth size="small" placeholder="BTC Grid 40-50k" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={12}>
                                        <VuiTypography variant="caption" color="text">Symbol</VuiTypography>
                                        <TextField value={newGrid.symbol} onChange={(e) => setNewGrid({ ...newGrid, symbol: e.target.value })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Lower Price ($)</VuiTypography>
                                        <TextField type="number" value={newGrid.lower_price} onChange={(e) => setNewGrid({ ...newGrid, lower_price: parseFloat(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Upper Price ($)</VuiTypography>
                                        <TextField type="number" value={newGrid.upper_price} onChange={(e) => setNewGrid({ ...newGrid, upper_price: parseFloat(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Grid Count: {newGrid.grid_count}</VuiTypography>
                                        <Slider value={newGrid.grid_count} onChange={(e, v) => setNewGrid({ ...newGrid, grid_count: v })} min={5} max={50} sx={{ color: '#0075FF' }} />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <VuiTypography variant="caption" color="text">Total Investment ($)</VuiTypography>
                                        <TextField type="number" value={newGrid.investment_total} onChange={(e) => setNewGrid({ ...newGrid, investment_total: parseFloat(e.target.value) })} fullWidth size="small" sx={inputStyle} />
                                    </Grid>
                                </Grid>
                                <VuiBox p={2} bgcolor="rgba(0,117,255,0.1)" borderRadius={2} mt={2}>
                                    <VuiTypography variant="caption" color="info">
                                        Grid Spacing: ${((newGrid.upper_price - newGrid.lower_price) / newGrid.grid_count).toFixed(2)} per level
                                    </VuiTypography>
                                </VuiBox>
                                <VuiButton fullWidth variant="contained" color="info" sx={{ mt: 2 }} onClick={createGridBot} startIcon={<IoAdd />}>
                                    Create Grid Bot
                                </VuiButton>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={7}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Active Grid Bots ({gridBots.length})</VuiTypography>
                                {gridBots.length === 0 ? (
                                    <VuiTypography variant="button" color="text">No Grid bots yet. Create one to profit from sideways markets!</VuiTypography>
                                ) : (
                                    gridBots.map((bot, idx) => (
                                        <VuiBox key={idx} p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                                <VuiBox>
                                                    <VuiTypography variant="button" color="white" fontWeight="bold">{bot.name}</VuiTypography>
                                                    <Chip label={bot.status} size="small" sx={{ ml: 1, bgcolor: bot.status === 'active' ? 'rgba(1,181,116,0.2)' : 'rgba(255,215,0,0.2)', color: bot.status === 'active' ? '#01B574' : '#FFD700' }} />
                                                </VuiBox>
                                                <VuiTypography variant="h6" color="success">+${bot.profit_realized}</VuiTypography>
                                            </VuiBox>
                                            <Grid container spacing={1}>
                                                <Grid item xs={3}>
                                                    <VuiTypography variant="caption" color="text">Range</VuiTypography>
                                                    <VuiTypography variant="caption" color="white">${bot.lower_price} - ${bot.upper_price}</VuiTypography>
                                                </Grid>
                                                <Grid item xs={3}>
                                                    <VuiTypography variant="caption" color="text">Grids</VuiTypography>
                                                    <VuiTypography variant="button" color="white">{bot.grid_count}</VuiTypography>
                                                </Grid>
                                                <Grid item xs={3}>
                                                    <VuiTypography variant="caption" color="text">Investment</VuiTypography>
                                                    <VuiTypography variant="button" color="info">${bot.investment_total}</VuiTypography>
                                                </Grid>
                                                <Grid item xs={3}>
                                                    <VuiTypography variant="caption" color="text">Trades</VuiTypography>
                                                    <VuiTypography variant="button" color="white">{bot.trades_count}</VuiTypography>
                                                </Grid>
                                            </Grid>
                                        </VuiBox>
                                    ))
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

export default TradingBots;
