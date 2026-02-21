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
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Rating from "@mui/material/Rating";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import LinearProgress from "@mui/material/LinearProgress";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import {
  IoDocument, IoTrendingUp, IoDownload, IoBook, IoStatsChart,
  IoRefresh, IoCheckmarkCircle, IoCloseCircle, IoAlertCircle,
  IoPulse, IoCash, IoBarChart, IoWallet, IoCalendar,
  IoTrendingDown, IoSwapHorizontal, IoSettings, IoFlash,
  IoStar, IoTime, IoEye, IoAnalytics, IoRocket,
  IoSearch, IoGrid, IoSpeedometer, IoShield, IoTrash,
  IoAdd, IoFilter, IoTrophy, IoSkull, IoFlame,
  IoArrowUp, IoArrowDown, IoSave, IoHappy, IoSad,
} from "react-icons/io5";
import { ENDPOINTS, apiGet, apiPost, apiDelete, buildUrl } from "config/api";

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
  maxHeight: 400, overflow: "auto",
  "&::-webkit-scrollbar": { width: 6 },
  "&::-webkit-scrollbar-thumb": { background: "#ffffff15", borderRadius: 3 },
};
const tabStyle = {
  color: "#a0aec0", fontWeight: "bold", fontSize: "0.8rem",
  textTransform: "none", minHeight: 44,
  "&.Mui-selected": { color: "#fff" },
};
const btnStyle = (c) => ({
  px: 2.5, py: 0.8, borderRadius: "12px", cursor: "pointer",
  background: `linear-gradient(135deg, ${c}, ${c}cc)`,
  border: `1px solid ${c}`, display: "flex", alignItems: "center", gap: 1,
  "&:hover": { transform: "scale(1.04)", boxShadow: `0 0 20px ${c}44` },
  transition: "all 0.2s",
});
const selectStyle = {
  minWidth: 140, color: "white !important", backgroundColor: "#0f1535 !important",
  borderRadius: "10px",
  "& .MuiSelect-select": { color: "white !important", backgroundColor: "transparent !important", fontWeight: "bold" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: CYAN },
  "& .MuiSvgIcon-root": { color: "white" },
};
const menuProps = { PaperProps: { sx: { bgcolor: "#1a1f37", color: "white",
  "& .MuiMenuItem-root": { color: "white", "&:hover": { bgcolor: "rgba(0,117,255,0.2)" }, "&.Mui-selected": { bgcolor: "rgba(0,117,255,0.3)" } } } } };
const inputSx = {
  "& input, & textarea": { color: "#fff !important" },
};

/* ═══════════════════ MINI SVG BAR CHART ═══════════════════ */
const MiniBarChart = ({ data, color, height = 80 }) => {
  if (!data || Object.keys(data).length === 0) return null;
  const entries = Object.entries(data);
  const maxVal = Math.max(...entries.map(([, v]) => Math.abs(v)), 1);
  const w = 100 / entries.length;
  return (
    <VuiBox sx={{ height, position: "relative", display: "flex", alignItems: "flex-end", gap: "3px", mt: 1 }}>
      {entries.map(([label, val], i) => {
        const h = (Math.abs(val) / maxVal) * 100;
        const c = val >= 0 ? GREEN : RED;
        return (
          <Tooltip key={i} title={`${label}: $${val.toFixed(2)}`}>
            <VuiBox sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
              <VuiBox sx={{ width: "100%", height: `${Math.max(h, 4)}%`, borderRadius: "4px 4px 0 0",
                background: `linear-gradient(180deg, ${c}, ${c}66)`, transition: "height 0.5s ease",
                minHeight: 3 }} />
              <VuiTypography color="text" variant="caption" fontSize="0.55rem" mt={0.3} noWrap>{label.substring(0, 3)}</VuiTypography>
            </VuiBox>
          </Tooltip>
        );
      })}
    </VuiBox>
  );
};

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

