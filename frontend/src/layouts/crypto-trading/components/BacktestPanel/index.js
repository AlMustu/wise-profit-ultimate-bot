import React, { useState } from 'react';
import { Card, Grid, Button } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import colors from 'assets/theme/base/colors';
import { ENDPOINTS, buildUrl } from 'config/api';

const BacktestPanel = ({ symbol }) => {
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);

    const runBacktest = async () => {
        setLoading(true);
        try {
            const url = buildUrl(`${ENDPOINTS.CRYPTO.BACKTEST(symbol)}?days=30`);
            const resp = await fetch(url);
            const data = await resp.json();
            setResults(data);
        } catch (e) {
            console.error("Backtest failed:", e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card sx={{ background: colors.gradients.cardDark, p: 3, height: '100%' }}>
            <VuiTypography variant="h5" color="white" mb={2}>Strategy Backtest (30D)</VuiTypography>
            <VuiBox mb={3}>
                <VuiTypography variant="body2" color="text" mb={2}>
                    Test the current engine logic on historical data for {symbol}.
                    Simulation assumes 10% risk per trade.
                </VuiTypography>
                <Button
                    variant="contained"
                    fullWidth
                    sx={{ background: colors.info.main }}
                    onClick={runBacktest}
                    disabled={loading}
                >
                    {loading ? "Simulating Market..." : `Run Backtest`}
                </Button>
            </VuiBox>

            {results && !results.error && (
                <VuiBox mt={2}>
                    <Grid container spacing={2}>
                        <Grid item xs={6}>
                            <VuiTypography variant="caption" color="text">Net PnL</VuiTypography>
                            <VuiTypography variant="h4" sx={{ color: results.total_pnl >= 0 ? colors.success.main : colors.error.main }}>
                                ${results.total_pnl?.toFixed(2)}
                            </VuiTypography>
                        </Grid>
                        <Grid item xs={6}>
                            <VuiTypography variant="caption" color="text">Win Rate</VuiTypography>
                            <VuiTypography variant="h4" color="white">
                                {results.win_rate}%
                            </VuiTypography>
                        </Grid>
                        <Grid item xs={6}>
                            <VuiTypography variant="caption" color="text">Total Trades</VuiTypography>
                            <VuiTypography variant="h4" color="white">
                                {results.total_trades}
                            </VuiTypography>
                        </Grid>
                        <Grid item xs={6}>
                            <VuiTypography variant="caption" color="text">Final Balance</VuiTypography>
                            <VuiTypography variant="h4" color="white">
                                ${results.final_balance?.toFixed(2)}
                            </VuiTypography>
                        </Grid>
                    </Grid>
                </VuiBox>
            )}

            {results?.error && (
                <VuiTypography variant="caption" color="error">{results.error}</VuiTypography>
            )}
        </Card>
    );
};

export default BacktestPanel;
