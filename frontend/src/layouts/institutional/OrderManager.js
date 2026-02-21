import React, { useState, useEffect, useCallback, useRef } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import LinearProgress from "@mui/material/LinearProgress";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import {
  IoFlash, IoTime, IoLayers, IoTrendingUp, IoTrendingDown, IoClose,
  IoAdd, IoRefresh, IoEllipsisHorizontal, IoCalendar, IoShieldCheckmark,
  IoTrash, IoStopCircle, IoCheckmarkCircle, IoSwapVertical, IoWallet,
  IoAnalytics, IoPulse, IoAlertCircle, IoHourglass, IoRepeat,
} from "react-icons/io5";
import { ENDPOINTS, apiGet, apiPost, apiDelete, apiFetch } from "config/api";

// ─── Style Constants ──────────────────────────────────────────────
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

const inputSx = {
  "& .MuiInputBase-input": { color: "white", fontSize: "0.9rem" },
  "& .MuiOutlinedInput-root": {
    bgcolor: "rgba(255,255,255,0.05)", borderRadius: "10px",
    "& fieldset": { borderColor: "rgba(255,255,255,0.12)" },
    "&:hover fieldset": { borderColor: "rgba(255,255,255,0.3)" },
    "&.Mui-focused fieldset": { borderColor: CYAN },
  },
  "& .MuiInputLabel-root": { color: "rgba(255,255,255,0.5)" },
};
const selectSx = {
  color: "white !important", backgroundColor: "rgba(255,255,255,0.05) !important",
  borderRadius: "10px",
  "& .MuiSelect-select": { color: "white !important", backgroundColor: "transparent !important", fontWeight: "bold" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.12)" },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: CYAN },
  "& .MuiSvgIcon-root": { color: "white" },
};
const menuProps = {
  PaperProps: {
    sx: {
      bgcolor: "#1a1f37", color: "white", border: "1px solid rgba(255,255,255,0.1)",
      "& .MuiMenuItem-root": { color: "white", "&:hover": { bgcolor: "rgba(0,117,255,0.2)" }, "&.Mui-selected": { bgcolor: "rgba(0,117,255,0.3)" } },
    },
  },
};

const statusColor = (status) => {
  const s = (status || "").toUpperCase();
  if (["COMPLETED", "FILLED", "EXECUTED"].includes(s)) return GREEN;
  if (["ACTIVE", "RUNNING", "SCHEDULED", "PENDING"].includes(s)) return GOLD;
  if (["CANCELLED", "FAILED", "ERROR"].includes(s)) return RED;
  return "rgba(255,255,255,0.5)";
};
const statusBg = (status) => `${statusColor(status)}22`;

