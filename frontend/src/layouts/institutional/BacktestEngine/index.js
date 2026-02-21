import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useHistory, useLocation } from "react-router-dom";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import ListSubheader from "@mui/material/ListSubheader";
import Slider from "@mui/material/Slider";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import {
  IoBuild, IoPlay, IoTrendingUp, IoTrendingDown, IoStatsChart,
  IoCheckmarkCircle, IoCloseCircle, IoRefresh, IoDownload,
  IoDocument, IoFlask, IoTime, IoWallet, IoSpeedometer,
  IoSwapVertical, IoAnalytics, IoList, IoPulse, IoRocket, IoCode,
} from "react-icons/io5";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Title, Tooltip as ChartTooltip, Legend, Filler,
} from "chart.js";
import { ENDPOINTS, apiFetch, buildUrl } from "config/api";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, ChartTooltip, Legend, Filler);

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

const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";

function BacktestEngine() {
  const history = useHistory();
  const location = useLocation();
  const [running, setRunning]       = useState(false);
  const [results, setResults]       = useState(null);
  const [strategies, setStrategies] = useState([]);
  const [btHistory, setBtHistory]   = useState([]);
  const [error, setError]           = useState(null);
  const [tab, setTab]               = useState("results"); // results | trades | monte
  const [monte, setMonte]           = useState(null);
  const [monteLoading, setMonteLoading] = useState(false);

  // Support deep-link from Genesis Console: /backtest?strategy=custom:xxx&symbol=BTC/USDT
  const queryParams = new URLSearchParams(location.search);
  const presetStrategy = queryParams.get("strategy");
  const presetSymbol   = queryParams.get("symbol");

  const [config, setConfig] = useState({
    symbol: presetSymbol || "BTC/USDT", timeframe: "1h", initial_capital: 10000,
    position_size_pct: 10, stop_loss_pct: 2, take_profit_pct: 4,
    strategy: presetStrategy || "scanner_confluence", num_candles: 500,
  });

  // ── Shared styles ──────────────────────────────────────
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
  const sliderSx = (color) => ({
    color, "& .MuiSlider-thumb": { bgcolor: "white", width: 16, height: 16 },
    "& .MuiSlider-track": { height: 4 }, "& .MuiSlider-rail": { height: 4, bgcolor: "rgba(255,255,255,0.08)" },
  });

  // ── Data loading ───────────────────────────────────────
  const loadInit = useCallback(async () => {
    try {
      const [stratRes, histRes] = await Promise.allSettled([
        apiFetch(ENDPOINTS.BACKTEST.STRATEGIES),
        apiFetch(ENDPOINTS.BACKTEST.HISTORY),
      ]);
      if (stratRes.status === "fulfilled") setStrategies(stratRes.value.strategies || []);
      if (histRes.status === "fulfilled") setBtHistory(histRes.value.backtests || []);
    } catch { }
  }, []);

  useEffect(() => { loadInit(); }, [loadInit]);

  // ── Run backtest ───────────────────────────────────────
  const runSimulation = async () => {
    setRunning(true); setResults(null); setError(null); setMonte(null); setTab("results");
    try {
      const params = new URLSearchParams();
      Object.entries(config).forEach(([k, v]) => params.append(k, v.toString()));
      const res = await fetch(buildUrl(`${ENDPOINTS.BACKTEST.RUN}?${params}`), { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setResults(data);
        // Refresh history
        try {
          const histData = await apiFetch(ENDPOINTS.BACKTEST.HISTORY);
          setBtHistory(histData.backtests || []);
        } catch { }
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || "Backtest failed");
      }
    } catch (e) { setError(e.message); }
    setRunning(false);
  };

  // ── Monte Carlo ────────────────────────────────────────
  const runMonteCarlo = async () => {
    if (!results?.backtest_id) return;
    setMonteLoading(true);
    try {
      const data = await apiFetch(ENDPOINTS.BACKTEST.ANALYZE(results.backtest_id));
      setMonte(data.error ? null : data);
      setTab("monte");
    } catch { }
    setMonteLoading(false);
  };

  // ── Export helpers ─────────────────────────────────────
  const downloadCSV = () => {
    if (!results?.backtest_id) return;
    window.open(buildUrl(ENDPOINTS.BACKTEST.CSV(results.backtest_id)));
  };
  const downloadPDF = () => {
    if (!results?.backtest_id) return;
    window.open(buildUrl(ENDPOINTS.BACKTEST.REPORT(results.backtest_id)));
  };

  // ── Chart data ─────────────────────────────────────────
  const equityChartData = useMemo(() => {
    if (!results?.equity_curve?.length) return null;
    // Sample down for large datasets
    const curve = results.equity_curve;
    const step = Math.max(1, Math.floor(curve.length / 300));
    const sampled = curve.filter((_, i) => i % step === 0 || i === curve.length - 1);
    const color = results.net_profit >= 0 ? GREEN : RED;
    return {
      labels: sampled.map((_, i) => i * step + 1),
      datasets: [{
        label: "Equity", data: sampled,
        borderColor: color, backgroundColor: `${color}15`,
        fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2,
      }],
    };
  }, [results]);

  const chartOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { mode: "index", intersect: false } },
    scales: {
      x: { display: false },
      y: { grid: { color: "rgba(255,255,255,0.04)" }, ticks: { color: "#555", callback: (v) => `$${v.toLocaleString()}` } },
    },
    interaction: { mode: "nearest", axis: "x", intersect: false },
  };

  // ── Metric helper ──────────────────────────────────────
  const MetricCard = ({ label, value, sub, color = "white", icon }) => (
    <VuiBox p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", textAlign: "center" }}>
      {icon && <VuiBox mb={0.3}>{icon}</VuiBox>}
      <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>{label}</VuiTypography>
      <VuiTypography sx={{ color, fontWeight: 700, fontSize: "1.15rem" }}>{value}</VuiTypography>
      {sub && <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>{sub}</VuiTypography>}
    </VuiBox>
  );

  // ══════════════════════ RENDER ══════════════════════════
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── Header ──────────────────────────────────── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(CYAN)}>
              <IoBuild color={CYAN} size={22} />
            </VuiBox>
            <VuiBox>
              <VuiTypography variant="h4" color="white" fontWeight="bold">Backtest Engine</VuiTypography>
              <VuiTypography variant="caption" color="text">
                Test strategies against real historical data with full simulation
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiBox display="flex" gap={1}>
            {results?.backtest_id && (
              <>
                <Tooltip title="Export CSV">
                  <IconButton onClick={downloadCSV}
                    sx={{ bgcolor: `${TEAL}12`, color: TEAL, "&:hover": { bgcolor: `${TEAL}25` } }}>
                    <IoDownload size={16} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="PDF Report">
                  <IconButton onClick={downloadPDF}
                    sx={{ bgcolor: `${PURPLE}12`, color: PURPLE, "&:hover": { bgcolor: `${PURPLE}25` } }}>
                    <IoDocument size={16} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Monte Carlo Stress Test">
                  <IconButton onClick={runMonteCarlo} disabled={monteLoading}
                    sx={{ bgcolor: `${GOLD}12`, color: GOLD, "&:hover": { bgcolor: `${GOLD}25` } }}>
                    <IoFlask size={16} />
                  </IconButton>
                </Tooltip>
              </>
            )}
            <VuiButton variant="contained" color="info" onClick={runSimulation} disabled={running}
              sx={{ borderRadius: "12px", display: "flex", alignItems: "center", gap: 0.5 }}>
              <IoPlay size={14} />
              {running ? "Simulating..." : "Run Backtest"}
            </VuiButton>
          </VuiBox>
        </VuiBox>

        {/* Error */}
        {error && (
          <VuiBox mb={2} p={1.5} sx={{ bgcolor: `${RED}12`, border: `1px solid ${RED}`, borderRadius: "12px" }}>
            <VuiTypography color="error" variant="button">{error}</VuiTypography>
          </VuiBox>
        )}

        <Grid container spacing={2}>
          {/* ─── Config Panel ─────────────────────────── */}
          <Grid item xs={12} lg={3}>
            <Card sx={{ ...glassCard, p: 2.5, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2.5}>
                <VuiBox sx={iconBox(CYAN)}>
                  <IoSpeedometer color={CYAN} size={16} />
                </VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Parameters</VuiTypography>
              </VuiBox>

              <VuiBox display="flex" flexDirection="column" gap={2}>
                <VuiBox>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">Symbol</VuiTypography>
                  <TextField value={config.symbol}
                    onChange={(e) => setConfig({ ...config, symbol: e.target.value })}
                    fullWidth size="small" sx={inputStyle} />
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">Strategy</VuiTypography>
                  <Select value={config.strategy}
                    onChange={(e) => setConfig({ ...config, strategy: e.target.value })}
                    fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                    {(() => {
                      const cats = {};
                      strategies.forEach((s) => { if (!cats[s.category]) cats[s.category] = []; cats[s.category].push(s); });
                      const items = [];
                      Object.entries(cats).forEach(([cat, strats]) => {
                        items.push(<ListSubheader key={cat} sx={{ bgcolor: "#0d1130", color: GOLD, fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", lineHeight: "28px" }}>{cat}</ListSubheader>);
                        strats.forEach((s) => items.push(<MenuItem key={s.id} value={s.id} sx={{ pl: 3, fontSize: "0.8rem" }}>{s.name}</MenuItem>));
                      });
                      if (items.length === 0) strategies.forEach((s) => items.push(<MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>));
                      return items;
                    })()}
                  </Select>
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">Timeframe</VuiTypography>
                  <Select value={config.timeframe}
                    onChange={(e) => setConfig({ ...config, timeframe: e.target.value })}
                    fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                    {[["5m","5 Min"],["15m","15 Min"],["1h","1 Hour"],["4h","4 Hour"],["1D","1 Day"]].map(([v,l]) => (
                      <MenuItem key={v} value={v}>{l}</MenuItem>
                    ))}
                  </Select>
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" mb={0.5} display="block">Initial Capital ($)</VuiTypography>
                  <TextField type="number" value={config.initial_capital}
                    onChange={(e) => setConfig({ ...config, initial_capital: parseFloat(e.target.value) || 0 })}
                    fullWidth size="small" sx={inputStyle} />
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" display="block">
                    Position Size: <span style={{ color: CYAN, fontWeight: 700 }}>{config.position_size_pct}%</span>
                  </VuiTypography>
                  <Slider value={config.position_size_pct}
                    onChange={(e, v) => setConfig({ ...config, position_size_pct: v })}
                    min={1} max={50} sx={sliderSx(CYAN)} />
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" display="block">
                    Stop Loss: <span style={{ color: RED, fontWeight: 700 }}>{config.stop_loss_pct}%</span>
                  </VuiTypography>
                  <Slider value={config.stop_loss_pct}
                    onChange={(e, v) => setConfig({ ...config, stop_loss_pct: v })}
                    min={0.5} max={10} step={0.5} sx={sliderSx(RED)} />
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" display="block">
                    Take Profit: <span style={{ color: GREEN, fontWeight: 700 }}>{config.take_profit_pct}%</span>
                  </VuiTypography>
                  <Slider value={config.take_profit_pct}
                    onChange={(e, v) => setConfig({ ...config, take_profit_pct: v })}
                    min={1} max={20} step={0.5} sx={sliderSx(GREEN)} />
                </VuiBox>

                <VuiBox>
                  <VuiTypography variant="caption" color="text" display="block">
                    Data Points: <span style={{ color: GOLD, fontWeight: 700 }}>{config.num_candles}</span>
                  </VuiTypography>
                  <Slider value={config.num_candles}
                    onChange={(e, v) => setConfig({ ...config, num_candles: v })}
                    min={100} max={2000} step={100} sx={sliderSx(GOLD)} />
                </VuiBox>
              </VuiBox>

              {/* Strategy descriptions */}
              {strategies.length > 0 && (
                <VuiBox mt={2} p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "10px" }}>
                  <VuiTypography variant="caption" sx={{ color: CYAN, fontSize: "0.6rem" }}>
                    {strategies.find((s) => s.id === config.strategy)?.description || ""}
                  </VuiTypography>
                </VuiBox>
              )}

              {/* AI Strategy Generator Link */}
              <VuiBox mt={2} p={2} sx={{
                background: "linear-gradient(135deg, rgba(255,179,0,0.08) 0%, rgba(255,179,0,0.02) 100%)",
                border: "1px solid rgba(255,179,0,0.2)", borderRadius: "12px",
              }}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                  <IoRocket size={14} color="#FFB300" />
                  <VuiTypography variant="caption" sx={{ color: "#FFB300", fontWeight: 700, fontSize: "0.65rem" }}>
                    AI STRATEGY GENERATOR
                  </VuiTypography>
                </VuiBox>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem", display: "block", mb: 1.5 }}>
                  Build custom strategies with natural language using the Genesis AI engine, then test them here against any asset.
                </VuiTypography>
                <VuiButton
                  variant="outlined" size="small" fullWidth
                  onClick={() => history.push("/citadel")}
                  sx={{
                    borderColor: "rgba(255,179,0,0.4)", color: "#FFB300", fontSize: "0.65rem",
                    borderRadius: "10px", py: 0.6,
                    "&:hover": { borderColor: "#FFB300", bgcolor: "rgba(255,179,0,0.08)" },
                  }}>
                  <IoCode size={13} style={{ marginRight: 6 }} />
                  Open Genesis Code Factory
                </VuiButton>
                {strategies.filter(s => s.category === "AI-Generated").length > 0 && (
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem", mt: 1, display: "block", textAlign: "center" }}>
                    {strategies.filter(s => s.category === "AI-Generated").length} AI strategies available to test
                  </VuiTypography>
                )}
              </VuiBox>
            </Card>
          </Grid>

          {/* ─── Results Panel ────────────────────────── */}
          <Grid item xs={12} lg={9}>
            <Card sx={{ ...glassCard, p: 2.5, minHeight: "70vh", display: "flex", flexDirection: "column" }}>
              {running ? (
                /* Loading state */
                <VuiBox display="flex" flexDirection="column" alignItems="center" justifyContent="center" flex={1}>
                  <VuiBox sx={{ ...iconBox(CYAN), width: 64, height: 64, mb: 2 }}>
                    <IoBuild size={28} color={CYAN} />
                  </VuiBox>
                  <VuiTypography color="white" variant="h6" mb={1}>Simulating...</VuiTypography>
                  <VuiTypography variant="caption" color="text" mb={2}>
                    Crunching {config.num_candles} candles of {config.symbol} data
                  </VuiTypography>
                  <LinearProgress sx={{ width: 200, height: 4, borderRadius: 2, bgcolor: "rgba(255,255,255,0.06)",
                    "& .MuiLinearProgress-bar": { bgcolor: CYAN, borderRadius: 2 } }} />
                </VuiBox>
              ) : results ? (
                <VuiBox>
                  {/* ── Summary Header ──────────────────── */}
                  <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <VuiBox display="flex" alignItems="center" gap={1}>
                      <VuiTypography color="white" variant="h5" fontWeight="bold">Results</VuiTypography>
                      <Chip label={results.net_profit >= 0 ? "PROFITABLE" : "LOSS"} size="small"
                        sx={{ height: 22, fontSize: "0.6rem", fontWeight: 700,
                          bgcolor: results.net_profit >= 0 ? `${GREEN}15` : `${RED}15`,
                          color: results.net_profit >= 0 ? GREEN : RED }} />
                    </VuiBox>
                    <VuiBox display="flex" gap={0.5}>
                      {[
                        { key: "results", label: "Overview", icon: <IoAnalytics size={13} /> },
                        { key: "trades",  label: "Trades",   icon: <IoList size={13} /> },
                        ...(monte ? [{ key: "monte", label: "Stress Test", icon: <IoFlask size={13} /> }] : []),
                      ].map((t) => (
                        <Chip key={t.key} label={t.label} icon={t.icon} size="small" onClick={() => setTab(t.key)}
                          sx={{ height: 24, fontSize: "0.6rem", fontWeight: 600,
                            bgcolor: tab === t.key ? `${CYAN}20` : "rgba(255,255,255,0.04)",
                            color: tab === t.key ? CYAN : "#888",
                            cursor: "pointer", "& .MuiChip-icon": { color: "inherit" } }} />
                      ))}
                    </VuiBox>
                  </VuiBox>

                  {/* Caption */}
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }} mb={2} display="block">
                    {results.config?.symbol} | {results.config?.strategy} | {results.candles_processed || results.equity_curve?.length || 0} candles | {results.signals_generated || 0} signals
                  </VuiTypography>

                  {tab === "results" && (
                    <>
                      {/* ── Key Metrics Row ─────────────── */}
                      <Grid container spacing={1.5} mb={2}>
                        <Grid item xs={6} md={3}>
                          <MetricCard label="Net Profit" color={results.net_profit >= 0 ? GREEN : RED}
                            value={`${results.net_profit >= 0 ? "+" : ""}${results.net_profit_pct}%`}
                            sub={`$${results.net_profit?.toLocaleString()}`} />
                        </Grid>
                        <Grid item xs={6} md={3}>
                          <MetricCard label="Win Rate" color={results.win_rate >= 50 ? GREEN : GOLD}
                            value={`${results.win_rate}%`}
                            sub={`${results.winning_trades}W / ${results.losing_trades}L`} />
                        </Grid>
                        <Grid item xs={6} md={3}>
                          <MetricCard label="Profit Factor" color={results.profit_factor >= 1.5 ? GREEN : results.profit_factor >= 1 ? GOLD : RED}
                            value={results.profit_factor?.toFixed(2)}
                            sub={`${results.total_trades} trades`} />
                        </Grid>
                        <Grid item xs={6} md={3}>
                          <MetricCard label="Max Drawdown" color={RED}
                            value={`-${results.max_drawdown_pct}%`}
                            sub={`$${results.max_drawdown}`} />
                        </Grid>
                      </Grid>

                      {/* ── Equity Curve ─────────────────── */}
                      <VuiBox height={220} mb={2} p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.02)", borderRadius: "12px" }}>
                        {equityChartData && <Line data={equityChartData} options={chartOptions} />}
                      </VuiBox>

                      {/* ── Risk-Adjusted Ratios ────────── */}
                      <Grid container spacing={1.5} mb={2}>
                        <Grid item xs={4}>
                          <MetricCard label="Sharpe Ratio"
                            color={results.sharpe_ratio > 1 ? GREEN : results.sharpe_ratio > 0 ? GOLD : RED}
                            value={results.sharpe_ratio?.toFixed(2) || "0"}
                            sub={results.sharpe_ratio > 2 ? "Excellent" : results.sharpe_ratio > 1 ? "Good" : results.sharpe_ratio > 0 ? "Fair" : "Poor"} />
                        </Grid>
                        <Grid item xs={4}>
                          <MetricCard label="Sortino Ratio"
                            color={results.sortino_ratio > 1.5 ? GREEN : results.sortino_ratio > 0 ? GOLD : RED}
                            value={results.sortino_ratio?.toFixed(2) || "0"}
                            sub="Downside risk" />
                        </Grid>
                        <Grid item xs={4}>
                          <MetricCard label="Calmar Ratio"
                            color={results.calmar_ratio > 1 ? GREEN : results.calmar_ratio > 0 ? GOLD : RED}
                            value={results.calmar_ratio?.toFixed(2) || "0"}
                            sub="Return / Drawdown" />
                        </Grid>
                      </Grid>

                      {/* ── Trade Stats ──────────────────── */}
                      <VuiBox p={2} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                        <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }} mb={1.5} display="block">
                          Trade Statistics
                        </VuiTypography>
                        <Grid container spacing={1.5}>
                          <Grid item xs={6} md={3}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Avg Win</VuiTypography>
                            <VuiTypography sx={{ color: GREEN, fontWeight: 700, fontSize: "0.95rem" }}>
                              ${results.avg_win?.toFixed(2) || "0"}
                            </VuiTypography>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Avg Loss</VuiTypography>
                            <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "0.95rem" }}>
                              ${Math.abs(results.avg_loss || 0).toFixed(2)}
                            </VuiTypography>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Largest Win</VuiTypography>
                            <VuiTypography sx={{ color: GREEN, fontWeight: 700, fontSize: "0.95rem" }}>
                              ${results.largest_win?.toFixed(2) || "0"}
                            </VuiTypography>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>Largest Loss</VuiTypography>
                            <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "0.95rem" }}>
                              ${Math.abs(results.largest_loss || 0).toFixed(2)}
                            </VuiTypography>
                          </Grid>
                        </Grid>

                        {/* Win/Loss visual bar */}
                        <VuiBox mt={1.5}>
                          <VuiBox display="flex" height={8} borderRadius={4} overflow="hidden">
                            <VuiBox sx={{ width: `${results.win_rate || 0}%`, bgcolor: GREEN, transition: "width 0.5s" }} />
                            <VuiBox sx={{ flex: 1, bgcolor: RED }} />
                          </VuiBox>
                          <VuiBox display="flex" justifyContent="space-between" mt={0.5}>
                            <VuiTypography variant="caption" sx={{ color: GREEN, fontSize: "0.55rem" }}>
                              {results.winning_trades} Wins ({results.win_rate}%)
                            </VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: RED, fontSize: "0.55rem" }}>
                              {results.losing_trades} Losses ({(100 - results.win_rate).toFixed(1)}%)
                            </VuiTypography>
                          </VuiBox>
                        </VuiBox>
                      </VuiBox>
                    </>
                  )}

                  {tab === "trades" && (
                    /* ── Trade List Tab ──────────────────── */
                    <VuiBox sx={{ maxHeight: 480, overflow: "auto", borderRadius: "12px",
                      "&::-webkit-scrollbar": { width: 4 },
                      "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.1)", borderRadius: 2 } }}>
                      <TableContainer>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              {["#", "Side", "Entry", "Exit", "Qty", "P&L", "Reason"].map((h) => (
                                <TableCell key={h} sx={{ color: "#555", borderColor: "rgba(255,255,255,0.04)", fontSize: "0.65rem", fontWeight: 600 }}>
                                  {h}
                                </TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {(results.trades || []).map((t, i) => (
                              <TableRow key={i} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                                <TableCell sx={{ color: "#666", borderColor: "rgba(255,255,255,0.03)", fontSize: "0.7rem" }}>
                                  {i + 1}
                                </TableCell>
                                <TableCell sx={{ borderColor: "rgba(255,255,255,0.03)" }}>
                                  <Chip label={t.side} size="small" sx={{ height: 18, fontSize: "0.55rem", fontWeight: 700,
                                    bgcolor: t.side === "BUY" ? `${GREEN}15` : `${RED}15`,
                                    color: t.side === "BUY" ? GREEN : RED }} />
                                </TableCell>
                                <TableCell sx={{ color: "white", borderColor: "rgba(255,255,255,0.03)", fontSize: "0.7rem" }}>
                                  ${t.entry_price?.toFixed(2)}
                                </TableCell>
                                <TableCell sx={{ color: "white", borderColor: "rgba(255,255,255,0.03)", fontSize: "0.7rem" }}>
                                  ${t.exit_price?.toFixed(2)}
                                </TableCell>
                                <TableCell sx={{ color: "#888", borderColor: "rgba(255,255,255,0.03)", fontSize: "0.7rem" }}>
                                  {t.qty?.toFixed(4)}
                                </TableCell>
                                <TableCell sx={{ color: t.pnl_cash >= 0 ? GREEN : RED, fontWeight: 700,
                                  borderColor: "rgba(255,255,255,0.03)", fontSize: "0.7rem" }}>
                                  {t.pnl_cash >= 0 ? "+" : ""}${t.pnl_cash?.toFixed(2)}
                                </TableCell>
                                <TableCell sx={{ borderColor: "rgba(255,255,255,0.03)" }}>
                                  <Chip label={t.exit_reason} size="small" sx={{ height: 18, fontSize: "0.5rem", fontWeight: 600,
                                    bgcolor: t.exit_reason === "TP" ? `${GREEN}12` : `${RED}12`,
                                    color: t.exit_reason === "TP" ? GREEN : RED }} />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                      {(!results.trades || results.trades.length === 0) && (
                        <VuiBox textAlign="center" py={4}>
                          <VuiTypography variant="caption" color="text">No trades executed</VuiTypography>
                        </VuiBox>
                      )}
                    </VuiBox>
                  )}

                  {tab === "monte" && monte && (
                    /* ── Monte Carlo Tab ────────────────── */
                    <VuiBox>
                      <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                        <VuiBox sx={iconBox(GOLD)}>
                          <IoFlask color={GOLD} size={16} />
                        </VuiBox>
                        <VuiTypography variant="h6" color="white" fontWeight="bold">Monte Carlo Stress Test</VuiTypography>
                      </VuiBox>
                      <Grid container spacing={1.5}>
                        {[
                          { label: "Simulations", value: monte.simulations || 1000, color: CYAN },
                          { label: "Median Final", value: `$${(monte.median_final_balance || 0).toLocaleString()}`, color: GREEN },
                          { label: "5th Percentile", value: `$${(monte.percentile_5 || 0).toLocaleString()}`, color: RED },
                          { label: "95th Percentile", value: `$${(monte.percentile_95 || 0).toLocaleString()}`, color: GREEN },
                          { label: "P(Profit)", value: `${(monte.probability_of_profit || 0).toFixed(1)}%`, color: monte.probability_of_profit >= 50 ? GREEN : RED },
                          { label: "P(Ruin < 50%)", value: `${(monte.probability_of_ruin || 0).toFixed(1)}%`, color: monte.probability_of_ruin < 10 ? GREEN : RED },
                        ].map((m, i) => (
                          <Grid item xs={6} md={4} key={i}>
                            <MetricCard label={m.label} value={m.value} color={m.color} />
                          </Grid>
                        ))}
                      </Grid>
                    </VuiBox>
                  )}
                </VuiBox>
              ) : (
                /* Empty state */
                <VuiBox display="flex" flexDirection="column" alignItems="center" justifyContent="center" flex={1}>
                  <VuiBox sx={{ ...iconBox("#333"), width: 80, height: 80, mb: 2 }}>
                    <IoStatsChart size={36} color="#444" />
                  </VuiBox>
                  <VuiTypography color="white" variant="h6" mb={0.5}>Ready to Simulate</VuiTypography>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>
                    Configure parameters and click Run Backtest
                  </VuiTypography>
                </VuiBox>
              )}
            </Card>
          </Grid>
        </Grid>

        {/* ─── History ─────────────────────────────────── */}
        {history.length > 0 && (
          <Card sx={{ ...glassCard, p: 2.5, mt: 2 }}>
            <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
              <VuiBox sx={iconBox(PURPLE)}>
                <IoTime color={PURPLE} size={16} />
              </VuiBox>
              <VuiTypography variant="h6" color="white" fontWeight="bold">Recent Backtests</VuiTypography>
              <Chip label={btHistory.length} size="small"
                sx={{ height: 18, fontSize: "0.5rem", bgcolor: `${PURPLE}15`, color: PURPLE, fontWeight: 700 }} />
            </VuiBox>
            <Grid container spacing={1.5}>
              {btHistory.map((bt, idx) => (
                <Grid item xs={12} sm={6} md={4} key={idx}>
                  <VuiBox p={2} sx={{
                    bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px",
                    borderLeft: `3px solid ${(bt.net_profit_pct || 0) >= 0 ? GREEN : RED}`,
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.05)" }, transition: "background 0.2s",
                  }}>
                    <VuiBox>
                      <VuiTypography color="white" variant="button" sx={{ fontWeight: 700 }}>
                        {bt.symbol}
                      </VuiTypography>
                      <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }} display="block">
                        {bt.strategy}
                      </VuiTypography>
                    </VuiBox>
                    <VuiBox textAlign="right">
                      <Chip label={`${(bt.net_profit_pct || 0) >= 0 ? "+" : ""}${bt.net_profit_pct}%`} size="small"
                        sx={{ height: 20, fontSize: "0.6rem", fontWeight: 700,
                          bgcolor: (bt.net_profit_pct || 0) >= 0 ? `${GREEN}15` : `${RED}15`,
                          color: (bt.net_profit_pct || 0) >= 0 ? GREEN : RED }} />
                      <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }} display="block">
                        {bt.total_trades} trades | {bt.win_rate}% WR
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>
                </Grid>
              ))}
            </Grid>
          </Card>
        )}
      </VuiBox>
      <Footer />
    </DashboardLayout>
  );
}

export default BacktestEngine;
