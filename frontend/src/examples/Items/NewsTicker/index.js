import React, { useState, useEffect } from "react";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { keyframes } from "@mui/system";
import Icon from "@mui/material/Icon";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const scrollAnimation = keyframes`
  0% { transform: translateX(100%); }
  100% { transform: translateX(-100%); }
`;

function NewsTicker() {
    const [news, setNews] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchNews = async () => {
            try {
                const response = await fetch(`${API_BASE}/api/alpha/news/ticker?limit=10`);
                if (response.ok) {
                    const data = await response.json();
                    setNews(data.items || []);
                }
            } catch (error) {
                console.error("News fetch failed:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchNews();
        const interval = setInterval(fetchNews, 60000); // 1 min update
        return () => clearInterval(interval);
    }, []);

    if (loading || news.length === 0) return null;

    return (
        <VuiBox
            sx={{
                background: "rgba(0,0,0,0.3)",
                backdropFilter: "blur(10px)",
                borderRadius: "12px",
                padding: "8px 16px",
                overflow: "hidden",
                whiteSpace: "nowrap",
                position: "relative",
                display: "flex",
                alignItems: "center",
                mb: 2,
                border: "1px solid rgba(255, 255, 255, 0.1)"
            }}
        >
            <VuiBox mr={2} display="flex" alignItems="center">
                <Icon sx={{ color: "#0075FF" }}>campaign</Icon>
                <VuiTypography variant="button" color="white" fontWeight="bold" ml={1}>
                    NEWS PULSE:
                </VuiTypography>
            </VuiBox>

            <VuiBox
                sx={{
                    display: "inline-block",
                    animation: `${scrollAnimation} 30s linear infinite`,
                    minWidth: "100%"
                }}
            >
                {news.map((item, index) => (
                    <VuiTypography
                        key={index}
                        component="span"
                        variant="caption"
                        color="text"
                        fontWeight="medium"
                        sx={{ mr: 4 }}
                    >
                        <span style={{
                            color: item.sentiment === "POSITIVE" ? "#01B574" :
                                item.sentiment === "NEGATIVE" ? "#E31A1A" : "#fff"
                        }}>
                            {item.sentiment === "POSITIVE" ? "▲ " : item.sentiment === "NEGATIVE" ? "▼ " : "• "}
                        </span>
                        {item.title} <span style={{ opacity: 0.5 }}>({item.source})</span>
                    </VuiTypography>
                ))}
            </VuiBox>
        </VuiBox>
    );
}

export default NewsTicker;
