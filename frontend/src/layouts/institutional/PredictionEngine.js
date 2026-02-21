import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Card, Grid, CircularProgress, Chip, Divider, LinearProgress,
    Tooltip, Tabs, Tab, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow,
} from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import VuiButton from 'components/VuiButton';
import VuiInput from 'components/VuiInput';
import DashboardLayout from 'examples/LayoutContainers/DashboardLayout';
import DashboardNavbar from 'examples/Navbars/DashboardNavbar';
import Footer from 'examples/Footer';
import {
    IoSearch, IoAnalytics, IoTrendingUp, IoTrendingDown, IoWarning,
    IoRocket, IoFlash, IoShieldCheckmark, IoTime, IoStatsChart,
    IoPulse, IoServer, IoCandlestick, IoCheckmarkCircle, IoCloseCircle,
    IoBarChart, IoSwapHorizontal,
} from 'react-icons/io5';
import { API_CONFIG, ENDPOINTS } from 'config/api';
import { createChart, CandlestickSeries, LineSeries, AreaSeries } from 'lightweight-charts';

// ══════════════════════════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════════════════════════

const getSignalColor = (bias) => {
    if (!bias) return 'text';
    const b = bias.toUpperCase();
    if (b.includes('BULL') || b.includes('GREED') || b.includes('BUY')) return 'success';
    if (b.includes('BEAR') || b.includes('FEAR') || b.includes('SELL')) return 'error';
    return 'warning';
};
const getSignalHex = (bias) => {
    if (!bias) return '#a0aec0';
    const b = bias.toUpperCase();
    if (b.includes('BULL') || b.includes('GREED') || b.includes('BUY')) return '#01B574';
    if (b.includes('BEAR') || b.includes('FEAR') || b.includes('SELL')) return '#E03C31';
    return '#FFB547';
};
const qualityColor = (s) => (s === 'live' ? '#01B574' : s === 'fallback' ? '#FFB547' : '#E03C31');
const qualityLabel = (s) => (s === 'live' ? 'LIVE' : s === 'fallback' ? 'FALLBACK' : s === 'not_applicable' ? 'N/A' : 'OFFLINE');

const glassCard = {
    background: 'linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '16px',
};
const accentCard = (c = '#0075FF') => ({ ...glassCard, borderTop: `3px solid ${c}` });

const tblCellSx = { color: '#a0aec0', borderBottom: '1px solid rgba(255,255,255,0.04)', py: 1.2, px: 1.5, fontSize: '0.78rem' };
const tblHeadSx = { ...tblCellSx, color: '#fff', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem', letterSpacing: 1 };

// ══════════════════════════════════════════════════════════════════════════════
//  SUB-COMPONENTS
// ══════════════════════════════════════════════════════════════════════════════

// ── Score Ring ───────────────────────────────────────────────────────────────
function ScoreRing({ score, max = 10, label, bias }) {
    const pct = (score / max) * 100;
    const color = getSignalHex(bias);
    return (
        <VuiBox display="flex" flexDirection="column" alignItems="center" gap={0.5}>
            <VuiBox position="relative" display="inline-flex">
                <CircularProgress variant="determinate" value={pct} size={64} thickness={5}
                    sx={{ color, '& .MuiCircularProgress-circle': { strokeLinecap: 'round' } }} />
                <VuiBox sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">{score}</VuiTypography>
                </VuiBox>
            </VuiBox>
            <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold" sx={{ fontSize: '0.65rem' }}>{label}</VuiTypography>
            <Chip label={bias} size="small" sx={{ bgcolor: `${color}22`, color, border: `1px solid ${color}44`, fontSize: '0.6rem', height: 20 }} />
        </VuiBox>
    );
}

// ── Data Quality Bar ─────────────────────────────────────────────────────────
function DataQualityBar({ quality }) {
    if (!quality || Object.keys(quality).length === 0) return null;
    const live = Object.values(quality).filter(v => v === 'live').length;
    const total = Object.values(quality).filter(v => v !== 'not_applicable').length;
    const pct = total > 0 ? Math.round((live / total) * 100) : 0;
    return (
        <Card sx={{ ...glassCard, p: 2 }}>
            <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                <IoServer size={16} color="#0075FF" />
                <VuiTypography variant="caption" color="white" fontWeight="bold">Data Quality: {pct}% Live Sources</VuiTypography>
            </VuiBox>
            <LinearProgress variant="determinate" value={pct}
                sx={{ height: 6, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.05)',
                    '& .MuiLinearProgress-bar': { bgcolor: pct > 70 ? '#01B574' : pct > 40 ? '#FFB547' : '#E03C31', borderRadius: 3 } }} />
            <VuiBox display="flex" flexWrap="wrap" gap={1} mt={1.5}>
                {Object.entries(quality).map(([k, s]) => (
                    <Chip key={k} size="small"
                        label={`${k.replace('_', ' ').toUpperCase()}: ${qualityLabel(s)}`}
                        sx={{ bgcolor: `${qualityColor(s)}15`, color: qualityColor(s), border: `1px solid ${qualityColor(s)}33`, fontSize: '0.6rem', height: 22 }} />
                ))}
            </VuiBox>
        </Card>
    );
}

