import React, { useState, useEffect, useCallback } from "react";
import {
  Grid, Card, CircularProgress, Divider, Chip, Tabs, Tab,
  LinearProgress, Tooltip, Table, TableHead, TableRow, TableCell, TableBody,
} from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import LineChart from "examples/Charts/LineCharts/LineChart";
import BarChart from "examples/Charts/BarCharts/BarChart";
import { lineChartOptionsDashboard } from "layouts/dashboard/data/lineChartOptions";
import {
  IoStatsChart, IoWallet, IoTrophy, IoTrendingUp, IoTrendingDown,
  IoRefresh, IoTime, IoFlash, IoShieldCheckmark, IoWarning,
  IoArrowUp, IoArrowDown, IoCalendar, IoBarChart, IoAnalytics,
  IoSwapHorizontal, IoCheckmarkCircle, IoCloseCircle, IoDownload,
  IoSpeedometer, IoSkull, IoRocket, IoHelpCircle,
} from "react-icons/io5";
import { ENDPOINTS, apiGet } from "config/api";

/* ───── colour constants ───── */
const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";
const PINK   = "#EC4899";
const LIME   = "#84CC16";

/* ───── glassmorphism ───── */
const glassCard = {
  background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
  backdropFilter: "blur(120px)",
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.08)",
  p: 3,
};
const accentCard = (color) => ({
  background: `linear-gradient(135deg, ${color}18 0%, ${color}08 100%)`,
  border: `1px solid ${color}30`,
  borderRadius: "16px",
  p: 2.5,
});
const iconBox = (color) => ({
  width: 42, height: 42, borderRadius: "12px",
  display: "flex", alignItems: "center", justifyContent: "center",
  background: `linear-gradient(135deg, ${color}30, ${color}10)`,
  border: `1px solid ${color}40`,
  color,
});

/* ── chart options factory ── */
const buildLineOpts = (color = TEAL, categories = []) => ({
  ...lineChartOptionsDashboard,
  colors: [color],
  fill: { type: "gradient", gradient: { shade: "dark", type: "vertical", opacityFrom: 0.4, opacityTo: 0.05 } },
  stroke: { curve: "smooth", width: 3 },
  xaxis: { ...(lineChartOptionsDashboard.xaxis || {}), categories: Array.isArray(categories) ? categories : [], labels: { style: { colors: "#a0aec0", fontSize: "10px" } } },
  yaxis: { labels: { style: { colors: "#a0aec0", fontSize: "11px" } } },
  tooltip: { theme: "dark" },
  grid: { borderColor: "rgba(255,255,255,0.06)", strokeDashArray: 4 },
});

const buildBarOpts = (colors = [GREEN, RED], categories = []) => ({
  chart: { toolbar: { show: false }, background: "transparent" },
  colors,
  plotOptions: { bar: { borderRadius: 4, columnWidth: "55%" } },
  dataLabels: { enabled: false },
  xaxis: { categories: Array.isArray(categories) ? categories : [], labels: { style: { colors: "#a0aec0", fontSize: "10px" } } },
  yaxis: { labels: { style: { colors: "#a0aec0", fontSize: "11px" } } },
  tooltip: { theme: "dark" },
  grid: { borderColor: "rgba(255,255,255,0.06)", strokeDashArray: 4 },
  theme: { mode: "dark" },
  legend: { labels: { colors: "#a0aec0" } },
});

