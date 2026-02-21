
import React from "react";
import { useTier } from "context/TierContext";
import { Card, Typography, Button, Box } from "@mui/material";
import { IoLockClosed } from "react-icons/io5";

// Wrapper: Hides content if user is not PRO
export const ProGuard = ({ children, fallback }) => {
    const { tier } = useTier();
    const isPro = tier === "PRO" || tier === "INSTITUTIONAL";

    if (isPro) return children;

    return fallback ? fallback : (
        <Card sx={{
            p: 3,
            textAlign: "center",
            background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(255, 255, 255, 0.1)"
        }}>
            <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
                <IoLockClosed size={40} color="#FFD700" />
                <Typography variant="h5" color="white" fontWeight="bold">
                    Pro Feature Locked
                </Typography>
                <Typography variant="body2" color="gray">
                    Upgrade to Wise Profit PRO to unlock AI Swarm & Stealth Execution.
                </Typography>
                <Button variant="contained" color="primary" sx={{ mt: 2 }}>
                    Upgrade Now
                </Button>
            </Box>
        </Card>
    );
};
