import React, { useState, useEffect } from 'react';
import {
    Card,
    Grid,
    Select,
    MenuItem,
    FormControl,
    Switch,
    FormControlLabel,
    Alert,
    CircularProgress
} from '@mui/material';
import DashboardLayout from 'examples/LayoutContainers/DashboardLayout';
import DashboardNavbar from 'examples/Navbars/DashboardNavbar';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiInput from 'components/VuiInput';
import VuiButton from 'components/VuiButton';
import colors from 'assets/theme/base/colors';

const CFDConfig = () => {
    const [config, setConfig] = useState({
        broker: 'MT5',
        login: '',
        password: '',
        server: '',
        path: '',
        leverage: 100,
        enabled: false,
    });

    const [status, setStatus] = useState({ connected: false, loading: false, msg: '', error: false });
    const [accountInfo, setAccountInfo] = useState(null);

    // Check status on load
    useEffect(() => {
        checkStatus();
    }, []);

    const checkStatus = async () => {
        try {
            const res = await fetch('http://localhost:8000/api/cfd/status');
            const data = await res.json();
            if (data.connected) {
                setStatus({ connected: true, loading: false, msg: 'Connected', error: false });
                setAccountInfo(data.account_info);
            }
        } catch (error) {
            console.error(error);
        }
    };

    const handleSave = async () => {
        setStatus({ ...status, loading: true, msg: 'Connecting to MT5...' });

        try {
            const res = await fetch('http://localhost:8000/api/cfd/connect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    broker: config.broker,
                    login: parseInt(config.login),
                    password: config.password,
                    server: config.server,
                    path: config.path || null,
                    leverage: parseInt(config.leverage),
                    enabled: config.enabled
                })
            });

            const data = await res.json();

            if (data.status === 'success') {
                setStatus({ connected: true, loading: false, msg: 'Connected successfully!', error: false });
                checkStatus();
            } else {
                setStatus({ connected: false, loading: false, msg: data.message, error: true });
            }
        } catch (err) {
            setStatus({ connected: false, loading: false, msg: 'API Error: ' + err.message, error: true });
        }
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                <Grid container spacing={3}>
                    <Grid item xs={12}>
                        <Card sx={{ background: colors.gradients.cardDark, p: 3 }}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                                <VuiTypography variant="h3" color="white">
                                    CFD Broker Configuration
                                </VuiTypography>
                                <VuiBox>
                                    {status.loading && <CircularProgress size={20} color="white" />}
                                    <VuiTypography variant="button" color={status.connected ? "success" : status.error ? "error" : "text"} ml={2} fontWeight="bold">
                                        {status.connected ? "● CONNECTED" : "○ DISCONNECTED"}
                                    </VuiTypography>
                                </VuiBox>
                            </VuiBox>

                            {status.msg && (
                                <Alert severity={status.error ? "error" : "success"} sx={{ mb: 3 }}>
                                    {status.msg}
                                </Alert>
                            )}

                            {accountInfo && (
                                <Grid container spacing={2} mb={3}>
                                    <Grid item xs={3}>
                                        <VuiBox p={2} sx={{ border: '1px solid white', borderRadius: 2 }}>
                                            <VuiTypography variant="caption" color="text">Balance</VuiTypography>
                                            <VuiTypography variant="h6" color="white">${accountInfo.balance}</VuiTypography>
                                        </VuiBox>
                                    </Grid>
                                    <Grid item xs={3}>
                                        <VuiBox p={2} sx={{ border: '1px solid white', borderRadius: 2 }}>
                                            <VuiTypography variant="caption" color="text">Equity</VuiTypography>
                                            <VuiTypography variant="h6" color="white">${accountInfo.equity}</VuiTypography>
                                        </VuiBox>
                                    </Grid>
                                </Grid>
                            )}

                            <Grid container spacing={3}>
                                {/* Broker Selection */}
                                <Grid item xs={12} md={6}>
                                    <FormControl fullWidth>
                                        <VuiTypography variant="body2" color="white" mb={1}>
                                            Broker Type
                                        </VuiTypography>
                                        <Select
                                            value={config.broker}
                                            onChange={(e) => setConfig({ ...config, broker: e.target.value })}
                                            sx={{
                                                background: colors.inputColors.backgroundColor,
                                                color: 'white',
                                                '.MuiOutlinedInput-notchedOutline': { borderColor: colors.borderCol.main },
                                                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: colors.info.main },
                                            }}
                                        >
                                            <MenuItem value="MT5">MetaTrader 5 (MT5)</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>

                                {/* Login */}
                                <Grid item xs={12} md={6}>
                                    <VuiTypography variant="body2" color="white" mb={1}>
                                        Login ID (Account #)
                                    </VuiTypography>
                                    <VuiInput
                                        value={config.login}
                                        onChange={(e) => setConfig({ ...config, login: e.target.value })}
                                        placeholder="12345678"
                                        sx={{ width: '100%' }}
                                    />
                                </Grid>

                                {/* Password */}
                                <Grid item xs={12} md={6}>
                                    <VuiTypography variant="body2" color="white" mb={1}>
                                        Password
                                    </VuiTypography>
                                    <VuiInput
                                        type="password"
                                        value={config.password}
                                        onChange={(e) => setConfig({ ...config, password: e.target.value })}
                                        placeholder="******"
                                        sx={{ width: '100%' }}
                                    />
                                </Grid>

                                {/* Server */}
                                <Grid item xs={12} md={6}>
                                    <VuiTypography variant="body2" color="white" mb={1}>
                                        Server Name
                                    </VuiTypography>
                                    <VuiInput
                                        value={config.server}
                                        onChange={(e) => setConfig({ ...config, server: e.target.value })}
                                        placeholder="MetaQuotes-Demo"
                                        sx={{ width: '100%' }}
                                    />
                                </Grid>

                                {/* Path (Optional) */}
                                <Grid item xs={12}>
                                    <VuiTypography variant="body2" color="white" mb={1}>
                                        MT5 Terminal Path (Optional, if not auto-detected)
                                    </VuiTypography>
                                    <VuiInput
                                        value={config.path}
                                        onChange={(e) => setConfig({ ...config, path: e.target.value })}
                                        placeholder="C:\Program Files\MetaTrader 5\terminal64.exe"
                                        sx={{ width: '100%' }}
                                    />
                                </Grid>

                                {/* Enable/Disable */}
                                <Grid item xs={12}>
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={config.enabled}
                                                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                                                sx={{
                                                    '& .MuiSwitch-switchBase.Mui-checked': {
                                                        color: colors.success.main,
                                                    },
                                                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                                                        backgroundColor: colors.success.main,
                                                    },
                                                }}
                                            />
                                        }
                                        label={
                                            <VuiTypography variant="body2" color="white">
                                                Enable CFD Auto-Trading
                                            </VuiTypography>
                                        }
                                    />
                                </Grid>

                                {/* Save Button */}
                                <Grid item xs={12}>
                                    <VuiButton color="info" onClick={handleSave} disabled={status.loading}>
                                        {status.loading ? "Connecting..." : "Connect & Save"}
                                    </VuiButton>
                                </Grid>
                            </Grid>
                        </Card>
                    </Grid>
                </Grid>
            </VuiBox>
        </DashboardLayout>
    );
};

export default CFDConfig;
