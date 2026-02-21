// @mui material components
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Icon from "@mui/material/Icon";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";

// Custom styles for the SidenavCard
import { card, cardContent } from "examples/Sidenav/styles/sidenavCard";

// Vision UI Dashboard React context
import { useVisionUIController } from "context";

function SystemStatusCard() {
    const [controller] = useVisionUIController();
    const { miniSidenav } = controller;

    return (
        <Card sx={(theme) => ({
            ...card(theme, { miniSidenav }),
            background: "rgba(6, 11, 38, 0.94)",
            border: "1px solid rgba(0, 117, 255, 0.3)",
            backdropFilter: "blur(20px)",
            mb: 2,
            borderRadius: "15px"
        })}>
            <CardContent sx={(theme) => cardContent(theme, { sidenavColor: "info" })}>
                <VuiBox display="flex" flexDirection="column" gap={1.5}>
                    {/* TERMINAL HEADER */}
                    <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiBox display="flex" alignItems="center">
                            <VuiBox
                                width="6px"
                                height="6px"
                                borderRadius="50%"
                                bgColor="success"
                                mr={1}
                                sx={{
                                    boxShadow: "0 0 10px #01b574",
                                    animation: "blink 1.5s infinite"
                                }}
                            />
                            <VuiTypography variant="xxs" color="white" fontWeight="bold" textTransform="uppercase" letterSpacing={1}>
                                Terminal 042-X
                            </VuiTypography>
                        </VuiBox>
                        <VuiTypography variant="xxs" color="text" fontWeight="medium">
                            v4.2.0-ULT
                        </VuiTypography>
                    </VuiBox>

                    {/* METRICS GRID */}
                    <VuiBox display="flex" flexDirection="column" gap={0.8}>
                        <VuiBox display="flex" justifyContent="space-between">
                            <VuiTypography variant="xxs" color="text" textTransform="uppercase">Latency</VuiTypography>
                            <VuiTypography variant="xxs" color="success" fontWeight="bold">12ms</VuiTypography>
                        </VuiBox>
                        <VuiBox display="flex" justifyContent="space-between">
                            <VuiTypography variant="xxs" color="text" textTransform="uppercase">Slippage</VuiTypography>
                            <VuiTypography variant="xxs" color="white" fontWeight="bold">0.002%</VuiTypography>
                        </VuiBox>
                        <VuiBox display="flex" justifyContent="space-between">
                            <VuiTypography variant="xxs" color="text" textTransform="uppercase">Active Engine</VuiTypography>
                            <VuiTypography variant="xxs" color="info" fontWeight="bold">SWARM-AI</VuiTypography>
                        </VuiBox>
                        <VuiBox display="flex" justifyContent="space-between">
                            <VuiTypography variant="xxs" color="text" textTransform="uppercase">Compliance</VuiTypography>
                            <VuiTypography variant="xxs" color="success" fontWeight="bold">SEC-READY</VuiTypography>
                        </VuiBox>
                    </VuiBox>

                    {/* NEURAL LOAD INDICATOR */}
                    <VuiBox>
                        <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                            <VuiTypography variant="xxs" color="text">Neural Load</VuiTypography>
                            <VuiTypography variant="xxs" color="white" fontWeight="bold">68%</VuiTypography>
                        </VuiBox>
                        <VuiBox width="100%" height="3px" bgColor="#1B214B" borderRadius="lg">
                            <VuiBox width="68%" height="100%" bgColor="#0075FF" borderRadius="lg" />
                        </VuiBox>
                    </VuiBox>

                    {/* SESSION FOOTER */}
                    <VuiBox
                        mt={1}
                        pt={1}
                        borderTop="1px solid rgba(255,255,255,0.05)"
                        display="flex"
                        justifyContent="center"
                    >
                        <VuiTypography
                            variant="xxs"
                            color="text"
                            fontWeight="bold"
                            sx={{
                                opacity: 0.6,
                                "&:hover": { opacity: 1 },
                                transition: "all 0.2s"
                            }}
                        >
                            ENCRYPTED SESSION ACTIVE 🔑
                        </VuiTypography>
                    </VuiBox>
                </VuiBox>

                <style>
                    {`
                @keyframes blink {
                    0% { opacity: 1; }
                    50% { opacity: 0.3; }
                    100% { opacity: 1; }
                }
            `}
                </style>
            </CardContent>
        </Card>
    );
}

export default SystemStatusCard;
