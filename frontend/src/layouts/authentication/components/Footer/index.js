/*!

=========================================================
* Vision UI Free React - v1.0.0
=========================================================

* Product Page: https://www.creative-tim.com/product/vision-ui-free-react
* Copyright 2021 Creative Tim (https://www.creative-tim.com/)
* Licensed under MIT (https://github.com/creativetimofficial/vision-ui-free-react/blob/master LICENSE.md)

* Design and Coded by Simmmple & Creative Tim

=========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

*/

// @mui material components
import Grid from "@mui/material/Grid";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { IoBulb } from "react-icons/io5";

function Footer() {
  return (
    <VuiBox
      component="footer"
      py={6}
      sx={({ breakpoints }) => ({
        maxWidth: "550px",
        [breakpoints.down("xl")]: {
          maxWidth: "450px",
        },
      })}
    >
      <Grid container justifyContent="center">
        <Grid item xs={12} sx={{ textAlign: "center" }}>
          <VuiTypography
            variant="button"
            sx={{
              textAlign: "center",
              fontWeight: "400 !important",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: 0.5
            }}
            color="text"
          >
            © 2026, Engineered with{" "}
            <VuiTypography
              component="span"
              variant="button"
              sx={{
                fontWeight: "600 !important",
                background: "linear-gradient(90deg, #0075FF 0%, #00E5FF 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5
              }}
            >
              <IoBulb size="14px" color="#0075FF" />
              Super Intelligence
            </VuiTypography>
            {" "}by{" "}
            <VuiTypography
              component="span"
              variant="button"
              sx={{
                fontWeight: "700 !important",
                background: "linear-gradient(90deg, #FFD700 0%, #FFA500 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              WiseProfit
            </VuiTypography>
          </VuiTypography>
          <VuiTypography
            variant="caption"
            color="text"
            sx={{ mt: 1, display: "block" }}
          >
            Making Everyone Profitable.
          </VuiTypography>
        </Grid>
      </Grid>
    </VuiBox>
  );
}

export default Footer;
