import React, { useState, useEffect } from 'react';
import { Card, Grid, Stack, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Chip } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiButton from 'components/VuiButton';
import VuiInput from 'components/VuiInput';
import DashboardLayout from 'examples/LayoutContainers/DashboardLayout';
import DashboardNavbar from 'examples/Navbars/DashboardNavbar';
import Footer from 'examples/Footer';
import {
    IoKey, IoAdd, IoTrash, IoCheckmarkCircle, IoCloseCircle,
    IoEye, IoEyeOff, IoRefresh, IoLink
} from 'react-icons/io5';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

// Predefined exchanges
const EXCHANGES = [
    { id: 'binance', name: 'Binance', logo: '🟡', type: 'crypto' },
    { id: 'kucoin', name: 'KuCoin', logo: '🟢', type: 'crypto' },
    { id: 'bybit', name: 'Bybit', logo: '🟠', type: 'crypto' },
    { id: 'okx', name: 'OKX', logo: '⚫', type: 'crypto' },
    { id: 'coinbase', name: 'Coinbase Pro', logo: '🔵', type: 'crypto' },
    { id: 'kraken', name: 'Kraken', logo: '🟣', type: 'crypto' },
    { id: 'mt5', name: 'MetaTrader 5', logo: '📊', type: 'forex' },
    { id: 'alpaca', name: 'Alpaca', logo: '🦙', type: 'stocks' },
];

