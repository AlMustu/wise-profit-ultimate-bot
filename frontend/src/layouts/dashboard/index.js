/*!

=========================================================
* Vision UI Free React - v1.0.0
=========================================================

* Product Page: https://www.creative-tim.com/product/vision-ui-free-react
* Copyright 2021 Creative Tim (https://www.creative-tim.com/)
* Licensed under MIT (https://github.com/creativetimofficial/vision-ui-free-react/blob/master LICENSE.md)

* Design and Coded by Simmmple & Creative Tim

=========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

*/

import React, { useState, useEffect } from "react";

// @mui material components
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import { Card, LinearProgress, Stack } from "@mui/material";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiProgress from "components/VuiProgress";

// Vision UI Dashboard React example components
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import MiniStatisticsCard from "examples/Cards/StatisticsCards/MiniStatisticsCard";
import linearGradient from "assets/theme/functions/linearGradient";

// Vision UI Dashboard React base styles
import typography from "assets/theme/base/typography";
import colors from "assets/theme/base/colors";

// Dashboard layout components
import NewsTicker from "layouts/dashboard/components/NewsTicker";
import WelcomeMark from "layouts/dashboard/components/WelcomeMark";
import ExecutionAudit from "layouts/dashboard/components/OrderOverview";
import SatisfactionRate from "layouts/dashboard/components/SatisfactionRate";
import WealthDashboard from "layouts/dashboard/components/WealthDashboard";
import SwarmRadar from "examples/Charts/RadarCharts/SwarmRadar";
import StealthLog from "layouts/dashboard/components/StealthLog";
import EquityCurve from "layouts/dashboard/components/EquityCurve";
import HedgeFundMetrics from "layouts/dashboard/components/HedgeFundMetrics";

// React icons
import { IoGlobe, IoBuild, IoWallet, IoDocumentText } from "react-icons/io5";

import KillSwitch from "components/KillSwitch";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function Dashboard() {
  const { gradients } = colors;
  const { cardContent } = gradients;

  // State for KPIs
  const [kpis, setKpis] = useState({
    pnl_today: { value: 0, change: "Loading..." },
    sharpe_ratio: { value: 0, status: "..." },
    profit_factor: { value: 0, status: "..." },
    total_exposure: { value: 0, status: "..." },
    hedge_metrics: null,
  });

  useEffect(() => {
    const fetchKpis = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/dashboard/kpis`);
        if (response.ok) {
          const data = await response.json();
          setKpis(data);
        }
      } catch (error) {
        console.warn("KPIs fetch failed:", error);
      }
    };

    fetchKpis();
    const interval = setInterval(fetchKpis, 10000); // Poll every 10 seconds
    return () => clearInterval(interval);
  }, []);

  // Format currency
  const formatCurrency = (value) => {
    if (value >= 0) {
      return `+$${value.toLocaleString()}`;
    }
    return `-$${Math.abs(value).toLocaleString()}`;
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>
        <VuiBox mb={3} display="flex" justifyContent="flex-end">
          <KillSwitch />
        </VuiBox>
        <NewsTicker />
        <VuiBox mb={3}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                title={{ text: "PnL Today", fontWeight: "regular" }}
                count={formatCurrency(kpis.pnl_today.value)}
                percentage={{ color: kpis.pnl_today.value >= 0 ? "success" : "error", text: kpis.pnl_today.change }}
                icon={{ color: "info", component: <IoWallet size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                title={{ text: "Sharpe Ratio" }}
                count={kpis.sharpe_ratio.value.toFixed(2)}
                percentage={{ color: kpis.sharpe_ratio.value >= 2 ? "success" : "warning", text: kpis.sharpe_ratio.status }}
                icon={{ color: "info", component: <IoGlobe size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                title={{ text: "Profit Factor" }}
                count={kpis.profit_factor.value.toFixed(2)}
                percentage={{ color: kpis.profit_factor.value >= 1.5 ? "success" : "warning", text: kpis.profit_factor.status }}
                icon={{ color: "info", component: <IoDocumentText size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                title={{ text: "Total Exposure" }}
                count={`$${kpis.total_exposure.value.toLocaleString()}`}
                percentage={{ color: "warning", text: kpis.total_exposure.status }}
                icon={{ color: "info", component: <IoBuild size="20px" color="white" /> }}
              />
            </Grid>
          </Grid>

        </VuiBox>
        <VuiBox mb={3}>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <HedgeFundMetrics data={kpis.hedge_metrics} />
            </Grid>
          </Grid>
        </VuiBox>
        <VuiBox mb={3}>
          <Grid container spacing="18px">
            <Grid item xs={12} lg={7} xl={5}>
              <WelcomeMark />
            </Grid>
            <Grid item xs={12} lg={5} xl={4}>
              <SatisfactionRate />
            </Grid>
          </Grid>
        </VuiBox>
        <VuiBox mb={3}>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <WealthDashboard />
            </Grid>
          </Grid>
        </VuiBox>
        <VuiBox mb={3}>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={6} xl={7}>
              <EquityCurve />
            </Grid>
            <Grid item xs={12} lg={6} xl={5}>
              <SwarmRadar />
            </Grid>
          </Grid>
        </VuiBox>
        <Grid container spacing={3} direction="row" justifyContent="center" alignItems="stretch">
          <Grid item xs={12} md={6} lg={8}>
            <StealthLog />
          </Grid>
          <Grid item xs={12} md={6} lg={4}>
            <ExecutionAudit />
          </Grid>
        </Grid>
      </VuiBox>
      <Footer />
    </DashboardLayout >
  );
}

export default Dashboard;