// ── Streaming Status Chips ───────────────────────────────────────────────────
function StreamingStatus({ status }) {
    if (!status) return null;
    const icons = { loading: <CircularProgress size={10} sx={{ color: '#FFB547' }} />,
        done: <IoCheckmarkCircle size={12} color="#01B574" />,
        error: <IoCloseCircle size={12} color="#E03C31" />,
        pending: <IoTime size={12} color="#a0aec0" /> };
    const colors = { loading: '#FFB547', done: '#01B574', error: '#E03C31', pending: '#a0aec0' };
    return (
        <VuiBox display="flex" gap={1} flexWrap="wrap" mb={2}>
            {Object.entries(status).map(([model, st]) => (
                <Chip key={model} size="small" icon={icons[st] || icons.pending}
                    label={`${model.toUpperCase()}: ${st}`}
                    sx={{ bgcolor: `${colors[st] || '#a0aec0'}12`, color: colors[st] || '#a0aec0',
                        border: `1px solid ${colors[st] || '#a0aec0'}33`, fontSize: '0.6rem', height: 24 }} />
            ))}
        </VuiBox>
    );
}

// ── Candlestick Chart (TradingView lightweight-charts v5) ────────────────────
function PriceChart({ candles, lstmLine, predictionBands, symbol }) {
    const ref = useRef(null);
    const chartRef = useRef(null);

    useEffect(() => {
        if (!ref.current || !candles?.length) return;
        if (chartRef.current) { chartRef.current.remove(); chartRef.current = null; }

        const chart = createChart(ref.current, {
            width: ref.current.clientWidth,
            height: 420,
            layout: { background: { color: '#060b28' }, textColor: '#a0aec0', fontFamily: 'inherit' },
            grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.03)' } },
            timeScale: { borderColor: 'rgba(255,255,255,0.06)', timeVisible: true },
            rightPriceScale: { borderColor: 'rgba(255,255,255,0.06)' },
            crosshair: { mode: 0 },
        });

        // Candlestick series
        const cs = chart.addSeries(CandlestickSeries, {
            upColor: '#01B574', downColor: '#E03C31', borderVisible: false,
            wickUpColor: '#01B574', wickDownColor: '#E03C31',
        });
        cs.setData(candles);

        // LSTM prediction line
        if (lstmLine?.length) {
            const ls = chart.addSeries(LineSeries, {
                color: '#7B2FFF', lineWidth: 2, lineStyle: 2,
                title: 'LSTM',
            });
            ls.setData(lstmLine);
        }

        // Confidence bands (upper / lower)
        if (predictionBands?.length) {
            const upperData = predictionBands.map(b => ({ time: b.time, value: b.upper }));
            const lowerData = predictionBands.map(b => ({ time: b.time, value: b.lower }));
            // Anchor bands at last candle close
            const anchor = lstmLine?.[0];
            if (anchor) {
                upperData.unshift({ time: anchor.time, value: anchor.value });
                lowerData.unshift({ time: anchor.time, value: anchor.value });
            }
            const up = chart.addSeries(LineSeries, { color: 'rgba(123,47,255,0.3)', lineWidth: 1, lineStyle: 1, crosshairMarkerVisible: false });
            const lo = chart.addSeries(LineSeries, { color: 'rgba(123,47,255,0.3)', lineWidth: 1, lineStyle: 1, crosshairMarkerVisible: false });
            up.setData(upperData);
            lo.setData(lowerData);
        }

        chart.timeScale().fitContent();
        chartRef.current = chart;

        const handleResize = () => {
            if (ref.current) chart.applyOptions({ width: ref.current.clientWidth });
        };
        window.addEventListener('resize', handleResize);
        return () => { window.removeEventListener('resize', handleResize); chart.remove(); };
    }, [candles, lstmLine, predictionBands]);

    return <div ref={ref} style={{ width: '100%', height: 420, borderRadius: 12, overflow: 'hidden' }} />;
}

