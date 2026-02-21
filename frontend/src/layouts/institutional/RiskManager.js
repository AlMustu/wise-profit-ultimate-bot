import React, { useState, useEffect, useMemo, useCallback } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import LinearProgress from "@mui/material/LinearProgress";
import {
  IoShield, IoWarning, IoCheckmarkCircle, IoRefresh, IoStatsChart,
  IoAlertCircle, IoFlash, IoLockClosed, IoTrendingDown, IoWallet,
  IoSave, IoPause, IoPlay, IoSpeedometer, IoPulse, IoEllipse,
  IoSkull, IoHeart
} from "react-icons/io5";
import { ENDPOINTS, apiFetch, buildUrl } from "config/api";

// ─── Style constants ────────────────────────────────────────────────
const glassCard = {
  background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
  backdropFilter: "blur(40px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "16px",
};
const accentCard = (color) => ({
  ...glassCard,
  borderTop: `3px solid ${color}`,
});
const iconBox = (color) => ({
  width: 42, height: 42, borderRadius: "12px",
  display: "flex", alignItems: "center", justifyContent: "center",
  background: `linear-gradient(135deg, ${color}33, ${color}11)`,
  border: `1px solid ${color}44`,
});

// ─── Colors ─────────────────────────────────────────────────────────
const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";

