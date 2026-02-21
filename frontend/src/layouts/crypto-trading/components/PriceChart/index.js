import React, { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries } from 'lightweight-charts';
import VuiBox from 'components/VuiBox';
import colors from 'assets/theme/base/colors';
import { ENDPOINTS, buildUrl } from 'config/api';

const PriceChart = ({ symbol, timeframe, signalData }) => {
    const chartContainerRef = useRef();
    const chartRef = useRef();
    const seriesRef = useRef();
    const priceLinesRef = useRef([]);

    useEffect(() => {
        const handleResize = () => {
            if (chartRef.current && chartContainerRef.current) {
                chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };

        if (!chartContainerRef.current) return;

        chartRef.current = createChart(chartContainerRef.current, {
            width: chartContainerRef.current.clientWidth,
            height: 400,
            layout: {
                background: { type: 'solid', color: 'rgba(15, 21, 53, 0.5)' },
                textColor: '#d1d4dc',
            },
            grid: {
                vertLines: { color: 'rgba(42, 46, 57, 0.2)' },
                horzLines: { color: 'rgba(42, 46, 57, 0.2)' },
            },
            rightPriceScale: {
                borderColor: 'rgba(197, 203, 206, 0.2)',
            },
            timeScale: {
                borderColor: 'rgba(197, 203, 206, 0.2)',
                timeVisible: true,
                secondsVisible: false,
            },
        });

        seriesRef.current = chartRef.current.addSeries(CandlestickSeries, {
            upColor: colors.success.main,
            downColor: colors.error.main,
            borderDownColor: colors.error.main,
            borderUpColor: colors.success.main,
            wickDownColor: colors.error.main,
            wickUpColor: colors.success.main,
        });

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (chartRef.current) {
                chartRef.current.remove();
            }
        };
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            try {
                if (!symbol) return;
                const url = buildUrl(`${ENDPOINTS.CRYPTO.OHLCV(symbol)}?timeframe=${timeframe || '1h'}&limit=200`);
                const response = await fetch(url);
                const data = await response.json();

                if (Array.isArray(data) && data.length > 0 && seriesRef.current) {
                    seriesRef.current.setData(data);

                    // Clear current price lines
                    priceLinesRef.current.forEach(line => seriesRef.current.removePriceLine(line));
                    priceLinesRef.current = [];

                    // Add new price lines if signal exists
                    if (signalData?.risk_parameters) {
                        const { stop_loss, take_profit, trailing_stop, breakeven_level } = signalData.risk_parameters;
                        const entry = signalData.technical_data?.price;

                        if (entry) {
                            const entryLine = seriesRef.current.createPriceLine({
                                price: entry,
                                color: colors.info.main,
                                lineWidth: 2,
                                lineStyle: 2, // Dotted
                                axisLabelVisible: true,
                                title: 'ENTRY',
                            });
                            priceLinesRef.current.push(entryLine);
                        }

                        if (stop_loss) {
                            const slLine = seriesRef.current.createPriceLine({
                                price: stop_loss,
                                color: colors.error.main,
                                lineWidth: 2,
                                lineStyle: 0, // Solid
                                axisLabelVisible: true,
                                title: 'SL',
                            });
                            priceLinesRef.current.push(slLine);
                        }

                        if (take_profit) {
                            const tpLine = seriesRef.current.createPriceLine({
                                price: take_profit,
                                color: colors.success.main,
                                lineWidth: 2,
                                lineStyle: 0, // Solid
                                axisLabelVisible: true,
                                title: 'TP',
                            });
                            priceLinesRef.current.push(tpLine);
                        }

                        if (trailing_stop) {
                            const tsLine = seriesRef.current.createPriceLine({
                                price: trailing_stop,
                                color: '#FF9800',
                                lineWidth: 1,
                                lineStyle: 3, // LargeDashed
                                axisLabelVisible: true,
                                title: 'TRAIL',
                            });
                            priceLinesRef.current.push(tsLine);
                        }

                        if (breakeven_level) {
                            const beLine = seriesRef.current.createPriceLine({
                                price: breakeven_level,
                                color: '#4ECDC4',
                                lineWidth: 1,
                                lineStyle: 1, // Dashed
                                axisLabelVisible: true,
                                title: 'B/E',
                            });
                            priceLinesRef.current.push(beLine);
                        }
                    }

                    chartRef.current.timeScale().fitContent();
                }
            } catch (error) {
                console.error('Error fetching chart data:', error);
            }
        };

        fetchData();
    }, [symbol, timeframe, signalData]);

    return <VuiBox ref={chartContainerRef} sx={{ width: '100%', height: '400px', borderRadius: '15px', overflow: 'hidden' }} />;
};

export default PriceChart;
