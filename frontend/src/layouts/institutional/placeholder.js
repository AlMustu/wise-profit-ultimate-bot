import React from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import Card from "@mui/material/Card";

function InstitutionalPlaceholder({ title, module }) {
    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                <Card sx={{ minHeight: "60vh", display: "flex", justifyContent: "center", alignItems: "center", flexDirection: "column" }}>
                    <VuiBox textAlign="center">
                        <VuiTypography variant="h2" color="white" fontWeight="bold" mb={1}>
                            {title}
                        </VuiTypography>
                        <VuiTypography variant="h5" color="text" fontWeight="medium" mb={3}>
                            Institutional Module: <span style={{ color: "#0075FF" }}>{module}</span>
                        </VuiTypography>
                        <VuiTypography variant="button" color="text" fontWeight="regular">
                            Access Restricted: Module initialization in progress...
                        </VuiTypography>
                    </VuiBox>
                </Card>
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default InstitutionalPlaceholder;
