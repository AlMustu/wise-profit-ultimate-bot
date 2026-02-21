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
import Switch from "@mui/material/Switch";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import { IoNotifications, IoChatbubble, IoChatbubbles, IoMail, IoSend, IoRefresh, IoCheckmarkCircle, IoCloseCircle, IoTime } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function AlertCenter() {
    const [activeTab, setActiveTab] = useState(0);
    const [config, setConfig] = useState(null);
    const [history, setHistory] = useState([]);
    const [webhookConfig, setWebhookConfig] = useState(null);
    const [webhookHistory, setWebhookHistory] = useState([]);

    // Form states
    const [telegramToken, setTelegramToken] = useState("");
    const [telegramChatId, setTelegramChatId] = useState("");
    const [discordWebhook, setDiscordWebhook] = useState("");
    const [testMessage, setTestMessage] = useState("");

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

    const fetchData = async () => {
        try {
            const [alertRes, histRes, webhookRes, webhookHistRes] = await Promise.all([
                fetch(`${API_BASE}/api/advanced/alerts/config`),
                fetch(`${API_BASE}/api/advanced/alerts/history`),
                fetch(`${API_BASE}/api/advanced/webhooks/config`),
                fetch(`${API_BASE}/api/advanced/webhooks/history`)
            ]);

            if (alertRes.ok) setConfig((await alertRes.json()).config);
            if (histRes.ok) setHistory((await histRes.json()).alerts || []);
            if (webhookRes.ok) setWebhookConfig((await webhookRes.json()).config);
            if (webhookHistRes.ok) setWebhookHistory((await webhookHistRes.json()).webhooks || []);
        } catch (e) {
            console.error("Failed to fetch:", e);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const updateAlertConfig = async (key, value) => {
        await fetch(`${API_BASE}/api/advanced/alerts/config?${key}=${value}`, { method: 'PUT' });
        fetchData();
    };

    const saveChannelConfig = async (channel) => {
        const params = new URLSearchParams();
        if (channel === 'telegram') {
            if (telegramToken) params.append('telegram_bot_token', telegramToken);
            if (telegramChatId) params.append('telegram_chat_id', telegramChatId);
        } else if (channel === 'discord') {
            if (discordWebhook) params.append('discord_webhook_url', discordWebhook);
        }
        await fetch(`${API_BASE}/api/advanced/alerts/config?${params}`, { method: 'PUT' });
        alert(`${channel} configuration saved!`);
        fetchData();
    };

    const sendTestAlert = async () => {
        const res = await fetch(`${API_BASE}/api/advanced/alerts/send?message=${encodeURIComponent(testMessage || "Test alert from Wise Profit")}&alert_type=info`, { method: 'POST' });
        if (res.ok) {
            alert("Test alert sent!");
            setTestMessage("");
            fetchData();
        }
    };

    const toggleWebhook = async () => {
        await fetch(`${API_BASE}/api/advanced/webhooks/config?enabled=${!webhookConfig?.enabled}`, { method: 'PUT' });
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
                            <IoNotifications size={28} color="#FFD700" />
                            Alert Center
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">Telegram, Discord notifications & TradingView webhooks</VuiTypography>
                    </VuiBox>
                    <IconButton onClick={fetchData} sx={{ color: '#0075FF' }}><IoRefresh size={20} /></IconButton>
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
                    <Tab label="Alert Channels" icon={<IoNotifications size={16} />} iconPosition="start" />
                    <Tab label="TradingView Webhooks" icon={<IoSend size={16} />} iconPosition="start" />
                    <Tab label="Alert History" icon={<IoTime size={16} />} iconPosition="start" />
                </Tabs>

                {/* Alert Channels Tab */}
                {activeTab === 0 && (
                    <Grid container spacing={3}>
                        {/* Telegram */}
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                    <VuiTypography variant="h6" color="white" display="flex" alignItems="center" gap={1}>
                                        <IoChatbubble size={20} color="#0088cc" /> Telegram
                                    </VuiTypography>
                                    <Switch
                                        checked={config?.telegram_enabled || false}
                                        onChange={(e) => updateAlertConfig('telegram_enabled', e.target.checked)}
                                    />
                                </VuiBox>
                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Bot Token</VuiTypography>
                                    <TextField
                                        value={telegramToken}
                                        onChange={(e) => setTelegramToken(e.target.value)}
                                        placeholder="123456:ABC-DEF..."
                                        fullWidth size="small" sx={inputStyle}
                                    />
                                </VuiBox>
                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Chat ID</VuiTypography>
                                    <TextField
                                        value={telegramChatId}
                                        onChange={(e) => setTelegramChatId(e.target.value)}
                                        placeholder="-100123456789"
                                        fullWidth size="small" sx={inputStyle}
                                    />
                                </VuiBox>
                                <VuiButton fullWidth variant="outlined" color="info" onClick={() => saveChannelConfig('telegram')}>
                                    Save Telegram Config
                                </VuiButton>
                            </Card>
                        </Grid>

                        {/* Discord */}
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                    <VuiTypography variant="h6" color="white" display="flex" alignItems="center" gap={1}>
                                        <IoChatbubbles size={20} color="#5865F2" /> Discord
                                    </VuiTypography>
                                    <Switch
                                        checked={config?.discord_enabled || false}
                                        onChange={(e) => updateAlertConfig('discord_enabled', e.target.checked)}
                                    />
                                </VuiBox>
                                <VuiBox mb={2}>
                                    <VuiTypography variant="caption" color="text">Webhook URL</VuiTypography>
                                    <TextField
                                        value={discordWebhook}
                                        onChange={(e) => setDiscordWebhook(e.target.value)}
                                        placeholder="https://discord.com/api/webhooks/..."
                                        fullWidth size="small" sx={inputStyle}
                                    />
                                </VuiBox>
                                <VuiButton fullWidth variant="outlined" color="info" onClick={() => saveChannelConfig('discord')}>
                                    Save Discord Config
                                </VuiButton>
                            </Card>
                        </Grid>

                        {/* Alert Triggers */}
                        <Grid item xs={12}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Alert Triggers</VuiTypography>
                                <Grid container spacing={2}>
                                    {[
                                        { key: 'alert_on_signal', label: 'New Trading Signal', icon: '📊' },
                                        { key: 'alert_on_trade', label: 'Trade Executed', icon: '💰' },
                                        { key: 'alert_on_tp_sl', label: 'TP/SL Hit', icon: '🎯' },
                                        { key: 'alert_on_circuit_breaker', label: 'Circuit Breaker Triggered', icon: '🚨' }
                                    ].map(({ key, label, icon }) => (
                                        <Grid item xs={6} md={3} key={key}>
                                            <VuiBox p={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2} display="flex" justifyContent="space-between" alignItems="center">
                                                <VuiTypography variant="button" color="text">{icon} {label}</VuiTypography>
                                                <Switch checked={config?.[key] || false} onChange={(e) => updateAlertConfig(key, e.target.checked)} />
                                            </VuiBox>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Card>
                        </Grid>

                        {/* Test Alert */}
                        <Grid item xs={12}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Send Test Alert</VuiTypography>
                                <VuiBox display="flex" gap={2}>
                                    <TextField
                                        value={testMessage}
                                        onChange={(e) => setTestMessage(e.target.value)}
                                        placeholder="Enter test message..."
                                        fullWidth size="small" sx={inputStyle}
                                    />
                                    <VuiButton variant="contained" color="success" onClick={sendTestAlert} startIcon={<IoSend />}>
                                        Send
                                    </VuiButton>
                                </VuiBox>
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Webhooks Tab */}
                {activeTab === 1 && (
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                    <VuiTypography variant="h6" color="white" fontWeight="bold">TradingView Webhook</VuiTypography>
                                    <Switch checked={webhookConfig?.enabled || false} onChange={toggleWebhook} />
                                </VuiBox>

                                <VuiBox p={2} bgcolor="rgba(0,117,255,0.1)" borderRadius={2} mb={2}>
                                    <VuiTypography variant="caption" color="info">Webhook URL:</VuiTypography>
                                    <VuiTypography variant="button" color="white" sx={{ wordBreak: 'break-all' }}>
                                        {API_BASE}/api/advanced/webhooks/receive
                                    </VuiTypography>
                                </VuiBox>

                                <VuiTypography variant="caption" color="text" display="block" mb={2}>
                                    In TradingView, paste this URL in your alert webhook field. The payload should be JSON with action, symbol, price.
                                </VuiTypography>

                                <VuiBox p={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                    <VuiTypography variant="caption" color="text">Example Payload:</VuiTypography>
                                    <pre style={{ color: '#01B574', fontSize: '12px', margin: '8px 0' }}>
                                        {`{
  "action": "buy",
  "symbol": "BTCUSDT",
  "price": {{close}},
  "source": "tradingview"
}`}
                                    </pre>
                                </VuiBox>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Card sx={cardStyle}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Recent Webhooks ({webhookHistory.length})</VuiTypography>
                                {webhookHistory.length === 0 ? (
                                    <VuiTypography variant="button" color="text">No webhooks received yet</VuiTypography>
                                ) : (
                                    webhookHistory.slice(-5).reverse().map((wh, idx) => (
                                        <VuiBox key={idx} p={2} mb={1} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                                <VuiBox display="flex" gap={1} alignItems="center">
                                                    <Chip label={wh.action?.toUpperCase()} size="small" sx={{ bgcolor: wh.action === 'buy' ? 'rgba(1,181,116,0.2)' : 'rgba(255,107,107,0.2)', color: wh.action === 'buy' ? '#01B574' : '#FF6B6B' }} />
                                                    <VuiTypography variant="button" color="white">{wh.symbol}</VuiTypography>
                                                </VuiBox>
                                                {wh.executed ? <IoCheckmarkCircle color="#01B574" /> : <IoCloseCircle color="#888" />}
                                            </VuiBox>
                                            <VuiTypography variant="caption" color="text">{new Date(wh.received_at).toLocaleString()}</VuiTypography>
                                        </VuiBox>
                                    ))
                                )}
                            </Card>
                        </Grid>
                    </Grid>
                )}

                {/* Alert History Tab */}
                {activeTab === 2 && (
                    <Card sx={cardStyle}>
                        <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Alert History ({history.length})</VuiTypography>
                        {history.length === 0 ? (
                            <VuiTypography variant="button" color="text">No alerts sent yet</VuiTypography>
                        ) : (
                            history.slice(-20).reverse().map((alert, idx) => (
                                <VuiBox key={idx} p={2} mb={1} bgcolor="rgba(255,255,255,0.03)" borderRadius={2} display="flex" justifyContent="space-between" alignItems="center">
                                    <VuiBox display="flex" gap={2} alignItems="center">
                                        <Chip
                                            label={alert.type}
                                            size="small"
                                            sx={{
                                                bgcolor: alert.type === 'success' ? 'rgba(1,181,116,0.2)' :
                                                    alert.type === 'error' ? 'rgba(255,107,107,0.2)' :
                                                        alert.type === 'warning' ? 'rgba(255,215,0,0.2)' : 'rgba(0,117,255,0.2)',
                                                color: alert.type === 'success' ? '#01B574' :
                                                    alert.type === 'error' ? '#FF6B6B' :
                                                        alert.type === 'warning' ? '#FFD700' : '#0075FF'
                                            }}
                                        />
                                        <VuiTypography variant="button" color="white">{alert.message}</VuiTypography>
                                    </VuiBox>
                                    <VuiTypography variant="caption" color="text">{new Date(alert.sent_at).toLocaleString()}</VuiTypography>
                                </VuiBox>
                            ))
                        )}
                    </Card>
                )}
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default AlertCenter;
