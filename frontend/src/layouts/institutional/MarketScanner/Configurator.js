import React, { useState, useEffect } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Slider,
    Grid,
    Switch,
    FormControlLabel,
    Tabs,
    Tab,
    Box
} from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import { API_CONFIG } from "config/api";

// Simple API helper using centralized config
const API_URL = `${API_CONFIG.BASE_URL}/api/settings`;

// Backtested Optimal Settings (Institutional Grade)
const OPTIMAL_CONFIG = {
    strategy: {
        confluence_threshold: 65,
        assets: ["BTC/USDT", "ETH/USDT", "SOL/USDT", "XAUUSD", "EURUSD", "AAPL", "TSLA", "NVDA"],
        weights: {
            WEIGHT_EMA: 2.0,
            WEIGHT_RSI_LEVEL: 1.5,
            WEIGHT_SMC_OB: 3.0,
            WEIGHT_SMC_FVG: 2.5,
            WEIGHT_SMC_BOS: 2.0,
            WEIGHT_VOL_POC: 2.0,
            WEIGHT_LINREG: 1.0,
            WEIGHT_ASTRO: 0.3,
            WEIGHT_HARMONIC: 1.5,
            WEIGHT_HIDDEN_DIV: 2.5,
            WEIGHT_PATTERN_CDL: 1.5,
            WEIGHT_PATTERN_CHART: 2.0,
            WEIGHT_SNR: 2.5,
            WEIGHT_LIQUIDITY_SWEEP: 3.5,
            WEIGHT_SENTIMENT: 2.5
        }
    },
    risk: {
        risk_per_trade: 1.0,
        max_daily_loss: 200.0,
        take_profit_pct: 0.03,
        stop_loss_pct: 0.015,
        trailing_stop: true
    }
};

