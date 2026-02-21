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

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { IoBulb } from "react-icons/io5";

function Footer() {
  return (
    <VuiBox
      display="flex"
      flexDirection={{ xs: "column", lg: "row" }}
      justifyContent="center"
      alignItems="center"
      direction="row"
      component="footer"
      py={3}
      pb={0}
    >
      <VuiBox sx={{ textAlign: "center" }}>
        <VuiTypography
          variant="button"
          sx={{
            textAlign: "center",
            fontWeight: "400 !important",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 1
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
          {" "}— Making Everyone Profitable.
        </VuiTypography>
      </VuiBox>
    </VuiBox>
  );
}

export default Footer;
