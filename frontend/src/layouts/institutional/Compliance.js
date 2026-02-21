import React, { useState, useEffect, useCallback } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiInput from "components/VuiInput";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import LinearProgress from "@mui/material/LinearProgress";
import {
  IoShieldCheckmark, IoWarning, IoStopCircle, IoPlayCircle,
  IoAnalytics, IoLockClosed, IoEye, IoWallet,
  IoTrendingDown, IoTrendingUp, IoTime,
  IoRefresh, IoCheckmarkCircle, IoCloseCircle, IoAlertCircle,
  IoPulse, IoFlash, IoServer, IoFingerPrint,
  IoShield, IoSettings, IoCash, IoBarChart,
  IoNotifications, IoSearch, IoGrid, IoHardwareChip,
  IoDocument, IoSwapHorizontal, IoSpeedometer,
  IoNuclear, IoThunderstorm, IoSnow, IoRocket,
} from "react-icons/io5";
import { ENDPOINTS, apiGet, apiPost } from "config/api";

/* ═══════════════════ CONSTANTS ═══════════════════ */
const CYAN = "#0075FF", GREEN = "#01B574", RED = "#FF6B6B", GOLD = "#FFD700";
const PURPLE = "#A855F7", TEAL = "#4ECDC4", ORANGE = "#FF9800", PINK = "#EC4899";
const LIME = "#84CC16";

/* ═══════════════════ STYLES ═══════════════════ */
const glassCard = {
  background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
  borderRadius: "18px", border: "1px solid rgba(255,255,255,0.08)",
  backdropFilter: "blur(20px)", p: 3,
};
const accentCard = (c) => ({ ...glassCard, borderLeft: `3px solid ${c}` });
const iconBox = (c) => ({
  width: 46, height: 46, borderRadius: "12px",
  background: `linear-gradient(135deg, ${c}33, ${c}11)`,
  display: "flex", alignItems: "center", justifyContent: "center",
  border: `1px solid ${c}44`,
});
const miniBox = (c) => ({
  p: 1.5, borderRadius: "12px", background: "rgba(255,255,255,0.03)",
  border: `1px solid ${c}22`,
});
const scrollBox = {
  maxHeight: 360, overflow: "auto",
  "&::-webkit-scrollbar": { width: 6 },
  "&::-webkit-scrollbar-thumb": { background: "#ffffff15", borderRadius: 3 },
};
const tabStyle = {
  color: "#a0aec0", fontWeight: "bold", fontSize: "0.8rem",
  textTransform: "none", minHeight: 44,
  "&.Mui-selected": { color: "#fff" },
};
const btnStyle = (c, active) => ({
  px: 2.5, py: 0.8, borderRadius: "12px", cursor: "pointer",
  background: active ? `linear-gradient(135deg, ${c}, ${c}cc)` : `${c}15`,
  border: `1px solid ${c}`, opacity: active ? 1 : 0.5,
  "&:hover": { transform: active ? "scale(1.04)" : "none" },
  transition: "all 0.2s", display: "flex", alignItems: "center", gap: 1,
});

/* ═══════════════════ COMPLIANCE GAUGE ═══════════════════ */
const ComplianceGauge = ({ score }) => {
  const r = 54, c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  const color = score >= 80 ? GREEN : score >= 50 ? GOLD : RED;
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
      <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="10"
        strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
        transform="rotate(-90 70 70)" style={{ transition: "stroke-dashoffset 1s ease" }} />
      <text x="70" y="62" textAnchor="middle" fill="#fff" fontSize="28" fontWeight="bold">{score}</text>
      <text x="70" y="82" textAnchor="middle" fill="#a0aec0" fontSize="11">SCORE</text>
    </svg>
  );
};

/* ═══════════════════ MINI BAR GAUGE ═══════════════════ */
const BarGauge = ({ value, max, color, label }) => {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <VuiBox>
      {label && <VuiTypography color="text" variant="caption" fontSize="0.65rem">{label}</VuiTypography>}
      <VuiBox display="flex" alignItems="center" gap={1}>
        <VuiBox flex={1}>
          <LinearProgress variant="determinate" value={pct}
            sx={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,0.05)",
              "& .MuiLinearProgress-bar": { background: color, borderRadius: 3 } }} />
        </VuiBox>
        <VuiTypography color="white" variant="caption" fontSize="0.7rem" fontWeight="bold" sx={{ minWidth: 32, textAlign: "right" }}>
          {typeof value === "number" ? (value % 1 === 0 ? value : value.toFixed(1)) : value}
        </VuiTypography>
      </VuiBox>
    </VuiBox>
  );
};

