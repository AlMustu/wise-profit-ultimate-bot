import React, { useState, useEffect } from "react";

import { Card, Icon, Chip } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { IoRocketSharp, IoPulse } from "react-icons/io5";

import gif from "assets/images/cardimgfree.png";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const WelcomeMark = () => {
  const [status, setStatus] = useState({
    engine_mode: "Loading...",
    system_health: "...",
    markets_monitored: 0,
    active_strategies: 0,
    open_positions: 0,
  });

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/dashboard/terminal/status`);
        if (response.ok) {
          const data = await response.json();
          setStatus(data);
        }
      } catch (error) {
        console.warn("Terminal status fetch failed:", error);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 15000); // Poll every 15 seconds
    return () => clearInterval(interval);
  }, []);

  // Determine health color
  const healthColor = 
    status.system_health === "OPTIMAL" ? "success" :
    status.system_health === "ACTIVE" ? "info" :
    status.system_health === "HIGH LOAD" ? "warning" : "text";

  return (
    <Card sx={() => ({
      height: "340px",
      py: "32px",
      backgroundImage: `url(${gif})`,
      backgroundSize: "cover",
      backgroundPosition: "50%"
    })}>
      <VuiBox height="100%" display="flex" flexDirection="column" justifyContent="space-between">
        <VuiBox>
          <VuiBox display="flex" alignItems="center" gap={1} mb="12px">
            <IoPulse color={healthColor === "success" ? "#01B574" : healthColor === "warning" ? "#ffb547" : "#0075FF"} />
            <VuiTypography color={healthColor} variant="button" fontWeight="bold">
              {status.system_health}
            </VuiTypography>
            <Chip 
              label={status.engine_mode} 
              size="small" 
              sx={{ 
                backgroundColor: status.engine_mode?.includes("LIVE") ? 'rgba(1,181,116,0.2)' : 'rgba(0,117,255,0.2)',
                color: status.engine_mode?.includes("LIVE") ? '#01B574' : '#0075FF',
                fontWeight: 'bold',
                fontSize: '0.65rem'
              }}
            />
          </VuiBox>
          
          <VuiTypography color="white" variant="h3" fontWeight="bold" mb="18px">
            Executive Terminal
          </VuiTypography>
          
          <VuiBox display="flex" flexDirection="column" gap={1}>
            <VuiTypography color="text" variant="button" fontWeight="regular">
              <IoRocketSharp style={{ marginRight: 5, verticalAlign: 'middle' }} />
              {status.active_strategies} AI Strategies Active
            </VuiTypography>
            <VuiTypography color="text" variant="button" fontWeight="regular">
              📊 Monitoring {status.markets_monitored} Markets
            </VuiTypography>
            {status.open_positions > 0 && (
              <VuiTypography color="info" variant="button" fontWeight="bold">
                💰 {status.open_positions} Open Position{status.open_positions > 1 ? 's' : ''}
              </VuiTypography>
            )}
          </VuiBox>
        </VuiBox>
        
        <VuiTypography
          component="a"
          href="/scanner"
          variant="button"
          color="white"
          fontWeight="regular"
          sx={{
            mr: "5px",
            display: "inline-flex",
            alignItems: "center",
            cursor: "pointer",
            "&:hover": { color: "#0075FF" }
          }}
        >
          Open Intelligence Hub
          <Icon sx={{ fontWeight: "bold", ml: "5px" }}>arrow_forward</Icon>
        </VuiTypography>
      </VuiBox>
    </Card>
  );
};

export default WelcomeMark;