// ── Model Comparison Table ───────────────────────────────────────────────────
function ModelComparisonTable({ accuracy }) {
    if (!accuracy?.models) return null;
    const models = accuracy.models;
    const rows = [
        { label: 'Total Predictions', key: 'total_predictions' },
        { label: 'Evaluated (24h)', key: 'evaluated_24h' },
        { label: 'Avg Error 24h (%)', key: 'avg_error_24h', fmt: v => v !== null ? `${v}%` : '—' },
        { label: 'Avg Error 7d (%)', key: 'avg_error_7d', fmt: v => v !== null ? `${v}%` : '—' },
        { label: 'Avg Error 30d (%)', key: 'avg_error_30d', fmt: v => v !== null ? `${v}%` : '—' },
        { label: 'Direction Accuracy', key: 'direction_accuracy', fmt: v => v !== null ? `${v}%` : '—' },
        { label: 'Best Prediction', key: 'best_prediction', fmt: v => v !== null ? `${v}%` : '—' },
        { label: 'Worst Prediction', key: 'worst_prediction', fmt: v => v !== null ? `${v}%` : '—' },
    ];
    const modelColors = { llm: '#0075FF', lstm: '#7B2FFF', ensemble: '#FFB547' };

    return (
        <Card sx={{ ...glassCard, overflow: 'hidden' }}>
            <VuiBox p={2} pb={0} display="flex" alignItems="center" gap={1}>
                <IoSwapHorizontal size={18} color="#0075FF" />
                <VuiTypography variant="h6" color="white" fontWeight="bold">Model Comparison</VuiTypography>
                {accuracy.total_tracked > 0 && (
                    <Chip size="small" label={`${accuracy.total_tracked} tracked`}
                        sx={{ ml: 'auto', bgcolor: 'rgba(0,117,255,0.1)', color: '#0075FF', border: '1px solid rgba(0,117,255,0.2)', fontSize: '0.6rem' }} />
                )}
            </VuiBox>
            <TableContainer>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={tblHeadSx}>Metric</TableCell>
                            {['llm', 'lstm', 'ensemble'].map(m => (
                                <TableCell key={m} align="center" sx={{ ...tblHeadSx, color: modelColors[m] }}>
                                    {m.toUpperCase()}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map(({ label, key, fmt }) => (
                            <TableRow key={key} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' } }}>
                                <TableCell sx={tblCellSx}>{label}</TableCell>
                                {['llm', 'lstm', 'ensemble'].map(m => {
                                    const val = models[m]?.[key];
                                    return (
                                        <TableCell key={m} align="center" sx={{ ...tblCellSx, color: '#fff' }}>
                                            {fmt ? fmt(val) : (val ?? '—')}
                                        </TableCell>
                                    );
                                })}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Card>
    );
}

// ── Prediction History Table ─────────────────────────────────────────────────
function HistoryTable({ history }) {
    if (!history?.length) return (
        <Card sx={glassCard}>
            <VuiBox p={3} textAlign="center">
                <IoBarChart size={36} color="#a0aec0" />
                <VuiTypography variant="h6" color="text" mt={1}>No prediction history yet.</VuiTypography>
                <VuiTypography variant="caption" color="text">Predictions are automatically saved. Check back after making a few.</VuiTypography>
            </VuiBox>
        </Card>
    );

    return (
        <Card sx={{ ...glassCard, overflow: 'hidden' }}>
            <VuiBox p={2} pb={0} display="flex" alignItems="center" gap={1}>
                <IoTime size={18} color="#7B2FFF" />
                <VuiTypography variant="h6" color="white" fontWeight="bold">Recent Predictions</VuiTypography>
            </VuiBox>
            <TableContainer sx={{ maxHeight: 400 }}>
                <Table size="small" stickyHeader>
                    <TableHead>
                        <TableRow>
                            {['Time', 'Symbol', 'Model', 'Price', 'Target 24h', 'Actual 24h', 'Error', 'Direction'].map(h => (
                                <TableCell key={h} sx={{ ...tblHeadSx, bgcolor: '#0a0e23' }}>{h}</TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {[...history].reverse().slice(0, 30).map((p, i) => (
                            <TableRow key={p.id || i} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' } }}>
                                <TableCell sx={tblCellSx}>{new Date(p.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</TableCell>
                                <TableCell sx={{ ...tblCellSx, color: '#fff', fontWeight: 600 }}>{p.symbol}</TableCell>
                                <TableCell sx={tblCellSx}>
                                    <Chip size="small" label={p.model?.toUpperCase()}
                                        sx={{ fontSize: '0.6rem', height: 20,
                                            bgcolor: p.model === 'llm' ? 'rgba(0,117,255,0.1)' : p.model === 'lstm' ? 'rgba(123,47,255,0.1)' : 'rgba(255,181,71,0.1)',
                                            color: p.model === 'llm' ? '#0075FF' : p.model === 'lstm' ? '#7B2FFF' : '#FFB547' }} />
                                </TableCell>
                                <TableCell sx={tblCellSx}>${p.current_price?.toLocaleString()}</TableCell>
                                <TableCell sx={tblCellSx}>{p.target_24h ? `$${p.target_24h.toLocaleString()}` : '—'}</TableCell>
                                <TableCell sx={{ ...tblCellSx, color: p.actual_24h ? '#fff' : '#a0aec0' }}>{p.actual_24h ? `$${p.actual_24h.toLocaleString()}` : 'Pending'}</TableCell>
                                <TableCell sx={{ ...tblCellSx, color: p.error_24h_pct !== null ? (p.error_24h_pct <= 3 ? '#01B574' : p.error_24h_pct <= 8 ? '#FFB547' : '#E03C31') : '#a0aec0' }}>
                                    {p.error_24h_pct !== null ? `${p.error_24h_pct}%` : '—'}
                                </TableCell>
                                <TableCell sx={tblCellSx}>
                                    {p.direction_correct === true && <IoCheckmarkCircle size={16} color="#01B574" />}
                                    {p.direction_correct === false && <IoCloseCircle size={16} color="#E03C31" />}
                                    {p.direction_correct === null && '—'}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Card>
    );
}

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

function PredictionEngine() {
    const [symbol, setSymbol] = useState('');
    const [loading, setLoading] = useState(false);
    const [prediction, setPrediction] = useState(null);
    const [lstmData, setLstmData] = useState(null);
    const [ensembleData, setEnsembleData] = useState(null);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState(0);
    const [recentSymbols, setRecentSymbols] = useState([]);

    // New state for 5 features
    const [chartData, setChartData] = useState(null);
    const [historyData, setHistoryData] = useState([]);
    const [accuracyData, setAccuracyData] = useState(null);
    const [streamStatus, setStreamStatus] = useState(null); // {llm,lstm,ensemble,ohlcv}

    // ── Fetch history & accuracy ─────────────────────────────────────────────
    const fetchHistory = useCallback(async (sym) => {
        try {
            const qs = sym ? `?symbol=${sym}` : '';
            const [hRes, aRes] = await Promise.allSettled([
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/history${qs}`).then(r => r.json()),
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/accuracy${qs}`).then(r => r.json()),
            ]);
            if (hRes.status === 'fulfilled') setHistoryData(hRes.value?.predictions || []);
            if (aRes.status === 'fulfilled') setAccuracyData(aRes.value);
        } catch { /* silent */ }
    }, []);

    // Load history on mount
    useEffect(() => { fetchHistory(); }, [fetchHistory]);

    // ── REST fallback ────────────────────────────────────────────────────────
    const restFallback = useCallback(async (sym) => {
        try {
            const [llm, lstm, ens, ohlcv] = await Promise.allSettled([
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/predict/${sym}`).then(r => r.json()),
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/lstm/${sym}`).then(r => r.json()),
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/ensemble/${sym}`).then(r => r.json()),
                fetch(`${API_CONFIG.BASE_URL}/api/intelligence/ohlcv/${sym}`).then(r => r.json()),
            ]);
            if (llm.status === 'fulfilled' && !llm.value.error) setPrediction(llm.value);
            else if (llm.status === 'fulfilled' && llm.value.error) setError(llm.value.error);
            if (lstm.status === 'fulfilled') setLstmData(lstm.value);
            if (ens.status === 'fulfilled') setEnsembleData(ens.value);
            if (ohlcv.status === 'fulfilled') setChartData(ohlcv.value);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
            setStreamStatus(null);
        }
    }, []);

    // ── WebSocket streaming predictor ────────────────────────────────────────
    const handlePredict = useCallback(async () => {
        if (!symbol) return;
        setLoading(true);
        setError(null);
        setPrediction(null);
        setLstmData(null);
        setEnsembleData(null);
        setChartData(null);
        setStreamStatus({ llm: 'pending', lstm: 'pending', ensemble: 'pending', ohlcv: 'pending' });

        // Track recent symbols
        setRecentSymbols(prev => [symbol, ...prev.filter(s => s !== symbol)].slice(0, 5));

        // Try WebSocket first with timeout
        const wsUrl = `${API_CONFIG.WS_URL}/api/intelligence/ws/${symbol}`;
        let wsOpened = false;

        try {
            const ws = await new Promise((resolve, reject) => {
                const sock = new WebSocket(wsUrl);
                const timer = setTimeout(() => { sock.close(); reject(new Error('ws_timeout')); }, 4000);
                sock.onopen = () => { clearTimeout(timer); resolve(sock); };
                sock.onerror = () => { clearTimeout(timer); reject(new Error('ws_error')); };
            });
            wsOpened = true;

            ws.onmessage = (event) => {
                const msg = JSON.parse(event.data);
                switch (msg.type) {
                    case 'ohlcv':
                        setChartData(msg.data);
                        setStreamStatus(prev => ({ ...prev, ohlcv: 'done' }));
                        break;
                    case 'llm':
                        setPrediction(msg.data);
                        setStreamStatus(prev => ({ ...prev, llm: 'done' }));
                        break;
                    case 'lstm':
                        setLstmData(msg.data);
                        setStreamStatus(prev => ({ ...prev, lstm: 'done' }));
                        break;
                    case 'ensemble':
                        setEnsembleData(msg.data);
                        setStreamStatus(prev => ({ ...prev, ensemble: 'done' }));
                        break;
                    case 'status':
                        if (msg.model && msg.status === 'loading')
                            setStreamStatus(prev => ({ ...prev, [msg.model]: 'loading' }));
                        break;
                    case 'error':
                        if (msg.model)
                            setStreamStatus(prev => ({ ...prev, [msg.model]: 'error' }));
                        else
                            setError(msg.message);
                        break;
                    case 'complete':
                        setLoading(false);
                        setStreamStatus(prev => prev); // keep final status visible
                        fetchHistory(symbol);
                        break;
                    default:
                        break;
                }
            };

            ws.onclose = () => {
                setLoading(false);
            };

            ws.onerror = () => {
                if (wsOpened) setLoading(false);
            };

        } catch {
            // WebSocket not available — use REST
            setStreamStatus(null);
            await restFallback(symbol);
            fetchHistory(symbol);
        }
    }, [symbol, restFallback, fetchHistory]);

    const handleKeyPress = (e) => { if (e.key === 'Enter') handlePredict(); };

    // ── Determine if we have any results to show tabs ────────────────────────
    const hasResults = prediction || lstmData || ensembleData || chartData;

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>

                {/* ═══ Header ═══════════════════════════════════════════════ */}
                <VuiBox mb={3} display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
                    <VuiBox display="flex" alignItems="center" gap={1.5}>
                        <VuiBox sx={{
                            width: 44, height: 44, borderRadius: '12px',
                            background: 'linear-gradient(135deg, #0075FF 0%, #7B2FFF 100%)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <IoRocket size={22} color="#fff" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="h4" color="white" fontWeight="bold">Alpha Prediction Engine</VuiTypography>
                            <VuiTypography variant="caption" color="text" fontWeight="regular">
                                Multi-Factor AI Price Forecasting &bull; LLM + LSTM + Monte Carlo &bull; WebSocket Streaming
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    {prediction?.generated_at && (
                        <Chip icon={<IoTime size={14} />}
                            label={`Generated: ${new Date(prediction.generated_at).toLocaleTimeString()}`}
                            size="small"
                            sx={{ color: '#a0aec0', bgcolor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }} />
                    )}
                </VuiBox>

                {/* ═══ Input Section ═══════════════════════════════════════ */}
                <Grid container spacing={3} mb={4}>
                    <Grid item xs={12} md={5} lg={4}>
                        <Card sx={{ ...glassCard, height: '100%' }}>
                            <VuiBox display="flex" flexDirection="column" gap={2}>
                                <VuiTypography variant="h6" color="white" display="flex" alignItems="center" gap={1}>
                                    <IoSearch size={18} /> Target Asset
                                </VuiTypography>
                                <VuiInput placeholder="Enter Symbol (BTC, AAPL, EURUSD...)"
                                    value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                                    onKeyPress={handleKeyPress}
                                    sx={{ bgcolor: '#0f1535 !important', fontSize: '1.1rem' }} />
                                <VuiButton variant="contained" color="info" onClick={handlePredict}
                                    disabled={loading || !symbol}
                                    sx={{ background: 'linear-gradient(135deg, #0075FF 0%, #7B2FFF 100%)',
                                        '&:hover': { background: 'linear-gradient(135deg, #0060DD 0%, #6B1FEF 100%)' },
                                        fontWeight: 'bold', py: 1.2 }}>
                                    {loading ? <CircularProgress size={20} color="inherit" /> : (
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <IoFlash size={18} /> Generate Prediction
                                        </VuiBox>
                                    )}
                                </VuiButton>
                                {recentSymbols.length > 0 && (
                                    <VuiBox>
                                        <VuiTypography variant="caption" color="text" mb={0.5}>Recent:</VuiTypography>
                                        <VuiBox display="flex" gap={0.5} flexWrap="wrap">
                                            {recentSymbols.map(s => (
                                                <Chip key={s} label={s} size="small" onClick={() => setSymbol(s)}
                                                    sx={{ color: 'white', bgcolor: 'rgba(0,117,255,0.15)', cursor: 'pointer',
                                                        '&:hover': { bgcolor: 'rgba(0,117,255,0.3)' }, border: '1px solid rgba(0,117,255,0.3)' }} />
                                            ))}
                                        </VuiBox>
                                    </VuiBox>
                                )}
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={12} md={7} lg={8}>
                        <Card sx={{ ...glassCard, height: '100%' }}>
                            <VuiTypography variant="h6" color="white" mb={2} display="flex" alignItems="center" gap={1}>
                                <IoAnalytics size={18} /> How It Works
                            </VuiTypography>
                            <Grid container spacing={2}>
                                {[
                                    { icon: <IoPulse size={20} color="#0075FF" />, title: 'Aggregates Data', desc: 'Collects Technicals (RSI, EMA, SMC, Trendlines), real On-Chain whale data, Macro data, and Sentiment in parallel.' },
                                    { icon: <IoStatsChart size={20} color="#7B2FFF" />, title: 'Multi-Model Analysis', desc: 'LLM qualitative thesis + LSTM quantitative forecast + Monte Carlo stress test — streamed via WebSocket.' },
                                    { icon: <IoShieldCheckmark size={20} color="#01B574" />, title: 'Tracked & Validated', desc: 'Every prediction is stored. Accuracy calculated when 24h/7d/30d elapse. See Accuracy tab for model comparison.' },
                                ].map((step, i) => (
                                    <Grid item xs={12} md={4} key={i}>
                                        <VuiBox display="flex" gap={1.5} alignItems="flex-start">
                                            <VuiBox sx={{ minWidth: 36, height: 36, borderRadius: '10px', bgcolor: 'rgba(0,117,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{step.icon}</VuiBox>
                                            <VuiBox>
                                                <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ display: 'block', mb: 0.3 }}>{step.title}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" fontWeight="regular">{step.desc}</VuiTypography>
                                            </VuiBox>
                                        </VuiBox>
                                    </Grid>
                                ))}
                            </Grid>
                        </Card>
                    </Grid>
                </Grid>

                {/* ═══ Error ═══════════════════════════════════════════════ */}
                {error && (
                    <VuiBox mb={3} p={2} sx={{ bgcolor: 'rgba(224,60,49,0.08)', borderRadius: '12px', border: '1px solid rgba(224,60,49,0.3)' }}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                            <IoWarning size={20} color="#E03C31" />
                            <VuiTypography color="error" fontWeight="medium">{error}</VuiTypography>
                        </VuiBox>
                    </VuiBox>
                )}

                {/* ═══ Streaming Status ════════════════════════════════════ */}
                {streamStatus && loading && <StreamingStatus status={streamStatus} />}

                {/* ═══ Loading ═════════════════════════════════════════════ */}
                {loading && !hasResults && (
                    <VuiBox textAlign="center" py={6}>
                        <CircularProgress size={48} sx={{ color: '#0075FF' }} />
                        <VuiTypography variant="h6" color="text" mt={2}>Running multi-model analysis on {symbol}...</VuiTypography>
                        <VuiTypography variant="caption" color="text">Streaming results via WebSocket as each model completes</VuiTypography>
                    </VuiBox>
                )}

                {/* ═══ Results — Tab Navigation ═══════════════════════════ */}
                {hasResults && (
                    <VuiBox>
                        <VuiBox mb={3}>
                            <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}
                                variant="scrollable" scrollButtons="auto"
                                sx={{
                                    bgcolor: '#0f1535', borderRadius: '12px', p: 0.5,
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    '& .MuiTab-root': { color: '#a0aec0', fontWeight: 600, textTransform: 'none', minHeight: 40 },
                                    '& .Mui-selected': { color: '#fff !important' },
                                    '& .MuiTabs-indicator': { bgcolor: '#0075FF', borderRadius: '8px', height: '100%', zIndex: 0, opacity: 0.2 },
                                }}>
                                <Tab label="AI Thesis" icon={<IoRocket size={16} />} iconPosition="start" />
                                <Tab label="LSTM Forecast" icon={<IoStatsChart size={16} />} iconPosition="start" />
                                <Tab label="Ensemble" icon={<IoFlash size={16} />} iconPosition="start" />
                                <Tab label="Price Chart" icon={<IoBarChart size={16} />} iconPosition="start" />
                                <Tab label="Accuracy" icon={<IoSwapHorizontal size={16} />} iconPosition="start" />
                            </Tabs>
                        </VuiBox>

                        {/* ─── TAB 0: AI Thesis ─────────────────────────── */}
                        {activeTab === 0 && prediction?.analysis && (
                            <>
                                <Card sx={{ ...glassCard, mb: 3, p: 3 }}>
                                    <VuiBox display="flex" justifyContent="space-around" alignItems="center" flexWrap="wrap" gap={2}>
                                        {Object.entries(prediction.analysis).map(([k, v]) => {
                                            if (typeof v !== 'object' || !v.score) return null;
                                            return <ScoreRing key={k} score={v.score} label={k.replace('_', ' ')} bias={v.bias} />;
                                        })}
                                    </VuiBox>
                                </Card>

                                {prediction.predictions && (
                                    <Grid container spacing={3} mb={3}>
                                        {['24h', '7d', '30d'].map((tf) => {
                                            const p = prediction.predictions[tf];
                                            if (!p) return null;
                                            const isUp = p.change_pct >= 0;
                                            const curr = prediction.analysis?.fundamental?.currency || 'USD';
                                            const cs = curr === 'USD' ? '$' : curr + ' ';
                                            return (
                                                <Grid item xs={12} md={4} key={tf}>
                                                    <Card sx={accentCard(isUp ? '#01B574' : '#E03C31')}>
                                                        <VuiBox p={2.5} textAlign="center">
                                                            <VuiTypography variant="overline" color="text" fontWeight="bold" letterSpacing={2}>{tf.toUpperCase()} TARGET</VuiTypography>
                                                            <VuiTypography variant="h3" color="white" fontWeight="bold" mt={1}>{cs}{p.target?.toLocaleString()}</VuiTypography>
                                                            <VuiBox display="flex" justifyContent="center" alignItems="center" gap={1} mt={1}>
                                                                {isUp ? <IoTrendingUp size={18} color="#01B574" /> : <IoTrendingDown size={18} color="#E03C31" />}
                                                                <VuiTypography variant="button" color={isUp ? 'success' : 'error'} fontWeight="bold">{isUp ? '+' : ''}{p.change_pct}%</VuiTypography>
                                                                <Chip label={`${p.confidence}% conf`} size="small"
                                                                    sx={{ bgcolor: 'rgba(0,117,255,0.1)', color: '#0075FF', border: '1px solid rgba(0,117,255,0.3)', fontSize: '0.65rem', height: 22 }} />
                                                            </VuiBox>
                                                        </VuiBox>
                                                    </Card>
                                                </Grid>
                                            );
                                        })}
                                    </Grid>
                                )}

                                <Grid container spacing={3} mb={3}>
                                    <Grid item xs={12} lg={8}>
                                        <Card sx={{ ...glassCard, height: '100%' }}>
                                            <VuiBox mb={2} display="flex" alignItems="center" gap={1}>
                                                <IoAnalytics size={20} color="#7B2FFF" />
                                                <VuiTypography variant="h5" color="white" fontWeight="bold">Wise Profit Thesis</VuiTypography>
                                            </VuiBox>
                                            <VuiBox p={2.5} sx={{ bgcolor: 'rgba(15,21,53,0.8)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                                <VuiTypography color="text" fontWeight="regular" sx={{ lineHeight: 1.9, fontSize: '0.9rem' }}>{prediction.reasoning}</VuiTypography>
                                            </VuiBox>
                                        </Card>
                                    </Grid>
                                    <Grid item xs={12} lg={4}>
                                        <VuiBox display="flex" flexDirection="column" gap={3} height="100%">
                                            <Card sx={accentCard('#01B574')}>
                                                <VuiTypography variant="h6" color="success" mb={2} display="flex" alignItems="center" gap={1}><IoTrendingUp /> Bullish Drivers</VuiTypography>
                                                <VuiBox component="ul" sx={{ pl: 2, m: 0 }}>
                                                    {prediction.bullish_factors?.map((f, i) => (
                                                        <VuiBox component="li" key={i} mb={1} sx={{ color: '#01B574' }}><VuiTypography variant="button" color="text">{f}</VuiTypography></VuiBox>
                                                    ))}
                                                </VuiBox>
                                            </Card>
                                            <Card sx={accentCard('#E03C31')}>
                                                <VuiTypography variant="h6" color="error" mb={2} display="flex" alignItems="center" gap={1}><IoWarning /> Bearish Risks</VuiTypography>
                                                <VuiBox component="ul" sx={{ pl: 2, m: 0 }}>
                                                    {prediction.bearish_risks?.map((r, i) => (
                                                        <VuiBox component="li" key={i} mb={1} sx={{ color: '#E03C31' }}><VuiTypography variant="button" color="text">{r}</VuiTypography></VuiBox>
                                                    ))}
                                                </VuiBox>
                                            </Card>
                                        </VuiBox>
                                    </Grid>
                                </Grid>
                                {prediction.data_quality && <DataQualityBar quality={prediction.data_quality} />}
                            </>
                        )}
                        {activeTab === 0 && !prediction?.analysis && (
                            <Card sx={glassCard}><VuiBox p={3} textAlign="center">
                                <IoRocket size={40} color="#a0aec0" />
                                <VuiTypography variant="h6" color="text" mt={2}>{loading ? 'Waiting for LLM thesis...' : 'No LLM data. Run a prediction first.'}</VuiTypography>
                            </VuiBox></Card>
                        )}

                        {/* ─── TAB 1: LSTM Forecast ─────────────────────── */}
                        {activeTab === 1 && (
                            <VuiBox>
                                {lstmData?.predictions && Object.keys(lstmData.predictions).length > 0 ? (
                                    <>
                                        <VuiBox mb={2} display="flex" alignItems="center" gap={1}>
                                            <Chip label={`Model: ${lstmData.model_status?.toUpperCase() || 'UNKNOWN'}`} size="small"
                                                sx={{ bgcolor: lstmData.model_status === 'trained' ? 'rgba(1,181,116,0.1)' : 'rgba(255,181,71,0.1)',
                                                    color: lstmData.model_status === 'trained' ? '#01B574' : '#FFB547',
                                                    border: `1px solid ${lstmData.model_status === 'trained' ? '#01B574' : '#FFB547'}33` }} />
                                            <VuiTypography variant="caption" color="text">Current Price: ${lstmData.price?.toLocaleString()}</VuiTypography>
                                        </VuiBox>
                                        <Grid container spacing={3}>
                                            {['24h', '7d', '30d'].map((tf) => {
                                                const p = lstmData.predictions[tf];
                                                if (!p) return null;
                                                const isUp = p.change_pct >= 0;
                                                return (
                                                    <Grid item xs={12} md={4} key={tf}>
                                                        <Card sx={accentCard(isUp ? '#01B574' : '#E03C31')}>
                                                            <VuiBox p={2.5}>
                                                                <VuiTypography variant="overline" color="text" fontWeight="bold" letterSpacing={2}>LSTM {tf.toUpperCase()}</VuiTypography>
                                                                <VuiTypography variant="h4" color="white" fontWeight="bold" mt={1}>${p.target?.toLocaleString()}</VuiTypography>
                                                                <VuiBox display="flex" alignItems="center" gap={1} mt={0.5}>
                                                                    {isUp ? <IoTrendingUp size={16} color="#01B574" /> : <IoTrendingDown size={16} color="#E03C31" />}
                                                                    <VuiTypography variant="button" color={isUp ? 'success' : 'error'} fontWeight="bold">{isUp ? '+' : ''}{p.change_pct}%</VuiTypography>
                                                                </VuiBox>
                                                                <Divider sx={{ my: 1.5, borderColor: 'rgba(255,255,255,0.06)' }} />
                                                                <VuiBox display="flex" justifyContent="space-between">
                                                                    <VuiTypography variant="caption" color="text">Range</VuiTypography>
                                                                    <VuiTypography variant="caption" color="white">${p.lower?.toLocaleString()} — ${p.upper?.toLocaleString()}</VuiTypography>
                                                                </VuiBox>
                                                                <VuiBox mt={1}>
                                                                    <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                                                                        <VuiTypography variant="caption" color="text">Confidence</VuiTypography>
                                                                        <VuiTypography variant="caption" color="white">{p.confidence}%</VuiTypography>
                                                                    </VuiBox>
                                                                    <LinearProgress variant="determinate" value={Math.min(p.confidence, 100)}
                                                                        sx={{ height: 5, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.05)',
                                                                            '& .MuiLinearProgress-bar': { bgcolor: '#0075FF', borderRadius: 3 } }} />
                                                                </VuiBox>
                                                            </VuiBox>
                                                        </Card>
                                                    </Grid>
                                                );
                                            })}
                                        </Grid>
                                    </>
                                ) : (
                                    <Card sx={glassCard}><VuiBox p={3} textAlign="center">
                                        <IoStatsChart size={40} color="#a0aec0" />
                                        <VuiTypography variant="h6" color="text" mt={2}>{lstmData?.message || (loading ? 'Waiting for LSTM model...' : 'No LSTM data. Run a prediction first.')}</VuiTypography>
                                    </VuiBox></Card>
                                )}
                            </VuiBox>
                        )}

                        {/* ─── TAB 2: Ensemble ──────────────────────────── */}
                        {activeTab === 2 && (
                            <VuiBox>
                                {ensembleData && !ensembleData.error ? (
                                    <Grid container spacing={3}>
                                        <Grid item xs={12} md={4}>
                                            <Card sx={{
                                                ...glassCard, textAlign: 'center',
                                                background: ensembleData.direction === 'BULLISH'
                                                    ? 'linear-gradient(135deg, rgba(1,181,116,0.15) 0%, rgba(6,11,40,0.94) 100%)'
                                                    : ensembleData.direction === 'BEARISH'
                                                        ? 'linear-gradient(135deg, rgba(224,60,49,0.15) 0%, rgba(6,11,40,0.94) 100%)'
                                                        : glassCard.background,
                                            }}>
                                                <VuiBox p={3}>
                                                    <VuiTypography variant="overline" color="text" letterSpacing={2}>ENSEMBLE DIRECTION</VuiTypography>
                                                    <VuiTypography variant="h2" color={ensembleData.direction === 'BULLISH' ? 'success' : ensembleData.direction === 'BEARISH' ? 'error' : 'warning'} fontWeight="bold" mt={1}>{ensembleData.direction}</VuiTypography>
                                                    <VuiTypography variant="h5" color="white" mt={1}>Target: ${ensembleData.ensemble_target_24h?.toLocaleString()}</VuiTypography>
                                                    <Chip label={`${ensembleData.ensemble_confidence}% Confidence`}
                                                        sx={{ mt: 2, bgcolor: 'rgba(0,117,255,0.15)', color: '#0075FF', border: '1px solid rgba(0,117,255,0.3)' }} />
                                                </VuiBox>
                                            </Card>
                                        </Grid>
                                        <Grid item xs={12} md={4}>
                                            <Card sx={accentCard('#7B2FFF')}>
                                                <VuiBox p={2.5}>
                                                    <VuiTypography variant="overline" color="text" letterSpacing={2}>LSTM MODEL</VuiTypography>
                                                    <Chip size="small" label={ensembleData.lstm?.status?.toUpperCase()}
                                                        sx={{ ml: 1, bgcolor: 'rgba(123,47,255,0.15)', color: '#7B2FFF', border: '1px solid rgba(123,47,255,0.3)', fontSize: '0.6rem' }} />
                                                    <VuiTypography variant="h4" color="white" fontWeight="bold" mt={1.5}>${ensembleData.lstm?.predicted?.toLocaleString()}</VuiTypography>
                                                    {ensembleData.lstm?.lower && (
                                                        <VuiTypography variant="caption" color="text" mt={1} sx={{ display: 'block' }}>
                                                            Range: ${ensembleData.lstm.lower?.toLocaleString()} — ${ensembleData.lstm.upper?.toLocaleString()}
                                                        </VuiTypography>
                                                    )}
                                                    <VuiBox mt={1.5}>
                                                        <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                                                            <VuiTypography variant="caption" color="text">Confidence</VuiTypography>
                                                            <VuiTypography variant="caption" color="white">{ensembleData.lstm?.confidence}%</VuiTypography>
                                                        </VuiBox>
                                                        <LinearProgress variant="determinate" value={Math.min(ensembleData.lstm?.confidence || 0, 100)}
                                                            sx={{ height: 5, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.05)',
                                                                '& .MuiLinearProgress-bar': { bgcolor: '#7B2FFF', borderRadius: 3 } }} />
                                                    </VuiBox>
                                                </VuiBox>
                                            </Card>
                                        </Grid>
                                        <Grid item xs={12} md={4}>
                                            <Card sx={accentCard('#FFB547')}>
                                                <VuiBox p={2.5}>
                                                    <VuiTypography variant="overline" color="text" letterSpacing={2}>MONTE CARLO (30D)</VuiTypography>
                                                    {ensembleData.monte_carlo && (
                                                        <>
                                                            <VuiBox mt={1.5}>
                                                                {[
                                                                    { label: 'Best Case (95th)', value: ensembleData.monte_carlo.best_case, color: '#01B574' },
                                                                    { label: 'Median', value: ensembleData.monte_carlo.median, color: '#0075FF' },
                                                                    { label: 'Worst Case (5th)', value: ensembleData.monte_carlo.worst_case, color: '#E03C31' },
                                                                ].map(({ label, value, color }) => (
                                                                    <VuiBox key={label} display="flex" justifyContent="space-between" mb={1.2}>
                                                                        <VuiTypography variant="caption" color="text">{label}</VuiTypography>
                                                                        <VuiTypography variant="button" sx={{ color }} fontWeight="bold">${value?.toLocaleString(undefined, { maximumFractionDigits: 0 })}</VuiTypography>
                                                                    </VuiBox>
                                                                ))}
                                                            </VuiBox>
                                                            <Divider sx={{ my: 1, borderColor: 'rgba(255,255,255,0.06)' }} />
                                                            <VuiBox display="flex" justifyContent="space-between">
                                                                <VuiTypography variant="caption" color="text">Ruin Probability</VuiTypography>
                                                                <VuiTypography variant="caption" color={ensembleData.monte_carlo.probability_of_ruin > 10 ? 'error' : 'success'} fontWeight="bold">
                                                                    {ensembleData.monte_carlo.probability_of_ruin?.toFixed(1)}%
                                                                </VuiTypography>
                                                            </VuiBox>
                                                        </>
                                                    )}
                                                </VuiBox>
                                            </Card>
                                        </Grid>
                                        {ensembleData.data_quality && (
                                            <Grid item xs={12}><DataQualityBar quality={ensembleData.data_quality} /></Grid>
                                        )}
                                    </Grid>
                                ) : (
                                    <Card sx={glassCard}><VuiBox p={3} textAlign="center">
                                        <IoFlash size={40} color="#a0aec0" />
                                        <VuiTypography variant="h6" color="text" mt={2}>{ensembleData?.error || (loading ? 'Waiting for ensemble...' : 'No ensemble data. Run a prediction first.')}</VuiTypography>
                                    </VuiBox></Card>
                                )}
                            </VuiBox>
                        )}

                        {/* ─── TAB 3: Price Chart ───────────────────────── */}
                        {activeTab === 3 && (
                            <VuiBox>
                                {chartData?.candles?.length > 0 ? (
                                    <Card sx={{ ...glassCard, overflow: 'hidden' }}>
                                        <VuiBox p={2} pb={0} display="flex" justifyContent="space-between" alignItems="center">
                                            <VuiBox display="flex" alignItems="center" gap={1}>
                                                <IoBarChart size={18} color="#0075FF" />
                                                <VuiTypography variant="h6" color="white" fontWeight="bold">
                                                    {chartData.symbol} — {chartData.candle_count} Candles
                                                </VuiTypography>
                                            </VuiBox>
                                            <VuiBox display="flex" gap={1}>
                                                <Chip size="small" label="Candlestick" sx={{ bgcolor: 'rgba(1,181,116,0.1)', color: '#01B574', fontSize: '0.6rem', height: 20 }} />
                                                {chartData.lstm_line?.length > 0 && (
                                                    <Chip size="small" label="LSTM Forecast" sx={{ bgcolor: 'rgba(123,47,255,0.1)', color: '#7B2FFF', fontSize: '0.6rem', height: 20 }} />
                                                )}
                                                {chartData.prediction_bands?.length > 0 && (
                                                    <Chip size="small" label="Confidence Bands" sx={{ bgcolor: 'rgba(123,47,255,0.05)', color: 'rgba(123,47,255,0.6)', fontSize: '0.6rem', height: 20 }} />
                                                )}
                                            </VuiBox>
                                        </VuiBox>
                                        <VuiBox p={1}>
                                            <PriceChart
                                                candles={chartData.candles}
                                                lstmLine={chartData.lstm_line}
                                                predictionBands={chartData.prediction_bands}
                                                symbol={chartData.symbol}
                                            />
                                        </VuiBox>
                                    </Card>
                                ) : (
                                    <Card sx={glassCard}><VuiBox p={3} textAlign="center">
                                        <IoBarChart size={40} color="#a0aec0" />
                                        <VuiTypography variant="h6" color="text" mt={2}>{loading ? 'Loading chart data...' : 'No chart data. Run a prediction first.'}</VuiTypography>
                                    </VuiBox></Card>
                                )}
                            </VuiBox>
                        )}

                        {/* ─── TAB 4: Accuracy & Model Comparison ───────── */}
                        {activeTab === 4 && (
                            <Grid container spacing={3}>
                                <Grid item xs={12}>
                                    <ModelComparisonTable accuracy={accuracyData} />
                                </Grid>
                                <Grid item xs={12}>
                                    <HistoryTable history={historyData} />
                                </Grid>
                            </Grid>
                        )}
                    </VuiBox>
                )}
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default PredictionEngine;