/* ═══════════════════ MAIN COMPONENT ═══════════════════ */
function Compliance() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "info" });

  /* ── EXISTING STATE ── */
  const [riskSettings, setRiskSettings] = useState(null);
  const [circuitBreaker, setCircuitBreaker] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [exposure, setExposure] = useState(null);
  const [varData, setVarData] = useState(null);
  const [holdings, setHoldings] = useState(null);
  const [auditLog, setAuditLog] = useState(null);
  const [auditEvents, setAuditEvents] = useState([]);

  /* ── NEW STATE (13 improvements) ── */
  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [drawdownData, setDrawdownData] = useState(null);
  const [correlationMatrix, setCorrelationMatrix] = useState(null);
  const [portfolioMetrics, setPortfolioMetrics] = useState(null);
  const [portfolioAlerts, setPortfolioAlerts] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [alertsConfig, setAlertsConfig] = useState(null);
  const [alertsHistory, setAlertsHistory] = useState(null);
  const [stealthLogs, setStealthLogs] = useState([]);
  const [riskAlignment, setRiskAlignment] = useState(null);
  const [paperTrading, setPaperTrading] = useState(null);

  /* ── PRE-TRADE RISK GATE STATE ── */
  const [riskGateSymbol, setRiskGateSymbol] = useState("BTC/USDT");
  const [riskGateSize, setRiskGateSize] = useState("100");
  const [riskGateResult, setRiskGateResult] = useState(null);
  const [riskGateLoading, setRiskGateLoading] = useState(false);

  /* ═══════════════════ DATA LOADING ═══════════════════ */
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        apiGet(ENDPOINTS.RISK.SETTINGS),               // 0
        apiGet(ENDPOINTS.RISK.CIRCUIT_BREAKER),         // 1
        apiGet(ENDPOINTS.RISK.CIRCUIT_BREAKER_METRICS), // 2
        apiGet(ENDPOINTS.RISK.EXPOSURE),                // 3
        apiGet(ENDPOINTS.RISK.VAR),                     // 4
        apiGet(ENDPOINTS.PORTFOLIO.HOLDINGS),            // 5
        apiGet(ENDPOINTS.ADVANCED.AUDIT_LOG),            // 6
        apiGet(ENDPOINTS.DASHBOARD.AUDIT_EVENTS),        // 7
        apiGet(ENDPOINTS.PORTFOLIO.RISK_ANALYSIS),       // 8
        apiGet(ENDPOINTS.PORTFOLIO.DRAWDOWN),            // 9
        apiGet(ENDPOINTS.PORTFOLIO.CORRELATION),         // 10
        apiGet(ENDPOINTS.PORTFOLIO.METRICS),             // 11
        apiGet(ENDPOINTS.PORTFOLIO.ALERTS),              // 12
        apiGet(ENDPOINTS.ADVANCED.HEALTH_DETAILED),      // 13
        apiGet(ENDPOINTS.ADVANCED.ALERTS_CONFIG),        // 14
        apiGet(ENDPOINTS.ADVANCED.ALERTS_HISTORY),       // 15
        apiGet(ENDPOINTS.DASHBOARD.STEALTH_LOGS),        // 16
        apiGet(ENDPOINTS.DASHBOARD.RISK_ALIGNMENT),      // 17
        apiGet(ENDPOINTS.ADVANCED.PAPER_TRADING),        // 18
      ]);
      const v = (i) => results[i]?.status === "fulfilled" ? results[i].value : null;
      if (v(0)) setRiskSettings(v(0));
      if (v(1)) setCircuitBreaker(v(1));
      if (v(2)) setMetrics(v(2));
      if (v(3)) setExposure(v(3));
      if (v(4)) setVarData(v(4));
      if (v(5)) setHoldings(v(5));
      if (v(6)) setAuditLog(v(6));
      setAuditEvents(Array.isArray(v(7)) ? v(7) : []);
      if (v(8)) setRiskAnalysis(v(8));
      if (v(9)) setDrawdownData(v(9));
      if (v(10)) setCorrelationMatrix(v(10));
      if (v(11)) setPortfolioMetrics(v(11));
      setPortfolioAlerts(Array.isArray(v(12)) ? v(12) : []);
      if (v(13)) setSystemHealth(v(13));
      if (v(14)) setAlertsConfig(v(14));
      if (v(15)) setAlertsHistory(v(15));
      setStealthLogs(Array.isArray(v(16)) ? v(16) : []);
      if (v(17)) setRiskAlignment(v(17));
      if (v(18)) setPaperTrading(v(18));
    } catch (err) {
      setSnackbar({ open: true, message: "Failed to load compliance data", severity: "error" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
    const iv = setInterval(loadAllData, 30000);
    return () => clearInterval(iv);
  }, [loadAllData]);

  /* ═══════════════════ ACTIONS ═══════════════════ */
  const handleHalt = async () => {
    try {
      await apiPost(`${ENDPOINTS.RISK.CIRCUIT_BREAKER_HALT}?reason=${encodeURIComponent("Manual halt from Compliance Desk")}`);
      setSnackbar({ open: true, message: "Trading HALTED", severity: "warning" });
      loadAllData();
    } catch (e) { setSnackbar({ open: true, message: "Failed to halt", severity: "error" }); }
  };
  const handleResume = async () => {
    try {
      await apiPost(ENDPOINTS.RISK.CIRCUIT_BREAKER_RESUME);
      setSnackbar({ open: true, message: "Trading RESUMED", severity: "success" });
      loadAllData();
    } catch (e) { setSnackbar({ open: true, message: "Failed to resume", severity: "error" }); }
  };
  const handleReset = async () => {
    try {
      await apiPost(ENDPOINTS.RISK.CIRCUIT_BREAKER_RESET);
      setSnackbar({ open: true, message: "Circuit breaker counters reset", severity: "info" });
      loadAllData();
    } catch (e) { setSnackbar({ open: true, message: "Failed to reset", severity: "error" }); }
  };
  const handleRiskGateCheck = async () => {
    setRiskGateLoading(true);
    try {
      const r = await apiPost(`${ENDPOINTS.RISK.CHECK_TRADE}?symbol=${encodeURIComponent(riskGateSymbol)}&side=BUY&size_usd=${riskGateSize}`);
      setRiskGateResult(r);
    } catch (e) { setSnackbar({ open: true, message: "Risk check failed", severity: "error" }); }
    finally { setRiskGateLoading(false); }
  };

  /* ═══════════════════ DERIVED DATA ═══════════════════ */
  const settings = riskSettings?.settings || {};
  const cbStatus = circuitBreaker?.status || {};
  const cbMetrics = metrics?.metrics || {};
  const cbLimits = metrics?.limits || {};
  const expData = exposure || {};
  const assetExp = expData.asset_exposure || {};
  const sectorExp = expData.sector_exposure || {};
  const breaches = expData.breaches || [];
  const holdingsArr = holdings?.holdings || [];
  const logs = auditLog?.logs || [];
  const isHalted = cbStatus.is_halted || circuitBreaker?.legacy_state?.triggered || false;
  const isPaper = paperTrading?.enabled || false;
  const ra = riskAnalysis || {};
  const rm = riskAlignment || {};
  const pm = portfolioMetrics || {};
  const sh = systemHealth || {};
  const ac = alertsConfig?.config || alertsConfig || {};
  const ah = alertsHistory?.alerts || [];

  /* ═══════════════════ COMPLIANCE SCORE (enhanced) ═══════════════════ */
  const complianceScore = (() => {
    let s = 0;
    if (!isHalted) s += 20;
    if (expData.within_limits !== false) s += 15;
    if ((settings.initial_capital || 0) > 0) s += 10;
    const cl = cbMetrics.consecutive_losses || 0;
    if (cl < (settings.max_consecutive_losses || 5)) s += 10;
    const dp = Math.abs(cbMetrics.daily_pnl_percent || 0);
    if (dp < (settings.max_daily_loss_percent || 5)) s += 10;
    if (ra.concentration_risk !== "HIGH") s += 10;
    if ((ra.diversification_score || 0) >= 40) s += 10;
    if (rm.hedge_integrity >= 70) s += 5;
    if (sh.workers) s += 5;
    if (breaches.length === 0) s += 5;
    return Math.min(s, 100);
  })();
  const scoreLabel = complianceScore >= 80 ? "COMPLIANT" : complianceScore >= 50 ? "CAUTION" : "CRITICAL";
  const scoreColor = complianceScore >= 80 ? GREEN : complianceScore >= 50 ? GOLD : RED;

  /* ═══════════════════ STAT CARD ═══════════════════ */
  const StatCard = ({ icon, iconColor, label, value, sub }) => (
    <Card sx={accentCard(iconColor)}>
      <VuiBox display="flex" alignItems="center" gap={2}>
        <VuiBox sx={iconBox(iconColor)}>{icon}</VuiBox>
        <VuiBox flex={1} minWidth={0}>
          <VuiTypography color="text" variant="caption" fontSize="0.75rem">{label}</VuiTypography>
          <VuiTypography color="white" variant="h5" fontWeight="bold" noWrap>{value}</VuiTypography>
          {sub && <VuiTypography color="text" variant="caption" fontSize="0.7rem">{sub}</VuiTypography>}
        </VuiBox>
      </VuiBox>
    </Card>
  );

  /* ─────────── LOADING ─────────── */
  if (loading && !riskSettings) {
    return (
      <DashboardLayout><DashboardNavbar />
        <VuiBox py={3} display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress sx={{ color: CYAN }} />
        </VuiBox>
      </DashboardLayout>
    );
  }

  /* ═══════════════════════════════════════════════════════════
     ════════════════════ RENDER ═════════════════════════════
     ═══════════════════════════════════════════════════════════ */
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ═══════ HEADER ═══════ */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={1}>
          <VuiBox>
            <VuiBox display="flex" alignItems="center" gap={1.5}>
              <VuiTypography color="white" variant="h4" fontWeight="bold">Compliance Desk</VuiTypography>
              {/* Paper/Live Mode Badge */}
              <VuiBox sx={{ px: 1.5, py: 0.4, borderRadius: "8px",
                background: isPaper ? `${ORANGE}22` : `${GREEN}22`,
                border: `1px solid ${isPaper ? ORANGE : GREEN}55` }}>
                <VuiTypography variant="caption" fontWeight="bold" fontSize="0.7rem"
                  sx={{ color: isPaper ? ORANGE : GREEN }}>
                  {isPaper ? "PAPER MODE" : "LIVE MODE"}
                </VuiTypography>
              </VuiBox>
            </VuiBox>
            <VuiTypography color="text" variant="caption">Risk Governance &amp; Security Command Center</VuiTypography>
          </VuiBox>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={{ px: 2, py: 0.8, borderRadius: "12px", background: `${scoreColor}22`, border: `1px solid ${scoreColor}55` }}>
              <VuiTypography variant="caption" fontWeight="bold" sx={{ color: scoreColor }}>{scoreLabel}</VuiTypography>
            </VuiBox>
            <Tooltip title="Refresh all data">
              <VuiBox sx={{ cursor: "pointer", display: "flex", opacity: 0.7, "&:hover": { opacity: 1 } }} onClick={loadAllData}>
                <IoRefresh color="#fff" size={20} />
              </VuiBox>
            </Tooltip>
          </VuiBox>
        </VuiBox>

        {/* ═══════ PORTFOLIO ALERTS BANNER ═══════ */}
        {portfolioAlerts.length > 0 && (
          <VuiBox mb={2}>
            {portfolioAlerts.map((al, i) => {
              const ac2 = { warning: GOLD, info: CYAN, success: GREEN, error: RED };
              return (
                <VuiBox key={i} sx={{ mb: 0.5, px: 2, py: 1, borderRadius: "10px",
                  background: `${ac2[al.type] || CYAN}11`, border: `1px solid ${ac2[al.type] || CYAN}33`,
                  display: "flex", alignItems: "center", gap: 1 }}>
                  <IoAlertCircle size={16} color={ac2[al.type] || CYAN} />
                  <VuiTypography color="white" variant="caption" fontWeight="medium">{al.title}</VuiTypography>
                  <VuiTypography color="text" variant="caption" fontSize="0.7rem" ml={1}>{al.message}</VuiTypography>
                </VuiBox>
              );
            })}
          </VuiBox>
        )}

        {/* ═══════ TABS ═══════ */}
        <Card sx={{ ...glassCard, p: 0, mb: 3 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{
              "& .MuiTabs-indicator": { background: `linear-gradient(90deg, ${CYAN}, ${TEAL})`, height: "3px", borderRadius: "2px" },
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}>
            <Tab icon={<IoPulse size={15} />} iconPosition="start" label="Command" sx={tabStyle} />
            <Tab icon={<IoEye size={15} />} iconPosition="start" label="Exposure" sx={tabStyle} />
            <Tab icon={<IoAnalytics size={15} />} iconPosition="start" label="VaR & Risk" sx={tabStyle} />
            <Tab icon={<IoSearch size={15} />} iconPosition="start" label="Risk Gate" sx={tabStyle} />
            <Tab icon={<IoTime size={15} />} iconPosition="start" label="Audit" sx={tabStyle} />
            <Tab icon={<IoServer size={15} />} iconPosition="start" label="Infrastructure" sx={tabStyle} />
            <Tab icon={<IoShield size={15} />} iconPosition="start" label="Security" sx={tabStyle} />
          </Tabs>
        </Card>

        {/* ═══════════════════════════════════════════════════
            TAB 0: COMMAND CENTER
            ═══════════════════════════════════════════════════ */}
        {activeTab === 0 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Row 1 — Score + Top KPIs */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <Card sx={{ ...glassCard, display: "flex", flexDirection: "column", alignItems: "center", py: 3 }}>
                  <ComplianceGauge score={complianceScore} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold" mt={1}>Compliance Score</VuiTypography>
                  <VuiTypography color="text" variant="caption">
                    {complianceScore >= 80 ? "All systems nominal" : complianceScore >= 50 ? "Review recommended" : "Immediate action required"}
                  </VuiTypography>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={isHalted ? <IoStopCircle size={24} color={RED} /> : <IoCheckmarkCircle size={24} color={GREEN} />}
                  iconColor={isHalted ? RED : GREEN} label="Circuit Breaker" value={isHalted ? "HALTED" : "ACTIVE"}
                  sub={cbStatus.halt_reason || "No triggers"} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoWallet size={24} color={CYAN} />} iconColor={CYAN} label="Portfolio Value"
                  value={`$${(expData.portfolio_value || settings.initial_capital || 10000).toLocaleString()}`}
                  sub={`${expData.open_positions || 0} open · ${breaches.length} breaches`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoCash size={24} color={(cbMetrics.daily_pnl || 0) >= 0 ? GREEN : RED} />}
                  iconColor={(cbMetrics.daily_pnl || 0) >= 0 ? GREEN : RED} label="Daily P&L"
                  value={`${(cbMetrics.daily_pnl || 0) >= 0 ? "+" : ""}$${(cbMetrics.daily_pnl || 0).toFixed(2)}`}
                  sub={`${(cbMetrics.daily_pnl_percent || 0).toFixed(2)}% today`} />
              </Grid>
            </Grid>

            {/* Row 2 — Circuit Breaker Control (+ RESET button) */}
            <Card sx={accentCard(isHalted ? RED : GREEN)}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
                <VuiBox display="flex" alignItems="center" gap={1}>
                  <IoFlash size={20} color={isHalted ? RED : GREEN} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Circuit Breaker Control</VuiTypography>
                </VuiBox>
                <VuiBox display="flex" gap={1.5}>
                  <Tooltip title="Emergency halt all trading">
                    <VuiBox onClick={handleHalt} sx={btnStyle(RED, !isHalted)}>
                      <IoStopCircle size={16} color="#fff" />
                      <VuiTypography color="white" variant="caption" fontWeight="bold">HALT</VuiTypography>
                    </VuiBox>
                  </Tooltip>
                  <Tooltip title="Resume trading after review">
                    <VuiBox onClick={handleResume} sx={btnStyle(GREEN, isHalted)}>
                      <IoPlayCircle size={16} color="#fff" />
                      <VuiTypography color="white" variant="caption" fontWeight="bold">RESUME</VuiTypography>
                    </VuiBox>
                  </Tooltip>
                  <Tooltip title="Reset consecutive loss counter (keeps daily PnL)">
                    <VuiBox onClick={handleReset} sx={btnStyle(GOLD, true)}>
                      <IoRefresh size={16} color="#fff" />
                      <VuiTypography color="white" variant="caption" fontWeight="bold">RESET</VuiTypography>
                    </VuiBox>
                  </Tooltip>
                </VuiBox>
              </VuiBox>
              <Grid container spacing={2}>
                {[
                  { label: "Max Drawdown", value: `${(cbMetrics.max_drawdown || 0).toFixed(1)}%`, limit: `/ ${cbLimits.max_drawdown_pct || settings.max_drawdown || 15}%`, color: PURPLE },
                  { label: "Consec. Losses", value: cbMetrics.consecutive_losses || 0, limit: `/ ${cbLimits.max_consecutive_losses || settings.max_consecutive_losses || 5}`, color: ORANGE },
                  { label: "Trades Today", value: cbMetrics.total_trades_today || 0, limit: `W:${cbMetrics.winning_trades || 0} L:${cbMetrics.losing_trades || 0}`, color: CYAN },
                  { label: "Win Rate", value: `${(cbMetrics.win_rate || 0).toFixed(1)}%`, limit: "of trades today", color: TEAL },
                  { label: "Max Daily Loss", value: `${settings.max_daily_loss_percent || 5}%`, limit: `$${settings.max_daily_loss || 500}`, color: RED },
                  { label: "Cooldown", value: `${settings.cooldown_minutes || 60}m`, limit: settings.auto_resume ? "Auto-resume" : "Manual", color: GOLD },
                ].map((m, i) => (
                  <Grid item xs={6} md={2} key={i}>
                    <VuiBox sx={miniBox(m.color)}>
                      <VuiTypography color="text" variant="caption" fontSize="0.65rem">{m.label}</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold" sx={{ color: m.color }}>{m.value}</VuiTypography>
                      <VuiTypography color="text" variant="caption" fontSize="0.6rem">{m.limit}</VuiTypography>
                    </VuiBox>
                  </Grid>
                ))}
              </Grid>
            </Card>

            {/* Row 3 — Hedge Integrity + Risk Metrics + VaR quick */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoSwapHorizontal size={24} color={TEAL} />} iconColor={TEAL}
                  label="Hedge Integrity" value={`${rm.hedge_integrity || 0}%`}
                  sub={rm.sector_concentration || "N/A"} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoSpeedometer size={24} color={PURPLE} />} iconColor={PURPLE}
                  label="Diversification" value={`${ra.diversification_score || 0}/100`}
                  sub={`Concentration: ${ra.concentration_risk || "N/A"}`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoTrendingDown size={24} color={ORANGE} />} iconColor={ORANGE}
                  label="Beta to BTC" value={ra.beta_to_btc || "N/A"}
                  sub={`ETH: ${ra.beta_to_eth || "N/A"} · Mkt: ${rm.beta_to_market || "N/A"}`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoAnalytics size={24} color={GOLD} />} iconColor={GOLD}
                  label="Value at Risk" value={varData?.has_data ? `$${(varData.historical_var || 0).toFixed(0)}` : "N/A"}
                  sub={varData?.has_data ? `${(varData.confidence_level || 0.95) * 100}% conf` : "Insufficient data"} />
              </Grid>
            </Grid>

            {/* Row 4 — Performance Quick Stats */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoCash size={24} color={GREEN} />} iconColor={GREEN}
                  label="Total P&L" value={`$${(pm.total_pnl || 0).toLocaleString()}`}
                  sub={`${pm.total_trades || 0} closed trades`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoBarChart size={24} color={CYAN} />} iconColor={CYAN}
                  label="Win Rate (All)" value={`${(pm.win_rate || 0).toFixed(1)}%`}
                  sub={`R:R ${(pm.risk_reward_ratio || 0).toFixed(2)}`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoTrendingUp size={24} color={LIME} />} iconColor={LIME}
                  label="Avg Win / Loss" value={`$${(pm.avg_win || 0).toFixed(0)}`}
                  sub={`Loss: $${(pm.avg_loss || 0).toFixed(0)}`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoBarChart size={24} color={TEAL} />} iconColor={TEAL}
                  label="Position Limit" value={`${expData.open_positions || 0} / ${settings.max_open_positions || 10}`}
                  sub={`Method: ${settings.sizing_method || "fixed_dollar"}`} />
              </Grid>
            </Grid>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 1: EXPOSURE MONITOR (+ Correlation + Drawdown)
            ═══════════════════════════════════════════════════ */}
        {activeTab === 1 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Breach Alert */}
            {breaches.length > 0 && (
              <Card sx={{ ...glassCard, border: `1px solid ${RED}55`, background: `linear-gradient(135deg, rgba(255,107,107,0.08), rgba(6,11,40,0.94))` }}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                  <IoAlertCircle size={20} color={RED} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold" sx={{ color: RED }}>Limit Breaches</VuiTypography>
                </VuiBox>
                {breaches.map((b, i) => (
                  <VuiTypography key={i} color="text" variant="caption" display="block" sx={{ color: RED, ml: 3.5 }}>{b}</VuiTypography>
                ))}
              </Card>
            )}

            {/* Capital Allocation */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoWallet size={20} color={CYAN} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Capital Allocation</VuiTypography>
                <VuiTypography color="text" variant="caption" ml="auto">
                  Total: ${(holdings?.total_value || expData.portfolio_value || 0).toLocaleString()}
                </VuiTypography>
              </VuiBox>
              {holdingsArr.map((h, i) => {
                const pct = h.allocation || 0;
                const barColor = h.asset === "USDT" || h.asset === "USDC" ? GREEN
                  : ["BTC", "ETH", "SOL", "ADA", "XRP"].includes(h.asset) ? CYAN : PURPLE;
                return (
                  <VuiBox key={i} mb={1.5}>
                    <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                      <VuiTypography color="white" variant="caption" fontWeight="medium">{h.asset}</VuiTypography>
                      <VuiTypography color="text" variant="caption">
                        ${(h.value || 0).toLocaleString()} ({pct.toFixed(1)}%)
                        {h.change_24h !== 0 && (
                          <span style={{ color: h.change_24h > 0 ? GREEN : RED, marginLeft: 8 }}>
                            {h.change_24h > 0 ? "+" : ""}{h.change_24h}%
                          </span>
                        )}
                      </VuiTypography>
                    </VuiBox>
                    <LinearProgress variant="determinate" value={Math.min(pct, 100)}
                      sx={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.05)",
                        "& .MuiLinearProgress-bar": { background: barColor, borderRadius: 4 } }} />
                  </VuiBox>
                );
              })}
            </Card>

            {/* Per-Asset + Sector Side by Side */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Card sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoEye size={18} color={TEAL} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Per-Asset Exposure</VuiTypography>
                  </VuiBox>
                  {Object.keys(assetExp).length === 0 ? (
                    <VuiTypography color="text" variant="caption">No open positions</VuiTypography>
                  ) : Object.entries(assetExp).map(([sym, data], i) => {
                    const pct = data.percent || 0;
                    const limit = expData.limits?.max_per_asset || 20;
                    const over = pct > limit;
                    return (
                      <VuiBox key={i} mb={1.5}>
                        <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                          <VuiTypography color="white" variant="caption" fontWeight="medium">{sym} ({data.positions} pos)</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: over ? RED : "#a0aec0" }}>{pct.toFixed(1)}% / {limit}%</VuiTypography>
                        </VuiBox>
                        <VuiBox position="relative">
                          <LinearProgress variant="determinate" value={Math.min(pct, 100)}
                            sx={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,0.05)",
                              "& .MuiLinearProgress-bar": { background: over ? RED : TEAL, borderRadius: 3 } }} />
                          <VuiBox sx={{ position: "absolute", top: -2, bottom: -2, left: `${Math.min(limit, 100)}%`,
                            width: "2px", background: GOLD, borderRadius: "1px" }} />
                        </VuiBox>
                      </VuiBox>
                    );
                  })}
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoBarChart size={18} color={ORANGE} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Sector Exposure</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={1.5}>
                    {Object.entries(sectorExp).map(([sector, pct], i) => {
                      const limit = expData.limits?.max_per_sector || 40;
                      const over = pct > limit;
                      const colors = { CRYPTO: CYAN, FOREX: TEAL, STOCKS: PURPLE, OTHER: ORANGE };
                      return (
                        <Grid item xs={6} key={i}>
                          <VuiBox sx={{ p: 1.5, borderRadius: "12px", background: "rgba(255,255,255,0.03)",
                            border: `1px solid ${over ? RED : "rgba(255,255,255,0.06)"}` }}>
                            <VuiTypography color="text" variant="caption" fontSize="0.7rem">{sector}</VuiTypography>
                            <VuiTypography color="white" variant="h5" fontWeight="bold"
                              sx={{ color: colors[sector] || ORANGE }}>{(pct || 0).toFixed(1)}%</VuiTypography>
                            <LinearProgress variant="determinate" value={Math.min(pct || 0, 100)}
                              sx={{ height: 4, borderRadius: 2, mt: 0.5, background: "rgba(255,255,255,0.05)",
                                "& .MuiLinearProgress-bar": { background: colors[sector] || ORANGE, borderRadius: 2 } }} />
                          </VuiBox>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Card>
              </Grid>
            </Grid>

            {/* Drawdown Chart */}
            {drawdownData && (
              <Card sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                  <IoTrendingDown size={20} color={RED} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Drawdown History</VuiTypography>
                  <VuiBox ml="auto" display="flex" gap={2}>
                    <VuiBox sx={{ px: 1.5, py: 0.3, borderRadius: "8px", background: `${RED}15` }}>
                      <VuiTypography variant="caption" sx={{ color: RED }}>
                        Max: {(drawdownData.max_drawdown || 0).toFixed(2)}% on {drawdownData.max_drawdown_date || "--"}
                      </VuiTypography>
                    </VuiBox>
                    <VuiBox sx={{ px: 1.5, py: 0.3, borderRadius: "8px", background: `${ORANGE}15` }}>
                      <VuiTypography variant="caption" sx={{ color: ORANGE }}>
                        Current: {(drawdownData.current_drawdown || 0).toFixed(2)}%
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>
                </VuiBox>
                {/* SVG Drawdown Area Chart */}
                <VuiBox sx={{ height: 140, position: "relative", overflow: "hidden", borderRadius: "10px", background: "rgba(255,255,255,0.02)" }}>
                  {(() => {
                    const dd = drawdownData.drawdowns || [];
                    if (dd.length < 2) return null;
                    const w = 900, h = 130, minV = Math.min(...dd, -1), maxV = 0;
                    const range = maxV - minV || 1;
                    const pts = dd.map((v, i) => `${(i / (dd.length - 1)) * w},${h - ((v - minV) / range) * h}`);
                    return (
                      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={RED} stopOpacity="0.3" />
                            <stop offset="100%" stopColor={RED} stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        <polygon points={`0,${h} ${pts.join(" ")} ${w},${h}`} fill="url(#ddGrad)" />
                        <polyline points={pts.join(" ")} fill="none" stroke={RED} strokeWidth="2" strokeLinejoin="round" />
                        <line x1="0" y1={h} x2={w} y2={h} stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
                      </svg>
                    );
                  })()}
                </VuiBox>
              </Card>
            )}

            {/* Correlation Heatmap */}
            {correlationMatrix && (
              <Card sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                  <IoGrid size={20} color={PURPLE} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Correlation Heatmap</VuiTypography>
                  {(correlationMatrix.high_correlation_pairs || []).length > 0 && (
                    <VuiBox ml="auto" sx={{ px: 1.5, py: 0.3, borderRadius: "8px", background: `${GOLD}15` }}>
                      <VuiTypography variant="caption" sx={{ color: GOLD }}>
                        {correlationMatrix.high_correlation_pairs.length} high correlations
                      </VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
                <VuiBox sx={{ overflowX: "auto" }}>
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <thead>
                      <tr>
                        <th style={{ padding: 6, color: "#a0aec0", fontSize: "0.7rem", textAlign: "left" }} />
                        {(correlationMatrix.assets || []).map((a) => (
                          <th key={a} style={{ padding: 6, color: "#a0aec0", fontSize: "0.7rem", textAlign: "center" }}>{a}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(correlationMatrix.assets || []).map((a1, i) => (
                        <tr key={a1}>
                          <td style={{ padding: 6, color: "#fff", fontSize: "0.75rem", fontWeight: 600 }}>{a1}</td>
                          {(correlationMatrix.assets || []).map((a2, j) => {
                            const matrix = correlationMatrix.matrix || [];
                            const val = Array.isArray(matrix[i]) ? matrix[i][j] : (matrix[a1] && matrix[a1][a2]) || 0;
                            const absVal = Math.abs(val);
                            const bg = i === j ? "rgba(255,255,255,0.03)"
                              : absVal > 0.8 ? `${RED}44` : absVal > 0.5 ? `${GOLD}22` : `${GREEN}11`;
                            return (
                              <td key={a2} style={{ padding: 6, textAlign: "center", borderRadius: 4, background: bg }}>
                                <span style={{ color: i === j ? "#555" : absVal > 0.8 ? RED : "#fff", fontSize: "0.75rem", fontWeight: 600 }}>
                                  {typeof val === "number" ? val.toFixed(2) : val}
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </VuiBox>
                {(correlationMatrix.high_correlation_pairs || []).length > 0 && (
                  <VuiBox mt={2} display="flex" flexWrap="wrap" gap={1}>
                    {correlationMatrix.high_correlation_pairs.map((p, i) => (
                      <VuiBox key={i} sx={{ px: 1.5, py: 0.4, borderRadius: "8px", background: `${RED}15`, border: `1px solid ${RED}33` }}>
                        <VuiTypography variant="caption" sx={{ color: RED, fontWeight: 600 }}>
                          {p.pair}: {(p.correlation || 0).toFixed(2)}
                        </VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                )}
              </Card>
            )}
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 2: VAR & RISK ANALYSIS (+ Stress Test + Settings)
            ═══════════════════════════════════════════════════ */}
        {activeTab === 2 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* VaR Cards */}
            <Grid container spacing={3}>
              {[
                { label: "Historical VaR", value: varData?.historical_var, color: PURPLE, icon: <IoAnalytics size={24} color={PURPLE} /> },
                { label: "Parametric VaR", value: varData?.parametric_var, color: CYAN, icon: <IoBarChart size={24} color={CYAN} /> },
                { label: "CVaR (Expected Shortfall)", value: varData?.conditional_var_cvar, color: RED, icon: <IoTrendingDown size={24} color={RED} /> },
              ].map((v, i) => (
                <Grid item xs={12} md={4} key={i}>
                  <Card sx={accentCard(v.color)}>
                    <VuiBox display="flex" alignItems="center" gap={2} mb={1}>
                      <VuiBox sx={iconBox(v.color)}>{v.icon}</VuiBox>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">{v.label}</VuiTypography>
                    </VuiBox>
                    <VuiTypography color="white" variant="h3" fontWeight="bold" sx={{ color: v.color }}>
                      {varData?.has_data ? `$${(v.value || 0).toFixed(2)}` : "N/A"}
                    </VuiTypography>
                    <VuiTypography color="text" variant="caption">
                      {varData?.has_data ? `${((varData.confidence_level || 0.95) * 100).toFixed(0)}% conf · ${varData.horizon_days || 1}d horizon` : "Need 10+ closed trades"}
                    </VuiTypography>
                  </Card>
                </Grid>
              ))}
            </Grid>

            {/* VaR Statistics */}
            {varData?.has_data && (
              <Card sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                  <IoAnalytics size={18} color={PURPLE} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold">VaR Statistics</VuiTypography>
                </VuiBox>
                <Grid container spacing={2}>
                  {[
                    { label: "VaR %", value: `${(varData.var_percent || 0).toFixed(2)}%` },
                    { label: "Mean Return", value: `${(varData.mean_return || 0).toFixed(2)}%` },
                    { label: "Volatility", value: `${(varData.return_volatility || 0).toFixed(2)}%` },
                    { label: "Sample Size", value: varData.sample_size || 0 },
                  ].map((s, i) => (
                    <Grid item xs={6} md={3} key={i}>
                      <VuiBox sx={miniBox(PURPLE)}>
                        <VuiTypography color="text" variant="caption" fontSize="0.65rem">{s.label}</VuiTypography>
                        <VuiTypography color="white" variant="h6" fontWeight="bold">{s.value}</VuiTypography>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
                {varData.interpretation && (
                  <VuiBox mt={2} p={1.5} sx={{ borderRadius: "10px", background: `${PURPLE}11`, border: `1px solid ${PURPLE}33` }}>
                    <VuiTypography color="text" variant="caption" sx={{ fontStyle: "italic" }}>{varData.interpretation}</VuiTypography>
                  </VuiBox>
                )}
              </Card>
            )}

            {/* Stress Test Panel */}
            <Card sx={{ ...glassCard, background: "linear-gradient(135deg, rgba(6,11,40,0.94), rgba(255,107,107,0.06))" }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoNuclear size={20} color={RED} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Stress Test Scenarios</VuiTypography>
              </VuiBox>
              <VuiTypography color="text" variant="caption" mb={2} display="block">
                Projected losses under extreme market conditions based on current portfolio exposure.
              </VuiTypography>
              <Grid container spacing={2}>
                {[
                  { name: "Market Crash -20%", icon: <IoThunderstorm size={20} color={RED} />, mult: 0.20, color: RED, desc: "Flash crash / Black Swan" },
                  { name: "Crypto Winter -50%", icon: <IoSnow size={20} color={CYAN} />, mult: 0.50, color: CYAN, desc: "Prolonged bear market" },
                  { name: "Rate Hike -10%", icon: <IoTrendingDown size={20} color={ORANGE} />, mult: 0.10, color: ORANGE, desc: "Fed rate shock" },
                  { name: "Black Monday -35%", icon: <IoNuclear size={20} color={PURPLE} />, mult: 0.35, color: PURPLE, desc: "Cascading liquidations" },
                ].map((sc, i) => {
                  const pv = expData.portfolio_value || settings.initial_capital || 10000;
                  const totalExposure = Object.values(assetExp).reduce((a, d) => a + (d.value || 0), 0);
                  const loss = (totalExposure || pv * 0.5) * sc.mult;
                  const lossPct = (loss / pv) * 100;
                  const survives = lossPct < 30;
                  return (
                    <Grid item xs={12} md={3} key={i}>
                      <VuiBox sx={{ p: 2, borderRadius: "14px", background: `${sc.color}08`,
                        border: `1px solid ${sc.color}33`, textAlign: "center" }}>
                        {sc.icon}
                        <VuiTypography color="white" variant="button" fontWeight="bold" display="block" mt={0.5}>{sc.name}</VuiTypography>
                        <VuiTypography color="text" variant="caption" fontSize="0.65rem" display="block">{sc.desc}</VuiTypography>
                        <VuiTypography variant="h5" fontWeight="bold" mt={1} sx={{ color: sc.color }}>
                          -${loss.toFixed(0)}
                        </VuiTypography>
                        <VuiTypography color="text" variant="caption" fontSize="0.65rem">-{lossPct.toFixed(1)}% of portfolio</VuiTypography>
                        <VuiBox mt={1} sx={{ px: 1.5, py: 0.3, borderRadius: "8px", display: "inline-block",
                          background: survives ? `${GREEN}22` : `${RED}22` }}>
                          <VuiTypography variant="caption" sx={{ color: survives ? GREEN : RED, fontWeight: 600, fontSize: "0.65rem" }}>
                            {survives ? "SURVIVABLE" : "CRITICAL"}
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  );
                })}
              </Grid>
            </Card>

            {/* Risk Settings 3-column */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoSettings size={20} color={GOLD} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Risk Settings</VuiTypography>
              </VuiBox>
              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <VuiBox sx={{ p: 2, borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: `1px solid ${CYAN}22` }}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1.5} display="block">Position Sizing</VuiTypography>
                    {[
                      { k: "Method", v: settings.sizing_method || "fixed_dollar" },
                      { k: "Fixed Amount", v: `$${settings.fixed_amount || 100}` },
                      { k: "Risk Per Trade", v: `${settings.risk_percent || 1}%` },
                      { k: "Max Position", v: `$${(settings.max_position_size || 1000).toLocaleString()}` },
                      { k: "Max Position %", v: `${settings.max_position_percent || 10}%` },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" mb={0.5}>
                        <VuiTypography color="text" variant="caption">{r.k}</VuiTypography>
                        <VuiTypography color="white" variant="caption" fontWeight="medium">{r.v}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
                <Grid item xs={12} md={4}>
                  <VuiBox sx={{ p: 2, borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: `1px solid ${RED}22` }}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1.5} display="block">Circuit Breakers</VuiTypography>
                    {[
                      { k: "Max Daily Loss", v: `$${settings.max_daily_loss || 500}` },
                      { k: "Max Daily Loss %", v: `${settings.max_daily_loss_percent || 5}%` },
                      { k: "Max Drawdown", v: `${settings.max_drawdown || 15}%` },
                      { k: "Max Consec. Losses", v: settings.max_consecutive_losses || 5 },
                      { k: "Cooldown", v: `${settings.cooldown_minutes || 60} min` },
                      { k: "Auto-Resume", v: settings.auto_resume ? "Yes" : "No" },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" mb={0.5}>
                        <VuiTypography color="text" variant="caption">{r.k}</VuiTypography>
                        <VuiTypography color="white" variant="caption" fontWeight="medium">{r.v}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
                <Grid item xs={12} md={4}>
                  <VuiBox sx={{ p: 2, borderRadius: "14px", background: "rgba(255,255,255,0.03)", border: `1px solid ${TEAL}22` }}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1.5} display="block">Exposure Limits</VuiTypography>
                    {[
                      { k: "Max Per Asset", v: `${settings.max_per_asset || 20}%` },
                      { k: "Max Per Sector", v: `${settings.max_per_sector || 40}%` },
                      { k: "Max Correlated", v: settings.max_correlated_positions || 3 },
                      { k: "Correlation Limit", v: settings.correlation_threshold || 0.7 },
                      { k: "Max Open Positions", v: settings.max_open_positions || 10 },
                      { k: "Initial Capital", v: `$${(settings.initial_capital || 10000).toLocaleString()}` },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" mb={0.5}>
                        <VuiTypography color="text" variant="caption">{r.k}</VuiTypography>
                        <VuiTypography color="white" variant="caption" fontWeight="medium">{r.v}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
              </Grid>
            </Card>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 3: PRE-TRADE RISK GATE
            ═══════════════════════════════════════════════════ */}
        {activeTab === 3 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <Card sx={accentCard(TEAL)}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoSearch size={20} color={TEAL} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Pre-Trade Risk Gate</VuiTypography>
              </VuiBox>
              <VuiTypography color="text" variant="caption" mb={2} display="block">
                Validate any hypothetical trade against all compliance rules before execution.
              </VuiTypography>
              <Grid container spacing={2} alignItems="flex-end">
                <Grid item xs={12} md={4}>
                  <VuiTypography color="text" variant="caption" mb={0.5} display="block">Symbol</VuiTypography>
                  <VuiInput placeholder="BTC/USDT" value={riskGateSymbol}
                    onChange={(e) => setRiskGateSymbol(e.target.value)}
                    sx={{ "& input": { color: "#fff" } }} />
                </Grid>
                <Grid item xs={12} md={3}>
                  <VuiTypography color="text" variant="caption" mb={0.5} display="block">Size (USD)</VuiTypography>
                  <VuiInput placeholder="100" value={riskGateSize}
                    onChange={(e) => setRiskGateSize(e.target.value)} type="number"
                    sx={{ "& input": { color: "#fff" } }} />
                </Grid>
                <Grid item xs={12} md={2}>
                  <VuiBox onClick={handleRiskGateCheck} sx={btnStyle(TEAL, true)}>
                    {riskGateLoading ? <CircularProgress size={16} sx={{ color: "#fff" }} /> : <IoSearch size={16} color="#fff" />}
                    <VuiTypography color="white" variant="caption" fontWeight="bold">CHECK</VuiTypography>
                  </VuiBox>
                </Grid>
              </Grid>
            </Card>

            {/* Risk Gate Result */}
            {riskGateResult && (
              <Card sx={accentCard(riskGateResult.blocked ? RED : riskGateResult.warnings?.length ? GOLD : GREEN)}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                  {riskGateResult.blocked
                    ? <IoCloseCircle size={22} color={RED} />
                    : riskGateResult.warnings?.length
                      ? <IoWarning size={22} color={GOLD} />
                      : <IoCheckmarkCircle size={22} color={GREEN} />}
                  <VuiTypography color="white" variant="h6" fontWeight="bold">
                    {riskGateResult.recommendation || (riskGateResult.blocked ? "BLOCKED" : "PROCEED")}
                  </VuiTypography>
                </VuiBox>
                <Grid container spacing={2}>
                  {(riskGateResult.checks || []).map((chk, i) => {
                    const chkColor = chk.status === "OK" ? GREEN : chk.status === "BLOCKED" ? RED : GOLD;
                    const ChkIcon = chk.status === "OK" ? IoCheckmarkCircle : chk.status === "BLOCKED" ? IoCloseCircle : IoWarning;
                    return (
                      <Grid item xs={12} md={4} key={i}>
                        <VuiBox sx={{ p: 1.5, borderRadius: "12px", background: `${chkColor}08`, border: `1px solid ${chkColor}33`,
                          display: "flex", alignItems: "center", gap: 1.5 }}>
                          <ChkIcon size={20} color={chkColor} />
                          <VuiBox>
                            <VuiTypography color="white" variant="caption" fontWeight="bold">{chk.check}</VuiTypography>
                            <VuiTypography color="text" variant="caption" display="block" fontSize="0.65rem">
                              {chk.reason || chk.status}
                              {chk.current !== undefined && ` (${chk.current}/${chk.max})`}
                            </VuiTypography>
                          </VuiBox>
                        </VuiBox>
                      </Grid>
                    );
                  })}
                </Grid>
                {riskGateResult.warnings?.length > 0 && (
                  <VuiBox mt={2}>
                    {riskGateResult.warnings.map((w, i) => (
                      <VuiTypography key={i} color="text" variant="caption" display="block" sx={{ color: GOLD }}>
                        ⚠ {w}
                      </VuiTypography>
                    ))}
                  </VuiBox>
                )}
              </Card>
            )}

            {/* Restricted Assets */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoCloseCircle size={20} color={RED} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Restricted Assets</VuiTypography>
              </VuiBox>
              <VuiTypography color="text" variant="caption" mb={1.5} display="block">
                These tokens are permanently blacklisted by the ComplianceGuard engine. Any trade attempt will be automatically rejected.
              </VuiTypography>
              <VuiBox display="flex" flexWrap="wrap" gap={1}>
                {["LUNA", "FTT", "UST", "LUNC", "SRM", "MNGO"].map((t, i) => (
                  <VuiBox key={i} sx={{ px: 2, py: 0.6, borderRadius: "10px", background: `${RED}12`, border: `1px solid ${RED}44`,
                    display: "flex", alignItems: "center", gap: 0.5 }}>
                    <IoCloseCircle size={14} color={RED} />
                    <VuiTypography variant="caption" sx={{ color: RED, fontWeight: 700, letterSpacing: "0.5px" }}>{t}</VuiTypography>
                  </VuiBox>
                ))}
              </VuiBox>
            </Card>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 4: AUDIT TRAIL (+ Alert History + Stealth)
            ═══════════════════════════════════════════════════ */}
        {activeTab === 4 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Stats Row */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoTime size={24} color={ORANGE} />} iconColor={ORANGE}
                  label="Audit Entries" value={auditLog?.total || logs.length} sub="System actions" />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoPulse size={24} color={CYAN} />} iconColor={CYAN}
                  label="Execution Events" value={auditEvents.length} sub="Engine events" />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoNotifications size={24} color={PURPLE} />} iconColor={PURPLE}
                  label="Alerts Sent" value={ah.length} sub="Notification history" />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoDocument size={24} color={TEAL} />} iconColor={TEAL}
                  label="Stealth Ops" value={stealthLogs.length} sub="Execution routing" />
              </Grid>
            </Grid>

            {/* Audit Log Table */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoTime size={18} color={ORANGE} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">System Audit Log</VuiTypography>
              </VuiBox>
              <VuiBox sx={scrollBox}>
                {logs.length === 0 ? (
                  <VuiBox p={3} textAlign="center">
                    <VuiTypography color="text" variant="caption">No audit entries yet.</VuiTypography>
                  </VuiBox>
                ) : (
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        {["ID", "Action", "User", "IP", "Timestamp"].map((h) => (
                          <th key={h} style={{ padding: "8px 12px", textAlign: "left",
                            borderBottom: "1px solid rgba(255,255,255,0.06)", color: "#a0aec0", fontSize: "0.7rem", fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                          <td style={{ padding: "8px 12px", color: CYAN, fontSize: "0.75rem" }}>{log.id}</td>
                          <td style={{ padding: "8px 12px", color: "#fff", fontSize: "0.75rem" }}>{log.action}</td>
                          <td style={{ padding: "8px 12px", color: "#a0aec0", fontSize: "0.75rem" }}>{log.user}</td>
                          <td style={{ padding: "8px 12px", color: "#a0aec0", fontSize: "0.75rem" }}>{log.ip_address}</td>
                          <td style={{ padding: "8px 12px", color: "#a0aec0", fontSize: "0.75rem" }}>
                            {log.timestamp ? new Date(log.timestamp).toLocaleString() : "--"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </VuiBox>
            </Card>

            {/* Execution Events + Alert History Side by Side */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Card sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoPulse size={18} color={CYAN} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Execution Events</VuiTypography>
                  </VuiBox>
                  <VuiBox sx={scrollBox}>
                    {auditEvents.length === 0 ? (
                      <VuiBox p={3} textAlign="center">
                        <VuiTypography color="text" variant="caption">Waiting for events...</VuiTypography>
                      </VuiBox>
                    ) : auditEvents.map((ev, i) => {
                      const tc = { signal: CYAN, trade: GREEN, error: RED, warning: GOLD, info: TEAL };
                      return (
                        <VuiBox key={i} display="flex" alignItems="center" gap={2} py={0.8}
                          sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <VuiBox sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                            background: tc[ev.type] || CYAN, boxShadow: `0 0 6px ${tc[ev.type] || CYAN}` }} />
                          <VuiBox flex={1} minWidth={0}>
                            <VuiTypography color="white" variant="caption" fontWeight="medium" noWrap>{ev.title}</VuiTypography>
                          </VuiBox>
                          <VuiTypography color="text" variant="caption" fontSize="0.6rem" flexShrink={0}>
                            {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : ""}
                          </VuiTypography>
                        </VuiBox>
                      );
                    })}
                  </VuiBox>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoNotifications size={18} color={PURPLE} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Alert Delivery Log</VuiTypography>
                  </VuiBox>
                  <VuiBox sx={scrollBox}>
                    {ah.length === 0 ? (
                      <VuiBox p={3} textAlign="center">
                        <VuiTypography color="text" variant="caption">No alerts sent yet.</VuiTypography>
                      </VuiBox>
                    ) : ah.map((al, i) => {
                      const ac3 = { info: CYAN, warning: GOLD, success: GREEN, error: RED };
                      return (
                        <VuiBox key={i} display="flex" alignItems="center" gap={2} py={0.8}
                          sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <VuiBox sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                            background: ac3[al.type] || CYAN }} />
                          <VuiBox flex={1} minWidth={0}>
                            <VuiTypography color="white" variant="caption" fontWeight="medium" noWrap>{al.message}</VuiTypography>
                            <VuiTypography color="text" variant="caption" fontSize="0.6rem" display="block">
                              via {al.channel} · {al.status}
                            </VuiTypography>
                          </VuiBox>
                          <VuiTypography color="text" variant="caption" fontSize="0.6rem" flexShrink={0}>
                            {al.sent_at ? new Date(al.sent_at).toLocaleTimeString() : ""}
                          </VuiTypography>
                        </VuiBox>
                      );
                    })}
                  </VuiBox>
                </Card>
              </Grid>
            </Grid>

            {/* Stealth Operations */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoDocument size={18} color={TEAL} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Stealth Operations Log</VuiTypography>
                <VuiTypography color="text" variant="caption" ml="auto">TWAP / Iceberg / Dark Pool routing</VuiTypography>
              </VuiBox>
              <VuiBox sx={scrollBox}>
                {stealthLogs.length === 0 ? (
                  <VuiBox p={3} textAlign="center">
                    <VuiTypography color="text" variant="caption">Stealth module initialized. Waiting for orders...</VuiTypography>
                  </VuiBox>
                ) : stealthLogs.map((sl, i) => {
                  const sc = { info: TEAL, warning: GOLD, error: RED, success: GREEN };
                  return (
                    <VuiBox key={i} display="flex" alignItems="center" gap={2} py={0.6}
                      sx={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                      <VuiTypography color="text" variant="caption" fontSize="0.65rem" sx={{ fontFamily: "monospace", minWidth: 55 }}>
                        {sl.time}
                      </VuiTypography>
                      <VuiBox sx={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0,
                        background: sc[sl.type] || TEAL }} />
                      <VuiTypography color="white" variant="caption">{sl.msg}</VuiTypography>
                    </VuiBox>
                  );
                })}
              </VuiBox>
            </Card>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 5: INFRASTRUCTURE (System Health + Alert Config)
            ═══════════════════════════════════════════════════ */}
        {activeTab === 5 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Worker Status */}
            <Card sx={accentCard(GREEN)}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoHardwareChip size={20} color={GREEN} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">System Workers</VuiTypography>
                <VuiBox ml="auto" sx={{ px: 1.5, py: 0.3, borderRadius: "8px", background: `${GREEN}22` }}>
                  <VuiTypography variant="caption" sx={{ color: GREEN, fontWeight: 600 }}>
                    {sh.api?.status || "healthy"}
                  </VuiTypography>
                </VuiBox>
              </VuiBox>
              <Grid container spacing={2}>
                {Object.entries(sh.workers || {}).map(([name, status], i) => {
                  const running = status === "running";
                  return (
                    <Grid item xs={6} md={4} key={i}>
                      <VuiBox sx={{ p: 2, borderRadius: "12px", background: "rgba(255,255,255,0.03)",
                        border: `1px solid ${running ? GREEN : RED}33`, display: "flex", alignItems: "center", gap: 1.5 }}>
                        <VuiBox sx={{ width: 10, height: 10, borderRadius: "50%",
                          background: running ? GREEN : RED, boxShadow: `0 0 8px ${running ? GREEN : RED}` }} />
                        <VuiBox>
                          <VuiTypography color="white" variant="caption" fontWeight="medium">
                            {name.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                          </VuiTypography>
                          <VuiTypography color="text" variant="caption" display="block" fontSize="0.65rem">
                            {status}
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  );
                })}
              </Grid>
            </Card>

            {/* Infrastructure Metrics */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(CYAN)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                    <VuiBox sx={iconBox(CYAN)}><IoRocket size={22} color={CYAN} /></VuiBox>
                    <VuiTypography color="white" variant="button" fontWeight="bold">API</VuiTypography>
                  </VuiBox>
                  <BarGauge value={sh.api?.latency_ms || 0} max={200} color={CYAN} label="Latency (ms)" />
                  <BarGauge value={sh.api?.requests_per_minute || 0} max={500} color={TEAL} label="Req/min" />
                  <BarGauge value={sh.api?.error_rate || 0} max={5} color={RED} label="Error Rate %" />
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(PURPLE)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                    <VuiBox sx={iconBox(PURPLE)}><IoServer size={22} color={PURPLE} /></VuiBox>
                    <VuiTypography color="white" variant="button" fontWeight="bold">Database</VuiTypography>
                  </VuiBox>
                  <VuiBox mb={0.5}>
                    <VuiTypography color="text" variant="caption" fontSize="0.65rem">Status</VuiTypography>
                    <VuiTypography color="white" variant="button" fontWeight="bold" display="block"
                      sx={{ color: sh.database?.status === "healthy" ? GREEN : RED }}>
                      {sh.database?.status || "unknown"}
                    </VuiTypography>
                  </VuiBox>
                  <BarGauge value={sh.database?.connections || 0} max={50} color={PURPLE} label="Connections" />
                  <BarGauge value={sh.database?.query_time_avg_ms || 0} max={100} color={ORANGE} label="Avg Query (ms)" />
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(ORANGE)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                    <VuiBox sx={iconBox(ORANGE)}><IoSpeedometer size={22} color={ORANGE} /></VuiBox>
                    <VuiTypography color="white" variant="button" fontWeight="bold">Resources</VuiTypography>
                  </VuiBox>
                  <BarGauge value={sh.memory_usage_pct || 0} max={100} color={ORANGE} label="Memory %" />
                  <BarGauge value={sh.cpu_usage_pct || 0} max={100} color={GOLD} label="CPU %" />
                  <VuiBox mt={0.5}>
                    <VuiTypography color="text" variant="caption" fontSize="0.65rem">Uptime</VuiTypography>
                    <VuiTypography color="white" variant="button" fontWeight="bold" display="block">
                      {sh.uptime_hours || 0}h
                    </VuiTypography>
                  </VuiBox>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(TEAL)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                    <VuiBox sx={iconBox(TEAL)}><IoSwapHorizontal size={22} color={TEAL} /></VuiBox>
                    <VuiTypography color="white" variant="button" fontWeight="bold">Exchanges</VuiTypography>
                  </VuiBox>
                  {Object.entries(sh.exchanges || {}).map(([ex, st], i) => {
                    const ok = st === "connected";
                    return (
                      <VuiBox key={i} display="flex" alignItems="center" justifyContent="space-between" mb={0.8}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <VuiBox sx={{ width: 8, height: 8, borderRadius: "50%",
                            background: ok ? GREEN : RED, boxShadow: `0 0 6px ${ok ? GREEN : RED}` }} />
                          <VuiTypography color="white" variant="caption" fontWeight="medium" sx={{ textTransform: "capitalize" }}>
                            {ex}
                          </VuiTypography>
                        </VuiBox>
                        <VuiTypography variant="caption" sx={{ color: ok ? GREEN : RED }}>{st}</VuiTypography>
                      </VuiBox>
                    );
                  })}
                </Card>
              </Grid>
            </Grid>

            {/* Alert Channels Configuration */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoNotifications size={20} color={GOLD} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Alert Channels</VuiTypography>
                <VuiTypography color="text" variant="caption" ml="auto">Compliance notification configuration</VuiTypography>
              </VuiBox>
              <Grid container spacing={2}>
                {[
                  { name: "Telegram", enabled: ac.telegram_enabled, icon: "💬", color: CYAN },
                  { name: "Discord", enabled: ac.discord_enabled, icon: "🎮", color: PURPLE },
                  { name: "Email", enabled: ac.email_enabled, icon: "📧", color: TEAL },
                ].map((ch, i) => (
                  <Grid item xs={12} md={4} key={i}>
                    <VuiBox sx={{ p: 2, borderRadius: "12px", background: "rgba(255,255,255,0.03)",
                      border: `1px solid ${ch.enabled ? ch.color : "rgba(255,255,255,0.06)"}33` }}>
                      <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <span style={{ fontSize: 18 }}>{ch.icon}</span>
                          <VuiTypography color="white" variant="button" fontWeight="bold">{ch.name}</VuiTypography>
                        </VuiBox>
                        <VuiBox sx={{ px: 1, py: 0.2, borderRadius: "6px",
                          background: ch.enabled ? `${GREEN}22` : `${RED}22` }}>
                          <VuiTypography variant="caption" sx={{ color: ch.enabled ? GREEN : RED, fontWeight: 600, fontSize: "0.65rem" }}>
                            {ch.enabled ? "ON" : "OFF"}
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </VuiBox>
                  </Grid>
                ))}
              </Grid>
              <VuiBox mt={2}>
                <VuiTypography color="text" variant="caption" mb={1} display="block">Alert Triggers</VuiTypography>
                <VuiBox display="flex" flexWrap="wrap" gap={1}>
                  {[
                    { k: "On Signal", v: ac.alert_on_signal },
                    { k: "On Trade", v: ac.alert_on_trade },
                    { k: "On TP/SL", v: ac.alert_on_tp_sl },
                    { k: "On Circuit Breaker", v: ac.alert_on_circuit_breaker },
                    { k: "Daily Summary", v: ac.alert_on_daily_summary },
                  ].map((t, i) => (
                    <VuiBox key={i} sx={{ px: 1.5, py: 0.4, borderRadius: "8px",
                      background: t.v ? `${GREEN}15` : "rgba(255,255,255,0.03)",
                      border: `1px solid ${t.v ? GREEN : "rgba(255,255,255,0.08)"}44` }}>
                      <VuiTypography variant="caption" sx={{ color: t.v ? GREEN : "#666", fontWeight: 600, fontSize: "0.7rem" }}>
                        {t.v ? "✓" : "✕"} {t.k}
                      </VuiTypography>
                    </VuiBox>
                  ))}
                </VuiBox>
              </VuiBox>
            </Card>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════════
            TAB 6: SECURITY (Cerberus + Aegis + Architecture)
            ═══════════════════════════════════════════════════ */}
        {activeTab === 6 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Security Architecture */}
            <Card sx={{ ...glassCard, background: "linear-gradient(135deg, rgba(6,11,40,0.94), rgba(168,85,247,0.08))" }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoShield size={20} color={GOLD} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Security Architecture</VuiTypography>
              </VuiBox>
              <VuiTypography color="text" variant="caption" mb={2} display="block">
                Three-layer defense system protecting all operations: contract scanning → MPC consensus → circuit breakers.
              </VuiTypography>
              <Grid container spacing={2}>
                {[
                  { layer: "Layer 1", name: "Pre-Trade Verification", color: TEAL, desc: "Cerberus contract scan + risk gate" },
                  { layer: "Layer 2", name: "MPC Signing", color: CYAN, desc: "Aegis 2-of-3 consensus" },
                  { layer: "Layer 3", name: "Post-Trade Monitor", color: PURPLE, desc: "Circuit breakers + exposure limits" },
                ].map((l, i) => (
                  <Grid item xs={12} md={4} key={i}>
                    <VuiBox sx={{ p: 2, borderRadius: "12px", background: `${l.color}08`,
                      border: `1px solid ${l.color}33`, textAlign: "center" }}>
                      <VuiTypography color="text" variant="caption" fontSize="0.65rem">{l.layer}</VuiTypography>
                      <VuiTypography color="white" variant="button" fontWeight="bold" display="block">{l.name}</VuiTypography>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">{l.desc}</VuiTypography>
                    </VuiBox>
                  </Grid>
                ))}
              </Grid>
            </Card>

            {/* Cerberus Contract Auditor */}
            <Card sx={accentCard(RED)}>
              <VuiBox display="flex" alignItems="center" gap={2} mb={2}>
                <VuiBox sx={iconBox(RED)}><IoShieldCheckmark size={24} color={RED} /></VuiBox>
                <VuiBox flex={1}>
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Cerberus Contract Auditor</VuiTypography>
                  <VuiTypography color="text" variant="caption">Smart contract honeypot &amp; rug pull detection</VuiTypography>
                </VuiBox>
                <VuiBox sx={{ px: 2, py: 0.5, borderRadius: "20px", background: `${GREEN}22`, border: `1px solid ${GREEN}55` }}>
                  <VuiTypography variant="caption" fontWeight="bold" sx={{ color: GREEN }}>ACTIVE</VuiTypography>
                </VuiBox>
              </VuiBox>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <VuiBox sx={miniBox(RED)}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1} display="block">Detection Capabilities</VuiTypography>
                    {["Honeypot Logic Detection", "Rug Pull Risk Analysis", "Blacklisted Function Scanner", "Liquidity Lock Verification", "EVM Bytecode Analysis"].map((cap, i) => (
                      <VuiBox key={i} display="flex" alignItems="center" gap={1} mb={0.5}>
                        <IoCheckmarkCircle size={14} color={GREEN} />
                        <VuiTypography color="text" variant="caption">{cap}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
                <Grid item xs={12} md={6}>
                  <VuiBox sx={miniBox(RED)}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1} display="block">Blacklisted Functions</VuiTypography>
                    <VuiBox display="flex" flexWrap="wrap" gap={1}>
                      {["cannotSell", "pauseTrading", "blacklistUser", "mintUnlimited"].map((fn, i) => (
                        <VuiBox key={i} sx={{ px: 1.5, py: 0.3, borderRadius: "6px", background: `${RED}15`, border: `1px solid ${RED}33` }}>
                          <VuiTypography variant="caption" sx={{ color: RED, fontFamily: "monospace", fontSize: "0.7rem" }}>{fn}</VuiTypography>
                        </VuiBox>
                      ))}
                    </VuiBox>
                  </VuiBox>
                </Grid>
              </Grid>
            </Card>

            {/* Aegis MPC/Multisig */}
            <Card sx={accentCard(CYAN)}>
              <VuiBox display="flex" alignItems="center" gap={2} mb={2}>
                <VuiBox sx={iconBox(CYAN)}><IoFingerPrint size={24} color={CYAN} /></VuiBox>
                <VuiBox flex={1}>
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Aegis MPC / Multisig</VuiTypography>
                  <VuiTypography color="text" variant="caption">Multi-Party Computation &amp; 2-of-3 consensus engine</VuiTypography>
                </VuiBox>
                <VuiBox sx={{ px: 2, py: 0.5, borderRadius: "20px", background: `${CYAN}22`, border: `1px solid ${CYAN}55` }}>
                  <VuiTypography variant="caption" fontWeight="bold" sx={{ color: CYAN }}>HIGH SECURITY</VuiTypography>
                </VuiBox>
              </VuiBox>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <VuiBox sx={miniBox(CYAN)}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1} display="block">Key Shards (2-of-3 Required)</VuiTypography>
                    {[
                      { name: "Shard 1: Local Bot", id: "sh-loc-8273", status: "Online", color: GREEN },
                      { name: "Shard 2: Cloud HSM", id: "sh-cld-1928", status: "Online", color: GREEN },
                      { name: "Shard 3: Cold Storage", id: "sh-cld-9999", status: "Standby", color: GOLD },
                    ].map((shard, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" alignItems="center" mb={0.8}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <VuiBox sx={{ width: 8, height: 8, borderRadius: "50%",
                            background: shard.color, boxShadow: `0 0 6px ${shard.color}` }} />
                          <VuiBox>
                            <VuiTypography color="white" variant="caption" fontWeight="medium">{shard.name}</VuiTypography>
                            <VuiTypography color="text" variant="caption" display="block"
                              sx={{ fontFamily: "monospace", fontSize: "0.6rem" }}>{shard.id}</VuiTypography>
                          </VuiBox>
                        </VuiBox>
                        <VuiTypography variant="caption" sx={{ color: shard.color }}>{shard.status}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
                <Grid item xs={12} md={6}>
                  <VuiBox sx={miniBox(CYAN)}>
                    <VuiTypography color="white" variant="button" fontWeight="bold" mb={1} display="block">Security Policies</VuiTypography>
                    {[
                      "All trades require 2-of-3 shard consensus",
                      "Withdrawals to unknown addresses blocked",
                      "Transfers >$10k require cold shard approval",
                      "Risk heuristic check on every transaction",
                      "SHA-256 transaction hash verification",
                    ].map((p, i) => (
                      <VuiBox key={i} display="flex" alignItems="center" gap={1} mb={0.5}>
                        <IoLockClosed size={12} color={CYAN} />
                        <VuiTypography color="text" variant="caption">{p}</VuiTypography>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </Grid>
              </Grid>
            </Card>
          </VuiBox>
        )}

        {/* ═══════ SNACKBAR ═══════ */}
        <Snackbar open={snackbar.open} autoHideDuration={4000}
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
          <Alert severity={snackbar.severity} variant="filled"
            onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
            sx={{ borderRadius: "12px" }}>{snackbar.message}</Alert>
        </Snackbar>
      </VuiBox>
    </DashboardLayout>
  );
}

export default Compliance;