function Configurator({ open, onClose }) {
    const [config, setConfig] = useState(null);
    const [tabValue, setTabValue] = useState(0);
    const [assetsRaw, setAssetsRaw] = useState("");

    useEffect(() => {
        if (open) {
            fetchSettings();
        }
    }, [open]);

    const fetchSettings = async () => {
        try {
            const res = await fetch(API_URL);
            const data = await res.json();
            setConfig(data);
            // Flatten assets array to string for editing
            if (data.strategy && data.strategy.assets) {
                setAssetsRaw(data.strategy.assets.join(", "));
            }
        } catch (e) {
            console.error("Failed to load settings", e);
        }
    };

    const handleSave = async () => {
        try {
            // Parse assets back to array
            const newAssets = assetsRaw.split(",").map(s => s.trim()).filter(s => s);

            const newConfig = {
                ...config,
                strategy: {
                    ...config.strategy,
                    assets: newAssets
                }
            };

            await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newConfig)
            });

            onClose();
            // Optional: Trigger reload or notify user
        } catch (e) {
            console.error("Failed to save settings", e);
        }
    };

    const handleWeightChange = (key, val) => {
        setConfig(prev => ({
            ...prev,
            strategy: {
                ...prev.strategy,
                weights: {
                    ...prev.strategy.weights,
                    [key]: val
                }
            }
        }));
    };

    const handleStrategyChange = (key, val) => {
        setConfig(prev => ({
            ...prev,
            strategy: {
                ...prev.strategy,
                [key]: val
            }
        }));
    };

    const handleResetToOptimal = () => {
        // Merge optimal settings with current config (preserving exchanges, system, etc.)
        setConfig(prev => ({
            ...prev,
            strategy: { ...prev.strategy, ...OPTIMAL_CONFIG.strategy },
            risk: { ...prev.risk, ...OPTIMAL_CONFIG.risk }
        }));
        setAssetsRaw(OPTIMAL_CONFIG.strategy.assets.join(", "));
    };

    if (!config) return null;

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{
            sx: {
                bgcolor: "#1a1f3c",
                color: "white",
                border: "1px solid #2d2e5f",
                boxShadow: "0 20px 27px 0 rgb(0 0 0 / 5%)"
            }
        }}>
            <DialogTitle sx={{ borderBottom: "1px solid #2d2e5f" }}>
                <VuiTypography variant="h5" color="white" fontWeight="bold">
                    System Configuration
                </VuiTypography>
            </DialogTitle>

            <DialogContent>
                <Box display="flex" p={0.5} mb={3} sx={{ bgcolor: "#0f1535", borderRadius: "10px", border: "1px solid #2d2e5f" }}>
                    <Button
                        fullWidth
                        onClick={() => setTabValue(0)}
                        sx={{
                            color: tabValue === 0 ? "white" : "text.secondary",
                            bgcolor: tabValue === 0 ? "#0075FF" : "transparent",
                            borderRadius: "8px",
                            "&:hover": { bgcolor: tabValue === 0 ? "#0075FF" : "rgba(255,255,255,0.05)" }
                        }}
                    >
                        Strategy
                    </Button>
                    <Button
                        fullWidth
                        onClick={() => setTabValue(1)}
                        sx={{
                            color: tabValue === 1 ? "white" : "text.secondary",
                            bgcolor: tabValue === 1 ? "#0075FF" : "transparent",
                            borderRadius: "8px",
                            "&:hover": { bgcolor: tabValue === 1 ? "#0075FF" : "rgba(255,255,255,0.05)" }
                        }}
                    >
                        Weights
                    </Button>
                    <Button
                        fullWidth
                        onClick={() => setTabValue(2)}
                        sx={{
                            color: tabValue === 2 ? "white" : "text.secondary",
                            bgcolor: tabValue === 2 ? "#0075FF" : "transparent",
                            borderRadius: "8px",
                            "&:hover": { bgcolor: tabValue === 2 ? "#0075FF" : "rgba(255,255,255,0.05)" }
                        }}
                    >
                        Risk
                    </Button>
                </Box>

                {tabValue === 0 && (
                    <VuiBox>
                        <VuiTypography variant="h6" color="white" mb={1}>Confluence Threshold (0-100)</VuiTypography>
                        <VuiTypography variant="caption" color="text" mb={2}>Minimum score required to trigger a BUY/SELL signal.</VuiTypography>
                        <Slider
                            value={config.strategy.confluence_threshold || 75}
                            onChange={(e, v) => handleStrategyChange("confluence_threshold", v)}
                            min={50} max={95} step={1}
                            valueLabelDisplay="auto"
                            sx={{ color: "#0075FF", mb: 4 }}
                        />

                        <VuiTypography variant="h6" color="white" mb={1}>Asset Universe (Comma Separated)</VuiTypography>
                        <TextField
                            fullWidth
                            multiline
                            rows={4}
                            value={assetsRaw}
                            onChange={(e) => setAssetsRaw(e.target.value)}
                            sx={{
                                bgcolor: "#0f1535",
                                input: { color: "white" },
                                textarea: { color: "white" },
                                border: "1px solid #2d2e5f",
                                borderRadius: "8px"
                            }}
                        />

                        <VuiBox mt={3}>
                            <VuiTypography variant="h6" color="white" mb={1}>Price Filter ($)</VuiTypography>
                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <VuiTypography variant="caption" color="text">Min Price</VuiTypography>
                                    <TextField
                                        fullWidth
                                        type="number"
                                        value={config.strategy.min_price || 0}
                                        onChange={(e) => handleStrategyChange("min_price", parseFloat(e.target.value))}
                                        sx={{
                                            bgcolor: "#0f1535", input: { color: "white" }, borderRadius: "8px"
                                        }}
                                    />
                                </Grid>
                                <Grid item xs={6}>
                                    <VuiTypography variant="caption" color="text">Max Price</VuiTypography>
                                    <TextField
                                        fullWidth
                                        type="number"
                                        value={config.strategy.max_price || 100000}
                                        onChange={(e) => handleStrategyChange("max_price", parseFloat(e.target.value))}
                                        sx={{
                                            bgcolor: "#0f1535", input: { color: "white" }, borderRadius: "8px"
                                        }}
                                    />
                                </Grid>
                            </Grid>
                        </VuiBox>
                    </VuiBox>
                )}

                {tabValue === 1 && (
                    <VuiBox sx={{ maxHeight: "400px", overflowY: "auto", pr: 1 }}>
                        {Object.entries(config.strategy.weights).map(([key, val]) => (
                            <Grid container alignItems="center" key={key} mb={2}>
                                <Grid item xs={5}>
                                    <VuiTypography variant="button" color="text" fontWeight="medium">
                                        {key.replace("WEIGHT_", "").replace("_", " ")}
                                    </VuiTypography>
                                </Grid>
                                <Grid item xs={7}>
                                    <Slider
                                        value={val}
                                        onChange={(e, v) => handleWeightChange(key, v)}
                                        min={0} max={5} step={0.1}
                                        valueLabelDisplay="auto"
                                        sx={{ color: "#0075FF" }}
                                    />
                                </Grid>
                            </Grid>
                        ))}
                    </VuiBox>
                )}

                {tabValue === 2 && (
                    <VuiBox>
                        <VuiTypography variant="h6" color="white" mb={2}>Risk Management</VuiTypography>

                        <Grid container spacing={3}>
                            <Grid item xs={12}>
                                <VuiTypography variant="button" color="text">Risk Per Trade (%)</VuiTypography>
                                <Slider
                                    value={config.risk.risk_per_trade || 1.0}
                                    onChange={(e, v) => setConfig(prev => ({ ...prev, risk: { ...prev.risk, risk_per_trade: v } }))}
                                    min={0.1} max={5} step={0.1}
                                    valueLabelDisplay="auto"
                                    sx={{ color: "#E03C31" }}
                                />
                            </Grid>

                            {/* Add more risk params as needed */}
                        </Grid>
                    </VuiBox>
                )}

            </DialogContent>

            <DialogActions sx={{ borderTop: "1px solid #2d2e5f", p: 2, display: "flex", justifyContent: "space-between" }}>
                <Button
                    onClick={handleResetToOptimal}
                    sx={{ color: "#01b574", borderColor: "#01b574", "&:hover": { bgcolor: "rgba(1,181,116,0.1)" } }}
                    variant="outlined"
                >
                    ⚡ Reset to Optimal
                </Button>
                <Box>
                    <Button onClick={onClose} sx={{ color: "white", mr: 1 }}>Cancel</Button>
                    <VuiButton color="info" onClick={handleSave}>
                        Save Configuration
                    </VuiButton>
                </Box>
            </DialogActions>
        </Dialog>
    );
}

export default Configurator;