// ─── Component ────────────────────────────────────────────────────
function OrderManager() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Notification
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });
  const notify = (severity, message) => setToast({ open: true, severity, message });

  // Partial TP
  const [partialTP, setPartialTP] = useState({
    tp1_percent: 50, tp1_target: 2,
    tp2_percent: 30, tp2_target: 4,
    tp3_percent: 20, tp3_target: 6,
    move_sl_to_breakeven: true,
  });
  const [selectedTradeId, setSelectedTradeId] = useState("");

  // TWAP
  const [twapConfig, setTwapConfig] = useState({
    symbol: "BTC/USDT", side: "BUY", total_size_usd: 500,
    duration_minutes: 30, num_slices: 6, randomize: true,
  });
  const [activeTwaps, setActiveTwaps] = useState([]);
  const twapPollRef = useRef(null);

  // Scheduled Orders
  const [scheduleConfig, setScheduleConfig] = useState({
    symbol: "BTC/USDT", side: "BUY", size_usd: 100,
    execute_at: "", recurring: false, recurrence_interval_hours: 24,
  });
  const [scheduledOrders, setScheduledOrders] = useState([]);

  // Order History
  const [orderHistory, setOrderHistory] = useState([]);

  // New Order Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTab, setDialogTab] = useState("limit");
  const [advancedOrder, setAdvancedOrder] = useState({
    symbol: "BTC/USDT", side: "BUY", size_usd: 100,
    limit_price: "", stop_price: "", take_profit_price: "",
  });

  // ─── Data Fetching ──────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [schedData, histData] = await Promise.all([
        apiGet(ENDPOINTS.ORDERS.SCHEDULED).catch(() => ({ orders: [] })),
        apiGet(ENDPOINTS.ORDERS.HISTORY, { limit: 50 }).catch(() => ({ orders: [] })),
      ]);
      setScheduledOrders(schedData.orders || []);
      setOrderHistory(histData.orders || []);
    } catch (e) {
      console.error("Failed to fetch orders:", e);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Poll active TWAPs for progress
  const pollTwapStatus = useCallback(async (orderId) => {
    try {
      const data = await apiGet(ENDPOINTS.ORDERS.TWAP_STATUS(orderId));
      setActiveTwaps((prev) => {
        const exists = prev.find((t) => t.order_id === orderId);
        if (exists) return prev.map((t) => (t.order_id === orderId ? { ...t, ...data } : t));
        return [...prev, data];
      });
      if (data.status === "COMPLETED" || data.status === "CANCELLED") {
        fetchData();
      }
      return data.status;
    } catch {
      return "ERROR";
    }
  }, [fetchData]);

  // Start TWAP polling when activeTwaps has running orders
  useEffect(() => {
    const running = activeTwaps.filter((t) => t.status === "ACTIVE" || t.status === "RUNNING");
    if (running.length > 0 && !twapPollRef.current) {
      twapPollRef.current = setInterval(() => {
        running.forEach((t) => pollTwapStatus(t.order_id));
      }, 5000);
    }
    if (running.length === 0 && twapPollRef.current) {
      clearInterval(twapPollRef.current);
      twapPollRef.current = null;
    }
    return () => { if (twapPollRef.current) clearInterval(twapPollRef.current); };
  }, [activeTwaps, pollTwapStatus]);

  // ─── Handlers ───────────────────────────────────────────────
  const handleConfigurePartialTP = async () => {
    if (!selectedTradeId.trim()) return notify("warning", "Enter a Trade ID first");
    setSubmitting(true);
    try {
      const params = new URLSearchParams(partialTP);
      await apiFetch(`${ENDPOINTS.ORDERS.PARTIAL_TP_CONFIGURE(selectedTradeId)}?${params}`, { method: "POST" });
      notify("success", `Partial TP configured for trade ${selectedTradeId}`);
      setSelectedTradeId("");
    } catch (e) {
      notify("error", `Failed to configure: ${e.message}`);
    }
    setSubmitting(false);
  };

  const handleCreateTwap = async () => {
    setSubmitting(true);
    try {
      const params = new URLSearchParams({
        symbol: twapConfig.symbol, side: twapConfig.side,
        total_size_usd: twapConfig.total_size_usd, duration_minutes: twapConfig.duration_minutes,
        num_slices: twapConfig.num_slices, randomize: twapConfig.randomize,
      });
      const data = await apiFetch(`${ENDPOINTS.ORDERS.TWAP_CREATE}?${params}`, { method: "POST" });
      const newOrder = data.order || data;
      notify("success", `TWAP started: ${newOrder.order_id}`);
      setActiveTwaps((prev) => [...prev, { ...newOrder, status: "ACTIVE" }]);
      fetchData();
    } catch (e) {
      notify("error", `TWAP failed: ${e.message}`);
    }
    setSubmitting(false);
  };

  const handleCancelTwap = async (orderId) => {
    try {
      await apiFetch(ENDPOINTS.ORDERS.TWAP_CANCEL(orderId), { method: "DELETE" });
      setActiveTwaps((prev) => prev.map((t) => (t.order_id === orderId ? { ...t, status: "CANCELLED" } : t)));
      notify("info", `TWAP ${orderId.slice(0, 8)} cancelled`);
      fetchData();
    } catch (e) {
      notify("error", `Cancel failed: ${e.message}`);
    }
  };

  const handleScheduleOrder = async () => {
    if (!scheduleConfig.execute_at) return notify("warning", "Set execution time first");
    setSubmitting(true);
    try {
      const params = new URLSearchParams({
        symbol: scheduleConfig.symbol, side: scheduleConfig.side,
        size_usd: scheduleConfig.size_usd, execute_at: scheduleConfig.execute_at,
        recurring: scheduleConfig.recurring, recurrence_interval_hours: scheduleConfig.recurrence_interval_hours,
      });
      await apiFetch(`${ENDPOINTS.ORDERS.SCHEDULE_CREATE}?${params}`, { method: "POST" });
      notify("success", "Order scheduled successfully");
      fetchData();
    } catch (e) {
      notify("error", `Schedule failed: ${e.message}`);
    }
    setSubmitting(false);
  };

  const handleCancelScheduled = async (orderId) => {
    try {
      await apiFetch(ENDPOINTS.ORDERS.SCHEDULE_CANCEL(orderId), { method: "DELETE" });
      notify("info", `Scheduled order cancelled`);
      fetchData();
    } catch (e) {
      notify("error", `Cancel failed: ${e.message}`);
    }
  };

  const handleCreateAdvancedOrder = async () => {
    setSubmitting(true);
    const ep = dialogTab === "limit" ? ENDPOINTS.ORDERS.LIMIT
      : dialogTab === "stop" ? ENDPOINTS.ORDERS.STOP
      : dialogTab === "bracket" ? ENDPOINTS.ORDERS.BRACKET
      : ENDPOINTS.ORDERS.OCO;
    const params = { symbol: advancedOrder.symbol, side: advancedOrder.side, size_usd: advancedOrder.size_usd };
    if (dialogTab === "limit" || dialogTab === "bracket" || dialogTab === "oco") params.limit_price = advancedOrder.limit_price;
    if (dialogTab === "stop" || dialogTab === "bracket" || dialogTab === "oco") params.stop_price = advancedOrder.stop_price;
    if (dialogTab === "bracket") params.take_profit_price = advancedOrder.take_profit_price;
    try {
      await apiFetch(`${ep}?${new URLSearchParams(params)}`, { method: "POST" });
      notify("success", `${dialogTab.toUpperCase()} order created`);
      setDialogOpen(false);
      fetchData();
    } catch (e) {
      notify("error", `Order failed: ${e.message}`);
    }
    setSubmitting(false);
  };

  // ─── Stat cards ─────────────────────────────────────────────
  const activeCount = activeTwaps.filter((t) => t.status === "ACTIVE" || t.status === "RUNNING").length;
  const scheduledCount = scheduledOrders.filter((o) => o.status === "SCHEDULED").length;
  const completedCount = orderHistory.filter((o) => (o.status || "").toUpperCase() === "COMPLETED").length;
  const tpTotal = partialTP.tp1_percent + partialTP.tp2_percent + partialTP.tp3_percent;

  const stats = [
    { label: "Active TWAPs", value: activeCount, icon: <IoPulse size={22} />, color: CYAN },
    { label: "Scheduled", value: scheduledCount, icon: <IoCalendar size={22} />, color: GOLD },
    { label: "Completed", value: completedCount, icon: <IoCheckmarkCircle size={22} />, color: GREEN },
    { label: "Total Orders", value: orderHistory.length, icon: <IoLayers size={22} />, color: PURPLE },
  ];

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>
        {/* ── Header ─────────────────────────────────────── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <VuiBox>
            <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
              <VuiBox sx={iconBox(GOLD)}><IoFlash size={22} color={GOLD} /></VuiBox>
              Order Manager
            </VuiTypography>
            <VuiTypography variant="button" color="text" mt={0.5}>
              Advanced order types &bull; TWAP execution &bull; Scheduling &bull; Partial TP
            </VuiTypography>
          </VuiBox>
          <VuiBox display="flex" gap={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={fetchData} sx={{ color: CYAN, border: `1px solid ${CYAN}33`, borderRadius: "10px" }}>
                {loading ? <CircularProgress size={18} sx={{ color: CYAN }} /> : <IoRefresh size={20} />}
              </IconButton>
            </Tooltip>
            <VuiButton variant="contained" color="info" sx={{ borderRadius: "10px" }} onClick={() => setDialogOpen(true)}>
              <IoAdd size={18} style={{ marginRight: 6 }} /> New Order
            </VuiButton>
          </VuiBox>
        </VuiBox>

        {/* ── Loading Bar ────────────────────────────────── */}
        {loading && <LinearProgress sx={{ mb: 2, borderRadius: 1, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: CYAN } }} />}

        {/* ── Stat Cards ─────────────────────────────────── */}
        <Grid container spacing={2} mb={3}>
          {stats.map((s) => (
            <Grid item xs={6} md={3} key={s.label}>
              <Card sx={{ ...accentCard(s.color), p: 2.5 }}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold" letterSpacing="0.5px">
                      {s.label}
                    </VuiTypography>
                    <VuiTypography variant="h4" color="white" fontWeight="bold">{s.value}</VuiTypography>
                  </VuiBox>
                  <VuiBox sx={iconBox(s.color)}>{s.icon}</VuiBox>
                </VuiBox>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* ── Tabs ───────────────────────────────────────── */}
        <VuiBox mb={3}>
          <Tabs
            value={activeTab} onChange={(e, v) => setActiveTab(v)}
            variant="scrollable" scrollButtons="auto"
            sx={{
              bgcolor: "#0f1535", borderRadius: "12px", p: 0.5,
              border: "1px solid rgba(255,255,255,0.08)",
              "& .MuiTab-root": { color: "#a0aec0", fontWeight: 600, textTransform: "none", minHeight: 44, fontSize: "0.85rem" },
              "& .Mui-selected": { color: "#fff !important" },
              "& .MuiTabs-indicator": { bgcolor: CYAN, borderRadius: "8px", height: "100%", zIndex: 0, opacity: 0.2 },
              "& .MuiTabs-scrollButtons": { color: "white" },
            }}
          >
            <Tab label="Partial Take Profit" icon={<IoEllipsisHorizontal size={16} />} iconPosition="start" />
            <Tab label="TWAP Execution" icon={<IoTime size={16} />} iconPosition="start" />
            <Tab label="Scheduled Orders" icon={<IoCalendar size={16} />} iconPosition="start" />
            <Tab label="Order History" icon={<IoLayers size={16} />} iconPosition="start" />
          </Tabs>
        </VuiBox>

        {/* ─────────── TAB 0: PARTIAL TAKE PROFIT ─────────── */}
        {activeTab === 0 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={7}>
              <Card sx={{ ...accentCard(GREEN), p: 3 }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                  <VuiBox sx={iconBox(GREEN)}><IoTrendingUp size={20} color={GREEN} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Configure Partial Take Profit</VuiTypography>
                </VuiBox>

                <VuiBox mb={3}>
                  <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Trade ID</VuiTypography>
                  <TextField
                    value={selectedTradeId} onChange={(e) => setSelectedTradeId(e.target.value)}
                    placeholder="e.g. trade_abc123" fullWidth sx={inputSx} size="small"
                  />
                </VuiBox>

                {/* TP Levels */}
                {[
                  { key: "tp1", label: "TP1 — First Exit", color: GREEN, pKey: "tp1_percent", tKey: "tp1_target", minT: 0.5, maxT: 10 },
                  { key: "tp2", label: "TP2 — Second Exit", color: CYAN, pKey: "tp2_percent", tKey: "tp2_target", minT: 1, maxT: 15 },
                  { key: "tp3", label: "TP3 — Final Exit", color: GOLD, pKey: "tp3_percent", tKey: "tp3_target", minT: 2, maxT: 20 },
                ].map((tp) => (
                  <VuiBox key={tp.key} mb={2} p={2} sx={{ bgcolor: `${tp.color}11`, borderRadius: "12px", border: `1px solid ${tp.color}22` }}>
                    <VuiTypography variant="button" sx={{ color: tp.color }} fontWeight="bold">{tp.label}</VuiTypography>
                    <Grid container spacing={2} mt={0.5}>
                      <Grid item xs={6}>
                        <VuiTypography variant="caption" color="text">Close: <strong style={{ color: tp.color }}>{partialTP[tp.pKey]}%</strong></VuiTypography>
                        <Slider value={partialTP[tp.pKey]} onChange={(e, v) => setPartialTP({ ...partialTP, [tp.pKey]: v })}
                          min={0} max={100} sx={{ color: tp.color, mt: 1 }} />
                      </Grid>
                      <Grid item xs={6}>
                        <VuiTypography variant="caption" color="text">At Profit: <strong style={{ color: tp.color }}>{partialTP[tp.tKey]}%</strong></VuiTypography>
                        <Slider value={partialTP[tp.tKey]} onChange={(e, v) => setPartialTP({ ...partialTP, [tp.tKey]: v })}
                          min={tp.minT} max={tp.maxT} step={0.5} sx={{ color: tp.color, mt: 1 }} />
                      </Grid>
                    </Grid>
                  </VuiBox>
                ))}

                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} p={2}
                  sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiBox display="flex" alignItems="center" gap={1}>
                    <IoShieldCheckmark size={18} color={GREEN} />
                    <VuiTypography variant="button" color="text">Move SL to Breakeven after TP1</VuiTypography>
                  </VuiBox>
                  <Switch checked={partialTP.move_sl_to_breakeven}
                    onChange={(e) => setPartialTP({ ...partialTP, move_sl_to_breakeven: e.target.checked })}
                    sx={{ "& .MuiSwitch-switchBase.Mui-checked": { color: GREEN }, "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: GREEN } }} />
                </VuiBox>

                <VuiButton fullWidth variant="contained" color="success" onClick={handleConfigurePartialTP}
                  disabled={submitting} sx={{ borderRadius: "10px", py: 1.3, fontWeight: "bold" }}>
                  {submitting ? <CircularProgress size={20} sx={{ color: "white", mr: 1 }} /> : <IoCheckmarkCircle size={18} style={{ marginRight: 8 }} />}
                  Configure Partial TP
                </VuiButton>
              </Card>
            </Grid>

            <Grid item xs={12} md={5}>
              <Card sx={{ ...accentCard(CYAN), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                  <VuiBox sx={iconBox(CYAN)}><IoAnalytics size={20} color={CYAN} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">How It Works</VuiTypography>
                </VuiBox>

                {[
                  { n: 1, color: GREEN, text: `At ${partialTP.tp1_target}% profit → Close ${partialTP.tp1_percent}% of position` },
                  { n: 2, color: CYAN, text: `At ${partialTP.tp2_target}% profit → Close ${partialTP.tp2_percent}% of position` },
                  { n: 3, color: GOLD, text: `At ${partialTP.tp3_target}% profit → Close remaining ${partialTP.tp3_percent}%` },
                ].map((step) => (
                  <VuiBox key={step.n} display="flex" alignItems="center" gap={2} mb={2.5}>
                    <VuiBox sx={{ width: 32, height: 32, borderRadius: "50%", border: `2px solid ${step.color}`,
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <VuiTypography variant="caption" sx={{ color: step.color }} fontWeight="bold">{step.n}</VuiTypography>
                    </VuiBox>
                    <VuiTypography variant="button" color="text">{step.text}</VuiTypography>
                  </VuiBox>
                ))}

                {partialTP.move_sl_to_breakeven && (
                  <VuiBox p={2} sx={{ bgcolor: `${GREEN}11`, borderRadius: "10px", border: `1px solid ${GREEN}22` }} mt={2}>
                    <VuiTypography variant="caption" sx={{ color: GREEN }} display="flex" alignItems="center" gap={1}>
                      <IoShieldCheckmark size={16} /> After TP1 hits, stop-loss moves to entry price (breakeven)
                    </VuiTypography>
                  </VuiBox>
                )}

                <VuiBox p={2} mt={2} sx={{ bgcolor: tpTotal > 100 ? `${RED}15` : "rgba(255,255,255,0.03)", borderRadius: "10px",
                  border: tpTotal > 100 ? `1px solid ${RED}44` : "1px solid rgba(255,255,255,0.06)" }}>
                  <VuiTypography variant="button" sx={{ color: tpTotal > 100 ? RED : "white" }} fontWeight="bold">
                    Total Allocation: {tpTotal}% {tpTotal > 100 ? "— Exceeds 100%!" : tpTotal === 100 ? "— Perfect" : ""}
                  </VuiTypography>
                  <LinearProgress variant="determinate" value={Math.min(tpTotal, 100)}
                    sx={{ mt: 1, height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                      "& .MuiLinearProgress-bar": { bgcolor: tpTotal > 100 ? RED : GREEN, borderRadius: 3 } }} />
                </VuiBox>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ─────────── TAB 1: TWAP EXECUTION ─────────────── */}
        {activeTab === 1 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card sx={{ ...accentCard(CYAN), p: 3 }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                  <VuiBox sx={iconBox(CYAN)}><IoTime size={20} color={CYAN} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Create TWAP Order</VuiTypography>
                </VuiBox>

                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Symbol</VuiTypography>
                    <TextField value={twapConfig.symbol} onChange={(e) => setTwapConfig({ ...twapConfig, symbol: e.target.value })}
                      fullWidth sx={inputSx} size="small" />
                  </Grid>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Side</VuiTypography>
                    <Select value={twapConfig.side} onChange={(e) => setTwapConfig({ ...twapConfig, side: e.target.value })}
                      fullWidth sx={selectSx} MenuProps={menuProps} size="small">
                      <MenuItem value="BUY">BUY</MenuItem>
                      <MenuItem value="SELL">SELL</MenuItem>
                    </Select>
                  </Grid>
                  <Grid item xs={12}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Total Size (USD)</VuiTypography>
                    <TextField type="number" value={twapConfig.total_size_usd}
                      onChange={(e) => setTwapConfig({ ...twapConfig, total_size_usd: parseFloat(e.target.value) || 0 })}
                      fullWidth sx={inputSx} size="small" />
                  </Grid>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" fontWeight="bold">
                      Duration: <span style={{ color: CYAN }}>{twapConfig.duration_minutes} min</span>
                    </VuiTypography>
                    <Slider value={twapConfig.duration_minutes}
                      onChange={(e, v) => setTwapConfig({ ...twapConfig, duration_minutes: v })}
                      min={5} max={120} step={5} sx={{ color: CYAN, mt: 1 }} />
                  </Grid>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" fontWeight="bold">
                      Slices: <span style={{ color: CYAN }}>{twapConfig.num_slices}</span>
                    </VuiTypography>
                    <Slider value={twapConfig.num_slices}
                      onChange={(e, v) => setTwapConfig({ ...twapConfig, num_slices: v })}
                      min={2} max={20} sx={{ color: CYAN, mt: 1 }} />
                  </Grid>
                </Grid>

                <VuiBox display="flex" justifyContent="space-between" alignItems="center" my={2} p={2}
                  sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiBox display="flex" alignItems="center" gap={1}>
                    <IoSwapVertical size={18} color={PURPLE} />
                    <VuiTypography variant="button" color="text">Randomize Timing</VuiTypography>
                  </VuiBox>
                  <Switch checked={twapConfig.randomize}
                    onChange={(e) => setTwapConfig({ ...twapConfig, randomize: e.target.checked })}
                    sx={{ "& .MuiSwitch-switchBase.Mui-checked": { color: PURPLE }, "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: PURPLE } }} />
                </VuiBox>

                <VuiBox p={2} mb={3} sx={{ bgcolor: `${CYAN}11`, borderRadius: "12px", border: `1px solid ${CYAN}22` }}>
                  <Grid container spacing={1}>
                    <Grid item xs={4}>
                      <VuiTypography variant="caption" color="text">Per Slice</VuiTypography>
                      <VuiTypography variant="h6" color="white" fontWeight="bold">
                        ${(twapConfig.total_size_usd / twapConfig.num_slices).toFixed(2)}
                      </VuiTypography>
                    </Grid>
                    <Grid item xs={4}>
                      <VuiTypography variant="caption" color="text">Interval</VuiTypography>
                      <VuiTypography variant="h6" color="white" fontWeight="bold">
                        {(twapConfig.duration_minutes / twapConfig.num_slices).toFixed(1)} min
                      </VuiTypography>
                    </Grid>
                    <Grid item xs={4}>
                      <VuiTypography variant="caption" color="text">Total</VuiTypography>
                      <VuiTypography variant="h6" sx={{ color: twapConfig.side === "BUY" ? GREEN : RED }} fontWeight="bold">
                        ${twapConfig.total_size_usd}
                      </VuiTypography>
                    </Grid>
                  </Grid>
                </VuiBox>

                <VuiButton fullWidth variant="contained" color="info" onClick={handleCreateTwap}
                  disabled={submitting} sx={{ borderRadius: "10px", py: 1.3, fontWeight: "bold" }}>
                  {submitting ? <CircularProgress size={20} sx={{ color: "white", mr: 1 }} /> : <IoTime size={18} style={{ marginRight: 8 }} />}
                  Start TWAP Execution
                </VuiButton>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              {/* Active TWAPs */}
              <Card sx={{ ...accentCard(TEAL), p: 3, mb: 3 }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(TEAL)}><IoPulse size={20} color={TEAL} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Active TWAPs ({activeTwaps.length})</VuiTypography>
                </VuiBox>

                {activeTwaps.length === 0 ? (
                  <VuiBox py={4} textAlign="center">
                    <IoHourglass size={40} color="rgba(255,255,255,0.15)" />
                    <VuiTypography variant="button" color="text" display="block" mt={1}>No active TWAP orders</VuiTypography>
                    <VuiTypography variant="caption" color="text">Create one to see progress here</VuiTypography>
                  </VuiBox>
                ) : (
                  activeTwaps.map((twap) => {
                    const slicesExecuted = twap.slices_executed || 0;
                    const totalSlices = twap.num_slices || twap.total_slices || twapConfig.num_slices;
                    const pct = totalSlices > 0 ? (slicesExecuted / totalSlices) * 100 : 0;
                    const isActive = twap.status === "ACTIVE" || twap.status === "RUNNING";
                    return (
                      <VuiBox key={twap.order_id} p={2} mb={2}
                        sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", border: `1px solid ${isActive ? TEAL : "rgba(255,255,255,0.06)"}22` }}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                          <VuiBox display="flex" alignItems="center" gap={1}>
                            <Chip label={twap.symbol || "N/A"} size="small"
                              sx={{ bgcolor: `${CYAN}22`, color: CYAN, fontWeight: "bold" }} />
                            <Chip label={twap.side || "BUY"} size="small"
                              sx={{ bgcolor: twap.side === "SELL" ? `${RED}22` : `${GREEN}22`, color: twap.side === "SELL" ? RED : GREEN }} />
                          </VuiBox>
                          <VuiBox display="flex" alignItems="center" gap={0.5}>
                            <Chip label={twap.status} size="small" sx={{ bgcolor: statusBg(twap.status), color: statusColor(twap.status), fontWeight: "bold" }} />
                            {isActive && (
                              <Tooltip title="Cancel TWAP">
                                <IconButton size="small" onClick={() => handleCancelTwap(twap.order_id)} sx={{ color: RED }}>
                                  <IoStopCircle size={18} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </VuiBox>
                        </VuiBox>
                        <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                          <VuiTypography variant="caption" color="text">
                            Slices: {slicesExecuted}/{totalSlices}
                          </VuiTypography>
                          <VuiTypography variant="caption" color="text">
                            {pct.toFixed(0)}%
                          </VuiTypography>
                        </VuiBox>
                        <LinearProgress variant="determinate" value={pct}
                          sx={{ height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                            "& .MuiLinearProgress-bar": { bgcolor: isActive ? TEAL : GREEN, borderRadius: 3 } }} />
                        {twap.avg_price && (
                          <VuiTypography variant="caption" color="text" mt={1} display="block">
                            Avg Price: <strong style={{ color: "white" }}>${parseFloat(twap.avg_price).toFixed(2)}</strong>
                            {twap.total_filled_usd && <> &bull; Filled: <strong style={{ color: GREEN }}>${parseFloat(twap.total_filled_usd).toFixed(2)}</strong></>}
                          </VuiTypography>
                        )}
                      </VuiBox>
                    );
                  })
                )}
              </Card>

              {/* TWAP Info */}
              <Card sx={{ ...glassCard, p: 3 }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PURPLE)}><IoAnalytics size={20} color={PURPLE} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">What is TWAP?</VuiTypography>
                </VuiBox>
                <VuiTypography variant="button" color="text" mb={2} display="block">
                  <strong style={{ color: "white" }}>Time-Weighted Average Price</strong> splits large orders into smaller slices executed over time to minimize market impact.
                </VuiTypography>
                {[
                  { icon: <IoTrendingDown size={16} color={GREEN} />, text: "Reduces slippage on large orders" },
                  { icon: <IoWallet size={16} color={CYAN} />, text: "Achieves better average fill price" },
                  { icon: <IoSwapVertical size={16} color={PURPLE} />, text: "Randomization prevents detection by bots" },
                ].map((item, i) => (
                  <VuiBox key={i} display="flex" alignItems="center" gap={1.5} mb={1.5}>
                    {item.icon}
                    <VuiTypography variant="caption" color="text">{item.text}</VuiTypography>
                  </VuiBox>
                ))}
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ─────────── TAB 2: SCHEDULED ORDERS ────────────── */}
        {activeTab === 2 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={5}>
              <Card sx={{ ...accentCard(GOLD), p: 3 }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                  <VuiBox sx={iconBox(GOLD)}><IoCalendar size={20} color={GOLD} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Schedule New Order</VuiTypography>
                </VuiBox>

                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Symbol</VuiTypography>
                    <TextField value={scheduleConfig.symbol}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, symbol: e.target.value })}
                      fullWidth sx={inputSx} size="small" />
                  </Grid>
                  <Grid item xs={6}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Side</VuiTypography>
                    <Select value={scheduleConfig.side}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, side: e.target.value })}
                      fullWidth sx={selectSx} MenuProps={menuProps} size="small">
                      <MenuItem value="BUY">BUY</MenuItem>
                      <MenuItem value="SELL">SELL</MenuItem>
                    </Select>
                  </Grid>
                  <Grid item xs={12}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Size (USD)</VuiTypography>
                    <TextField type="number" value={scheduleConfig.size_usd}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, size_usd: parseFloat(e.target.value) || 0 })}
                      fullWidth sx={inputSx} size="small" />
                  </Grid>
                  <Grid item xs={12}>
                    <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Execute At</VuiTypography>
                    <TextField type="datetime-local" value={scheduleConfig.execute_at}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, execute_at: e.target.value })}
                      fullWidth sx={inputSx} size="small"
                      InputLabelProps={{ shrink: true }} />
                  </Grid>
                </Grid>

                <VuiBox display="flex" justifyContent="space-between" alignItems="center" my={2} p={2}
                  sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px" }}>
                  <VuiBox display="flex" alignItems="center" gap={1}>
                    <IoRepeat size={18} color={GOLD} />
                    <VuiTypography variant="button" color="text">Recurring (DCA)</VuiTypography>
                  </VuiBox>
                  <Switch checked={scheduleConfig.recurring}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, recurring: e.target.checked })}
                    sx={{ "& .MuiSwitch-switchBase.Mui-checked": { color: GOLD }, "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: GOLD } }} />
                </VuiBox>

                {scheduleConfig.recurring && (
                  <VuiBox mb={2} p={2} sx={{ bgcolor: `${GOLD}11`, borderRadius: "12px", border: `1px solid ${GOLD}22` }}>
                    <VuiTypography variant="caption" color="text" fontWeight="bold">
                      Repeat every: <span style={{ color: GOLD }}>{scheduleConfig.recurrence_interval_hours}h</span>
                      {scheduleConfig.recurrence_interval_hours >= 24 && (
                        <span style={{ color: "rgba(255,255,255,0.5)" }}> ({(scheduleConfig.recurrence_interval_hours / 24).toFixed(1)} days)</span>
                      )}
                    </VuiTypography>
                    <Slider value={scheduleConfig.recurrence_interval_hours}
                      onChange={(e, v) => setScheduleConfig({ ...scheduleConfig, recurrence_interval_hours: v })}
                      min={1} max={168} sx={{ color: GOLD, mt: 1 }}
                      marks={[{ value: 1, label: "1h" }, { value: 24, label: "1d" }, { value: 168, label: "7d" }]} />
                  </VuiBox>
                )}

                <VuiButton fullWidth variant="contained" color="warning" onClick={handleScheduleOrder}
                  disabled={submitting} sx={{ borderRadius: "10px", py: 1.3, fontWeight: "bold" }}>
                  {submitting ? <CircularProgress size={20} sx={{ color: "white", mr: 1 }} /> : <IoCalendar size={18} style={{ marginRight: 8 }} />}
                  Schedule Order
                </VuiButton>
              </Card>
            </Grid>

            <Grid item xs={12} md={7}>
              <Card sx={{ ...accentCard(ORANGE), p: 3 }}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(ORANGE)}><IoLayers size={20} color={ORANGE} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">
                      Scheduled Orders ({scheduledOrders.length})
                    </VuiTypography>
                  </VuiBox>
                </VuiBox>

                {scheduledOrders.length === 0 ? (
                  <VuiBox py={5} textAlign="center">
                    <IoCalendar size={48} color="rgba(255,255,255,0.1)" />
                    <VuiTypography variant="button" color="text" display="block" mt={2}>No scheduled orders</VuiTypography>
                    <VuiTypography variant="caption" color="text">Schedule an order to see it here</VuiTypography>
                  </VuiBox>
                ) : (
                  <TableContainer sx={{ bgcolor: "transparent" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          {["Symbol", "Side", "Size", "Execute At", "Recurring", "Status", ""].map((h) => (
                            <TableCell key={h} sx={{ color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: "bold", fontSize: "0.7rem", textTransform: "uppercase" }}>
                              {h}
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {scheduledOrders.map((order) => (
                          <TableRow key={order.order_id || order.id} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                            <TableCell sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: "bold" }}>
                              {order.symbol}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={order.side} size="small"
                                sx={{ bgcolor: order.side === "SELL" ? `${RED}22` : `${GREEN}22`, color: order.side === "SELL" ? RED : GREEN, fontWeight: "bold", fontSize: "0.7rem" }} />
                            </TableCell>
                            <TableCell sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              ${order.size_usd}
                            </TableCell>
                            <TableCell sx={{ color: "rgba(255,255,255,0.7)", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: "0.8rem" }}>
                              {new Date(order.execute_at).toLocaleString()}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              {order.recurring ? (
                                <Chip label={`Every ${order.recurrence_interval_hours}h`} size="small"
                                  sx={{ bgcolor: `${GOLD}22`, color: GOLD, fontSize: "0.65rem" }} />
                              ) : (
                                <VuiTypography variant="caption" color="text">Once</VuiTypography>
                              )}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={order.status} size="small"
                                sx={{ bgcolor: statusBg(order.status), color: statusColor(order.status), fontWeight: "bold", fontSize: "0.7rem" }} />
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              {order.status === "SCHEDULED" && (
                                <Tooltip title="Cancel">
                                  <IconButton size="small" onClick={() => handleCancelScheduled(order.order_id || order.id)}
                                    sx={{ color: RED, "&:hover": { bgcolor: `${RED}15` } }}>
                                    <IoTrash size={16} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ─────────── TAB 3: ORDER HISTORY ───────────────── */}
        {activeTab === 3 && (
          <Card sx={{ ...accentCard(PURPLE), p: 3 }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <VuiBox display="flex" alignItems="center" gap={1.5}>
                <VuiBox sx={iconBox(PURPLE)}><IoLayers size={20} color={PURPLE} /></VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">
                  Order History ({orderHistory.length})
                </VuiTypography>
              </VuiBox>
              <Tooltip title="Refresh">
                <IconButton onClick={fetchData} sx={{ color: CYAN }}>
                  <IoRefresh size={18} />
                </IconButton>
              </Tooltip>
            </VuiBox>

            {orderHistory.length === 0 ? (
              <VuiBox py={6} textAlign="center">
                <IoLayers size={56} color="rgba(255,255,255,0.08)" />
                <VuiTypography variant="h6" color="text" mt={2}>No orders yet</VuiTypography>
                <VuiTypography variant="caption" color="text">
                  Orders from TWAP, scheduled, and advanced types will appear here
                </VuiTypography>
              </VuiBox>
            ) : (
              <TableContainer sx={{ bgcolor: "transparent" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {["Type", "Symbol", "Side", "Size", "Status", "Created"].map((h) => (
                        <TableCell key={h} sx={{ color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: "bold", fontSize: "0.7rem", textTransform: "uppercase" }}>
                          {h}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {orderHistory.map((order, idx) => {
                      const typeColors = {
                        TWAP: CYAN, SCHEDULED: GOLD, LIMIT: PURPLE, STOP: RED, BRACKET: GREEN, OCO: ORANGE, PARTIAL_TP: TEAL,
                      };
                      const tc = typeColors[(order.type || "").toUpperCase()] || CYAN;
                      return (
                        <TableRow key={order.order_id || idx} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                          <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                            <Chip label={order.type || "N/A"} size="small"
                              sx={{ bgcolor: `${tc}22`, color: tc, fontWeight: "bold", fontSize: "0.7rem" }} />
                          </TableCell>
                          <TableCell sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.04)", fontWeight: "bold" }}>
                            {order.symbol}
                          </TableCell>
                          <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                            <Chip label={order.side || "N/A"} size="small"
                              sx={{ bgcolor: order.side === "SELL" ? `${RED}22` : `${GREEN}22`, color: order.side === "SELL" ? RED : GREEN, fontWeight: "bold", fontSize: "0.7rem" }} />
                          </TableCell>
                          <TableCell sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                            ${order.size_usd || order.total_size_usd || "—"}
                          </TableCell>
                          <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                            <Chip label={order.status} size="small"
                              sx={{ bgcolor: statusBg(order.status), color: statusColor(order.status), fontWeight: "bold", fontSize: "0.7rem" }} />
                          </TableCell>
                          <TableCell sx={{ color: "rgba(255,255,255,0.6)", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: "0.8rem" }}>
                            {order.created_at ? new Date(order.created_at).toLocaleString() : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        )}

        {/* ─────────── NEW ORDER DIALOG ───────────────────── */}
        <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth
          PaperProps={{ sx: { ...glassCard, bgcolor: "#0a0e23", color: "white", border: "1px solid rgba(255,255,255,0.12)" } }}>
          <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pb: 1 }}>
            <VuiBox display="flex" alignItems="center" gap={1}>
              <VuiBox sx={iconBox(CYAN)}><IoAdd size={20} color={CYAN} /></VuiBox>
              <VuiTypography variant="h6" color="white" fontWeight="bold">New Order</VuiTypography>
            </VuiBox>
            <IconButton onClick={() => setDialogOpen(false)} sx={{ color: "rgba(255,255,255,0.5)" }}>
              <IoClose size={20} />
            </IconButton>
          </DialogTitle>

          <DialogContent sx={{ pt: 1 }}>
            {/* Order type tabs */}
            <Tabs value={dialogTab} onChange={(e, v) => setDialogTab(v)} sx={{
              mb: 2, "& .MuiTab-root": { color: "rgba(255,255,255,0.5)", fontWeight: "bold", textTransform: "none", minWidth: 80, fontSize: "0.8rem",
                "&.Mui-selected": { color: "white" } },
            }} TabIndicatorProps={{ style: { backgroundColor: CYAN } }}>
              <Tab value="limit" label="Limit" />
              <Tab value="stop" label="Stop" />
              <Tab value="bracket" label="Bracket" />
              <Tab value="oco" label="OCO" />
            </Tabs>

            {/* Type description */}
            <VuiBox p={1.5} mb={2} sx={{ bgcolor: `${CYAN}08`, borderRadius: "10px", border: `1px solid ${CYAN}15` }}>
              <VuiTypography variant="caption" color="text">
                {dialogTab === "limit" && "Limit Order — Executes at a specific price or better. Set your desired entry price."}
                {dialogTab === "stop" && "Stop Order — Triggers a market order when price reaches your stop level. Used for stop-losses."}
                {dialogTab === "bracket" && "Bracket Order — Entry + Take Profit + Stop Loss in one order. Full trade management."}
                {dialogTab === "oco" && "OCO (One-Cancels-Other) — Two linked orders. When one fills, the other auto-cancels."}
              </VuiTypography>
            </VuiBox>

            <Grid container spacing={2}>
              <Grid item xs={6}>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Symbol</VuiTypography>
                <TextField value={advancedOrder.symbol}
                  onChange={(e) => setAdvancedOrder({ ...advancedOrder, symbol: e.target.value })}
                  fullWidth sx={inputSx} size="small" />
              </Grid>
              <Grid item xs={3}>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Side</VuiTypography>
                <Select value={advancedOrder.side}
                  onChange={(e) => setAdvancedOrder({ ...advancedOrder, side: e.target.value })}
                  fullWidth sx={selectSx} MenuProps={menuProps} size="small">
                  <MenuItem value="BUY">BUY</MenuItem>
                  <MenuItem value="SELL">SELL</MenuItem>
                </Select>
              </Grid>
              <Grid item xs={3}>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Size ($)</VuiTypography>
                <TextField type="number" value={advancedOrder.size_usd}
                  onChange={(e) => setAdvancedOrder({ ...advancedOrder, size_usd: parseFloat(e.target.value) || 0 })}
                  fullWidth sx={inputSx} size="small" />
              </Grid>

              {/* Conditional price fields */}
              {(dialogTab === "limit" || dialogTab === "bracket" || dialogTab === "oco") && (
                <Grid item xs={dialogTab === "bracket" ? 4 : 6}>
                  <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Limit Price</VuiTypography>
                  <TextField type="number" value={advancedOrder.limit_price}
                    onChange={(e) => setAdvancedOrder({ ...advancedOrder, limit_price: e.target.value })}
                    placeholder="0.00" fullWidth sx={inputSx} size="small" />
                </Grid>
              )}
              {(dialogTab === "stop" || dialogTab === "bracket" || dialogTab === "oco") && (
                <Grid item xs={dialogTab === "bracket" ? 4 : 6}>
                  <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Stop Price</VuiTypography>
                  <TextField type="number" value={advancedOrder.stop_price}
                    onChange={(e) => setAdvancedOrder({ ...advancedOrder, stop_price: e.target.value })}
                    placeholder="0.00" fullWidth sx={inputSx} size="small" />
                </Grid>
              )}
              {dialogTab === "bracket" && (
                <Grid item xs={4}>
                  <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">Take Profit</VuiTypography>
                  <TextField type="number" value={advancedOrder.take_profit_price}
                    onChange={(e) => setAdvancedOrder({ ...advancedOrder, take_profit_price: e.target.value })}
                    placeholder="0.00" fullWidth sx={inputSx} size="small" />
                </Grid>
              )}
            </Grid>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 3 }}>
            <VuiButton variant="outlined" color="secondary" onClick={() => setDialogOpen(false)}
              sx={{ borderRadius: "10px", borderColor: "rgba(255,255,255,0.2)", color: "white" }}>
              Cancel
            </VuiButton>
            <VuiButton variant="contained" color="info" onClick={handleCreateAdvancedOrder}
              disabled={submitting} sx={{ borderRadius: "10px", fontWeight: "bold" }}>
              {submitting ? <CircularProgress size={18} sx={{ color: "white", mr: 1 }} /> : null}
              Create {dialogTab.toUpperCase()} Order
            </VuiButton>
          </DialogActions>
        </Dialog>

        {/* ─── Snackbar Notifications ─────────────────────── */}
        <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
          <Alert onClose={() => setToast({ ...toast, open: false })} severity={toast.severity}
            variant="filled" sx={{ borderRadius: "10px", fontWeight: "bold" }}>
            {toast.message}
          </Alert>
        </Snackbar>
      </VuiBox>
      <Footer />
    </DashboardLayout>
  );
}

export default OrderManager;
