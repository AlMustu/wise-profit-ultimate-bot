
import React, { useState, useEffect } from 'react';
import { Card, LinearProgress, Stack, Button } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiInput from 'components/VuiInput';
import { IoLocate } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const GoalTracker = () => {
    const [target, setTarget] = useState(1000);
    const [current, setCurrent] = useState(0);
    const [active, setActive] = useState(false);
    const [loading, setLoading] = useState(true);

    const [trades, setTrades] = useState([]);

    useEffect(() => {
        const fetchPnL = async () => {
            try {
                // Fetch PnL
                const pnlResponse = await fetch(`${API_BASE}/api/dashboard/pnl/today`);
                if (pnlResponse.ok) {
                    const data = await pnlResponse.json();
                    setTarget(data.target);
                    setCurrent(data.current);
                    setActive(data.active);
                }
                // Fetch Trades
                const tradeResponse = await fetch(`${API_BASE}/api/dashboard/trades/today`);
                if (tradeResponse.ok) {
                    const tradeData = await tradeResponse.json();
                    setTrades(tradeData);
                }
            } catch (error) {
                console.warn("Tracker fetch failed:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchPnL();
        const interval = setInterval(fetchPnL, 10000);
        return () => clearInterval(interval);
    }, []);

    const handleSetGoal = async () => {
        try {
            const response = await fetch(`${API_BASE}/api/dashboard/pnl/target?target=${target}&active=true`, {
                method: 'POST',
            });
            if (response.ok) {
                const data = await response.json();
                setTarget(data.target);
                setActive(data.active);
            }
        } catch (error) {
            console.error("Failed to set PnL target:", error);
        }
    };

    const progress = target > 0 ? Math.min((current / target) * 100, 100) : 0;
    const isPredator = active && progress < 100;

    return (
        <Card sx={{ height: '100%', overflow: 'hidden' }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb="24px">
                <VuiBox>
                    <VuiTypography variant="lg" color="white" fontWeight="bold" sx={{ display: 'block', mb: 1 }}>
                        Daily Profit Goal
                    </VuiTypography>
                    <VuiTypography variant="button" color="text" fontWeight="regular" sx={{ display: 'block' }}>
                        {loading ? "Connecting..." : active ? "Predator Mode Active" : "Target Acquisition"}
                    </VuiTypography>
                </VuiBox>
                {isPredator && (
                    <VuiBox
                        sx={{
                            background: 'linear-gradient(90deg, #FF0844 0%, #FFB199 100%)',
                            borderRadius: '8px',
                            px: 2,
                            py: 0.5
                        }}
                    >
                        <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ letterSpacing: 1 }}>
                            PREDATOR
                        </VuiTypography>
                    </VuiBox>
                )}
            </VuiBox>

            <Stack direction="row" spacing={2} alignItems="center" mb={3}>
                <VuiBox sx={{ flex: 1 }}>
                    <VuiInput
                        type="number"
                        placeholder="Target ($)"
                        value={target}
                        onChange={(e) => setTarget(parseFloat(e.target.value) || 0)}
                        sx={{
                            '& input': {
                                color: 'white !important',
                            }
                        }}
                    />
                </VuiBox>
                <Button
                    variant="contained"
                    onClick={handleSetGoal}
                    sx={{
                        background: 'linear-gradient(90deg, #0075FF 0%, #00E5FF 100%)',
                        color: 'white',
                        fontWeight: 'bold',
                        borderRadius: '8px',
                        px: 3,
                        '&:hover': {
                            background: 'linear-gradient(90deg, #0056CC 0%, #00B8CC 100%)',
                        }
                    }}
                >
                    Set Target
                </Button>
            </Stack>

            <VuiBox mb={1}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                    <VuiTypography variant="button" color="text" fontWeight="medium">
                        Progress
                    </VuiTypography>
                    <VuiTypography variant="button" color="white" fontWeight="bold">
                        ${current.toFixed(2)} / ${target.toFixed(2)}
                    </VuiTypography>
                </VuiBox>
            </VuiBox>

            <VuiBox sx={{ position: 'relative' }} mb={4}>
                <LinearProgress
                    variant="determinate"
                    value={progress}
                    sx={{
                        height: '12px',
                        borderRadius: '6px',
                        bgcolor: 'rgba(255,255,255,0.1)',
                        '& .MuiLinearProgress-bar': {
                            borderRadius: '6px',
                            background: isPredator
                                ? 'linear-gradient(90deg, #FF0844 0%, #FFB199 100%)'
                                : 'linear-gradient(90deg, #0075FF 0%, #00E5FF 100%)',
                        }
                    }}
                />
                <VuiTypography
                    variant="caption"
                    color="white"
                    fontWeight="bold"
                    sx={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        fontSize: '10px'
                    }}
                >
                    {progress.toFixed(0)}%
                </VuiTypography>
            </VuiBox>

            {/* Activity List */}
            <VuiBox>
                <VuiTypography variant="caption" color="text" fontWeight="bold" textTransform="uppercase" mb={1} display="block">
                    Recent Activity (Contribution)
                </VuiTypography>
                <VuiBox component="ul" sx={{ listStyle: 'none', pl: 0, m: 0 }}>
                    {trades.length > 0 ? (
                        trades.map((trade, i) => (
                            <VuiBox component="li" key={i} display="flex" justifyContent="space-between" alignItems="center" mb={1} py={0.5} sx={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                <VuiBox display="flex" gap={1} alignItems="center">
                                    <VuiTypography variant="caption" color="white" fontWeight="bold">{trade.symbol}</VuiTypography>
                                    <VuiTypography variant="caption" color={trade.side === "BUY" ? "success" : "error"} fontWeight="medium">{trade.side}</VuiTypography>
                                </VuiBox>
                                <VuiBox display="flex" gap={2} alignItems="center">
                                    <VuiTypography variant="caption" color={trade.pnl >= 0 ? "success" : "error"} fontWeight="bold">
                                        {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
                                    </VuiTypography>
                                    <VuiTypography variant="caption" color="text">{trade.time}</VuiTypography>
                                </VuiBox>
                            </VuiBox>
                        ))
                    ) : (
                        <VuiTypography variant="caption" color="text" fontStyle="italic">
                            No trades executed in this session yet. Waiting for signals...
                        </VuiTypography>
                    )}
                </VuiBox>
            </VuiBox>

            {isPredator && (
                <VuiBox
                    mt={3}
                    p={1.5}
                    sx={{
                        background: 'rgba(255, 8, 68, 0.1)',
                        border: '1px solid rgba(255, 8, 68, 0.3)',
                        borderRadius: '8px'
                    }}
                >
                    <VuiTypography variant="caption" color="error" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <IoLocate size="14px" />
                        Aggressive position scaling active to hit daily target.
                    </VuiTypography>
                </VuiBox>
            )}
        </Card>
    );
};

export default GoalTracker;

