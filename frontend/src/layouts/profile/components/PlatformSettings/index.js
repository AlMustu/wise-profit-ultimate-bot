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

import { useState, useEffect } from "react";

// @mui material components
import Card from "@mui/material/Card";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiSwitch from "components/VuiSwitch";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function PlatformSettings() {
  const [followsMe, setFollowsMe] = useState(true);
  const [answersPost, setAnswersPost] = useState(false);
  const [mentionsMe, setMentionsMe] = useState(true);

  // Real Settings State
  const [capital, setCapital] = useState(100.0);
  const [riskPercent, setRiskPercent] = useState(1.0);
  const [maxLoss, setMaxLoss] = useState(200.0);
  const [loading, setLoading] = useState(true);

  // Fetch Settings on Mount
  useEffect(() => {
    fetch(`${API_BASE}/api/settings/`)
      .then(res => res.json())
      .then(data => {
        if (data.risk) {
          setCapital(data.risk.min_position_size || 100.0);
          setRiskPercent(data.risk.risk_per_trade || 1.0);
          setMaxLoss(data.risk.max_daily_loss || 200.0);
        }
        setLoading(false);
      })
      .catch(err => console.error("Failed to load settings:", err));
  }, []);

  const updateSetting = (section, key, value) => {
    // Optimistic Update
    if (key === 'min_position_size') setCapital(value);
    if (key === 'risk_per_trade') setRiskPercent(value);
    if (key === 'max_daily_loss') setMaxLoss(value);

    fetch(`${API_BASE}/api/settings/${section}/${key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: parseFloat(value) })
    })
      .then(res => res.json())
      .then(data => console.log(`Updated ${key}:`, data))
      .catch(err => console.error(`Failed to update ${key}:`, err));
  };

  return (
    <Card sx={{ minHeight: "490px", height: "100%" }}>
      <VuiBox mb="26px">
        <VuiTypography variant="lg" fontWeight="bold" color="white" textTransform="capitalize">
          platform settings
        </VuiTypography>
      </VuiBox>
      <VuiBox lineHeight={1.25}>

        {/* RISK MANAGEMENT SECTION */}
        <VuiTypography variant="xxs" fontWeight="medium" mb="20px" color="text" textTransform="uppercase">
          Risk & Capital Management
        </VuiTypography>

        <VuiBox display="flex" mb="14px" alignItems="center">
          <VuiBox width="80%">
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Base Capital Per Trade (USD)
            </VuiTypography>
            <VuiTypography variant="caption" color="white" display="block">
              Amount to use for each new position.
            </VuiTypography>
          </VuiBox>
          <VuiBox width="20%">
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
              onBlur={(e) => updateSetting("risk", "min_position_size", e.target.value)}
              style={{
                background: '#0f1535',
                border: '1px solid #2d3748',
                color: 'white',
                padding: '8px',
                borderRadius: '8px',
                width: '100%',
                textAlign: 'center'
              }}
            />
          </VuiBox>
        </VuiBox>

        <VuiBox display="flex" mb="14px" alignItems="center">
          <VuiBox width="80%">
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Risk Per Trade (%)
            </VuiTypography>
            <VuiTypography variant="caption" color="gray" display="block">
              Used for dynamic stop-loss sizing (Kelly Criterion).
            </VuiTypography>
          </VuiBox>
          <VuiBox width="20%">
            <input
              type="number"
              value={riskPercent}
              onChange={(e) => setRiskPercent(e.target.value)}
              onBlur={(e) => updateSetting("risk", "risk_per_trade", e.target.value)}
              style={{
                background: '#0f1535',
                border: '1px solid #2d3748',
                color: 'white',
                padding: '8px',
                borderRadius: '8px',
                width: '100%',
                textAlign: 'center'
              }}
            />
          </VuiBox>
        </VuiBox>

        <VuiBox display="flex" mb="14px" alignItems="center">
          <VuiBox width="80%">
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Max Daily Loss (USD)
            </VuiTypography>
          </VuiBox>
          <VuiBox width="20%">
            <input
              type="number"
              value={maxLoss}
              onChange={(e) => setMaxLoss(e.target.value)}
              onBlur={(e) => updateSetting("risk", "max_daily_loss", e.target.value)}
              style={{
                background: '#0f1535',
                border: '1px solid #2d3748',
                color: '#FF6B6B',
                fontWeight: 'bold',
                padding: '8px',
                borderRadius: '8px',
                width: '100%',
                textAlign: 'center'
              }}
            />
          </VuiBox>
        </VuiBox>

        <VuiBox mb="6px" mt="20px">
          <VuiTypography variant="xxs" fontWeight="medium" color="text" textTransform="uppercase">
            Notifications
          </VuiTypography>
        </VuiBox>
        <VuiBox display="flex" mb="14px">
          <VuiBox mt={0.25}>
            <VuiSwitch color="info" checked={followsMe} onChange={() => setFollowsMe(!followsMe)} />
          </VuiBox>
          <VuiBox width="80%" ml={2}>
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Email me when trades execute
            </VuiTypography>
          </VuiBox>
        </VuiBox>
        <VuiBox display="flex" mb="14px">
          <VuiBox mt={0.25}>
            <VuiSwitch
              color="info"
              checked={answersPost}
              onChange={() => setAnswersPost(!answersPost)}
            />
          </VuiBox>
          <VuiBox width="80%" ml={2}>
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Push notifications for signals
            </VuiTypography>
          </VuiBox>
        </VuiBox>

        <VuiBox display="flex" mb="14px">
          <VuiBox mt={0.25}>
            <VuiSwitch
              color="info"
              checked={mentionsMe}
              onChange={() => setMentionsMe(!mentionsMe)}
            />
          </VuiBox>
          <VuiBox width="80%" ml={2}>
            <VuiTypography variant="button" fontWeight="regular" color="text">
              Weekly Performance Report
            </VuiTypography>
          </VuiBox>
        </VuiBox>

      </VuiBox>
    </Card>
  );
}

export default PlatformSettings;
