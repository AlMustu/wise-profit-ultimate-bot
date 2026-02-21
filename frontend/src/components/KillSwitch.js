import React, { useState, useEffect } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Button,
    CircularProgress
} from "@mui/material";
import VuiButton from "components/VuiButton";
import { IoSkull, IoPlay } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function KillSwitch() {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isHalted, setIsHalted] = useState(false);

    // Poll status on mount
    useEffect(() => {
        const checkStatus = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/settings/status`);
                const data = await res.json();
                if (data.kill_switch_active) {
                    setIsHalted(true);
                } else {
                    setIsHalted(false);
                }
            } catch (e) {
                console.error("Status check failed", e);
            }
        };
        checkStatus();
        const interval = setInterval(checkStatus, 5000); // Poll every 5s
        return () => clearInterval(interval);
    }, []);

    const handleOpen = () => setOpen(true);
    const handleClose = () => setOpen(false);

    const triggerAction = async () => {
        setLoading(true);
        try {
            if (isHalted) {
                // RESUME LOGIC
                const response = await fetch(`${API_BASE}/api/settings/resume`, { method: "POST" });
                await response.json();
                alert("✅ SYSTEM RESUMED: Trading re-enabled.");
                setIsHalted(false);
            } else {
                // KILL LOGIC
                const response = await fetch(`${API_BASE}/api/settings/panic`, { method: "POST" });
                const data = await response.json();
                if (data.status === "EMERGENCY_STOP") {
                    alert(`🚨 FATAL: ${data.message}\nPositions Closed: ${data.details.closed}`);
                    setIsHalted(true);
                }
            }
        } catch (error) {
            alert("Error: " + error.message);
        } finally {
            setLoading(false);
            handleClose();
        }
    };

    // Styles
    const killGradient = "linear-gradient(135deg, #FF0000 0%, #7f0000 100%)";
    const resumeGradient = "linear-gradient(135deg, #00FF00 0%, #006400 100%)";

    const buttonSx = {
        minWidth: "200px",
        fontWeight: "bold",
        boxShadow: isHalted
            ? "0 0 20px #01ff22, 0 0 10px #01ff22 inset" // Green Glow
            : "0 0 20px #ff0000, 0 0 10px #ff0000 inset", // Red Glow
        background: isHalted ? resumeGradient : killGradient,
        border: isHalted ? "2px solid #00FF00" : "2px solid #FF0000",
        color: "white !important",
        transition: "all 0.3s ease",
        "&:hover": {
            transform: "scale(1.05)",
            boxShadow: isHalted
                ? "0 0 30px #01ff22"
                : "0 0 30px #ff0000",
        }
    };

    // If Halted, show RESUME button (Green). Else show KILL button (Red).
    if (isHalted) {
        return (
            <VuiButton
                size="large"
                onClick={triggerAction}
                startIcon={<IoPlay size="22px" color="white" />}
                sx={buttonSx}
            >
                RESUME TRADING
            </VuiButton>
        );
    }

    return (
        <>
            <VuiButton
                size="large"
                onClick={handleOpen}
                startIcon={<IoSkull size="22px" color="white" />}
                sx={buttonSx}
            >
                KILL SWITCH
            </VuiButton>

            <Dialog
                open={open}
                onClose={handleClose}
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
                PaperProps={{
                    style: {
                        backgroundColor: "#1a1f30",
                        border: "2px solid red",
                        color: "white"
                    },
                }}
            >
                <DialogTitle id="alert-dialog-title" style={{ color: "red", fontWeight: "bold" }}>
                    ⚠️ CONFIRM EMERGENCY SHUTDOWN
                </DialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description" style={{ color: "#cbd5e1" }}>
                        Are you sure you want to activate the KILL SWITCH?
                        <br /><br />
                        1. All active executions will stop immediately.
                        <br />
                        2. All OPEN positions will be market sold/liquidated.
                        <br />
                        3. The bot will be disabled.
                        <br /><br />
                        <b>This action cannot be undone.</b>
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClose} style={{ color: "white" }}>
                        Cancel
                    </Button>
                    <Button onClick={triggerAction} color="error" variant="contained" autoFocus disabled={loading}>
                        {loading ? <CircularProgress size={24} color="inherit" /> : "CONFIRM SHUTDOWN"}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

export default KillSwitch;
