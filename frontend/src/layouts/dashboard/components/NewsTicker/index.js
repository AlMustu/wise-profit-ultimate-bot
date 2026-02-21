import React, { useState, useEffect } from "react";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { IoNewspaper, IoTrendingUp, IoTrendingDown, IoRemove, IoFlash } from "react-icons/io5";
import { keyframes } from "@mui/system";

// Smooth scrolling animation - very slow for readability
const scroll = keyframes`
  0% { transform: translateX(0%); }
  100% { transform: translateX(-50%); }
`;

// Pulse animation for live indicator
const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
`;

function NewsTicker() {
    const [news, setNews] = useState([]);

    useEffect(() => {
        const fetchNews = async () => {
            try {
                const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
                const res = await fetch(`${API_BASE}/api/news`);
                if (res.ok) {
                    const data = await res.json();
                    setNews(data.news || []);
                }
            } catch (e) {
                console.error("Failed to fetch news", e);
            }
        };

        fetchNews();
        const interval = setInterval(fetchNews, 60000);
        return () => clearInterval(interval);
    }, []);

    if (!news.length) return null;

    // Duplicate news for seamless loop
    const duplicatedNews = [...news, ...news];

    return (
        <Card sx={{
            p: 2,
            mb: 2,
            background: "linear-gradient(90deg, rgba(6, 11, 40, 0.98) 0%, rgba(10, 14, 50, 0.95) 50%, rgba(6, 11, 40, 0.98) 100%)",
            backdropFilter: "blur(20px)",
            overflow: "hidden",
            whiteSpace: "nowrap",
            display: "flex",
            alignItems: "center",
            border: "1px solid rgba(0, 117, 255, 0.3)",
            borderRadius: "12px",
            position: "relative",
            "&::before": {
                content: '""',
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: "120px",
                background: "linear-gradient(90deg, rgba(6, 11, 40, 1) 0%, transparent 100%)",
                zIndex: 2,
                pointerEvents: "none"
            },
            "&::after": {
                content: '""',
                position: "absolute",
                right: 0,
                top: 0,
                bottom: 0,
                width: "60px",
                background: "linear-gradient(270deg, rgba(6, 11, 40, 1) 0%, transparent 100%)",
                zIndex: 2,
                pointerEvents: "none"
            }
        }}>
            {/* Fixed Label Section */}
            <VuiBox 
                display="flex" 
                alignItems="center" 
                mr={3}
                sx={{ 
                    zIndex: 3, 
                    background: "rgba(6, 11, 40, 1)",
                    pr: 2,
                    borderRight: "1px solid rgba(0, 117, 255, 0.3)"
                }}
            >
                <VuiBox 
                    sx={{ 
                        animation: `${pulse} 2s ease-in-out infinite`,
                        display: "flex",
                        alignItems: "center"
                    }}
                >
                    <IoFlash color="#FF4444" size="16px" />
                </VuiBox>
                <Chip 
                    label="LIVE" 
                    size="small" 
                    sx={{ 
                        ml: 1,
                        mr: 1,
                        backgroundColor: "rgba(255, 68, 68, 0.2)",
                        color: "#FF4444",
                        fontWeight: "bold",
                        fontSize: "10px",
                        height: "20px"
                    }} 
                />
                <IoNewspaper color="#0075FF" size="18px" />
                <VuiTypography variant="caption" color="white" fontWeight="bold" ml={1}>
                    MARKET INTEL
                </VuiTypography>
            </VuiBox>

            {/* Scrolling News Section */}
            <VuiBox sx={{
                display: "inline-flex",
                animation: `${scroll} ${news.length * 15}s linear infinite`,
                whiteSpace: "nowrap",
                "&:hover": { animationPlayState: "paused" }
            }}>
                {duplicatedNews.map((item, index) => (
                    <VuiBox 
                        key={index} 
                        sx={{ 
                            display: "inline-flex", 
                            alignItems: "center",
                            mr: 6,
                            py: 0.5,
                            px: 2,
                            borderRadius: "8px",
                            background: item.sentiment === "POSITIVE" 
                                ? "rgba(1, 181, 116, 0.1)" 
                                : item.sentiment === "NEGATIVE" 
                                    ? "rgba(224, 60, 49, 0.1)" 
                                    : "rgba(255, 255, 255, 0.05)",
                            border: item.sentiment === "POSITIVE"
                                ? "1px solid rgba(1, 181, 116, 0.3)"
                                : item.sentiment === "NEGATIVE"
                                    ? "1px solid rgba(224, 60, 49, 0.3)"
                                    : "1px solid rgba(255, 255, 255, 0.1)"
                        }}
                    >
                        {item.sentiment === "POSITIVE" && <IoTrendingUp color="#01B574" size="16px" style={{ marginRight: 8 }} />}
                        {item.sentiment === "NEGATIVE" && <IoTrendingDown color="#E03C31" size="16px" style={{ marginRight: 8 }} />}
                        {item.sentiment === "NEUTRAL" && <IoRemove color="#a0aec0" size="16px" style={{ marginRight: 8 }} />}

                        <VuiTypography variant="caption" color="white" fontWeight="medium">
                            {item.title}
                        </VuiTypography>
                        <VuiTypography 
                            variant="caption" 
                            ml={1.5}
                            sx={{ 
                                color: "#0075FF",
                                fontSize: "11px",
                                fontWeight: "bold"
                            }}
                        >
                            {item.source}
                        </VuiTypography>
                    </VuiBox>
                ))}
            </VuiBox>
        </Card>
    );
}

export default NewsTicker;