/* ═══════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════ */
function Performance() {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(null);

  /* ── data slices ── */
  const [perfSummary, setPerfSummary] = useState(null);
  const [equityData, setEquityData] = useState(null);
  const [drawdownData, setDrawdownData] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [dailyPerf, setDailyPerf] = useState(null);
  const [weeklyPerf, setWeeklyPerf] = useState(null);
  const [monthlyPerf, setMonthlyPerf] = useState(null);
  const [trades, setTrades] = useState([]);
  const [todayTrades, setTodayTrades] = useState([]);
  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [portfolioMetrics, setPortfolioMetrics] = useState(null);
  const [perfHistory, setPerfHistory] = useState(null);

  /* ════════ FETCH ALL ════════ */
  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const results = await Promise.allSettled([
        apiGet(ENDPOINTS.REPORTS.PERF_SUMMARY),           // 0
        apiGet(ENDPOINTS.FEEDS.EQUITY_CURVE),              // 1
        apiGet(ENDPOINTS.PORTFOLIO.DRAWDOWN),              // 2
        apiGet(ENDPOINTS.DASHBOARD.KPI),                   // 3
        apiGet(ENDPOINTS.REPORTS.PERF_DAILY),              // 4
        apiGet(ENDPOINTS.REPORTS.PERF_WEEKLY),             // 5
        apiGet(ENDPOINTS.REPORTS.PERF_MONTHLY),            // 6
        apiGet(ENDPOINTS.CRYPTO.TRADES),                   // 7
        apiGet("/api/dashboard/trades/today"),              // 8
        apiGet(ENDPOINTS.PORTFOLIO.RISK_ANALYSIS),         // 9
        apiGet(ENDPOINTS.PORTFOLIO.METRICS),               // 10
        apiGet(ENDPOINTS.REPORTS.PERF_HISTORY + "?days=90"), // 11
      ]);

      const val = (i) => results[i]?.status === "fulfilled" ? results[i].value : null;

      setPerfSummary(val(0));
      setEquityData(val(1));
      setDrawdownData(val(2));
      setKpis(val(3));
      setDailyPerf(val(4));
      setWeeklyPerf(val(5));
      setMonthlyPerf(val(6));
      const tradesRaw = val(7);
      setTrades(Array.isArray(tradesRaw?.trades) ? tradesRaw.trades.slice(0, 50) : Array.isArray(tradesRaw) ? tradesRaw.slice(0, 50) : []);
      const todayRaw = val(8);
      setTodayTrades(Array.isArray(todayRaw) ? todayRaw : Array.isArray(todayRaw?.trades) ? todayRaw.trades : []);
      setRiskAnalysis(val(9));
      setPortfolioMetrics(val(10));
      setPerfHistory(val(11));

      setLastRefresh(new Date());
    } catch (e) {
      console.error("Performance fetch error:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /* ── auto-refresh 60s ── */
  useEffect(() => {
    const iv = setInterval(() => fetchAll(true), 60_000);
    return () => clearInterval(iv);
  }, [fetchAll]);

  /* ════════ DERIVED DATA ════════ */
  const stats = perfSummary || {};
  const eq = equityData || {};
  const dd = drawdownData || {};
  const hedge = kpis?.hedge_metrics || {};

  // Equity chart — ApexCharts needs array of {name, data}
  const equityDates = Array.isArray(eq.dates) ? eq.dates : [];
  const equityChart = eq.dates && Array.isArray(eq.equity)
    ? [{ name: "Portfolio Value", data: eq.equity }]
    : null;

  // Drawdown chart
  const ddLabels = Array.isArray(dd.labels) ? dd.labels : [];
  const drawdownChart = dd.labels && Array.isArray(dd.drawdowns)
    ? [{ name: "Drawdown %", data: dd.drawdowns }]
    : null;

  // PnL history chart (daily bars)
  const pnlDates = Array.isArray(perfHistory?.curve) ? perfHistory.curve.map((d) => d.date) : [];
  const pnlHistoryChart = Array.isArray(perfHistory?.curve)
    ? [{ name: "Daily P&L", data: perfHistory.curve.map((d) => d.daily_pnl) }]
    : null;

  // Cumulative PnL line
  const cumPnlDates = Array.isArray(perfHistory?.curve) ? perfHistory.curve.map((d) => d.date) : [];
  const cumPnlChart = Array.isArray(perfHistory?.curve)
    ? [{ name: "Cumulative P&L", data: perfHistory.curve.map((d) => d.cumulative_pnl) }]
    : null;

  /* ── helpers ── */
  const fmtPct = (v) => v != null ? `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%` : "—";
  const fmtUsd = (v) => v != null ? `${v >= 0 ? "+" : ""}$${Math.abs(Number(v)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—";
  const pnlColor = (v) => v > 0 ? GREEN : v < 0 ? RED : "#a0aec0";

  /* ── win rate ring ── */
  const winRate = stats.win_rate ?? eq.stats?.win_rate ?? portfolioMetrics?.win_rate ?? 0;
  const totalTrades = stats.total_trades ?? eq.stats?.total_trades ?? portfolioMetrics?.total_trades ?? 0;
  const profitFactor = stats.profit_factor ?? eq.stats?.profit_factor ?? 0;
  const sharpe = stats.sharpe_ratio ?? hedge.sharpe ?? 0;
  const maxDD = stats.max_drawdown_pct ?? dd.max_drawdown ?? 0;
  const totalPnl = stats.total_pnl ?? eq.stats?.total_pnl ?? portfolioMetrics?.total_pnl ?? 0;
  const pnlPct = stats.pnl_percent ?? eq.stats?.pnl_percent ?? 0;

  /* ════════ TAB DEFS ════════ */
  const tabDefs = [
    { label: "Overview",  icon: <IoStatsChart size={16} /> },
    { label: "Charts",    icon: <IoBarChart size={16} /> },
    { label: "Breakdown", icon: <IoCalendar size={16} /> },
    { label: "Risk",      icon: <IoShieldCheckmark size={16} /> },
    { label: "Trades",    icon: <IoSwapHorizontal size={16} /> },
  ];

  /* ════════ LOADING ════════ */
  if (loading) return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox display="flex" justifyContent="center" alignItems="center" py={12}>
        <CircularProgress sx={{ color: CYAN }} size={48} />
      </VuiBox>
    </DashboardLayout>
  );

  /* ═══════════════════════════════
     RENDER
     ═══════════════════════════════ */
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── HEADER ─── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(CYAN)}><IoAnalytics size={22} /></VuiBox>
            <VuiBox>
              <VuiTypography variant="h4" color="white" fontWeight="bold">Performance Audit</VuiTypography>
              <VuiBox display="flex" alignItems="center" gap={1}>
                <VuiTypography variant="caption" color="text">Comprehensive trading performance analysis</VuiTypography>
                {lastRefresh && (
                  <VuiTypography variant="caption" sx={{ color: "#a0aec060", fontSize: 10 }}>
                    | Updated {lastRefresh.toLocaleTimeString()}
                  </VuiTypography>
                )}
              </VuiBox>
            </VuiBox>
          </VuiBox>
          <VuiButton variant="outlined" color="info" onClick={() => fetchAll(true)} disabled={refreshing}>
            {refreshing ? <CircularProgress size={14} sx={{ color: CYAN }} /> : <IoRefresh size={14} />}&nbsp;Refresh
          </VuiButton>
        </VuiBox>

        {/* ─── TOP KPI STRIP ─── */}
        <Grid container spacing={2} mb={3}>
          {[
            { label: "Net P&L", value: fmtUsd(totalPnl), sub: fmtPct(pnlPct), color: totalPnl >= 0 ? GREEN : RED, icon: <IoWallet size={20} /> },
            { label: "Win Rate", value: `${Number(winRate).toFixed(1)}%`, sub: `${totalTrades} trades`, color: winRate > 50 ? GREEN : ORANGE, icon: <IoTrophy size={20} /> },
            { label: "Profit Factor", value: Number(profitFactor).toFixed(2), sub: profitFactor >= 1.5 ? "Strong" : profitFactor >= 1 ? "Marginal" : "Losing", color: profitFactor >= 1.5 ? GREEN : profitFactor >= 1 ? GOLD : RED, icon: <IoTrendingUp size={20} /> },
            { label: "Sharpe Ratio", value: Number(sharpe).toFixed(2), sub: sharpe >= 2 ? "Excellent" : sharpe >= 1 ? "Good" : "Weak", color: sharpe >= 2 ? GREEN : sharpe >= 1 ? GOLD : RED, icon: <IoSpeedometer size={20} /> },
            { label: "Max Drawdown", value: fmtPct(maxDD), sub: dd.max_drawdown_date || "", color: Math.abs(maxDD) < 5 ? GREEN : Math.abs(maxDD) < 15 ? ORANGE : RED, icon: <IoTrendingDown size={20} /> },
            { label: "Today's Trades", value: todayTrades.length, sub: `${todayTrades.filter((t) => (t.pnl || 0) > 0).length} winners`, color: CYAN, icon: <IoFlash size={20} /> },
          ].map((kpi, i) => (
            <Grid item xs={6} sm={4} md={2} key={i}>
              <VuiBox sx={{ ...accentCard(kpi.color), textAlign: "center", minHeight: 110, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <VuiBox sx={{ ...iconBox(kpi.color), width: 34, height: 34, mx: "auto", mb: 0.8 }}>{kpi.icon}</VuiBox>
                <VuiTypography variant="h5" sx={{ color: kpi.color, fontWeight: 800 }}>{kpi.value}</VuiTypography>
                <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: 11 }}>{kpi.label}</VuiTypography>
                <VuiTypography variant="caption" sx={{ color: "#a0aec070", fontSize: 10 }}>{kpi.sub}</VuiTypography>
              </VuiBox>
            </Grid>
          ))}
        </Grid>

        {refreshing && <LinearProgress sx={{ mb: 2, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: CYAN } }} />}

        {/* ─── TABS ─── */}
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
          sx={{
            mb: 3,
            bgcolor: "transparent",
            background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
            backdropFilter: "blur(120px)",
            borderRadius: "16px",
            border: "1px solid rgba(255,255,255,0.08)",
            px: 1,
            "& .MuiTab-root": { color: "#a0aec0", textTransform: "none", fontWeight: 600, fontSize: 14, minHeight: 48, gap: 0.8 },
            "& .MuiTab-root:hover": { color: "#fff", bgcolor: "rgba(255,255,255,0.04)" },
            "& .Mui-selected": { color: "#fff !important" },
            "& .MuiTabs-indicator": { background: `linear-gradient(90deg, ${CYAN}, ${TEAL})`, height: 3, borderRadius: 2 },
            "& .MuiTabs-scrollButtons": { color: "#a0aec0" },
          }}>
          {tabDefs.map((t, i) => <Tab key={i} icon={t.icon} iconPosition="start" label={t.label} />)}
        </Tabs>

        {/* ═══════════════════════════
           TAB 0 — OVERVIEW
           ═══════════════════════════ */}
        {tab === 0 && (
          <Grid container spacing={3}>
            {/* Win Rate Ring + Key Metrics */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Win Rate Analysis</VuiTypography>
                <VuiBox sx={{ position: "relative", display: "flex", justifyContent: "center", mb: 2 }}>
                  <CircularProgress variant="determinate" value={Number(winRate)} size={140} thickness={6}
                    sx={{ color: winRate > 55 ? GREEN : winRate > 45 ? GOLD : RED, "& .MuiCircularProgress-circle": { strokeLinecap: "round" } }} />
                  <VuiBox sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <VuiTypography variant="h2" sx={{ color: winRate > 55 ? GREEN : winRate > 45 ? GOLD : RED, fontWeight: 800 }}>
                      {Number(winRate).toFixed(1)}%
                    </VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Win Rate</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <Divider sx={{ my: 1.5, background: "rgba(255,255,255,0.06)" }} />
                {[
                  { label: "Avg Winner", value: fmtUsd(stats.avg_winner), color: GREEN },
                  { label: "Avg Loser", value: fmtUsd(stats.avg_loser), color: RED },
                  { label: "Largest Win", value: fmtUsd(stats.largest_winner), color: GREEN },
                  { label: "Largest Loss", value: fmtUsd(stats.largest_loser), color: RED },
                  { label: "Expectancy", value: fmtUsd(stats.expectancy), color: (stats.expectancy || 0) >= 0 ? GREEN : RED },
                  { label: "Recovery Factor", value: Number(stats.recovery_factor || 0).toFixed(2), color: TEAL },
                ].map((r, i) => (
                  <VuiBox key={i} display="flex" justifyContent="space-between" alignItems="center" py={0.6}>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{r.label}</VuiTypography>
                    <VuiTypography variant="button" sx={{ color: r.color, fontWeight: 700 }}>{r.value}</VuiTypography>
                  </VuiBox>
                ))}
              </VuiBox>
            </Grid>

            {/* Streaks + Equity Curve */}
            <Grid item xs={12} md={8}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Equity Growth Curve</VuiTypography>
                  <VuiBox display="flex" gap={1}>
                    {stats.best_win_streak != null && (
                      <Chip icon={<IoTrendingUp size={12} />} label={`Best streak: ${stats.best_win_streak}W`} size="small"
                        sx={{ bgcolor: `${GREEN}20`, color: GREEN, border: `1px solid ${GREEN}40`, fontWeight: 700, fontSize: 10 }} />
                    )}
                    {stats.worst_loss_streak != null && (
                      <Chip icon={<IoTrendingDown size={12} />} label={`Worst: ${stats.worst_loss_streak}L`} size="small"
                        sx={{ bgcolor: `${RED}20`, color: RED, border: `1px solid ${RED}40`, fontWeight: 700, fontSize: 10 }} />
                    )}
                  </VuiBox>
                </VuiBox>
                <VuiBox height="340px">
                  {equityChart ? (
                    <LineChart lineChartData={equityChart} lineChartOptions={buildLineOpts(TEAL, equityDates)} />
                  ) : (
                    <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                      <VuiTypography variant="body2" sx={{ color: "#a0aec0" }}>
                        No equity data — complete some trades to see your growth curve.
                      </VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Hedge Fund Metrics */}
            {kpis && (
              <Grid item xs={12}>
                <VuiBox sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                    <VuiBox sx={iconBox(GOLD)}><IoRocket size={18} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Institutional-Grade Metrics</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={2}>
                    {[
                      { label: "Alpha", value: Number(hedge.alpha || 0).toFixed(3), color: (hedge.alpha || 0) > 0 ? GREEN : RED, tip: "Excess return over benchmark" },
                      { label: "Beta", value: Number(hedge.beta || 0).toFixed(3), color: CYAN, tip: "Market sensitivity" },
                      { label: "Sharpe", value: Number(hedge.sharpe || 0).toFixed(2), color: (hedge.sharpe || 0) >= 1 ? GREEN : GOLD, tip: "Risk-adjusted return" },
                      { label: "Sortino", value: Number(hedge.sortino || 0).toFixed(2), color: (hedge.sortino || 0) >= 1 ? GREEN : GOLD, tip: "Downside risk-adjusted return" },
                      { label: "Volatility", value: fmtPct(hedge.volatility), color: (hedge.volatility || 0) < 15 ? GREEN : ORANGE, tip: "Annualized portfolio volatility" },
                      { label: "Max DD", value: fmtPct(hedge.max_drawdown), color: Math.abs(hedge.max_drawdown || 0) < 10 ? GREEN : RED, tip: "Maximum peak-to-trough decline" },
                      { label: "P&L Today", value: fmtUsd(kpis.pnl_today), color: (kpis.pnl_today || 0) >= 0 ? GREEN : RED, tip: "Realized + unrealized P&L today" },
                      { label: "Profit Factor", value: Number(kpis.profit_factor || 0).toFixed(2), color: (kpis.profit_factor || 0) >= 1.5 ? GREEN : GOLD, tip: "Gross profit / Gross loss" },
                    ].map((m, i) => (
                      <Grid item xs={6} sm={3} key={i}>
                        <VuiBox sx={accentCard(m.color)} textAlign="center">
                          <VuiBox display="flex" alignItems="center" justifyContent="center" gap={0.3} mb={0.5}>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 11 }}>{m.label}</VuiTypography>
                            <Tooltip title={m.tip} arrow><IoHelpCircle size={11} color="#a0aec060" /></Tooltip>
                          </VuiBox>
                          <VuiTypography variant="h5" sx={{ color: m.color, fontWeight: 800 }}>{m.value}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                </VuiBox>
              </Grid>
            )}

            {/* Today's Activity */}
            {todayTrades.length > 0 && (
              <Grid item xs={12}>
                <VuiBox sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                    <VuiBox sx={iconBox(CYAN)}><IoFlash size={18} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Today's Activity</VuiTypography>
                    <Chip label={`${todayTrades.length} trades`} size="small"
                      sx={{ bgcolor: `${CYAN}20`, color: CYAN, fontWeight: 700, fontSize: 10 }} />
                  </VuiBox>
                  <VuiBox sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          {["Symbol", "Side", "P&L", "Status", "Time"].map((h) => (
                            <TableCell key={h} sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: 700, fontSize: 11 }}>{h}</TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {todayTrades.slice(0, 10).map((t, i) => (
                          <TableRow key={i} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}>
                            <TableCell sx={{ color: "#fff", borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: 600 }}>{t.symbol}</TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={t.side} size="small" sx={{
                                bgcolor: t.side === "BUY" ? `${GREEN}20` : `${RED}20`,
                                color: t.side === "BUY" ? GREEN : RED,
                                fontWeight: 700, fontSize: 10, height: 20,
                              }} />
                            </TableCell>
                            <TableCell sx={{ color: pnlColor(t.pnl), borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: 700 }}>
                              {fmtUsd(t.pnl)}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={t.status} size="small" sx={{
                                bgcolor: t.status === "CLOSED" ? `${TEAL}20` : `${ORANGE}20`,
                                color: t.status === "CLOSED" ? TEAL : ORANGE,
                                fontWeight: 700, fontSize: 10, height: 20,
                              }} />
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
                              {t.time ? new Date(t.time).toLocaleTimeString() : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </VuiBox>
                </VuiBox>
              </Grid>
            )}
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 1 — CHARTS
           ═══════════════════════════ */}
        {tab === 1 && (
          <Grid container spacing={3}>
            {/* Equity Curve (full width) */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={iconBox(TEAL)}><IoTrendingUp size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Equity Growth Curve</VuiTypography>
                </VuiBox>
                <VuiBox height="380px">
                  {equityChart ? (
                    <LineChart lineChartData={equityChart} lineChartOptions={buildLineOpts(TEAL, equityDates)} />
                  ) : (
                    <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                      <VuiTypography variant="body2" color="text">No equity data available yet.</VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Drawdown Chart */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={iconBox(RED)}><IoTrendingDown size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Drawdown Chart</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                      Max: {fmtPct(dd.max_drawdown)} {dd.max_drawdown_date ? `on ${dd.max_drawdown_date}` : ""}
                    </VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox height="280px">
                  {drawdownChart ? (
                    <LineChart lineChartData={drawdownChart} lineChartOptions={buildLineOpts(RED, ddLabels)} />
                  ) : (
                    <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                      <VuiTypography variant="body2" color="text">No drawdown data.</VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Cumulative PnL */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={iconBox(GREEN)}><IoStatsChart size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Cumulative P&L (90d)</VuiTypography>
                    {perfHistory?.total_pnl != null && (
                      <VuiTypography variant="caption" sx={{ color: pnlColor(perfHistory.total_pnl) }}>
                        Total: {fmtUsd(perfHistory.total_pnl)}
                      </VuiTypography>
                    )}
                  </VuiBox>
                </VuiBox>
                <VuiBox height="280px">
                  {cumPnlChart ? (
                    <LineChart lineChartData={cumPnlChart} lineChartOptions={buildLineOpts(GREEN, cumPnlDates)} />
                  ) : (
                    <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                      <VuiTypography variant="body2" color="text">No history data.</VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Daily PnL Bars */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={iconBox(PURPLE)}><IoBarChart size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Daily P&L Distribution (90d)</VuiTypography>
                </VuiBox>
                <VuiBox height="280px">
                  {pnlHistoryChart ? (
                    <BarChart barChartData={pnlHistoryChart} barChartOptions={buildBarOpts([CYAN], pnlDates)} />
                  ) : (
                    <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                      <VuiTypography variant="body2" color="text">No daily P&L data.</VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 2 — BREAKDOWN (Daily/Weekly/Monthly)
           ═══════════════════════════ */}
        {tab === 2 && (
          <Grid container spacing={3}>
            {/* Daily Performance */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(CYAN)}><IoCalendar size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Today</VuiTypography>
                </VuiBox>
                {dailyPerf ? (
                  <>
                    {[
                      { label: "Total Trades", value: dailyPerf.total_trades ?? 0, color: CYAN },
                      { label: "Winners", value: dailyPerf.winning_trades ?? 0, color: GREEN },
                      { label: "Losers", value: dailyPerf.losing_trades ?? 0, color: RED },
                      { label: "Win Rate", value: fmtPct(dailyPerf.win_rate), color: (dailyPerf.win_rate || 0) > 50 ? GREEN : ORANGE },
                      { label: "Total P&L", value: fmtUsd(dailyPerf.total_pnl), color: pnlColor(dailyPerf.total_pnl) },
                      { label: "Avg P&L", value: fmtUsd(dailyPerf.avg_pnl), color: pnlColor(dailyPerf.avg_pnl) },
                      { label: "Best Trade", value: fmtUsd(dailyPerf.best_trade), color: GREEN },
                      { label: "Worst Trade", value: fmtUsd(dailyPerf.worst_trade), color: RED },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" py={0.5} sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                        <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{r.label}</VuiTypography>
                        <VuiTypography variant="button" sx={{ color: r.color, fontWeight: 700 }}>{r.value}</VuiTypography>
                      </VuiBox>
                    ))}
                  </>
                ) : (
                  <VuiTypography variant="caption" color="text">No daily data available.</VuiTypography>
                )}
              </VuiBox>
            </Grid>

            {/* Weekly Performance */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(TEAL)}><IoCalendar size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">This Week</VuiTypography>
                </VuiBox>
                {weeklyPerf ? (
                  <>
                    {[
                      { label: "Total Trades", value: weeklyPerf.total_trades ?? 0, color: TEAL },
                      { label: "Win Rate", value: fmtPct(weeklyPerf.win_rate), color: (weeklyPerf.win_rate || 0) > 50 ? GREEN : ORANGE },
                      { label: "Total P&L", value: fmtUsd(weeklyPerf.total_pnl), color: pnlColor(weeklyPerf.total_pnl) },
                      { label: "Avg Daily P&L", value: fmtUsd(weeklyPerf.avg_daily_pnl), color: pnlColor(weeklyPerf.avg_daily_pnl) },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" py={0.5} sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                        <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{r.label}</VuiTypography>
                        <VuiTypography variant="button" sx={{ color: r.color, fontWeight: 700 }}>{r.value}</VuiTypography>
                      </VuiBox>
                    ))}
                    {/* Daily Sub-breakdown */}
                    {weeklyPerf.daily_breakdown && (
                      <>
                        <Divider sx={{ my: 1.5, background: "rgba(255,255,255,0.06)" }} />
                        <VuiTypography variant="caption" color="white" fontWeight="bold" mb={1} display="block">Daily Breakdown</VuiTypography>
                        {Object.entries(weeklyPerf.daily_breakdown || {}).map(([day, pnl]) => (
                          <VuiBox key={day} display="flex" justifyContent="space-between" py={0.3}>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 11 }}>{day}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: pnlColor(pnl), fontWeight: 700 }}>{fmtUsd(pnl)}</VuiTypography>
                          </VuiBox>
                        ))}
                      </>
                    )}
                  </>
                ) : (
                  <VuiTypography variant="caption" color="text">No weekly data available.</VuiTypography>
                )}
              </VuiBox>
            </Grid>

            {/* Monthly Performance */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PURPLE)}><IoCalendar size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">This Month</VuiTypography>
                </VuiBox>
                {monthlyPerf ? (
                  <>
                    {[
                      { label: "Total Trades", value: monthlyPerf.total_trades ?? 0, color: PURPLE },
                      { label: "Win Rate", value: fmtPct(monthlyPerf.win_rate), color: (monthlyPerf.win_rate || 0) > 50 ? GREEN : ORANGE },
                      { label: "Total P&L", value: fmtUsd(monthlyPerf.total_pnl), color: pnlColor(monthlyPerf.total_pnl) },
                      { label: "Avg Trade P&L", value: fmtUsd(monthlyPerf.avg_trade_pnl), color: pnlColor(monthlyPerf.avg_trade_pnl) },
                    ].map((r, i) => (
                      <VuiBox key={i} display="flex" justifyContent="space-between" py={0.5} sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                        <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{r.label}</VuiTypography>
                        <VuiTypography variant="button" sx={{ color: r.color, fontWeight: 700 }}>{r.value}</VuiTypography>
                      </VuiBox>
                    ))}
                    {/* Weekly Sub-breakdown */}
                    {monthlyPerf.weekly_breakdown && (
                      <>
                        <Divider sx={{ my: 1.5, background: "rgba(255,255,255,0.06)" }} />
                        <VuiTypography variant="caption" color="white" fontWeight="bold" mb={1} display="block">Weekly Breakdown</VuiTypography>
                        {Object.entries(monthlyPerf.weekly_breakdown || {}).map(([wk, pnl]) => (
                          <VuiBox key={wk} display="flex" justifyContent="space-between" py={0.3}>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 11 }}>{wk}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: pnlColor(pnl), fontWeight: 700 }}>{fmtUsd(pnl)}</VuiTypography>
                          </VuiBox>
                        ))}
                      </>
                    )}
                  </>
                ) : (
                  <VuiTypography variant="caption" color="text">No monthly data available.</VuiTypography>
                )}
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 3 — RISK ANALYSIS
           ═══════════════════════════ */}
        {tab === 3 && (
          <Grid container spacing={3}>
            {/* Drawdown Deep Dive */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(RED)}><IoSkull size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Drawdown Analysis</VuiTypography>
                </VuiBox>
                {[
                  { label: "Max Drawdown", value: fmtPct(dd.max_drawdown), color: RED },
                  { label: "Max DD Date", value: dd.max_drawdown_date || "—", color: "#a0aec0" },
                  { label: "Current Drawdown", value: fmtPct(dd.current_drawdown), color: Math.abs(dd.current_drawdown || 0) < 2 ? GREEN : ORANGE },
                ].map((r, i) => (
                  <VuiBox key={i} display="flex" justifyContent="space-between" py={0.7} sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{r.label}</VuiTypography>
                    <VuiTypography variant="button" sx={{ color: r.color, fontWeight: 700 }}>{r.value}</VuiTypography>
                  </VuiBox>
                ))}
                <VuiBox height="220px" mt={2}>
                  {drawdownChart ? (
                    <LineChart lineChartData={drawdownChart} lineChartOptions={buildLineOpts(RED, ddLabels)} />
                  ) : (
                    <VuiTypography variant="caption" color="text">No drawdown data.</VuiTypography>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* VaR & Risk Metrics */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(ORANGE)}><IoShieldCheckmark size={18} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Portfolio Risk Metrics</VuiTypography>
                </VuiBox>
                {riskAnalysis ? (
                  <Grid container spacing={2}>
                    {[
                      { label: "VaR (95%, 1d)", value: fmtUsd(riskAnalysis.var_95_1d), color: ORANGE, tip: "95% chance 1-day loss won't exceed this" },
                      { label: "Volatility", value: fmtPct(riskAnalysis.portfolio_volatility), color: PURPLE, tip: "Annualized portfolio standard deviation" },
                      { label: "Beta to BTC", value: Number(riskAnalysis.beta_to_btc || 0).toFixed(3), color: GOLD, tip: "Sensitivity to Bitcoin moves" },
                      { label: "Beta to ETH", value: Number(riskAnalysis.beta_to_eth || 0).toFixed(3), color: CYAN, tip: "Sensitivity to Ethereum moves" },
                      { label: "Concentration Risk", value: fmtPct(riskAnalysis.concentration_risk), color: (riskAnalysis.concentration_risk || 0) > 50 ? RED : GREEN, tip: "Top position as % of portfolio" },
                      { label: "Diversification", value: `${Number(riskAnalysis.diversification_score || 0).toFixed(1)}/10`, color: (riskAnalysis.diversification_score || 0) >= 6 ? GREEN : ORANGE, tip: "How well-diversified the portfolio is" },
                    ].map((m, i) => (
                      <Grid item xs={6} key={i}>
                        <VuiBox sx={accentCard(m.color)}>
                          <VuiBox display="flex" alignItems="center" gap={0.5} mb={0.5}>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 11 }}>{m.label}</VuiTypography>
                            <Tooltip title={m.tip} arrow><IoHelpCircle size={11} color="#a0aec060" /></Tooltip>
                          </VuiBox>
                          <VuiTypography variant="h5" sx={{ color: m.color, fontWeight: 800 }}>{m.value}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <VuiBox textAlign="center" py={4}>
                    <IoShieldCheckmark size={40} color="#a0aec0" style={{ opacity: 0.3 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>
                      Risk analysis requires open positions with live market data.
                    </VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Risk Score Card */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Risk Health Summary</VuiTypography>
                <Grid container spacing={2}>
                  {[
                    { label: "Drawdown", status: Math.abs(maxDD) < 5, good: "Under 5%", bad: `${fmtPct(maxDD)} — monitor closely` },
                    { label: "Win Rate", status: winRate > 45, good: `${Number(winRate).toFixed(1)}% — healthy`, bad: `${Number(winRate).toFixed(1)}% — needs improvement` },
                    { label: "Profit Factor", status: profitFactor >= 1, good: `${Number(profitFactor).toFixed(2)} — profitable`, bad: `${Number(profitFactor).toFixed(2)} — losing money` },
                    { label: "Risk/Reward", status: (portfolioMetrics?.risk_reward_ratio || 0) >= 1, good: `${Number(portfolioMetrics?.risk_reward_ratio || 0).toFixed(2)} — favorable`, bad: `${Number(portfolioMetrics?.risk_reward_ratio || 0).toFixed(2)} — unfavorable` },
                  ].map((check, i) => (
                    <Grid item xs={12} sm={6} md={3} key={i}>
                      <VuiBox sx={accentCard(check.status ? GREEN : RED)} display="flex" alignItems="center" gap={1.5}>
                        {check.status ? <IoCheckmarkCircle color={GREEN} size={22} /> : <IoWarning color={RED} size={22} />}
                        <VuiBox>
                          <VuiTypography variant="button" color="white" fontWeight="bold">{check.label}</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: check.status ? GREEN : RED, display: "block", fontSize: 10 }}>
                            {check.status ? check.good : check.bad}
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 4 — TRADE LEDGER
           ═══════════════════════════ */}
        {tab === 4 && (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(TEAL)}><IoSwapHorizontal size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h6" color="white" fontWeight="bold">Trade Ledger</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                        Last {trades.length} trades from database
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    <Chip label={`${trades.filter((t) => (t.pnl || 0) > 0).length}W`} size="small"
                      sx={{ bgcolor: `${GREEN}20`, color: GREEN, fontWeight: 700, fontSize: 10 }} />
                    <Chip label={`${trades.filter((t) => (t.pnl || 0) < 0).length}L`} size="small"
                      sx={{ bgcolor: `${RED}20`, color: RED, fontWeight: 700, fontSize: 10 }} />
                  </VuiBox>
                </VuiBox>

                {trades.length > 0 ? (
                  <VuiBox sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          {["#", "Symbol", "Side", "Entry", "Exit", "Qty", "P&L", "P&L %", "Score", "Status", "Time"].map((h) => (
                            <TableCell key={h} sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: 700, fontSize: 11, whiteSpace: "nowrap" }}>{h}</TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {trades.map((t, i) => (
                          <TableRow key={t.id || i} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}>
                            <TableCell sx={{ color: "#a0aec080", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 10 }}>
                              {t.id || i + 1}
                            </TableCell>
                            <TableCell sx={{ color: "#fff", borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: 700 }}>
                              {t.symbol}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={t.side} size="small" sx={{
                                bgcolor: t.side === "BUY" ? `${GREEN}20` : `${RED}20`,
                                color: t.side === "BUY" ? GREEN : RED,
                                fontWeight: 700, fontSize: 10, height: 20,
                              }} />
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
                              {t.entry_price != null ? `$${Number(t.entry_price).toLocaleString()}` : "—"}
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
                              {t.exit_price != null ? `$${Number(t.exit_price).toLocaleString()}` : "—"}
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
                              {t.quantity != null ? Number(t.quantity).toFixed(4) : "—"}
                            </TableCell>
                            <TableCell sx={{ color: pnlColor(t.pnl), borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: 700 }}>
                              {fmtUsd(t.pnl)}
                            </TableCell>
                            <TableCell sx={{ color: pnlColor(t.pnl_percentage), borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: 600, fontSize: 11 }}>
                              {t.pnl_percentage != null ? fmtPct(t.pnl_percentage) : "—"}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              {t.confluence_score != null ? (
                                <Chip label={`${t.confluence_score}`} size="small" sx={{
                                  bgcolor: t.confluence_score >= 70 ? `${GREEN}20` : t.confluence_score >= 50 ? `${GOLD}20` : `${RED}20`,
                                  color: t.confluence_score >= 70 ? GREEN : t.confluence_score >= 50 ? GOLD : RED,
                                  fontWeight: 700, fontSize: 10, height: 20,
                                }} />
                              ) : "—"}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={t.status} size="small" sx={{
                                bgcolor: t.status === "CLOSED" ? `${TEAL}20` : t.status === "OPEN" ? `${CYAN}20` : `${ORANGE}20`,
                                color: t.status === "CLOSED" ? TEAL : t.status === "OPEN" ? CYAN : ORANGE,
                                fontWeight: 700, fontSize: 10, height: 20,
                              }} />
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 10, whiteSpace: "nowrap" }}>
                              {t.entry_time ? new Date(t.entry_time).toLocaleString() : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={6}>
                    <IoSwapHorizontal size={48} color="#a0aec0" style={{ opacity: 0.2 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>
                      No trades recorded yet. Start the bot to populate the trade ledger.
                    </VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Trade Stats Summary */}
            {portfolioMetrics && (
              <Grid item xs={12}>
                <VuiBox sx={glassCard}>
                  <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2}>Trade Statistics</VuiTypography>
                  <Grid container spacing={2}>
                    {[
                      { label: "Total P&L", value: fmtUsd(portfolioMetrics.total_pnl), color: pnlColor(portfolioMetrics.total_pnl) },
                      { label: "Win Rate", value: fmtPct(portfolioMetrics.win_rate), color: (portfolioMetrics.win_rate || 0) > 50 ? GREEN : ORANGE },
                      { label: "Avg Win", value: fmtUsd(portfolioMetrics.avg_win), color: GREEN },
                      { label: "Avg Loss", value: fmtUsd(portfolioMetrics.avg_loss), color: RED },
                      { label: "R:R Ratio", value: Number(portfolioMetrics.risk_reward_ratio || 0).toFixed(2), color: (portfolioMetrics.risk_reward_ratio || 0) >= 1 ? GREEN : ORANGE },
                      { label: "Max Drawdown", value: fmtPct(portfolioMetrics.max_drawdown), color: RED },
                      { label: "Total Trades", value: portfolioMetrics.total_trades || 0, color: CYAN },
                      { label: "Open Positions", value: portfolioMetrics.open_positions || 0, color: TEAL },
                    ].map((m, i) => (
                      <Grid item xs={6} sm={3} key={i}>
                        <VuiBox sx={accentCard(m.color)} textAlign="center">
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 11 }}>{m.label}</VuiTypography>
                          <VuiTypography variant="h5" sx={{ color: m.color, fontWeight: 800 }}>{m.value}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                </VuiBox>
              </Grid>
            )}
          </Grid>
        )}

      </VuiBox>
    </DashboardLayout>
  );
}

export default Performance;
