
import React, { useState, useEffect } from 'react';
import { Card, Grid, Icon, CircularProgress, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiButton from 'components/VuiButton';
import { IoSpeedometer, IoTime, IoRocket, IoSettingsSharp } from "react-icons/io5";
import { API_CONFIG } from "config/api";

const API_BASE = API_CONFIG.BASE_URL;

const TimeframeCard = ({ title, data, icon, color }) => {
    // Guard clause: default to safe values if data is missing
    const target = data?.target || 1;
    const current = data?.current || 0;

    const progress = Math.min((current / target) * 100, 100);
    const isCompleted = progress >= 100;

    return (
        <Card sx={{ background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)" }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center" gap={1}>
                    <VuiBox
                        bgColor={color}
                        color="white"
                        width="30px"
                        height="30px"
                        borderRadius="50%"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                        shadow="md"
                    >
                        {icon}
                    </VuiBox>
                    <VuiTypography variant="button" color="white" fontWeight="bold">
                        {title}
                    </VuiTypography>
                </VuiBox>
                <VuiTypography variant="caption" color="text" fontWeight="medium">
                    Target: ${target.toLocaleString()}
                </VuiTypography>
            </VuiBox>

            <VuiBox display="flex" alignItems="center" mb={1}>
                <VuiTypography variant="h5" color="white" fontWeight="bold">
                    ${current.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </VuiTypography>
                <VuiTypography variant="button" color={isCompleted ? "success" : "text"} fontWeight="bold" ml={1}>
                    ({progress.toFixed(1)}%)
                </VuiTypography>
            </VuiBox>

            <VuiBox width="100%" bgColor="grey-600" borderRadius="4px" height="6px">
                <VuiBox
                    bgColor={isCompleted ? "success" : color}
                    borderRadius="4px"
                    width={`${progress}%`}
                    height="100%"
                />
            </VuiBox>
        </Card>
    );
};

const WealthDashboard = () => {
    const [status, setStatus] = useState(null);
    const [metrics, setMetrics] = useState(null);
    const [loading, setLoading] = useState(true);

    // Config State
    const [openConfig, setOpenConfig] = useState(false);
    const [newAnnualGoal, setNewAnnualGoal] = useState("");

    const handleSetGoal = async () => {
        try {
            const val = parseFloat(newAnnualGoal);
            if (!val || val <= 0) return;

            // Updated URL to match backend
            const response = await fetch(`${API_BASE}/api/wealth/target`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ annual_target: val })
            });

            if (response.ok) {
                fetchData(); // Refresh
                setOpenConfig(false);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const fetchData = async (forceSync = false) => {
        try {
            // Fetch Status (Goals)
            const resStatus = await fetch(`${API_BASE}/api/wealth/status`);
            if (resStatus.ok) {
                const dataStatus = await resStatus.json();
                setStatus(dataStatus);
            }

            // Fetch Metrics (Mode)
            const resMode = await fetch(`${API_BASE}/api/wealth/mode`);
            if (resMode.ok) {
                const dataMode = await resMode.json();
                setMetrics(dataMode);
            }

            if (forceSync) {
                await fetch(`${API_BASE}/api/wealth/sync`, { method: "POST" });
                // recursion to update UI? or just log.
                console.log("Force Sync Triggered");
            }
        } catch (error) {
            console.error("Wealth fetch failed", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData(true); // Force sync on mount to reconcile with Trade DB
        const interval = setInterval(fetchData, 15000); // 15s refresh
        return () => clearInterval(interval);
    }, []);

    if (loading || !status) {
        return (
            <Card sx={{ minHeight: "200px", display: "flex", justifyContent: "center", alignItems: "center" }}>
                <CircularProgress color="info" />
            </Card>
        );
    }

    // Determine Aggression Display
    const isPredator = metrics?.mode.includes("PREDATOR");
    const isCatchUp = metrics?.mode.includes("CATCH-UP");
    const velocity = metrics?.velocity || 1.0;

    return (
        <VuiBox>
            {/* Header Section */}
            <Card sx={{ mb: 3, p: 2, background: "linear-gradient(90deg, #0075FF 0%, #00E5FF 100%)" }}>
                <Grid container alignItems="center" spacing={2}>
                    <Grid item xs={12} md={8}>
                        <VuiTypography variant="h5" color="white" fontWeight="bold">
                            Wealth Velocity: {velocity.toFixed(2)}x
                        </VuiTypography>
                        <VuiTypography variant="button" color="white" fontWeight="regular">
                            STATUS: {metrics?.mode}
                        </VuiTypography>

                        {isCatchUp && (
                            <VuiTypography variant="caption" color="white" display="block" mt={1}>
                                ⚠️ Falling behind schedule. Daily targets increased to match Annual Goal.
                            </VuiTypography>
                        )}
                    </Grid>
                    <Grid item xs={12} md={4} textAlign="right" display="flex" justifyContent="flex-end" gap={1}>
                        <VuiButton
                            variant="contained"
                            color="info"
                            size="small"
                            onClick={() => setOpenConfig(true)}
                        >
                            <Icon sx={{ mr: 1 }}><IoSettingsSharp /></Icon> SET GOAL
                        </VuiButton>

                        <VuiButton
                            variant="outlined"
                            color="white"
                            size="small"
                            onClick={() => fetchData(true)}
                        >
                            <Icon sx={{ mr: 1 }}><IoTime /></Icon> SYNC
                        </VuiButton>
                    </Grid>
                </Grid>
            </Card>

            {/* Grid of Goals */}
            <Grid container spacing={3}>
                {/* Short Term */}
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="24h Target"
                        data={status.daily}
                        icon={<IoSpeedometer size="16px" />}
                        color="info"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="7d Target"
                        data={status.weekly}
                        icon={<IoTime size="16px" />}
                        color="info"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="30d Target"
                        data={status.monthly}
                        icon={<IoRocket size="16px" />}
                        color="primary"
                    />
                </Grid>

                {/* Long Term */}
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="Quarterly"
                        data={status.quarterly}
                        icon={<Icon>paid</Icon>}
                        color="warning"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="Bi-Annual"
                        data={status.biannual}
                        icon={<Icon>savings</Icon>}
                        color="warning"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <TimeframeCard
                        title="Annual (Hero Goal)"
                        data={status.annual}
                        icon={<Icon>emoji_events</Icon>}
                        color="success"
                    />
                </Grid>
            </Grid>

            {/* Configuration Dialog */}
            <Dialog open={openConfig} onClose={() => setOpenConfig(false)}>
                <VuiBox p={3} bgColor="#0f1535">
                    <VuiTypography variant="h5" color="white" fontWeight="bold" mb={1}>
                        Set Annual Wealth Goal
                    </VuiTypography>
                    <VuiTypography variant="button" color="text" fontWeight="regular" mb={3}>
                        Enter your target net profit for the next 12 months.
                        The system will automatically calculate the required Daily, Weekly, and Monthly run rates.
                    </VuiTypography>

                    <VuiBox mb={3}>
                        <input
                            type="number"
                            value={newAnnualGoal}
                            onChange={(e) => setNewAnnualGoal(e.target.value)}
                            placeholder="e.g. 100000"
                            style={{
                                width: "100%",
                                padding: "12px",
                                borderRadius: "8px",
                                background: "#060b29",
                                border: "1px solid #2d3748",
                                color: "white",
                                fontSize: "16px"
                            }}
                        />
                    </VuiBox>

                    <VuiBox display="flex" justifyContent="flex-end" gap={2}>
                        <VuiButton variant="text" color="white" onClick={() => setOpenConfig(false)}>
                            Cancel
                        </VuiButton>
                        <VuiButton variant="contained" color="info" onClick={handleSetGoal}>
                            Update Targets
                        </VuiButton>
                    </VuiBox>
                </VuiBox>
            </Dialog>
        </VuiBox >
    );
};

export default WealthDashboard;