/* ═══════════════════ MAIN COMPONENT ═══════════════════ */
function Reports() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "info" });
  const toast = (message, severity = "info") => setSnackbar({ open: true, message, severity });

  /* ── Journal State ── */
  const [journalEntry, setJournalEntry] = useState({
    trade_id: "", notes: "", setup_type: "", emotion: "neutral",
    market_condition: "", lesson_learned: "", rating: 3, tags: "",
  });
  const [journalEntries, setJournalEntries] = useState([]);
  const [journalInsights, setJournalInsights] = useState(null);

  /* ── Performance State ── */
  const [dailyReport, setDailyReport] = useState(null);
  const [weeklyReport, setWeeklyReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);

  /* ── Tax State ── */
  const [taxYear, setTaxYear] = useState(new Date().getFullYear());
  const [taxMethod, setTaxMethod] = useState("FIFO");
  const [taxReport, setTaxReport] = useState(null);

  /* ── Benchmark State ── */
  const [benchmark, setBenchmark] = useState("BTC");
  const [benchmarkData, setBenchmarkData] = useState(null);

  /* ── Rebalance State ── */
  const [rebalanceConfig, setRebalanceConfig] = useState(null);
  const [rebalanceCheck, setRebalanceCheck] = useState(null);
  const [editingRebalance, setEditingRebalance] = useState(false);
  const [rebalanceForm, setRebalanceForm] = useState({ enabled: false, threshold_pct: 5, btc_pct: 50, eth_pct: 30, usdt_pct: 20 });

  /* ── Accounts State ── */
  const [accounts, setAccounts] = useState([]);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: "", exchange: "binance", api_key: "", account_type: "spot" });

  /* ── Performance Summary State ── */
  const [perfSummary, setPerfSummary] = useState(null);
  const [pnlHistory, setPnlHistory] = useState([]);

  /* ── Journal Filters ── */
  const [journalFilter, setJournalFilter] = useState({ setup_type: "", emotion: "", min_rating: "" });

  /* ═══════════════════ DATA LOADING ═══════════════════ */
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        apiGet(ENDPOINTS.REPORTS.JOURNAL_LIST),        // 0
        apiGet(ENDPOINTS.REPORTS.JOURNAL_INSIGHTS),    // 1
        apiGet(ENDPOINTS.REPORTS.PERF_DAILY),          // 2
        apiGet(ENDPOINTS.REPORTS.PERF_WEEKLY),         // 3
        apiGet(ENDPOINTS.REPORTS.PERF_MONTHLY),        // 4
        apiGet(ENDPOINTS.REPORTS.ACCOUNTS),             // 5
        apiGet(ENDPOINTS.REPORTS.REBALANCE_CONFIG),     // 6
        apiGet(ENDPOINTS.REPORTS.REBALANCE_CHECK),      // 7
        apiGet(ENDPOINTS.REPORTS.PERF_SUMMARY),         // 8
        apiGet(`${ENDPOINTS.REPORTS.PERF_HISTORY}?days=30`), // 9
      ]);
      const v = (i) => results[i]?.status === "fulfilled" ? results[i].value : null;
      if (v(0)) setJournalEntries(v(0).entries || []);
      if (v(1)) setJournalInsights(v(1));
      if (v(2)) setDailyReport(v(2));
      if (v(3)) setWeeklyReport(v(3));
      if (v(4)) setMonthlyReport(v(4));
      if (v(5)) setAccounts(v(5).accounts || []);
      if (v(6)) {
        setRebalanceConfig(v(6));
        setRebalanceForm({
          enabled: v(6).enabled || false,
          threshold_pct: v(6).threshold_pct || 5,
          btc_pct: v(6).target_allocations?.BTC || 50,
          eth_pct: v(6).target_allocations?.ETH || 30,
          usdt_pct: v(6).target_allocations?.USDT || 20,
        });
      }
      if (v(7)) setRebalanceCheck(v(7));
      if (v(8)) setPerfSummary(v(8));
      if (v(9)) setPnlHistory(v(9).curve || []);
    } catch (err) {
      toast("Failed to load reports data", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAllData(); }, [loadAllData]);

  /* ═══════════════════ ACTIONS ═══════════════════ */
  const handleSaveJournal = async () => {
    if (!journalEntry.trade_id) return toast("Enter a Trade ID", "warning");
    try {
      const params = new URLSearchParams({
        notes: journalEntry.notes, setup_type: journalEntry.setup_type,
        emotion: journalEntry.emotion, market_condition: journalEntry.market_condition,
        lesson_learned: journalEntry.lesson_learned, rating: journalEntry.rating, tags: journalEntry.tags,
      });
      await apiPost(`${ENDPOINTS.REPORTS.JOURNAL_ENTRY}/${journalEntry.trade_id}?${params}`);
      toast("Journal entry saved!", "success");
      setJournalEntry({ trade_id: "", notes: "", setup_type: "", emotion: "neutral",
        market_condition: "", lesson_learned: "", rating: 3, tags: "" });
      loadAllData();
    } catch (e) { toast("Failed to save journal entry", "error"); }
  };

  const handleFetchTax = async () => {
    try {
      const data = await apiGet(`${ENDPOINTS.REPORTS.TAX}?year=${taxYear}&method=${taxMethod}`);
      setTaxReport(data);
      toast("Tax report generated", "success");
    } catch (e) { toast("Failed to generate tax report", "error"); }
  };

  const handleExportTax = async () => {
    try {
      const data = await apiGet(`${ENDPOINTS.REPORTS.TAX_EXPORT}?year=${taxYear}`);
      if (data?.rows) {
        const headers = ["date_acquired", "date_sold", "asset", "quantity", "cost_basis", "proceeds", "gain_loss", "type"];
        const csv = [headers.join(","), ...data.rows.map(r => headers.map(h => r[h] ?? "").join(","))].join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `tax_report_${taxYear}.csv`; a.click();
        URL.revokeObjectURL(url);
        toast(`Exported ${data.total_rows} trades`, "success");
      }
    } catch (e) { toast("Failed to export", "error"); }
  };

  const handleFetchBenchmark = async () => {
    try {
      const data = await apiGet(`${ENDPOINTS.REPORTS.BENCHMARK}?benchmark=${benchmark}`);
      setBenchmarkData(data);
    } catch (e) { toast("Failed to fetch benchmark", "error"); }
  };

  const handleDeleteJournal = async (tradeId) => {
    try {
      await apiDelete(`${ENDPOINTS.REPORTS.JOURNAL_DELETE}/${tradeId}`);
      toast("Journal entry deleted", "success");
      loadAllData();
    } catch (e) { toast("Failed to delete entry", "error"); }
  };

  const handleFilteredJournalFetch = async () => {
    try {
      const params = new URLSearchParams();
      if (journalFilter.setup_type) params.set("setup_type", journalFilter.setup_type);
      if (journalFilter.emotion) params.set("emotion", journalFilter.emotion);
      if (journalFilter.min_rating) params.set("min_rating", journalFilter.min_rating);
      const data = await apiGet(`${ENDPOINTS.REPORTS.JOURNAL_LIST}?${params}`);
      setJournalEntries(data.entries || []);
      toast(`Found ${data.total || 0} entries`, "info");
    } catch (e) { toast("Failed to filter entries", "error"); }
  };

  const handleAddAccount = async () => {
    if (!newAccount.name) return toast("Enter account name", "warning");
    try {
      const params = new URLSearchParams({
        name: newAccount.name, exchange: newAccount.exchange,
        api_key: newAccount.api_key || "***", account_type: newAccount.account_type,
      });
      await apiPost(`${ENDPOINTS.REPORTS.ACCOUNTS}?${params}`);
      toast("Account connected!", "success");
      setNewAccount({ name: "", exchange: "binance", api_key: "", account_type: "spot" });
      setShowAddAccount(false);
      loadAllData();
    } catch (e) { toast("Failed to add account", "error"); }
  };

  const handleSaveRebalanceConfig = async () => {
    try {
      const params = new URLSearchParams({
        enabled: rebalanceForm.enabled,
        threshold_pct: rebalanceForm.threshold_pct,
        btc_pct: rebalanceForm.btc_pct,
        eth_pct: rebalanceForm.eth_pct,
        usdt_pct: rebalanceForm.usdt_pct,
      });
      // Backend uses PUT with query params
      const res = await fetch(`${buildUrl(ENDPOINTS.REPORTS.REBALANCE_CONFIG)}?${params}`, { method: "PUT" });
      if (!res.ok) throw new Error("Failed");
      toast("Rebalance config saved!", "success");
      setEditingRebalance(false);
      loadAllData();
    } catch (e) { toast("Failed to save config", "error"); }
  };

  /* ═══════════════════ DERIVED ═══════════════════ */
  const ji = journalInsights || {};
  const rc = rebalanceConfig || {};
  const rch = rebalanceCheck || {};
  const ps = perfSummary || {};
  const filteredEntries = journalEntries;

  /* ─────────── LOADING ─────────── */
  if (loading && !dailyReport) {
    return (
      <DashboardLayout><DashboardNavbar />
        <VuiBox py={3} display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress sx={{ color: CYAN }} />
        </VuiBox>
      </DashboardLayout>
    );
  }

  /* ═══════════════════════════════════════════════
     ═══════════════ RENDER ═══════════════════════
     ═══════════════════════════════════════════════ */
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ═══════ HEADER ═══════ */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={1}>
          <VuiBox>
            <VuiTypography color="white" variant="h4" fontWeight="bold">Reports &amp; Analytics</VuiTypography>
            <VuiTypography color="text" variant="caption">Trade journal, performance reports, tax docs &amp; benchmarking</VuiTypography>
          </VuiBox>
          <Tooltip title="Refresh all data">
            <VuiBox onClick={loadAllData} sx={{ cursor: "pointer", display: "flex", opacity: 0.7, "&:hover": { opacity: 1 } }}>
              <IoRefresh color="#fff" size={20} />
            </VuiBox>
          </Tooltip>
        </VuiBox>

        {/* ═══════ OVERVIEW KPI ROW ═══════ */}
        <Grid container spacing={2} mb={3}>
          <Grid item xs={6} md={2}>
            <StatCard icon={<IoCash size={22} color={ps.total_pnl >= 0 ? GREEN : RED} />}
              iconColor={ps.total_pnl >= 0 ? GREEN : RED} label="Total P&L"
              value={`${(ps.total_pnl || 0) >= 0 ? "+" : ""}$${(ps.total_pnl || 0).toFixed(2)}`}
              sub={`${ps.total_trades || 0} trades`} />
          </Grid>
          <Grid item xs={6} md={2}>
            <StatCard icon={<IoAnalytics size={22} color={CYAN} />} iconColor={CYAN}
              label="Sharpe Ratio" value={ps.sharpe_ratio || "0.00"}
              sub={ps.sharpe_ratio > 1 ? "Good" : ps.sharpe_ratio > 2 ? "Excellent" : "Building..."} />
          </Grid>
          <Grid item xs={6} md={2}>
            <StatCard icon={<IoBarChart size={22} color={PURPLE} />} iconColor={PURPLE}
              label="Profit Factor" value={ps.profit_factor || "0.00"}
              sub={ps.profit_factor > 1.5 ? "Profitable" : "Needs work"} />
          </Grid>
          <Grid item xs={6} md={2}>
            <StatCard icon={<IoTrendingDown size={22} color={RED} />} iconColor={RED}
              label="Max Drawdown" value={`$${(ps.max_drawdown || 0).toFixed(2)}`}
              sub={`${ps.max_drawdown_pct || 0}% from peak`} />
          </Grid>
          <Grid item xs={6} md={2}>
            <Card sx={accentCard(ps.current_streak?.type === "win" ? GREEN : ORANGE)}>
              <VuiBox display="flex" alignItems="center" gap={1.5}>
                <VuiBox sx={iconBox(ps.current_streak?.type === "win" ? GREEN : ORANGE)}>
                  {ps.current_streak?.type === "win"
                    ? <IoFlame size={22} color={GREEN} />
                    : <IoSkull size={22} color={ORANGE} />}
                </VuiBox>
                <VuiBox>
                  <VuiTypography color="text" variant="caption" fontSize="0.75rem">Current Streak</VuiTypography>
                  <VuiTypography color="white" variant="h5" fontWeight="bold">
                    {ps.current_streak?.count || 0} {ps.current_streak?.type === "win" ? "W" : "L"}
                  </VuiTypography>
                  <VuiTypography color="text" variant="caption" fontSize="0.65rem">
                    Best: {ps.best_win_streak || 0}W · Worst: {ps.worst_loss_streak || 0}L
                  </VuiTypography>
                </VuiBox>
              </VuiBox>
            </Card>
          </Grid>
          <Grid item xs={6} md={2}>
            <StatCard icon={<IoRocket size={22} color={GOLD} />} iconColor={GOLD}
              label="Expectancy" value={`$${(ps.expectancy || 0).toFixed(2)}`}
              sub={`Win: $${(ps.avg_winner || 0).toFixed(0)} · Loss: $${(ps.avg_loser || 0).toFixed(0)}`} />
          </Grid>
        </Grid>

        {/* ═══════ EQUITY CURVE ═══════ */}
        {pnlHistory.length > 0 && (
          <Card sx={{ ...glassCard, mb: 3 }}>
            <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
              <IoTrendingUp size={18} color={CYAN} />
              <VuiTypography color="white" variant="h6" fontWeight="bold">Equity Curve (30D)</VuiTypography>
              <VuiTypography color="text" variant="caption" ml="auto">
                {pnlHistory.length} data points
              </VuiTypography>
            </VuiBox>
            <VuiBox sx={{ height: 120, display: "flex", alignItems: "flex-end", gap: "2px" }}>
              {(() => {
                const maxAbs = Math.max(...pnlHistory.map(d => Math.abs(d.cumulative_pnl)), 1);
                const mid = 60;
                return pnlHistory.map((d, i) => {
                  const h = (Math.abs(d.cumulative_pnl) / maxAbs) * mid;
                  const isUp = d.cumulative_pnl >= 0;
                  return (
                    <Tooltip key={i} title={`${d.date}: $${d.cumulative_pnl.toFixed(2)} (day: $${d.daily_pnl.toFixed(2)})`}>
                      <VuiBox sx={{
                        flex: 1, display: "flex", flexDirection: "column", justifyContent: isUp ? "flex-end" : "flex-start",
                        height: "100%", position: "relative",
                      }}>
                        <VuiBox sx={{
                          width: "100%", height: `${Math.max(h, 3)}px`,
                          borderRadius: isUp ? "3px 3px 0 0" : "0 0 3px 3px",
                          background: `linear-gradient(180deg, ${isUp ? GREEN : RED}, ${isUp ? GREEN : RED}66)`,
                          position: "absolute", [isUp ? "bottom" : "top"]: `${mid}px`,
                          transition: "height 0.5s ease",
                        }} />
                      </VuiBox>
                    </Tooltip>
                  );
                });
              })()}
            </VuiBox>
            <VuiBox display="flex" justifyContent="space-between" mt={0.5}>
              <VuiTypography color="text" variant="caption" fontSize="0.55rem">{pnlHistory[0]?.date}</VuiTypography>
              <VuiTypography color="text" variant="caption" fontSize="0.55rem">{pnlHistory[pnlHistory.length - 1]?.date}</VuiTypography>
            </VuiBox>
          </Card>
        )}

        {/* ═══════ TABS ═══════ */}
        <Card sx={{ ...glassCard, p: 0, mb: 3 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{
              "& .MuiTabs-indicator": { background: `linear-gradient(90deg, ${CYAN}, ${TEAL})`, height: "3px", borderRadius: "2px" },
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}>
            <Tab icon={<IoBook size={15} />} iconPosition="start" label="Journal" sx={tabStyle} />
            <Tab icon={<IoStatsChart size={15} />} iconPosition="start" label="Performance" sx={tabStyle} />
            <Tab icon={<IoDocument size={15} />} iconPosition="start" label="Tax" sx={tabStyle} />
            <Tab icon={<IoTrendingUp size={15} />} iconPosition="start" label="Benchmark" sx={tabStyle} />
            <Tab icon={<IoSwapHorizontal size={15} />} iconPosition="start" label="Rebalance" sx={tabStyle} />
            <Tab icon={<IoWallet size={15} />} iconPosition="start" label="Accounts" sx={tabStyle} />
          </Tabs>
        </Card>

        {/* ═══════════════════════════════════════════════
            TAB 0: TRADE JOURNAL
            ═══════════════════════════════════════════════ */}
        {activeTab === 0 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Insights Row */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoBook size={24} color={CYAN} />} iconColor={CYAN}
                  label="Total Entries" value={ji.total_entries || 0} sub={ji.has_data ? "journal entries" : "Start logging!"} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoStar size={24} color={GOLD} />} iconColor={GOLD}
                  label="Avg Rating" value={ji.has_data ? `${ji.average_rating}/5` : "N/A"} sub="trade quality" />
              </Grid>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(PURPLE)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                    <VuiBox sx={iconBox(PURPLE)}><IoPulse size={20} color={PURPLE} /></VuiBox>
                    <VuiTypography color="text" variant="caption">Top Emotions</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" flexWrap="wrap" gap={0.5}>
                    {Object.entries(ji.emotion_distribution || {}).map(([em, cnt]) => {
                      const emojis = { calm: "😌", neutral: "😐", anxious: "😰", greedy: "🤑", fearful: "😨" };
                      return (
                        <VuiBox key={em} sx={{ px: 1, py: 0.2, borderRadius: "6px", background: `${PURPLE}15`, border: `1px solid ${PURPLE}33` }}>
                          <VuiTypography variant="caption" fontSize="0.7rem" sx={{ color: PURPLE }}>
                            {emojis[em] || ""} {em}: {cnt}
                          </VuiTypography>
                        </VuiBox>
                      );
                    })}
                    {!ji.has_data && <VuiTypography color="text" variant="caption">No data</VuiTypography>}
                  </VuiBox>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card sx={accentCard(TEAL)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                    <VuiBox sx={iconBox(TEAL)}><IoBarChart size={20} color={TEAL} /></VuiBox>
                    <VuiTypography color="text" variant="caption">Setup Types</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" flexWrap="wrap" gap={0.5}>
                    {Object.entries(ji.setup_type_distribution || {}).map(([st, cnt]) => (
                      <VuiBox key={st} sx={{ px: 1, py: 0.2, borderRadius: "6px", background: `${TEAL}15`, border: `1px solid ${TEAL}33` }}>
                        <VuiTypography variant="caption" fontSize="0.7rem" sx={{ color: TEAL }}>{st || "other"}: {cnt}</VuiTypography>
                      </VuiBox>
                    ))}
                    {!ji.has_data && <VuiTypography color="text" variant="caption">No data</VuiTypography>}
                  </VuiBox>
                </Card>
              </Grid>
            </Grid>

            {/* Top Tags */}
            {ji.top_tags?.length > 0 && (
              <Card sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                  <IoSearch size={16} color={CYAN} />
                  <VuiTypography color="white" variant="button" fontWeight="bold">Top Tags</VuiTypography>
                </VuiBox>
                <VuiBox display="flex" flexWrap="wrap" gap={1}>
                  {ji.top_tags.map(([tag, cnt], i) => (
                    <VuiBox key={i} sx={{ px: 1.5, py: 0.4, borderRadius: "8px", background: `${CYAN}12`, border: `1px solid ${CYAN}33` }}>
                      <VuiTypography variant="caption" sx={{ color: CYAN, fontWeight: 600 }}>{tag} ({cnt})</VuiTypography>
                    </VuiBox>
                  ))}
                </VuiBox>
              </Card>
            )}

            {/* ── Journal Filter Bar ── */}
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={2} flexWrap="wrap">
                <VuiBox display="flex" alignItems="center" gap={1}>
                  <IoFilter size={16} color={TEAL} />
                  <VuiTypography color="white" variant="caption" fontWeight="bold">Filter:</VuiTypography>
                </VuiBox>
                <VuiBox>
                  <Select value={journalFilter.setup_type} displayEmpty
                    onChange={(e) => setJournalFilter({ ...journalFilter, setup_type: e.target.value })}
                    size="small" sx={{ ...selectStyle, minWidth: 120 }} MenuProps={menuProps}>
                    <MenuItem value="">All Setups</MenuItem>
                    <MenuItem value="breakout">Breakout</MenuItem>
                    <MenuItem value="reversal">Reversal</MenuItem>
                    <MenuItem value="trend">Trend</MenuItem>
                    <MenuItem value="scalp">Scalp</MenuItem>
                    <MenuItem value="swing">Swing</MenuItem>
                  </Select>
                </VuiBox>
                <VuiBox>
                  <Select value={journalFilter.emotion} displayEmpty
                    onChange={(e) => setJournalFilter({ ...journalFilter, emotion: e.target.value })}
                    size="small" sx={{ ...selectStyle, minWidth: 120 }} MenuProps={menuProps}>
                    <MenuItem value="">All Emotions</MenuItem>
                    <MenuItem value="calm">😌 Calm</MenuItem>
                    <MenuItem value="neutral">😐 Neutral</MenuItem>
                    <MenuItem value="anxious">😰 Anxious</MenuItem>
                    <MenuItem value="greedy">🤑 Greedy</MenuItem>
                    <MenuItem value="fearful">😨 Fearful</MenuItem>
                  </Select>
                </VuiBox>
                <VuiBox>
                  <Select value={journalFilter.min_rating} displayEmpty
                    onChange={(e) => setJournalFilter({ ...journalFilter, min_rating: e.target.value })}
                    size="small" sx={{ ...selectStyle, minWidth: 110 }} MenuProps={menuProps}>
                    <MenuItem value="">All Ratings</MenuItem>
                    <MenuItem value="1">⭐ 1+</MenuItem>
                    <MenuItem value="2">⭐ 2+</MenuItem>
                    <MenuItem value="3">⭐ 3+</MenuItem>
                    <MenuItem value="4">⭐ 4+</MenuItem>
                    <MenuItem value="5">⭐ 5 only</MenuItem>
                  </Select>
                </VuiBox>
                <VuiBox onClick={handleFilteredJournalFetch} sx={btnStyle(TEAL)}>
                  <IoSearch size={14} color="#fff" />
                  <VuiTypography color="white" variant="caption" fontWeight="bold">APPLY</VuiTypography>
                </VuiBox>
                {(journalFilter.setup_type || journalFilter.emotion || journalFilter.min_rating) && (
                  <VuiBox onClick={() => { setJournalFilter({ setup_type: "", emotion: "", min_rating: "" }); loadAllData(); }}
                    sx={{ cursor: "pointer", opacity: 0.6, "&:hover": { opacity: 1 } }}>
                    <IoCloseCircle size={18} color={RED} />
                  </VuiBox>
                )}
              </VuiBox>
            </Card>

            {/* Journal Form + Recent Entries */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={5}>
                <Card sx={accentCard(GREEN)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoBook size={18} color={GREEN} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Add Journal Entry</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={1.5}>
                    <Grid item xs={6}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Trade ID</VuiTypography>
                      <VuiInput placeholder="e.g. 42" value={journalEntry.trade_id}
                        onChange={(e) => setJournalEntry({ ...journalEntry, trade_id: e.target.value })}
                        sx={inputSx} />
                    </Grid>
                    <Grid item xs={6}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Setup Type</VuiTypography>
                      <Select value={journalEntry.setup_type} onChange={(e) => setJournalEntry({ ...journalEntry, setup_type: e.target.value })}
                        fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                        <MenuItem value="">Select...</MenuItem>
                        <MenuItem value="breakout">Breakout</MenuItem>
                        <MenuItem value="reversal">Reversal</MenuItem>
                        <MenuItem value="trend">Trend Following</MenuItem>
                        <MenuItem value="scalp">Scalp</MenuItem>
                        <MenuItem value="swing">Swing</MenuItem>
                      </Select>
                    </Grid>
                    <Grid item xs={6}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Emotion</VuiTypography>
                      <Select value={journalEntry.emotion} onChange={(e) => setJournalEntry({ ...journalEntry, emotion: e.target.value })}
                        fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                        <MenuItem value="calm">😌 Calm</MenuItem>
                        <MenuItem value="neutral">😐 Neutral</MenuItem>
                        <MenuItem value="anxious">😰 Anxious</MenuItem>
                        <MenuItem value="greedy">🤑 Greedy</MenuItem>
                        <MenuItem value="fearful">😨 Fearful</MenuItem>
                      </Select>
                    </Grid>
                    <Grid item xs={6}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Market Condition</VuiTypography>
                      <Select value={journalEntry.market_condition} onChange={(e) => setJournalEntry({ ...journalEntry, market_condition: e.target.value })}
                        fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                        <MenuItem value="">Select...</MenuItem>
                        <MenuItem value="trending">Trending</MenuItem>
                        <MenuItem value="ranging">Ranging</MenuItem>
                        <MenuItem value="volatile">Volatile</MenuItem>
                        <MenuItem value="choppy">Choppy</MenuItem>
                      </Select>
                    </Grid>
                    <Grid item xs={12}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Notes</VuiTypography>
                      <VuiInput placeholder="Trade analysis, reasoning..." multiline rows={2}
                        value={journalEntry.notes} onChange={(e) => setJournalEntry({ ...journalEntry, notes: e.target.value })}
                        sx={inputSx} />
                    </Grid>
                    <Grid item xs={12}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Lesson Learned</VuiTypography>
                      <VuiInput placeholder="Key takeaway from this trade..." value={journalEntry.lesson_learned}
                        onChange={(e) => setJournalEntry({ ...journalEntry, lesson_learned: e.target.value })}
                        sx={inputSx} />
                    </Grid>
                    <Grid item xs={7}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Tags (comma-separated)</VuiTypography>
                      <VuiInput placeholder="BTC, momentum, news" value={journalEntry.tags}
                        onChange={(e) => setJournalEntry({ ...journalEntry, tags: e.target.value })}
                        sx={inputSx} />
                    </Grid>
                    <Grid item xs={5}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Quality Rating</VuiTypography>
                      <VuiBox mt={0.5}>
                        <Rating value={journalEntry.rating} onChange={(_, v) => setJournalEntry({ ...journalEntry, rating: v })}
                          sx={{ color: GOLD, "& .MuiRating-iconEmpty": { color: "rgba(255,255,255,0.15)" } }} />
                      </VuiBox>
                    </Grid>
                  </Grid>
                  <VuiBox onClick={handleSaveJournal} sx={{ ...btnStyle(GREEN), mt: 2, justifyContent: "center" }}>
                    <IoCheckmarkCircle size={18} color="#fff" />
                    <VuiTypography color="white" variant="button" fontWeight="bold">Save Entry</VuiTypography>
                  </VuiBox>
                </Card>
              </Grid>

              <Grid item xs={12} md={7}>
                <Card sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoTime size={18} color={ORANGE} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Recent Entries</VuiTypography>
                    <VuiTypography color="text" variant="caption" ml="auto">{journalEntries.length} total</VuiTypography>
                  </VuiBox>
                  <VuiBox sx={scrollBox}>
                    {journalEntries.length === 0 ? (
                      <VuiBox p={4} textAlign="center">
                        <IoBook size={40} color={`${CYAN}55`} />
                        <VuiTypography color="text" variant="caption" display="block" mt={1}>
                          No journal entries yet. Start documenting your trades!
                        </VuiTypography>
                      </VuiBox>
                    ) : journalEntries.map((entry, idx) => {
                      const emojis = { calm: "😌", neutral: "😐", anxious: "😰", greedy: "🤑", fearful: "😨" };
                      return (
                        <VuiBox key={idx} mb={1.5} p={2} sx={{ borderRadius: "14px", background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.06)", "&:hover": { borderColor: `${CYAN}33` }, transition: "all 0.2s" }}>
                          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                            <VuiBox display="flex" alignItems="center" gap={1}>
                              <VuiBox sx={{ px: 1, py: 0.2, borderRadius: "6px", background: `${CYAN}22` }}>
                                <VuiTypography variant="caption" sx={{ color: CYAN, fontWeight: 700 }}>#{entry.trade_id}</VuiTypography>
                              </VuiBox>
                              {entry.setup_type && (
                                <VuiBox sx={{ px: 1, py: 0.2, borderRadius: "6px", background: `${TEAL}15` }}>
                                  <VuiTypography variant="caption" sx={{ color: TEAL, fontSize: "0.65rem" }}>{entry.setup_type}</VuiTypography>
                                </VuiBox>
                              )}
                              <VuiTypography variant="caption" fontSize="0.7rem">{emojis[entry.emotion] || ""} {entry.emotion}</VuiTypography>
                            </VuiBox>
                            <Rating value={entry.rating} size="small" readOnly sx={{ color: GOLD, "& .MuiRating-iconEmpty": { color: "rgba(255,255,255,0.1)" } }} />
                            <Tooltip title="Delete entry">
                              <VuiBox onClick={() => handleDeleteJournal(entry.trade_id)}
                                sx={{ cursor: "pointer", ml: 0.5, opacity: 0.4, "&:hover": { opacity: 1 } }}>
                                <IoTrash size={14} color={RED} />
                              </VuiBox>
                            </Tooltip>
                          </VuiBox>
                          {entry.notes && (
                            <VuiTypography color="text" variant="caption" display="block" mb={0.5} fontSize="0.75rem">
                              {entry.notes.substring(0, 150)}{entry.notes.length > 150 ? "..." : ""}
                            </VuiTypography>
                          )}
                          {entry.lesson_learned && (
                            <VuiBox sx={{ px: 1.5, py: 0.5, borderRadius: "8px", background: `${GOLD}08`, borderLeft: `2px solid ${GOLD}55`, mb: 0.5 }}>
                              <VuiTypography color="text" variant="caption" fontSize="0.7rem" sx={{ fontStyle: "italic" }}>
                                💡 {entry.lesson_learned}
                              </VuiTypography>
                            </VuiBox>
                          )}
                          <VuiBox display="flex" gap={0.5} mt={0.5} flexWrap="wrap">
                            {(entry.tags || []).map((tag, i) => (
                              <VuiBox key={i} sx={{ px: 0.8, py: 0.1, borderRadius: "4px", background: `${CYAN}10` }}>
                                <VuiTypography variant="caption" sx={{ color: CYAN, fontSize: "0.6rem" }}>{tag}</VuiTypography>
                              </VuiBox>
                            ))}
                            {entry.market_condition && (
                              <VuiBox sx={{ px: 0.8, py: 0.1, borderRadius: "4px", background: `${ORANGE}10` }}>
                                <VuiTypography variant="caption" sx={{ color: ORANGE, fontSize: "0.6rem" }}>{entry.market_condition}</VuiTypography>
                              </VuiBox>
                            )}
                          </VuiBox>
                        </VuiBox>
                      );
                    })}
                  </VuiBox>
                </Card>
              </Grid>
            </Grid>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 1: PERFORMANCE
            ═══════════════════════════════════════════════ */}
        {activeTab === 1 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            {/* Top-level KPI Row */}
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoCash size={24} color={(dailyReport?.total_pnl || 0) >= 0 ? GREEN : RED} />}
                  iconColor={(dailyReport?.total_pnl || 0) >= 0 ? GREEN : RED} label="Today's P&L"
                  value={`${(dailyReport?.total_pnl || 0) >= 0 ? "+" : ""}$${(dailyReport?.total_pnl || 0).toFixed(2)}`}
                  sub={`${dailyReport?.total_trades || 0} trades · ${dailyReport?.win_rate || 0}% win`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoCalendar size={24} color={CYAN} />} iconColor={CYAN} label="This Week"
                  value={`${(weeklyReport?.total_pnl || 0) >= 0 ? "+" : ""}$${(weeklyReport?.total_pnl || 0).toFixed(2)}`}
                  sub={`${weeklyReport?.total_trades || 0} trades · ${weeklyReport?.win_rate || 0}% win`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoStatsChart size={24} color={PURPLE} />} iconColor={PURPLE} label="This Month"
                  value={`${(monthlyReport?.total_pnl || 0) >= 0 ? "+" : ""}$${(monthlyReport?.total_pnl || 0).toFixed(2)}`}
                  sub={`${monthlyReport?.total_trades || 0} trades · ${monthlyReport?.win_rate || 0}% win`} />
              </Grid>
              <Grid item xs={12} md={3}>
                <StatCard icon={<IoSpeedometer size={24} color={GOLD} />} iconColor={GOLD} label="Avg Trade P&L"
                  value={`$${(dailyReport?.avg_pnl || 0).toFixed(2)}`}
                  sub={`Best: $${(dailyReport?.best_trade || 0).toFixed(2)} · Worst: $${(dailyReport?.worst_trade || 0).toFixed(2)}`} />
              </Grid>
            </Grid>

            {/* Advanced Metrics Row */}
            {ps.has_data && (
              <Card sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                  <IoTrophy size={18} color={GOLD} />
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Advanced Metrics</VuiTypography>
                </VuiBox>
                <Grid container spacing={2}>
                  {[
                    { l: "Win Rate", v: `${ps.win_rate || 0}%`, c: GREEN, icon: <IoCheckmarkCircle size={16} color={GREEN} /> },
                    { l: "Sharpe Ratio", v: ps.sharpe_ratio || 0, c: CYAN, icon: <IoAnalytics size={16} color={CYAN} /> },
                    { l: "Profit Factor", v: ps.profit_factor || 0, c: PURPLE, icon: <IoBarChart size={16} color={PURPLE} /> },
                    { l: "Recovery Factor", v: ps.recovery_factor || 0, c: TEAL, icon: <IoRefresh size={16} color={TEAL} /> },
                    { l: "Largest Winner", v: `$${(ps.largest_winner || 0).toFixed(2)}`, c: LIME, icon: <IoArrowUp size={16} color={LIME} /> },
                    { l: "Largest Loser", v: `$${(ps.largest_loser || 0).toFixed(2)}`, c: RED, icon: <IoArrowDown size={16} color={RED} /> },
                    { l: "Avg Winner", v: `$${(ps.avg_winner || 0).toFixed(2)}`, c: GREEN, icon: <IoHappy size={16} color={GREEN} /> },
                    { l: "Avg Loser", v: `$${(ps.avg_loser || 0).toFixed(2)}`, c: ORANGE, icon: <IoSad size={16} color={ORANGE} /> },
                  ].map((m, i) => (
                    <Grid item xs={6} md={1.5} key={i}>
                      <VuiBox sx={{ p: 1.5, borderRadius: "12px", background: `${m.c}06`, border: `1px solid ${m.c}18`, textAlign: "center" }}>
                        {m.icon}
                        <VuiTypography color="text" variant="caption" fontSize="0.6rem" display="block" mt={0.3}>{m.l}</VuiTypography>
                        <VuiTypography variant="button" fontWeight="bold" sx={{ color: m.c }}>{m.v}</VuiTypography>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
              </Card>
            )}

            {/* Detailed Period Cards */}
            <Grid container spacing={3}>
              {/* Daily */}
              <Grid item xs={12} md={4}>
                <Card sx={accentCard(GREEN)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoFlash size={18} color={GREEN} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Today's Breakdown</VuiTypography>
                  </VuiBox>
                  {dailyReport ? (
                    <VuiBox>
                      <VuiBox textAlign="center" mb={2} p={2} sx={{ borderRadius: "14px", background: (dailyReport.total_pnl || 0) >= 0 ? `${GREEN}08` : `${RED}08` }}>
                        <VuiTypography variant="h3" fontWeight="bold" sx={{ color: (dailyReport.total_pnl || 0) >= 0 ? GREEN : RED }}>
                          {(dailyReport.total_pnl || 0) >= 0 ? "+" : ""}${(dailyReport.total_pnl || 0).toFixed(2)}
                        </VuiTypography>
                        <VuiTypography color="text" variant="caption">{dailyReport.date}</VuiTypography>
                      </VuiBox>
                      <Grid container spacing={1.5}>
                        {[
                          { l: "Total Trades", v: dailyReport.total_trades || 0, c: CYAN },
                          { l: "Win / Loss", v: `${dailyReport.winning_trades || 0}W / ${dailyReport.losing_trades || 0}L`, c: TEAL },
                          { l: "Win Rate", v: `${dailyReport.win_rate || 0}%`, c: GREEN },
                          { l: "Avg P&L", v: `$${(dailyReport.avg_pnl || 0).toFixed(2)}`, c: PURPLE },
                          { l: "Best Trade", v: `$${(dailyReport.best_trade || 0).toFixed(2)}`, c: LIME },
                          { l: "Worst Trade", v: `$${(dailyReport.worst_trade || 0).toFixed(2)}`, c: RED },
                        ].map((s, i) => (
                          <Grid item xs={6} key={i}>
                            <VuiBox sx={miniBox(s.c)}>
                              <VuiTypography color="text" variant="caption" fontSize="0.65rem">{s.l}</VuiTypography>
                              <VuiTypography color="white" variant="button" fontWeight="bold" sx={{ color: s.c }}>{s.v}</VuiTypography>
                            </VuiBox>
                          </Grid>
                        ))}
                      </Grid>
                    </VuiBox>
                  ) : (
                    <VuiBox p={3} textAlign="center">
                      <IoFlash size={30} color={`${GREEN}44`} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>No trades today yet</VuiTypography>
                    </VuiBox>
                  )}
                </Card>
              </Grid>

              {/* Weekly */}
              <Grid item xs={12} md={4}>
                <Card sx={accentCard(CYAN)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoCalendar size={18} color={CYAN} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Weekly Breakdown</VuiTypography>
                  </VuiBox>
                  {weeklyReport ? (
                    <VuiBox>
                      <VuiBox textAlign="center" mb={2} p={2} sx={{ borderRadius: "14px", background: (weeklyReport.total_pnl || 0) >= 0 ? `${GREEN}08` : `${RED}08` }}>
                        <VuiTypography variant="h3" fontWeight="bold" sx={{ color: (weeklyReport.total_pnl || 0) >= 0 ? GREEN : RED }}>
                          {(weeklyReport.total_pnl || 0) >= 0 ? "+" : ""}${(weeklyReport.total_pnl || 0).toFixed(2)}
                        </VuiTypography>
                        <VuiTypography color="text" variant="caption">{weeklyReport.week_start} → {weeklyReport.week_end}</VuiTypography>
                      </VuiBox>
                      <Grid container spacing={1.5} mb={2}>
                        {[
                          { l: "Trades", v: weeklyReport.total_trades || 0, c: CYAN },
                          { l: "Win Rate", v: `${weeklyReport.win_rate || 0}%`, c: GREEN },
                          { l: "Avg Daily", v: `$${(weeklyReport.avg_daily_pnl || 0).toFixed(2)}`, c: PURPLE },
                          { l: "Winning", v: weeklyReport.winning_trades || 0, c: LIME },
                        ].map((s, i) => (
                          <Grid item xs={6} key={i}>
                            <VuiBox sx={miniBox(s.c)}>
                              <VuiTypography color="text" variant="caption" fontSize="0.65rem">{s.l}</VuiTypography>
                              <VuiTypography color="white" variant="button" fontWeight="bold" sx={{ color: s.c }}>{s.v}</VuiTypography>
                            </VuiBox>
                          </Grid>
                        ))}
                      </Grid>
                      {/* Daily P&L Bars */}
                      {weeklyReport.daily_breakdown && Object.keys(weeklyReport.daily_breakdown).length > 0 && (
                        <VuiBox>
                          <VuiTypography color="text" variant="caption" fontSize="0.65rem" mb={0.5} display="block">Daily P&L</VuiTypography>
                          <MiniBarChart data={weeklyReport.daily_breakdown} color={CYAN} height={70} />
                        </VuiBox>
                      )}
                    </VuiBox>
                  ) : (
                    <VuiBox p={3} textAlign="center">
                      <IoCalendar size={30} color={`${CYAN}44`} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>No weekly data</VuiTypography>
                    </VuiBox>
                  )}
                </Card>
              </Grid>

              {/* Monthly */}
              <Grid item xs={12} md={4}>
                <Card sx={accentCard(PURPLE)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoStatsChart size={18} color={PURPLE} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Monthly Breakdown</VuiTypography>
                  </VuiBox>
                  {monthlyReport ? (
                    <VuiBox>
                      <VuiBox textAlign="center" mb={2} p={2} sx={{ borderRadius: "14px", background: (monthlyReport.total_pnl || 0) >= 0 ? `${GREEN}08` : `${RED}08` }}>
                        <VuiTypography variant="h3" fontWeight="bold" sx={{ color: (monthlyReport.total_pnl || 0) >= 0 ? GREEN : RED }}>
                          {(monthlyReport.total_pnl || 0) >= 0 ? "+" : ""}${(monthlyReport.total_pnl || 0).toFixed(2)}
                        </VuiTypography>
                        <VuiTypography color="text" variant="caption">{monthlyReport.month}</VuiTypography>
                      </VuiBox>
                      <Grid container spacing={1.5} mb={2}>
                        {[
                          { l: "Trades", v: monthlyReport.total_trades || 0, c: PURPLE },
                          { l: "Win Rate", v: `${monthlyReport.win_rate || 0}%`, c: GREEN },
                          { l: "Avg Trade", v: `$${(monthlyReport.avg_trade_pnl || 0).toFixed(2)}`, c: GOLD },
                          { l: "Winning", v: monthlyReport.winning_trades || 0, c: LIME },
                        ].map((s, i) => (
                          <Grid item xs={6} key={i}>
                            <VuiBox sx={miniBox(s.c)}>
                              <VuiTypography color="text" variant="caption" fontSize="0.65rem">{s.l}</VuiTypography>
                              <VuiTypography color="white" variant="button" fontWeight="bold" sx={{ color: s.c }}>{s.v}</VuiTypography>
                            </VuiBox>
                          </Grid>
                        ))}
                      </Grid>
                      {/* Weekly P&L Bars */}
                      {monthlyReport.weekly_breakdown && Object.keys(monthlyReport.weekly_breakdown).length > 0 && (
                        <VuiBox>
                          <VuiTypography color="text" variant="caption" fontSize="0.65rem" mb={0.5} display="block">Weekly P&L</VuiTypography>
                          <MiniBarChart data={monthlyReport.weekly_breakdown} color={PURPLE} height={70} />
                        </VuiBox>
                      )}
                    </VuiBox>
                  ) : (
                    <VuiBox p={3} textAlign="center">
                      <IoStatsChart size={30} color={`${PURPLE}44`} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>No monthly data</VuiTypography>
                    </VuiBox>
                  )}
                </Card>
              </Grid>
            </Grid>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 2: TAX REPORT
            ═══════════════════════════════════════════════ */}
        {activeTab === 2 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <Grid container spacing={3}>
              {/* Generator */}
              <Grid item xs={12} md={7}>
                <Card sx={accentCard(TEAL)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoDocument size={20} color={TEAL} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Tax Report Generator</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" gap={2} mb={3} flexWrap="wrap" alignItems="center">
                    <VuiBox>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={0.5} display="block">Year</VuiTypography>
                      <Select value={taxYear} onChange={(e) => setTaxYear(e.target.value)} sx={{ ...selectStyle, minWidth: 100 }} MenuProps={menuProps}>
                        {[2024, 2025, 2026].map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                      </Select>
                    </VuiBox>
                    <VuiBox>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={0.5} display="block">Method</VuiTypography>
                      <Select value={taxMethod} onChange={(e) => setTaxMethod(e.target.value)} sx={{ ...selectStyle, minWidth: 100 }} MenuProps={menuProps}>
                        <MenuItem value="FIFO">FIFO</MenuItem>
                        <MenuItem value="LIFO">LIFO</MenuItem>
                      </Select>
                    </VuiBox>
                    <VuiBox mt={2}>
                      <VuiBox onClick={handleFetchTax} sx={btnStyle(TEAL)}>
                        <IoDocument size={16} color="#fff" />
                        <VuiTypography color="white" variant="caption" fontWeight="bold">GENERATE</VuiTypography>
                      </VuiBox>
                    </VuiBox>
                  </VuiBox>

                  {taxReport && (
                    <VuiBox>
                      <Grid container spacing={2}>
                        {[
                          { l: "Total Trades", v: taxReport.total_trades, c: CYAN, icon: <IoBarChart size={20} color={CYAN} /> },
                          { l: "Net Realized", v: `$${(taxReport.net_realized_gain || 0).toFixed(2)}`,
                            c: (taxReport.net_realized_gain || 0) >= 0 ? GREEN : RED,
                            icon: <IoCash size={20} color={(taxReport.net_realized_gain || 0) >= 0 ? GREEN : RED} /> },
                          { l: "Total Proceeds", v: `$${(taxReport.total_proceeds || 0).toLocaleString()}`, c: PURPLE, icon: <IoTrendingUp size={20} color={PURPLE} /> },
                          { l: "Cost Basis", v: `$${(taxReport.total_cost_basis || 0).toLocaleString()}`, c: ORANGE, icon: <IoTrendingDown size={20} color={ORANGE} /> },
                        ].map((s, i) => (
                          <Grid item xs={6} md={3} key={i}>
                            <VuiBox sx={{ p: 2, borderRadius: "14px", background: `${s.c}08`, border: `1px solid ${s.c}22`, textAlign: "center" }}>
                              {s.icon}
                              <VuiTypography color="text" variant="caption" fontSize="0.65rem" display="block" mt={0.5}>{s.l}</VuiTypography>
                              <VuiTypography color="white" variant="h6" fontWeight="bold" sx={{ color: s.c }}>{s.v}</VuiTypography>
                            </VuiBox>
                          </Grid>
                        ))}
                      </Grid>

                      <Grid container spacing={2} mt={1}>
                        <Grid item xs={6}>
                          <VuiBox sx={{ p: 2, borderRadius: "14px", background: `${GREEN}08`, border: `1px solid ${GREEN}22` }}>
                            <VuiTypography color="text" variant="caption" fontSize="0.65rem">Short-Term Gains</VuiTypography>
                            <VuiTypography variant="h5" fontWeight="bold" sx={{ color: GREEN }}>${(taxReport.short_term_gains || 0).toFixed(2)}</VuiTypography>
                          </VuiBox>
                        </Grid>
                        <Grid item xs={6}>
                          <VuiBox sx={{ p: 2, borderRadius: "14px", background: `${RED}08`, border: `1px solid ${RED}22` }}>
                            <VuiTypography color="text" variant="caption" fontSize="0.65rem">Short-Term Losses</VuiTypography>
                            <VuiTypography variant="h5" fontWeight="bold" sx={{ color: RED }}>${(taxReport.short_term_losses || 0).toFixed(2)}</VuiTypography>
                          </VuiBox>
                        </Grid>
                      </Grid>

                      {taxReport.disclaimer && (
                        <VuiBox mt={2} p={1.5} sx={{ borderRadius: "10px", background: `${GOLD}08`, border: `1px solid ${GOLD}33` }}>
                          <VuiTypography color="text" variant="caption" sx={{ color: GOLD }}>
                            <IoAlertCircle size={12} /> {taxReport.disclaimer}
                          </VuiTypography>
                        </VuiBox>
                      )}
                    </VuiBox>
                  )}
                </Card>
              </Grid>

              {/* Export Options */}
              <Grid item xs={12} md={5}>
                <Card sx={accentCard(GOLD)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoDownload size={20} color={GOLD} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Export Options</VuiTypography>
                  </VuiBox>
                  <VuiTypography color="text" variant="caption" mb={2} display="block">
                    Download trade data in CSV format compatible with major tax software.
                  </VuiTypography>

                  {[
                    { name: "Download CSV (TurboTax)", desc: "IRS Schedule D format", icon: <IoDownload size={18} color={GREEN} />, color: GREEN },
                    { name: "Download CSV (CoinTracker)", desc: "Crypto tax platform format", icon: <IoDownload size={18} color={CYAN} />, color: CYAN },
                    { name: "Download Full CSV", desc: "All fields, all trades", icon: <IoDownload size={18} color={PURPLE} />, color: PURPLE },
                  ].map((exp, i) => (
                    <VuiBox key={i} onClick={handleExportTax} sx={{
                      p: 2, mb: 1.5, borderRadius: "12px", cursor: "pointer",
                      background: "rgba(255,255,255,0.03)", border: `1px solid ${exp.color}22`,
                      display: "flex", alignItems: "center", gap: 2,
                      "&:hover": { borderColor: `${exp.color}55`, background: `${exp.color}08` },
                      transition: "all 0.2s",
                    }}>
                      <VuiBox sx={iconBox(exp.color)}>{exp.icon}</VuiBox>
                      <VuiBox>
                        <VuiTypography color="white" variant="button" fontWeight="bold">{exp.name}</VuiTypography>
                        <VuiTypography color="text" variant="caption" display="block" fontSize="0.65rem">{exp.desc}</VuiTypography>
                      </VuiBox>
                    </VuiBox>
                  ))}

                  <VuiBox mt={2} p={1.5} sx={{ borderRadius: "10px", background: "rgba(255,255,255,0.02)" }}>
                    <VuiTypography color="text" variant="caption" fontSize="0.65rem">
                      Method: <strong style={{ color: TEAL }}>{taxMethod}</strong> · Year: <strong style={{ color: TEAL }}>{taxYear}</strong>
                    </VuiTypography>
                  </VuiBox>
                </Card>
              </Grid>
            </Grid>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 3: BENCHMARK COMPARISON
            ═══════════════════════════════════════════════ */}
        {activeTab === 3 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <Card sx={accentCard(ORANGE)}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoTrendingUp size={20} color={ORANGE} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Benchmark Comparison</VuiTypography>
              </VuiBox>
              <VuiBox display="flex" gap={2} alignItems="center" mb={3} flexWrap="wrap">
                <VuiBox>
                  <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={0.5} display="block">Compare Against</VuiTypography>
                  <Select value={benchmark} onChange={(e) => setBenchmark(e.target.value)} sx={{ ...selectStyle, minWidth: 180 }} MenuProps={menuProps}>
                    <MenuItem value="BTC">₿ Bitcoin (BTC)</MenuItem>
                    <MenuItem value="ETH">Ξ Ethereum (ETH)</MenuItem>
                    <MenuItem value="SPY">📈 S&P 500 (SPY)</MenuItem>
                  </Select>
                </VuiBox>
                <VuiBox mt={2}>
                  <VuiBox onClick={handleFetchBenchmark} sx={btnStyle(ORANGE)}>
                    <IoAnalytics size={16} color="#fff" />
                    <VuiTypography color="white" variant="caption" fontWeight="bold">COMPARE</VuiTypography>
                  </VuiBox>
                </VuiBox>
              </VuiBox>

              {benchmarkData && (
                <Grid container spacing={3}>
                  {/* Alpha Hero */}
                  <Grid item xs={12} md={4}>
                    <VuiBox sx={{ p: 3, borderRadius: "14px", textAlign: "center",
                      background: benchmarkData.outperformance ? `${GREEN}08` : `${RED}08`,
                      border: `1px solid ${benchmarkData.outperformance ? GREEN : RED}33` }}>
                      <VuiTypography color="text" variant="caption">Alpha vs {benchmarkData.benchmark}</VuiTypography>
                      <VuiTypography variant="h2" fontWeight="bold" sx={{ color: benchmarkData.outperformance ? GREEN : RED, my: 1 }}>
                        {(benchmarkData.alpha || 0) >= 0 ? "+" : ""}{(benchmarkData.alpha || 0).toFixed(2)}
                      </VuiTypography>
                      <VuiBox sx={{ px: 2, py: 0.5, borderRadius: "20px", display: "inline-block",
                        background: benchmarkData.outperformance ? `${GREEN}22` : `${RED}22` }}>
                        <VuiTypography variant="caption" fontWeight="bold"
                          sx={{ color: benchmarkData.outperformance ? GREEN : RED }}>
                          {benchmarkData.outperformance ? "OUTPERFORMING" : "UNDERPERFORMING"}
                        </VuiTypography>
                      </VuiBox>
                    </VuiBox>
                  </Grid>
                  {/* Comparison Cards */}
                  <Grid item xs={12} md={4}>
                    <VuiBox sx={{ p: 3, borderRadius: "14px", background: `${CYAN}08`, border: `1px solid ${CYAN}22`, textAlign: "center" }}>
                      <IoRocket size={28} color={CYAN} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>Your Portfolio P&L</VuiTypography>
                      <VuiTypography color="white" variant="h3" fontWeight="bold">${(benchmarkData.portfolio_pnl || 0).toFixed(2)}</VuiTypography>
                      <VuiTypography color="text" variant="caption">{benchmarkData.total_trades || 0} trades</VuiTypography>
                    </VuiBox>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <VuiBox sx={{ p: 3, borderRadius: "14px", background: `${PURPLE}08`, border: `1px solid ${PURPLE}22`, textAlign: "center" }}>
                      <IoTrendingUp size={28} color={PURPLE} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>{benchmarkData.benchmark} Return</VuiTypography>
                      <VuiTypography color="white" variant="h3" fontWeight="bold">{benchmarkData.benchmark_return_pct || 0}%</VuiTypography>
                      <VuiTypography color="text" variant="caption">YTD performance</VuiTypography>
                    </VuiBox>
                  </Grid>
                </Grid>
              )}

              {benchmarkData?.note && (
                <VuiBox mt={2} p={1.5} sx={{ borderRadius: "10px", background: `${GOLD}08`, border: `1px solid ${GOLD}33` }}>
                  <VuiTypography color="text" variant="caption" sx={{ color: GOLD }}>
                    <IoAlertCircle size={12} /> {benchmarkData.note}
                  </VuiTypography>
                </VuiBox>
              )}

              {!benchmarkData && (
                <VuiBox p={4} textAlign="center">
                  <IoTrendingUp size={40} color={`${ORANGE}44`} />
                  <VuiTypography color="text" variant="caption" display="block" mt={1}>
                    Select a benchmark and click Compare to see how your portfolio stacks up.
                  </VuiTypography>
                </VuiBox>
              )}
            </Card>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 4: REBALANCE
            ═══════════════════════════════════════════════ */}
        {activeTab === 4 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <Grid container spacing={3}>
              {/* Config */}
              <Grid item xs={12} md={6}>
                <Card sx={accentCard(PURPLE)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoSwapHorizontal size={20} color={PURPLE} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Rebalance Configuration</VuiTypography>
                    <VuiBox ml="auto" display="flex" alignItems="center" gap={1}>
                      <VuiBox sx={{ px: 1.5, py: 0.3, borderRadius: "8px",
                        background: rc.enabled ? `${GREEN}22` : `${RED}22` }}>
                        <VuiTypography variant="caption" fontWeight="bold" sx={{ color: rc.enabled ? GREEN : RED }}>
                          {rc.enabled ? "ENABLED" : "DISABLED"}
                        </VuiTypography>
                      </VuiBox>
                      <Tooltip title={editingRebalance ? "Cancel editing" : "Edit config"}>
                        <VuiBox onClick={() => setEditingRebalance(!editingRebalance)}
                          sx={{ cursor: "pointer", opacity: 0.6, "&:hover": { opacity: 1 } }}>
                          {editingRebalance ? <IoCloseCircle size={18} color={RED} /> : <IoSettings size={18} color="#fff" />}
                        </VuiBox>
                      </Tooltip>
                    </VuiBox>
                  </VuiBox>

                  {editingRebalance ? (
                    <VuiBox>
                      <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                        <VuiTypography color="text" variant="caption" fontSize="0.7rem">Auto-Rebalance</VuiTypography>
                        <Switch checked={rebalanceForm.enabled}
                          onChange={(e) => setRebalanceForm({ ...rebalanceForm, enabled: e.target.checked })}
                          sx={{ "& .MuiSwitch-thumb": { bgcolor: rebalanceForm.enabled ? GREEN : "#555" },
                            "& .MuiSwitch-track": { bgcolor: rebalanceForm.enabled ? `${GREEN}44` : "#333" } }} />
                      </VuiBox>
                      <VuiBox mb={2}>
                        <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={0.5} display="block">
                          Drift Threshold: {rebalanceForm.threshold_pct}%
                        </VuiTypography>
                        <Slider value={rebalanceForm.threshold_pct} min={1} max={20} step={0.5}
                          onChange={(_, v) => setRebalanceForm({ ...rebalanceForm, threshold_pct: v })}
                          sx={{ color: PURPLE, "& .MuiSlider-thumb": { bgcolor: PURPLE },
                            "& .MuiSlider-track": { bgcolor: PURPLE } }} />
                      </VuiBox>
                      {[
                        { label: "BTC", key: "btc_pct", color: GOLD },
                        { label: "ETH", key: "eth_pct", color: CYAN },
                        { label: "USDT", key: "usdt_pct", color: GREEN },
                      ].map((a) => (
                        <VuiBox key={a.key} mb={1.5}>
                          <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                            <VuiTypography color="white" variant="caption" fontWeight="bold">{a.label}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: a.color }}>{rebalanceForm[a.key]}%</VuiTypography>
                          </VuiBox>
                          <Slider value={rebalanceForm[a.key]} min={0} max={100} step={1}
                            onChange={(_, v) => setRebalanceForm({ ...rebalanceForm, [a.key]: v })}
                            sx={{ color: a.color, "& .MuiSlider-thumb": { bgcolor: a.color },
                              "& .MuiSlider-track": { bgcolor: a.color } }} />
                        </VuiBox>
                      ))}
                      {(rebalanceForm.btc_pct + rebalanceForm.eth_pct + rebalanceForm.usdt_pct) !== 100 && (
                        <VuiBox mb={1.5} p={1} sx={{ borderRadius: "8px", background: `${RED}12`, border: `1px solid ${RED}33` }}>
                          <VuiTypography variant="caption" sx={{ color: RED }}>
                            <IoAlertCircle size={12} /> Total: {rebalanceForm.btc_pct + rebalanceForm.eth_pct + rebalanceForm.usdt_pct}% (must equal 100%)
                          </VuiTypography>
                        </VuiBox>
                      )}
                      <VuiBox onClick={handleSaveRebalanceConfig}
                        sx={{ ...btnStyle(PURPLE), justifyContent: "center",
                          opacity: (rebalanceForm.btc_pct + rebalanceForm.eth_pct + rebalanceForm.usdt_pct) === 100 ? 1 : 0.4,
                          pointerEvents: (rebalanceForm.btc_pct + rebalanceForm.eth_pct + rebalanceForm.usdt_pct) === 100 ? "auto" : "none" }}>
                        <IoSave size={16} color="#fff" />
                        <VuiTypography color="white" variant="caption" fontWeight="bold">SAVE CONFIG</VuiTypography>
                      </VuiBox>
                    </VuiBox>
                  ) : (
                    <VuiBox>
                      <VuiBox mb={2}>
                        <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={0.5} display="block">Drift Threshold</VuiTypography>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <VuiBox sx={{ flex: 1 }}>
                            <LinearProgress variant="determinate" value={rc.threshold_pct || 5}
                              sx={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.05)",
                                "& .MuiLinearProgress-bar": { background: PURPLE, borderRadius: 4 } }} />
                          </VuiBox>
                          <VuiTypography color="white" variant="button" fontWeight="bold">{rc.threshold_pct || 5}%</VuiTypography>
                        </VuiBox>
                      </VuiBox>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem" mb={1} display="block">Target Allocations</VuiTypography>
                      {Object.entries(rc.target_allocations || {}).map(([asset, pct]) => {
                        const colors = { BTC: GOLD, ETH: CYAN, USDT: GREEN };
                        return (
                          <VuiBox key={asset} mb={1.5}>
                            <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                              <VuiTypography color="white" variant="caption" fontWeight="bold">{asset}</VuiTypography>
                              <VuiTypography variant="caption" sx={{ color: colors[asset] || PURPLE }}>{pct}%</VuiTypography>
                            </VuiBox>
                            <LinearProgress variant="determinate" value={Math.min(pct, 100)}
                              sx={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,0.05)",
                                "& .MuiLinearProgress-bar": { background: colors[asset] || PURPLE, borderRadius: 3 } }} />
                          </VuiBox>
                        );
                      })}
                    </VuiBox>
                  )}
                </Card>
              </Grid>

              {/* Rebalance Check */}
              <Grid item xs={12} md={6}>
                <Card sx={accentCard(rch.needs_rebalance ? GOLD : GREEN)}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoSpeedometer size={20} color={rch.needs_rebalance ? GOLD : GREEN} />
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Drift Analysis</VuiTypography>
                    <VuiBox ml="auto" sx={{ px: 1.5, py: 0.3, borderRadius: "8px",
                      background: rch.needs_rebalance ? `${GOLD}22` : `${GREEN}22` }}>
                      <VuiTypography variant="caption" fontWeight="bold"
                        sx={{ color: rch.needs_rebalance ? GOLD : GREEN }}>
                        {rch.needs_rebalance ? "REBALANCE NEEDED" : "BALANCED"}
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>

                  {Object.entries(rch.current_allocations || {}).map(([asset, current]) => {
                    const target = (rch.target_allocations || {})[asset] || 0;
                    const drift = (rch.drift || {})[asset] || 0;
                    const overThreshold = Math.abs(drift) > (rch.threshold || 5);
                    const colors = { BTC: GOLD, ETH: CYAN, USDT: GREEN };
                    return (
                      <VuiBox key={asset} mb={2}>
                        <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                          <VuiTypography color="white" variant="caption" fontWeight="bold">{asset}</VuiTypography>
                          <VuiBox display="flex" gap={1.5}>
                            <VuiTypography color="text" variant="caption" fontSize="0.65rem">
                              Current: <span style={{ color: "#fff" }}>{current}%</span>
                            </VuiTypography>
                            <VuiTypography color="text" variant="caption" fontSize="0.65rem">
                              Target: <span style={{ color: colors[asset] || PURPLE }}>{target}%</span>
                            </VuiTypography>
                            <VuiTypography variant="caption" fontSize="0.65rem"
                              sx={{ color: overThreshold ? RED : GREEN, fontWeight: 700 }}>
                              Drift: {drift >= 0 ? "+" : ""}{drift}%
                            </VuiTypography>
                          </VuiBox>
                        </VuiBox>
                        <VuiBox position="relative">
                          <LinearProgress variant="determinate" value={Math.min(current, 100)}
                            sx={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.05)",
                              "& .MuiLinearProgress-bar": { background: overThreshold ? RED : (colors[asset] || PURPLE), borderRadius: 4 } }} />
                          <VuiBox sx={{ position: "absolute", top: -2, bottom: -2, left: `${Math.min(target, 100)}%`,
                            width: "2px", background: GOLD, borderRadius: "1px" }} />
                        </VuiBox>
                      </VuiBox>
                    );
                  })}

                  {Object.keys(rch.current_allocations || {}).length === 0 && (
                    <VuiBox p={3} textAlign="center">
                      <IoSwapHorizontal size={30} color={`${PURPLE}44`} />
                      <VuiTypography color="text" variant="caption" display="block" mt={1}>No allocation data available</VuiTypography>
                    </VuiBox>
                  )}
                </Card>
              </Grid>
            </Grid>
          </VuiBox>
        )}

        {/* ═══════════════════════════════════════════════
            TAB 5: ACCOUNTS
            ═══════════════════════════════════════════════ */}
        {activeTab === 5 && (
          <VuiBox display="flex" flexDirection="column" gap={3}>
            <Card sx={glassCard}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <IoWallet size={20} color={CYAN} />
                <VuiTypography color="white" variant="h6" fontWeight="bold">Connected Accounts</VuiTypography>
                <VuiTypography color="text" variant="caption" ml="auto">{accounts.length} connected</VuiTypography>
                <Tooltip title="Add new account">
                  <VuiBox onClick={() => setShowAddAccount(!showAddAccount)}
                    sx={{ ...btnStyle(showAddAccount ? RED : GREEN), px: 1.5, py: 0.5 }}>
                    {showAddAccount ? <IoCloseCircle size={16} color="#fff" /> : <IoAdd size={16} color="#fff" />}
                    <VuiTypography color="white" variant="caption" fontWeight="bold">
                      {showAddAccount ? "CANCEL" : "ADD"}
                    </VuiTypography>
                  </VuiBox>
                </Tooltip>
              </VuiBox>

              {/* Add Account Form */}
              {showAddAccount && (
                <VuiBox mb={3} p={2.5} sx={{ borderRadius: "14px", background: `${GREEN}06`, border: `1px solid ${GREEN}22` }}>
                  <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                    <IoAdd size={16} color={GREEN} />
                    <VuiTypography color="white" variant="button" fontWeight="bold">Connect New Account</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={2}>
                    <Grid item xs={12} md={3}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Account Name</VuiTypography>
                      <VuiInput placeholder="My Binance" value={newAccount.name}
                        onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} sx={inputSx} />
                    </Grid>
                    <Grid item xs={12} md={3}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Exchange</VuiTypography>
                      <Select value={newAccount.exchange}
                        onChange={(e) => setNewAccount({ ...newAccount, exchange: e.target.value })}
                        fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                        <MenuItem value="binance">Binance</MenuItem>
                        <MenuItem value="coinbase">Coinbase</MenuItem>
                        <MenuItem value="kraken">Kraken</MenuItem>
                        <MenuItem value="kucoin">KuCoin</MenuItem>
                        <MenuItem value="bybit">Bybit</MenuItem>
                        <MenuItem value="okx">OKX</MenuItem>
                      </Select>
                    </Grid>
                    <Grid item xs={12} md={3}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">API Key</VuiTypography>
                      <VuiInput placeholder="Your API key" type="password" value={newAccount.api_key}
                        onChange={(e) => setNewAccount({ ...newAccount, api_key: e.target.value })} sx={inputSx} />
                    </Grid>
                    <Grid item xs={12} md={3}>
                      <VuiTypography color="text" variant="caption" fontSize="0.7rem">Account Type</VuiTypography>
                      <Select value={newAccount.account_type}
                        onChange={(e) => setNewAccount({ ...newAccount, account_type: e.target.value })}
                        fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                        <MenuItem value="spot">Spot</MenuItem>
                        <MenuItem value="margin">Margin</MenuItem>
                        <MenuItem value="futures">Futures</MenuItem>
                      </Select>
                    </Grid>
                  </Grid>
                  <VuiBox onClick={handleAddAccount} sx={{ ...btnStyle(GREEN), mt: 2, justifyContent: "center", maxWidth: 200 }}>
                    <IoCheckmarkCircle size={16} color="#fff" />
                    <VuiTypography color="white" variant="caption" fontWeight="bold">CONNECT</VuiTypography>
                  </VuiBox>
                </VuiBox>
              )}

              {accounts.length === 0 && !showAddAccount ? (
                <VuiBox p={4} textAlign="center">
                  <IoWallet size={40} color={`${CYAN}44`} />
                  <VuiTypography color="text" variant="caption" display="block" mt={1}>
                    No exchange accounts connected yet.
                  </VuiTypography>
                  <VuiBox onClick={() => setShowAddAccount(true)} sx={{ ...btnStyle(CYAN), mt: 2, justifyContent: "center", maxWidth: 200, mx: "auto" }}>
                    <IoAdd size={16} color="#fff" />
                    <VuiTypography color="white" variant="caption" fontWeight="bold">CONNECT FIRST ACCOUNT</VuiTypography>
                  </VuiBox>
                </VuiBox>
              ) : (
                <Grid container spacing={2}>
                  {accounts.map((acc, i) => (
                    <Grid item xs={12} md={4} key={i}>
                      <VuiBox sx={{ p: 2, borderRadius: "14px", background: "rgba(255,255,255,0.03)",
                        border: `1px solid ${acc.connected ? GREEN : RED}22`,
                        display: "flex", alignItems: "center", gap: 2 }}>
                        <VuiBox sx={{ width: 10, height: 10, borderRadius: "50%",
                          background: acc.connected ? GREEN : RED, boxShadow: `0 0 8px ${acc.connected ? GREEN : RED}` }} />
                        <VuiBox flex={1}>
                          <VuiTypography color="white" variant="button" fontWeight="bold">{acc.name}</VuiTypography>
                          <VuiTypography color="text" variant="caption" display="block" fontSize="0.65rem">
                            {acc.exchange} · {acc.account_type} · Key: {acc.api_key_masked}
                          </VuiTypography>
                        </VuiBox>
                        <VuiBox sx={{ px: 1, py: 0.2, borderRadius: "6px", background: `${acc.connected ? GREEN : RED}22` }}>
                          <VuiTypography variant="caption" sx={{ color: acc.connected ? GREEN : RED, fontSize: "0.6rem", fontWeight: 600 }}>
                            {acc.connected ? "LIVE" : "OFFLINE"}
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
              )}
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

export default Reports;