function RiskManager() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState(null);
  const [success, setSuccess] = useState(null);

  // Risk Settings
  const [settings, setSettings] = useState({
    sizing_method: "fixed_dollar", fixed_amount: 100, risk_percent: 1.0,
    max_position_size: 1000, max_position_percent: 10,
    max_daily_loss: 500, max_daily_loss_percent: 5, max_drawdown: 15,
    max_consecutive_losses: 5, cooldown_minutes: 60, auto_resume: false,
    max_per_asset: 20, max_per_sector: 40, max_correlated_positions: 3,
    correlation_threshold: 0.7, max_open_positions: 10, initial_capital: 10000,
  });

  // Circuit Breaker
  const [circuitBreaker, setCircuitBreaker] = useState({
    triggered: false, trigger_reason: null, daily_pnl: 0,
    consecutive_losses: 0, trading_allowed: true,
  });

  // Exposure
  const [exposure, setExposure] = useState({
    portfolio_value: 0, open_positions: 0, asset_exposure: {},
    sector_exposure: {}, breaches: [], within_limits: true,
  });

  // VaR
  const [varData, setVarData] = useState({ has_data: false, historical_var: 0, var_percent: 0, portfolio_value: 0 });

  // CB Metrics (from institutional module)
  const [cbMetrics, setCbMetrics] = useState(null);

  // ── Styles ─────────────────────────────────────────────
  const inputStyle = {
    "& .MuiInputBase-input": { color: "white", fontSize: "0.9rem" },
    "& .MuiOutlinedInput-root": {
      bgcolor: "rgba(255,255,255,0.05)", borderRadius: "12px",
      "& fieldset": { borderColor: "rgba(255,255,255,0.1)" },
      "&:hover fieldset": { borderColor: "rgba(255,255,255,0.3)" },
      "&.Mui-focused fieldset": { borderColor: CYAN },
    },
  };
  const selectStyle = {
    minWidth: 140, color: "white !important", backgroundColor: "#0f1535 !important", borderRadius: "12px",
    "& .MuiSelect-select": { color: "white !important", backgroundColor: "transparent !important", fontWeight: "bold" },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.15)" },
    "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: CYAN },
    "& .MuiSvgIcon-root": { color: "white" },
  };
  const menuProps = { PaperProps: { sx: { bgcolor: "#1a1f37", color: "white", "& .MuiMenuItem-root": { color: "white", "&:hover": { bgcolor: "rgba(0,117,255,0.2)" }, "&.Mui-selected": { bgcolor: "rgba(0,117,255,0.3)" } } } } };

  // ── Fetch data ─────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, cbRes, expRes, varRes] = await Promise.allSettled([
        apiFetch(ENDPOINTS.RISK.SETTINGS),
        apiFetch(ENDPOINTS.RISK.CIRCUIT_BREAKER),
        apiFetch(ENDPOINTS.RISK.EXPOSURE),
        apiFetch(ENDPOINTS.RISK.VAR),
      ]);

      if (settingsRes.status === "fulfilled") {
        setSettings(settingsRes.value.settings || settingsRes.value);
        if (settingsRes.value.circuit_breaker_state) setCircuitBreaker(settingsRes.value.circuit_breaker_state);
      }
      if (cbRes.status === "fulfilled") {
        const cbd = cbRes.value;
        // Handle both institutional and legacy format
        if (cbd.status) {
          setCircuitBreaker({
            triggered: cbd.status.is_halted || false,
            trigger_reason: cbd.status.halt_reason || null,
            daily_pnl: cbd.status.daily_pnl || cbd.legacy_state?.daily_pnl || 0,
            consecutive_losses: cbd.status.consecutive_losses || cbd.legacy_state?.consecutive_losses || 0,
            trading_allowed: cbd.status.trading_allowed !== false,
          });
        } else {
          setCircuitBreaker(cbd);
        }
      }
      if (expRes.status === "fulfilled") setExposure(expRes.value);
      if (varRes.status === "fulfilled") setVarData(varRes.value);

      // Try metrics (optional - may not exist)
      try {
        const metricsRes = await apiFetch(ENDPOINTS.RISK.CIRCUIT_BREAKER_METRICS);
        setCbMetrics(metricsRes.metrics || null);
      } catch { /* silent - institutional module may not be installed */ }
    } catch (e) {
      console.error("Failed to fetch risk data:", e);
      setError("Failed to load risk data");
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); const iv = setInterval(fetchData, 30000); return () => clearInterval(iv); }, [fetchData]);

  // ── Save settings ──────────────────────────────────────
  const saveSettings = async () => {
    setSaving(true);
    setSuccess(null);
    try {
      const params = new URLSearchParams();
      Object.entries(settings).forEach(([k, v]) => params.append(k, v.toString()));
      const res = await fetch(buildUrl(`${ENDPOINTS.RISK.SETTINGS}?${params}`), { method: "PUT" });
      if (res.ok) { setSuccess("Settings saved"); await fetchData(); setTimeout(() => setSuccess(null), 3000); }
      else { const err = await res.json(); setError(`Save failed: ${err.detail || "Unknown"}`); }
    } catch (e) { setError(`Save error: ${e.message}`); }
    setSaving(false);
  };

  // ── Circuit breaker actions ────────────────────────────
  const resetCircuitBreaker = async () => {
    try { await fetch(buildUrl(ENDPOINTS.RISK.CIRCUIT_BREAKER_RESET), { method: "POST" }); fetchData(); } catch { }
  };
  const haltTrading = async () => {
    try { await fetch(buildUrl(`${ENDPOINTS.RISK.CIRCUIT_BREAKER_HALT}?reason=Manual%20halt%20from%20dashboard`), { method: "POST" }); fetchData(); } catch { }
  };
  const resumeTrading = async () => {
    try { await fetch(buildUrl(ENDPOINTS.RISK.CIRCUIT_BREAKER_RESUME), { method: "POST" }); fetchData(); } catch { }
  };

  const updateSetting = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  // ── Risk health score ──────────────────────────────────
  const riskHealth = useMemo(() => {
    let score = 100;
    if (circuitBreaker.triggered) score -= 40;
    if (!exposure.within_limits) score -= 20;
    if (exposure.breaches?.length > 0) score -= exposure.breaches.length * 5;
    if (circuitBreaker.consecutive_losses > 2) score -= circuitBreaker.consecutive_losses * 3;
    if (varData.has_data && varData.var_percent > 5) score -= 10;
    const dailyLossPct = settings.max_daily_loss > 0 ? (Math.abs(circuitBreaker.daily_pnl) / settings.max_daily_loss) * 100 : 0;
    if (dailyLossPct > 50) score -= 15;
    return Math.max(0, Math.min(100, score));
  }, [circuitBreaker, exposure, varData, settings]);

  const healthColor = riskHealth >= 80 ? GREEN : riskHealth >= 50 ? GOLD : RED;
  const healthLabel = riskHealth >= 80 ? "Healthy" : riskHealth >= 50 ? "Caution" : "Critical";

  // ══════════════════════ RENDER ══════════════════════════
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── Header ───────────────────────────────────── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(CYAN)}>
              <IoShield color={CYAN} size={22} />
            </VuiBox>
            <VuiBox>
              <VuiTypography variant="h4" color="white" fontWeight="bold">Risk Manager</VuiTypography>
              <VuiTypography variant="caption" color="text">
                Position sizing, circuit breakers & exposure limits
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiBox display="flex" gap={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={fetchData}
                sx={{ bgcolor: `${CYAN}12`, color: CYAN, "&:hover": { bgcolor: `${CYAN}25` } }}>
                <IoRefresh size={18} />
              </IconButton>
            </Tooltip>
            <VuiButton variant="contained" color="info" onClick={saveSettings} disabled={saving}
              sx={{ borderRadius: "12px", display: "flex", alignItems: "center", gap: 0.5 }}>
              <IoSave size={14} />
              {saving ? "Saving..." : "Save Settings"}
            </VuiButton>
          </VuiBox>
        </VuiBox>

        {/* Alerts */}
        {error && (
          <VuiBox mb={2} p={1.5} sx={{ bgcolor: `${RED}12`, border: `1px solid ${RED}`, borderRadius: "12px" }}>
            <VuiTypography color="error" variant="button">{error}</VuiTypography>
          </VuiBox>
        )}
        {success && (
          <VuiBox mb={2} p={1.5} sx={{ bgcolor: `${GREEN}12`, border: `1px solid ${GREEN}`, borderRadius: "12px" }}>
            <VuiTypography sx={{ color: GREEN }} variant="button">{success}</VuiTypography>
          </VuiBox>
        )}

        {/* ─── Risk Health + Quick Stats ────────────────── */}
        <Grid container spacing={2} mb={3}>
          {/* Risk Health Score */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(healthColor)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Risk Health</VuiTypography>
                  <IoHeart color={healthColor} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: healthColor, fontWeight: 700, fontSize: "1.6rem" }}>
                  {riskHealth}%
                </VuiTypography>
                <Chip label={healthLabel} size="small"
                  sx={{ height: 18, fontSize: "0.55rem", fontWeight: 600, bgcolor: `${healthColor}15`, color: healthColor }} />
              </VuiBox>
            </Card>
          </Grid>

          {/* Circuit Breaker */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(circuitBreaker.triggered ? RED : GREEN)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Circuit Breaker</VuiTypography>
                  {circuitBreaker.triggered ?
                    <IoLockClosed color={RED} size={16} /> :
                    <IoCheckmarkCircle color={GREEN} size={16} />}
                </VuiBox>
                <VuiTypography sx={{ color: circuitBreaker.triggered ? RED : GREEN, fontWeight: 700, fontSize: "1.1rem" }}>
                  {circuitBreaker.triggered ? "HALTED" : "ACTIVE"}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>
                  Daily P&L: <span style={{ color: circuitBreaker.daily_pnl >= 0 ? GREEN : RED }}>
                    {circuitBreaker.daily_pnl >= 0 ? "+" : ""}${(circuitBreaker.daily_pnl || 0).toFixed(2)}
                  </span>
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>

          {/* Exposure */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(exposure.within_limits ? GREEN : RED)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Exposure</VuiTypography>
                  <IoStatsChart color={exposure.within_limits ? GREEN : RED} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: "white", fontWeight: 700, fontSize: "1.1rem" }}>
                  {exposure.open_positions || 0} / {settings.max_open_positions}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>
                  Portfolio: ${(exposure.portfolio_value || 0).toLocaleString()}
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>

          {/* VaR */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(RED)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Value at Risk</VuiTypography>
                  <IoTrendingDown color={RED} size={16} />
                </VuiBox>
                {varData.has_data ? (
                  <>
                    <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "1.1rem" }}>
                      ${varData.historical_var?.toFixed(2) || "0.00"}
                    </VuiTypography>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>
                      95% Daily VaR ({varData.var_percent || 0}%)
                    </VuiTypography>
                  </>
                ) : (
                  <>
                    <VuiTypography sx={{ color: "#555", fontWeight: 700, fontSize: "1.1rem" }}>---</VuiTypography>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>
                      Need 10+ closed trades
                    </VuiTypography>
                  </>
                )}
              </VuiBox>
            </Card>
          </Grid>
        </Grid>

        {/* ─── Circuit Breaker Detail + Exposure ────────── */}
        <Grid container spacing={2} mb={3}>
          {/* Circuit Breaker Detail */}
          <Grid item xs={12} md={6}>
            <Card sx={{ ...glassCard, p: 2.5, height: "100%", borderLeft: `3px solid ${circuitBreaker.triggered ? RED : GREEN}` }}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center" gap={1}>
                  <VuiBox sx={iconBox(circuitBreaker.triggered ? RED : GREEN)}>
                    <IoFlash color={circuitBreaker.triggered ? RED : GREEN} size={18} />
                  </VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Circuit Breaker</VuiTypography>
                </VuiBox>
                <VuiBox display="flex" gap={0.5}>
                  {!circuitBreaker.triggered ? (
                    <Tooltip title="Emergency Halt">
                      <IconButton size="small" onClick={haltTrading}
                        sx={{ bgcolor: `${RED}15`, color: RED, "&:hover": { bgcolor: `${RED}30` } }}>
                        <IoPause size={14} />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <>
                      <Tooltip title="Resume Trading">
                        <IconButton size="small" onClick={resumeTrading}
                          sx={{ bgcolor: `${GREEN}15`, color: GREEN, "&:hover": { bgcolor: `${GREEN}30` } }}>
                          <IoPlay size={14} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Reset">
                        <IconButton size="small" onClick={resetCircuitBreaker}
                          sx={{ bgcolor: `${GOLD}15`, color: GOLD, "&:hover": { bgcolor: `${GOLD}30` } }}>
                          <IoRefresh size={14} />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </VuiBox>
              </VuiBox>

              {/* Daily Loss Usage Bar */}
              <VuiBox mb={2}>
                <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>Daily Loss Usage</VuiTypography>
                  <VuiTypography variant="caption" sx={{ fontSize: "0.65rem", color: circuitBreaker.daily_pnl < 0 ? RED : GREEN }}>
                    ${Math.abs(circuitBreaker.daily_pnl || 0).toFixed(2)} / ${settings.max_daily_loss}
                  </VuiTypography>
                </VuiBox>
                <LinearProgress variant="determinate"
                  value={Math.min((Math.abs(circuitBreaker.daily_pnl || 0) / Math.max(settings.max_daily_loss, 1)) * 100, 100)}
                  sx={{ height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                    "& .MuiLinearProgress-bar": { bgcolor: circuitBreaker.daily_pnl < -settings.max_daily_loss * 0.7 ? RED : circuitBreaker.daily_pnl < 0 ? GOLD : GREEN, borderRadius: 3 } }}
                />
              </VuiBox>

              {/* Consecutive Losses */}
              <VuiBox mb={2}>
                <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>Consecutive Losses</VuiTypography>
                  <VuiTypography variant="caption" sx={{ fontSize: "0.65rem", color: "white" }}>
                    {circuitBreaker.consecutive_losses || 0} / {settings.max_consecutive_losses}
                  </VuiTypography>
                </VuiBox>
                <VuiBox display="flex" gap={0.5}>
                  {Array.from({ length: settings.max_consecutive_losses }).map((_, i) => (
                    <VuiBox key={i} sx={{
                      flex: 1, height: 8, borderRadius: 2,
                      bgcolor: i < (circuitBreaker.consecutive_losses || 0) ? RED : "rgba(255,255,255,0.06)",
                      transition: "background 0.3s",
                    }} />
                  ))}
                </VuiBox>
              </VuiBox>

              {/* Trigger Reason */}
              {circuitBreaker.triggered && circuitBreaker.trigger_reason && (
                <VuiBox p={1.5} sx={{ bgcolor: `${RED}0D`, border: `1px solid ${RED}22`, borderRadius: "10px" }}>
                  <VuiBox display="flex" alignItems="center" gap={0.5}>
                    <IoWarning color={RED} size={14} />
                    <VuiTypography variant="caption" sx={{ color: RED, fontSize: "0.7rem" }}>
                      {circuitBreaker.trigger_reason}
                    </VuiTypography>
                  </VuiBox>
                </VuiBox>
              )}

              {/* CB Metrics (if institutional module available) */}
              {cbMetrics && (
                <VuiBox mt={2} display="grid" gridTemplateColumns="1fr 1fr 1fr" gap={1}>
                  <VuiBox textAlign="center" p={1} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "8px" }}>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Today</VuiTypography>
                    <VuiTypography variant="button" color="white" sx={{ fontSize: "0.8rem" }}>
                      {cbMetrics.total_trades_today || 0}
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox textAlign="center" p={1} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "8px" }}>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Win Rate</VuiTypography>
                    <VuiTypography variant="button" sx={{ color: (cbMetrics.win_rate || 0) >= 50 ? GREEN : RED, fontSize: "0.8rem" }}>
                      {(cbMetrics.win_rate || 0).toFixed(0)}%
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox textAlign="center" p={1} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "8px" }}>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Drawdown</VuiTypography>
                    <VuiTypography variant="button" sx={{ color: RED, fontSize: "0.8rem" }}>
                      {(cbMetrics.max_drawdown || 0).toFixed(1)}%
                    </VuiTypography>
                  </VuiBox>
                </VuiBox>
              )}
            </Card>
          </Grid>

          {/* Exposure Detail */}
          <Grid item xs={12} md={6}>
            <Card sx={{ ...glassCard, p: 2.5, height: "100%", borderLeft: `3px solid ${exposure.within_limits ? GREEN : RED}` }}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center" gap={1}>
                  <VuiBox sx={iconBox(GOLD)}>
                    <IoStatsChart color={GOLD} size={18} />
                  </VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Portfolio Exposure</VuiTypography>
                </VuiBox>
                {exposure.within_limits ? (
                  <Chip label="Within Limits" size="small" sx={{ height: 20, fontSize: "0.55rem", bgcolor: `${GREEN}15`, color: GREEN, fontWeight: 600 }} />
                ) : (
                  <Chip label="Limits Exceeded" size="small" sx={{ height: 20, fontSize: "0.55rem", bgcolor: `${RED}15`, color: RED, fontWeight: 600 }} />
                )}
              </VuiBox>

              {/* Sector Bars */}
              <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }} mb={1} display="block">
                Sector Allocation
              </VuiTypography>
              {Object.entries(exposure.sector_exposure || {}).map(([sector, pct]) => {
                const overLimit = pct > settings.max_per_sector;
                const barColor = overLimit ? RED : pct > settings.max_per_sector * 0.7 ? GOLD : CYAN;
                return (
                  <VuiBox key={sector} mb={1.5}>
                    <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                      <VuiTypography variant="caption" color="white" sx={{ fontSize: "0.7rem", fontWeight: 600 }}>
                        {sector}
                      </VuiTypography>
                      <VuiTypography variant="caption" sx={{ fontSize: "0.65rem", color: barColor, fontWeight: 600 }}>
                        {pct}% <span style={{ color: "#555" }}>/ {settings.max_per_sector}%</span>
                      </VuiTypography>
                    </VuiBox>
                    <LinearProgress variant="determinate" value={Math.min((pct / settings.max_per_sector) * 100, 100)}
                      sx={{ height: 5, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                        "& .MuiLinearProgress-bar": { bgcolor: barColor, borderRadius: 3 } }}
                    />
                  </VuiBox>
                );
              })}

              {/* Asset Exposure */}
              {Object.keys(exposure.asset_exposure || {}).length > 0 && (
                <VuiBox mt={2}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }} mb={1} display="block">
                    Per-Asset Exposure
                  </VuiTypography>
                  {Object.entries(exposure.asset_exposure).slice(0, 5).map(([symbol, data]) => {
                    const pct = data.percent || 0;
                    const overLimit = pct > settings.max_per_asset;
                    return (
                      <VuiBox key={symbol} display="flex" justifyContent="space-between" alignItems="center" mb={0.8}>
                        <VuiTypography variant="caption" color="white" sx={{ fontSize: "0.7rem", fontWeight: 600 }}>
                          {symbol}
                        </VuiTypography>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <VuiTypography variant="caption" sx={{ fontSize: "0.6rem", color: "#666" }}>
                            ${(data.value || 0).toFixed(0)}
                          </VuiTypography>
                          <Chip label={`${pct.toFixed(1)}%`} size="small"
                            sx={{ height: 18, fontSize: "0.5rem", fontWeight: 700,
                              bgcolor: overLimit ? `${RED}15` : `${CYAN}15`,
                              color: overLimit ? RED : CYAN }} />
                        </VuiBox>
                      </VuiBox>
                    );
                  })}
                </VuiBox>
              )}

              {/* Breaches */}
              {exposure.breaches?.length > 0 && (
                <VuiBox mt={2} p={1.5} sx={{ bgcolor: `${RED}0D`, border: `1px solid ${RED}22`, borderRadius: "10px" }}>
                  {exposure.breaches.map((b, i) => (
                    <VuiBox key={i} display="flex" alignItems="center" gap={0.5} mb={i < exposure.breaches.length - 1 ? 0.5 : 0}>
                      <IoWarning color={RED} size={11} />
                      <VuiTypography variant="caption" sx={{ color: RED, fontSize: "0.6rem" }}>{b}</VuiTypography>
                    </VuiBox>
                  ))}
                </VuiBox>
              )}
            </Card>
          </Grid>
        </Grid>

        {/* VaR Detail Row (only if we have data) */}
        {varData.has_data && (
          <Card sx={{ ...glassCard, p: 2.5, mb: 3 }}>
            <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
              <VuiBox sx={iconBox(RED)}>
                <IoTrendingDown color={RED} size={18} />
              </VuiBox>
              <VuiTypography variant="h6" color="white" fontWeight="bold">Value at Risk Analysis</VuiTypography>
            </VuiBox>
            <Grid container spacing={2}>
              <Grid item xs={6} md={2.4}>
                <VuiBox textAlign="center" p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>Historical VaR</VuiTypography>
                  <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "1.2rem" }}>
                    ${varData.historical_var?.toFixed(2)}
                  </VuiTypography>
                </VuiBox>
              </Grid>
              <Grid item xs={6} md={2.4}>
                <VuiBox textAlign="center" p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>Parametric VaR</VuiTypography>
                  <VuiTypography sx={{ color: ORANGE, fontWeight: 700, fontSize: "1.2rem" }}>
                    ${varData.parametric_var?.toFixed(2) || "---"}
                  </VuiTypography>
                </VuiBox>
              </Grid>
              <Grid item xs={6} md={2.4}>
                <VuiBox textAlign="center" p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>CVaR (Tail Risk)</VuiTypography>
                  <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "1.2rem" }}>
                    ${varData.conditional_var_cvar?.toFixed(2) || "---"}
                  </VuiTypography>
                </VuiBox>
              </Grid>
              <Grid item xs={6} md={2.4}>
                <VuiBox textAlign="center" p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>Return Vol</VuiTypography>
                  <VuiTypography sx={{ color: GOLD, fontWeight: 700, fontSize: "1.2rem" }}>
                    {varData.return_volatility || 0}%
                  </VuiTypography>
                </VuiBox>
              </Grid>
              <Grid item xs={6} md={2.4}>
                <VuiBox textAlign="center" p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>Sample Size</VuiTypography>
                  <VuiTypography sx={{ color: TEAL, fontWeight: 700, fontSize: "1.2rem" }}>
                    {varData.sample_size || 0}
                  </VuiTypography>
                </VuiBox>
              </Grid>
            </Grid>
            {varData.interpretation && (
              <VuiBox mt={2} p={1.5} sx={{ bgcolor: `${CYAN}08`, border: `1px solid ${CYAN}15`, borderRadius: "10px" }}>
                <VuiTypography variant="caption" sx={{ color: CYAN, fontSize: "0.7rem" }}>
                  {varData.interpretation}
                </VuiTypography>
              </VuiBox>
            )}
          </Card>
        )}

        {/* ─── Settings Panels ──────────────────────────── */}
        <Grid container spacing={2}>
          {/* Position Sizing */}
          <Grid item xs={12} md={6}>
            <Card sx={{ ...glassCard, p: 2.5, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2.5}>
                <VuiBox sx={iconBox(CYAN)}>
                  <IoWallet color={CYAN} size={18} />
                </VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Position Sizing</VuiTypography>
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">Starting Capital ($)</VuiTypography>
                <TextField type="number" value={settings.initial_capital || ""}
                  onChange={(e) => updateSetting("initial_capital", parseFloat(e.target.value) || 0)}
                  fullWidth sx={inputStyle} />
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">Sizing Method</VuiTypography>
                <Select value={settings.sizing_method} onChange={(e) => updateSetting("sizing_method", e.target.value)}
                  fullWidth sx={selectStyle} MenuProps={menuProps}>
                  <MenuItem value="fixed_dollar">Fixed Dollar Amount</MenuItem>
                  <MenuItem value="fixed_percent">Fixed % of Portfolio</MenuItem>
                  <MenuItem value="kelly">Kelly Criterion</MenuItem>
                  <MenuItem value="optimal_f">Optimal F (Risk-Based)</MenuItem>
                </Select>
              </VuiBox>

              {settings.sizing_method === "fixed_dollar" && (
                <VuiBox mb={2.5}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">Fixed Amount ($)</VuiTypography>
                  <TextField type="number" value={settings.fixed_amount || ""}
                    onChange={(e) => updateSetting("fixed_amount", parseFloat(e.target.value) || 0)}
                    fullWidth sx={inputStyle} />
                </VuiBox>
              )}

              {(settings.sizing_method === "fixed_percent" || settings.sizing_method === "optimal_f") && (
                <VuiBox mb={2.5}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Risk per Trade: <span style={{ color: CYAN, fontWeight: 700 }}>{settings.risk_percent}%</span>
                  </VuiTypography>
                  <Slider value={settings.risk_percent} onChange={(e, val) => updateSetting("risk_percent", val)}
                    min={0.1} max={5} step={0.1}
                    sx={{ color: CYAN, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </VuiBox>
              )}

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">Max Position Size ($)</VuiTypography>
                <TextField type="number" value={settings.max_position_size || ""}
                  onChange={(e) => updateSetting("max_position_size", parseFloat(e.target.value) || 0)}
                  fullWidth sx={inputStyle} />
              </VuiBox>

              <VuiBox>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                  Max Position (% of Portfolio): <span style={{ color: CYAN, fontWeight: 700 }}>{settings.max_position_percent}%</span>
                </VuiTypography>
                <Slider value={settings.max_position_percent || 10} onChange={(e, val) => updateSetting("max_position_percent", val)}
                  min={1} max={50} step={1}
                  sx={{ color: CYAN, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                    "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                />
              </VuiBox>
            </Card>
          </Grid>

          {/* Circuit Breakers Settings */}
          <Grid item xs={12} md={6}>
            <Card sx={{ ...glassCard, p: 2.5, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2.5}>
                <VuiBox sx={iconBox(RED)}>
                  <IoAlertCircle color={RED} size={18} />
                </VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Circuit Breaker Rules</VuiTypography>
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">Max Daily Loss ($)</VuiTypography>
                <TextField type="number" value={settings.max_daily_loss || ""}
                  onChange={(e) => updateSetting("max_daily_loss", parseFloat(e.target.value) || 0)}
                  fullWidth sx={inputStyle} />
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                  Max Drawdown Before Pause: <span style={{ color: RED, fontWeight: 700 }}>{settings.max_drawdown}%</span>
                </VuiTypography>
                <Slider value={settings.max_drawdown || 15} onChange={(e, val) => updateSetting("max_drawdown", val)}
                  min={5} max={30} step={1}
                  sx={{ color: RED, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                    "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                />
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                  Max Consecutive Losses: <span style={{ color: RED, fontWeight: 700 }}>{settings.max_consecutive_losses}</span>
                </VuiTypography>
                <Slider value={settings.max_consecutive_losses || 5} onChange={(e, val) => updateSetting("max_consecutive_losses", val)}
                  min={2} max={10} step={1}
                  sx={{ color: RED, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                    "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                />
              </VuiBox>

              <VuiBox mb={2.5}>
                <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                  Cooldown Period: <span style={{ color: GOLD, fontWeight: 700 }}>{settings.cooldown_minutes} min</span>
                </VuiTypography>
                <Slider value={settings.cooldown_minutes || 60} onChange={(e, val) => updateSetting("cooldown_minutes", val)}
                  min={0} max={480} step={15}
                  sx={{ color: GOLD, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                    "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                />
              </VuiBox>

              <VuiBox display="flex" justifyContent="space-between" alignItems="center"
                sx={{ p: 1.5, bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                <VuiBox>
                  <VuiTypography variant="button" color="text" sx={{ fontSize: "0.8rem" }}>Auto-Resume After Cooldown</VuiTypography>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem", display: "block" }}>
                    Automatically resume trading when cooldown expires
                  </VuiTypography>
                </VuiBox>
                <Switch checked={settings.auto_resume || false}
                  onChange={(e) => updateSetting("auto_resume", e.target.checked)}
                  sx={{ "& .MuiSwitch-switchBase.Mui-checked": { color: GREEN },
                    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: GREEN } }}
                />
              </VuiBox>
            </Card>
          </Grid>

          {/* Exposure Limits Settings */}
          <Grid item xs={12}>
            <Card sx={{ ...glassCard, p: 2.5 }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2.5}>
                <VuiBox sx={iconBox(GOLD)}>
                  <IoSpeedometer color={GOLD} size={18} />
                </VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Exposure Limits</VuiTypography>
              </VuiBox>

              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Max Per Asset: <span style={{ color: GOLD, fontWeight: 700 }}>{settings.max_per_asset}%</span>
                  </VuiTypography>
                  <Slider value={settings.max_per_asset || 20} onChange={(e, val) => updateSetting("max_per_asset", val)}
                    min={5} max={50} step={1}
                    sx={{ color: GOLD, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Max Per Sector: <span style={{ color: GOLD, fontWeight: 700 }}>{settings.max_per_sector}%</span>
                  </VuiTypography>
                  <Slider value={settings.max_per_sector || 40} onChange={(e, val) => updateSetting("max_per_sector", val)}
                    min={10} max={80} step={5}
                    sx={{ color: GOLD, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Max Open Positions: <span style={{ color: GOLD, fontWeight: 700 }}>{settings.max_open_positions}</span>
                  </VuiTypography>
                  <Slider value={settings.max_open_positions || 10} onChange={(e, val) => updateSetting("max_open_positions", val)}
                    min={1} max={30} step={1}
                    sx={{ color: GOLD, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Max Correlated Positions: <span style={{ color: CYAN, fontWeight: 700 }}>{settings.max_correlated_positions}</span>
                  </VuiTypography>
                  <Slider value={settings.max_correlated_positions || 3} onChange={(e, val) => updateSetting("max_correlated_positions", val)}
                    min={1} max={10} step={1}
                    sx={{ color: CYAN, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">
                    Correlation Threshold: <span style={{ color: CYAN, fontWeight: 700 }}>{settings.correlation_threshold}</span>
                  </VuiTypography>
                  <Slider value={settings.correlation_threshold || 0.7} onChange={(e, val) => updateSetting("correlation_threshold", val)}
                    min={0.5} max={0.95} step={0.05}
                    sx={{ color: CYAN, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
                      "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" } }}
                  />
                </Grid>
              </Grid>
            </Card>
          </Grid>
        </Grid>
      </VuiBox>
      <Footer />
    </DashboardLayout>
  );
}

export default RiskManager;