function ApiManagement() {
    const [apiKeys, setApiKeys] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedExchange, setSelectedExchange] = useState(null);
    const [showSecrets, setShowSecrets] = useState({});
    const [newKey, setNewKey] = useState({ api_key: '', api_secret: '', passphrase: '', label: '' });
    const [customExchange, setCustomExchange] = useState({ name: '', base_url: '' });
    const [isCustom, setIsCustom] = useState(false);

    useEffect(() => {
        fetchApiKeys();
    }, []);

    const fetchApiKeys = async () => {
        try {
            const res = await fetch(`${API_BASE}/api/settings/api-keys`);
            if (res.ok) {
                const data = await res.json();
                setApiKeys(data.keys || []);
            }
        } catch (error) {
            console.warn("Failed to fetch API keys:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddKey = async () => {
        try {
            const payload = {
                exchange: isCustom ? customExchange.name : selectedExchange.id,
                exchange_name: isCustom ? customExchange.name : selectedExchange.name,
                api_key: newKey.api_key,
                api_secret: newKey.api_secret,
                passphrase: newKey.passphrase || null,
                label: newKey.label || 'Default',
                is_custom: isCustom,
                base_url: isCustom ? customExchange.base_url : null,
            };

            const res = await fetch(`${API_BASE}/api/settings/api-keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                const data = await res.json();
                setApiKeys([...apiKeys, data.key]);
                setDialogOpen(false);
                resetForm();
            }
        } catch (error) {
            console.error("Failed to add API key:", error);
        }
    };

    const handleDeleteKey = async (keyId) => {
        try {
            const res = await fetch(`${API_BASE}/api/settings/api-keys/${keyId}`, { method: 'DELETE' });
            if (res.ok) {
                setApiKeys(apiKeys.filter(k => k.id !== keyId));
            }
        } catch (error) {
            console.error("Failed to delete API key:", error);
        }
    };

    const handleTestConnection = async (keyId) => {
        try {
            const res = await fetch(`${API_BASE}/api/settings/api-keys/${keyId}/test`);
            if (res.ok) {
                const data = await res.json();
                // Update key status in state
                setApiKeys(apiKeys.map(k => k.id === keyId ? { ...k, status: data.success ? 'connected' : 'error', balance: data.balance } : k));
            }
        } catch (error) {
            console.error("Failed to test connection:", error);
        }
    };

    const resetForm = () => {
        setNewKey({ api_key: '', api_secret: '', passphrase: '', label: '' });
        setCustomExchange({ name: '', base_url: '' });
        setSelectedExchange(null);
        setIsCustom(false);
    };

    const toggleShowSecret = (keyId) => {
        setShowSecrets({ ...showSecrets, [keyId]: !showSecrets[keyId] });
    };

    const maskSecret = (secret) => {
        if (!secret) return '••••••••';
        return secret.substring(0, 4) + '••••••••' + secret.substring(secret.length - 4);
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox mb={3} display="flex" justifyContent="space-between" alignItems="center">
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold">
                            API Management
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">
                            Manage your exchange and broker API connections
                        </VuiTypography>
                    </VuiBox>
                    <VuiButton
                        variant="contained"
                        color="info"
                        onClick={() => setDialogOpen(true)}
                        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                    >
                        <IoAdd size="18px" /> Add API Key
                    </VuiButton>
                </VuiBox>

                {/* Connected APIs */}
                <Grid container spacing={3}>
                    {apiKeys.length > 0 ? apiKeys.map((key, i) => (
                        <Grid item xs={12} md={6} lg={4} key={i}>
                            <Card>
                                <VuiBox p={2}>
                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <VuiTypography variant="h5">
                                                {EXCHANGES.find(e => e.id === key.exchange)?.logo || '🔗'}
                                            </VuiTypography>
                                            <VuiBox>
                                                <VuiTypography variant="button" color="white" fontWeight="bold">
                                                    {key.exchange_name || key.exchange}
                                                </VuiTypography>
                                                {key.label && (
                                                    <VuiTypography variant="caption" color="text" display="block">
                                                        {key.label}
                                                    </VuiTypography>
                                                )}
                                            </VuiBox>
                                        </VuiBox>
                                        <VuiBox sx={{
                                            width: 12, height: 12, borderRadius: '50%',
                                            bgcolor: key.status === 'connected' ? '#4ECDC4' : key.status === 'error' ? '#FF6B6B' : '#FFD700',
                                            boxShadow: key.status === 'connected' ? '0 0 10px #4ECDC4' : 'none'
                                        }} />
                                    </VuiBox>

                                    <VuiBox mb={2}>
                                        <VuiTypography variant="caption" color="text">API Key</VuiTypography>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <VuiTypography variant="button" color="white" sx={{ fontFamily: 'monospace' }}>
                                                {showSecrets[key.id] ? key.api_key : maskSecret(key.api_key)}
                                            </VuiTypography>
                                            <IconButton size="small" onClick={() => toggleShowSecret(key.id)}>
                                                {showSecrets[key.id] ? <IoEyeOff size="14px" color="white" /> : <IoEye size="14px" color="white" />}
                                            </IconButton>
                                        </VuiBox>
                                    </VuiBox>

                                    {key.balance !== undefined && (
                                        <VuiBox mb={2} p={1} sx={{ background: 'rgba(78,205,196,0.1)', borderRadius: '8px' }}>
                                            <VuiTypography variant="caption" color="text">Balance</VuiTypography>
                                            <VuiTypography variant="h6" color="success" fontWeight="bold">
                                                ${key.balance?.toLocaleString()}
                                            </VuiTypography>
                                        </VuiBox>
                                    )}

                                    <Stack direction="row" spacing={1}>
                                        <VuiButton
                                            variant="outlined"
                                            color="info"
                                            size="small"
                                            fullWidth
                                            onClick={() => handleTestConnection(key.id)}
                                        >
                                            <IoRefresh size="14px" /> Test
                                        </VuiButton>
                                        <VuiButton
                                            variant="outlined"
                                            color="error"
                                            size="small"
                                            fullWidth
                                            onClick={() => handleDeleteKey(key.id)}
                                        >
                                            <IoTrash size="14px" /> Remove
                                        </VuiButton>
                                    </Stack>
                                </VuiBox>
                            </Card>
                        </Grid>
                    )) : (
                        <Grid item xs={12}>
                            <Card>
                                <VuiBox p={4} textAlign="center">
                                    <IoKey size="48px" color="#0075FF" />
                                    <VuiTypography variant="h6" color="white" mt={2}>
                                        No API Keys Configured
                                    </VuiTypography>
                                    <VuiTypography variant="button" color="text" mb={2}>
                                        Add your first exchange API key to start trading
                                    </VuiTypography>
                                    <VuiButton variant="contained" color="info" onClick={() => setDialogOpen(true)}>
                                        Add API Key
                                    </VuiButton>
                                </VuiBox>
                            </Card>
                        </Grid>
                    )}
                </Grid>

                {/* Supported Exchanges Section */}
                <VuiBox mt={4}>
                    <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
                        Supported Exchanges & Brokers
                    </VuiTypography>
                    <Grid container spacing={2}>
                        {EXCHANGES.map((ex, i) => (
                            <Grid item xs={6} md={3} lg={1.5} key={i}>
                                <VuiBox
                                    p={2}
                                    textAlign="center"
                                    sx={{
                                        background: 'rgba(255,255,255,0.03)',
                                        borderRadius: '12px',
                                        border: apiKeys.some(k => k.exchange === ex.id) ? '1px solid #4ECDC4' : '1px solid transparent',
                                        cursor: 'pointer',
                                        '&:hover': { background: 'rgba(255,255,255,0.06)' }
                                    }}
                                    onClick={() => { setSelectedExchange(ex); setIsCustom(false); setDialogOpen(true); }}
                                >
                                    <VuiTypography variant="h4">{ex.logo}</VuiTypography>
                                    <VuiTypography variant="caption" color="text">{ex.name}</VuiTypography>
                                    {apiKeys.some(k => k.exchange === ex.id) && (
                                        <IoCheckmarkCircle size="14px" color="#4ECDC4" style={{ marginLeft: 4 }} />
                                    )}
                                </VuiBox>
                            </Grid>
                        ))}
                        {/* Custom Exchange */}
                        <Grid item xs={6} md={3} lg={1.5}>
                            <VuiBox
                                p={2}
                                textAlign="center"
                                sx={{
                                    background: 'rgba(255,255,255,0.03)',
                                    borderRadius: '12px',
                                    border: '1px dashed rgba(255,255,255,0.2)',
                                    cursor: 'pointer',
                                    '&:hover': { background: 'rgba(255,255,255,0.06)' }
                                }}
                                onClick={() => { setIsCustom(true); setSelectedExchange(null); setDialogOpen(true); }}
                            >
                                <VuiTypography variant="h4">➕</VuiTypography>
                                <VuiTypography variant="caption" color="text">Custom</VuiTypography>
                            </VuiBox>
                        </Grid>
                    </Grid>
                </VuiBox>
            </VuiBox>

            {/* Add API Key Dialog */}
            <Dialog
                open={dialogOpen}
                onClose={() => { setDialogOpen(false); resetForm(); }}
                maxWidth="sm"
                fullWidth
                PaperProps={{ sx: { background: '#1a1f37', borderRadius: '16px' } }}
            >
                <DialogTitle>
                    <VuiTypography variant="lg" color="white" fontWeight="bold">
                        {isCustom ? 'Add Custom Exchange' : `Connect ${selectedExchange?.name || 'Exchange'}`}
                    </VuiTypography>
                </DialogTitle>
                <DialogContent>
                    <VuiBox py={2}>
                        {isCustom && (
                            <>
                                <VuiBox mb={2}>
                                    <VuiTypography variant="button" color="text" mb={1}>Exchange Name</VuiTypography>
                                    <VuiInput
                                        placeholder="My Custom Exchange"
                                        value={customExchange.name}
                                        onChange={(e) => setCustomExchange({ ...customExchange, name: e.target.value })}
                                    />
                                </VuiBox>
                                <VuiBox mb={2}>
                                    <VuiTypography variant="button" color="text" mb={1}>Base URL</VuiTypography>
                                    <VuiInput
                                        placeholder="https://api.exchange.com"
                                        value={customExchange.base_url}
                                        onChange={(e) => setCustomExchange({ ...customExchange, base_url: e.target.value })}
                                    />
                                </VuiBox>
                            </>
                        )}
                        <VuiBox mb={2}>
                            <VuiTypography variant="button" color="text" mb={1}>Label (Optional)</VuiTypography>
                            <VuiInput
                                placeholder="Main Account"
                                value={newKey.label}
                                onChange={(e) => setNewKey({ ...newKey, label: e.target.value })}
                            />
                        </VuiBox>
                        <VuiBox mb={2}>
                            <VuiTypography variant="button" color="text" mb={1}>API Key</VuiTypography>
                            <VuiInput
                                placeholder="Enter your API key"
                                value={newKey.api_key}
                                onChange={(e) => setNewKey({ ...newKey, api_key: e.target.value })}
                            />
                        </VuiBox>
                        <VuiBox mb={2}>
                            <VuiTypography variant="button" color="text" mb={1}>API Secret</VuiTypography>
                            <VuiInput
                                type="password"
                                placeholder="Enter your API secret"
                                value={newKey.api_secret}
                                onChange={(e) => setNewKey({ ...newKey, api_secret: e.target.value })}
                            />
                        </VuiBox>
                        {(selectedExchange?.id === 'kucoin' || selectedExchange?.id === 'okx') && (
                            <VuiBox mb={2}>
                                <VuiTypography variant="button" color="text" mb={1}>Passphrase</VuiTypography>
                                <VuiInput
                                    type="password"
                                    placeholder="Enter passphrase (required)"
                                    value={newKey.passphrase}
                                    onChange={(e) => setNewKey({ ...newKey, passphrase: e.target.value })}
                                />
                            </VuiBox>
                        )}
                        <VuiBox p={1.5} sx={{ background: 'rgba(255,193,7,0.1)', borderRadius: '8px', border: '1px solid rgba(255,193,7,0.3)' }}>
                            <VuiTypography variant="caption" color="warning">
                                ⚠️ Your API keys are stored securely. Never share your API secret with anyone.
                                Enable only "Read" and "Trade" permissions, disable "Withdraw".
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <VuiButton variant="outlined" color="error" onClick={() => { setDialogOpen(false); resetForm(); }}>
                        Cancel
                    </VuiButton>
                    <VuiButton variant="contained" color="success" onClick={handleAddKey}>
                        Connect Exchange
                    </VuiButton>
                </DialogActions>
            </Dialog>

            <Footer />
        </DashboardLayout>
    );
}

export default ApiManagement;
