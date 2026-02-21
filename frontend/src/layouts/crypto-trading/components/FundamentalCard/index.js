import React from 'react';
import { Card, Grid, Tooltip, Icon } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import colors from 'assets/theme/base/colors';

const FundamentalCard = ({ data }) => {
    if (!data || Object.keys(data).length === 0) {
        return (
            <Card sx={{ background: colors.gradients.cardDark, p: 3, height: '100%' }}>
                <VuiTypography variant="h5" color="white" mb={2}>Fundamental Pulse</VuiTypography>
                <VuiTypography variant="body2" color="text">No fundamental data available for this symbol.</VuiTypography>
            </Card>
        );
    }

    const formatCurrency = (val) => {
        if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
        if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
        return `$${val.toLocaleString()}`;
    };

    const volMcapRatio = (data.volume_24h / data.market_cap).toFixed(3);
    const fdvRatio = (data.fdv / data.market_cap).toFixed(2);

    return (
        <Card sx={{ background: colors.gradients.cardDark, p: 3, height: '100%' }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiTypography variant="h5" color="white">Institutional Fundamental Data</VuiTypography>
                <VuiBox sx={{ background: colors.info.main, px: 2, py: 0.5, borderRadius: '8px' }}>
                    <VuiTypography variant="caption" color="white" fontWeight="bold">RANK #{data.market_cap_rank}</VuiTypography>
                </VuiBox>
            </VuiBox>

            <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                    <VuiBox mb={2}>
                        <VuiTypography variant="caption" color="text" fontWeight="medium">Market Cap</VuiTypography>
                        <VuiTypography variant="h4" color="white">{formatCurrency(data.market_cap)}</VuiTypography>
                    </VuiBox>
                    <VuiBox mb={2}>
                        <VuiTypography variant="caption" color="text" fontWeight="medium">24h Volume</VuiTypography>
                        <VuiTypography variant="h4" color="white">{formatCurrency(data.volume_24h)}</VuiTypography>
                        <VuiTypography variant="caption" color={volMcapRatio > 0.05 ? "success" : "warning"}>
                            Vol/Cap Ratio: {volMcapRatio}
                        </VuiTypography>
                    </VuiBox>
                </Grid>
                <Grid item xs={12} md={6}>
                    <VuiBox mb={2}>
                        <VuiTypography variant="caption" color="text" fontWeight="medium">Fully Diluted Val (FDV)</VuiTypography>
                        <VuiTypography variant="h4" color="white">{formatCurrency(data.fdv)}</VuiTypography>
                        <VuiTypography variant="caption" color={fdvRatio < 2 ? "success" : "error"}>
                            FDV/MCap: {fdvRatio}x
                        </VuiTypography>
                    </VuiBox>
                    <VuiBox mb={2}>
                        <VuiTypography variant="caption" color="text" fontWeight="medium">ATH Performance</VuiTypography>
                        <VuiTypography variant="h4" color="white">{data.ath?.toFixed(2)}</VuiTypography>
                        <VuiTypography variant="caption" color="error">
                            {data.ath_change_percentage?.toFixed(1)}% from ATH
                        </VuiTypography>
                    </VuiBox>
                </Grid>
            </Grid>

            <VuiBox mt={2} p={2} sx={{ background: "rgba(255,255,255,0.05)", borderRadius: "8px" }}>
                <VuiTypography variant="caption" color="text" sx={{ fontStyle: 'italic' }}>
                    {volMcapRatio < 0.02 ? "⚠️ Low liquidity alert: Exercise caution with large orders." :
                        volMcapRatio > 0.1 ? "✅ High institutional liquidity detected." : "Institutional liquidity is currently stable."}
                </VuiTypography>
            </VuiBox>
        </Card>
    );
};

export default FundamentalCard;
