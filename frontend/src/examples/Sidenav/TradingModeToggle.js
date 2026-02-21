import React, { useState, useEffect } from 'react';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import { Switch } from '@mui/material';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function TradingModeToggle() {
    const [mode, setMode] = useState('demo');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchMode();
    }, []);

    const fetchMode = async () => {
        try {
            const res = await fetch(`${API_BASE}/api/settings/trading-mode`);
            if (res.ok) {
                const data = await res.json();
                setMode(data.mode);
            }
        } catch (error) {
            console.warn("Failed to fetch trading mode:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = async () => {
        const newMode = mode === 'demo' ? 'real' : 'demo';
        try {
            const res = await fetch(`${API_BASE}/api/settings/trading-mode`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: newMode }),
            });
            if (res.ok) {
                setMode(newMode);
            }
        } catch (error) {
            console.error("Failed to set trading mode:", error);
        }
    };

    return (
        <VuiBox
            p={2}
            sx={{
                background: mode === 'real'
                    ? 'linear-gradient(135deg, rgba(255,107,107,0.2) 0%, rgba(255,107,107,0.1) 100%)'
                    : 'linear-gradient(135deg, rgba(78,205,196,0.2) 0%, rgba(78,205,196,0.1) 100%)',
                borderRadius: '12px',
                border: `1px solid ${mode === 'real' ? 'rgba(255,107,107,0.3)' : 'rgba(78,205,196,0.3)'}`,
            }}
        >
            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                <VuiBox>
                    <VuiTypography variant="caption" color="text">Trading Mode</VuiTypography>
                    <VuiTypography
                        variant="button"
                        color={mode === 'real' ? 'error' : 'success'}
                        fontWeight="bold"
                        sx={{ textTransform: 'uppercase', letterSpacing: 1 }}
                    >
                        {mode === 'real' ? '🔴 REAL' : '🟢 DEMO'}
                    </VuiTypography>
                </VuiBox>
                <Switch
                    checked={mode === 'real'}
                    onChange={handleToggle}
                    disabled={loading}
                    sx={{
                        '& .MuiSwitch-switchBase.Mui-checked': {
                            color: '#FF6B6B',
                        },
                        '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                            backgroundColor: '#FF6B6B',
                        },
                        '& .MuiSwitch-track': {
                            backgroundColor: '#4ECDC4',
                        },
                    }}
                />
            </VuiBox>
            {mode === 'real' && (
                <VuiTypography variant="caption" color="error" sx={{ mt: 1, display: 'block', fontSize: '10px' }}>
                    ⚠️ Real money at risk
                </VuiTypography>
            )}
        </VuiBox>
    );
}

export default TradingModeToggle;
