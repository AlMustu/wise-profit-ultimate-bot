// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiProgress from "components/VuiProgress";

// Institutional Icons (Using Io5 for terminal look)
import { IoLogoBitcoin, IoAnalyticsSharp, IoPulseSharp, IoEarthSharp } from "react-icons/io5";
import { SiEthereum } from "react-icons/si";

export default function data() {
  return {
    columns: [
      { name: "asset", align: "left" },
      { name: "confidence", align: "center" },
      { name: "volatility", align: "center" },
      { name: "regime", align: "center" },
    ],

    rows: [
      {
        asset: (
          <VuiBox display="flex" alignItems="center">
            <IoLogoBitcoin size="20px" color="#F7931A" />
            <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
              BTC/USDT
            </VuiTypography>
          </VuiBox>
        ),
        confidence: (
          <VuiTypography variant="button" color="success" fontWeight="bold">
            High (92%)
          </VuiTypography>
        ),
        volatility: (
          <VuiTypography variant="button" color="white" fontWeight="bold">
            1.8%
          </VuiTypography>
        ),
        regime: (
          <VuiBox width="8rem" textAlign="left">
            <VuiTypography color="white" variant="button" fontWeight="bold">
              Trending Up
            </VuiTypography>
            <VuiProgress value={85} color="info" label={false} sx={{ background: "#2D2E5F" }} />
          </VuiBox>
        ),
      },
      {
        asset: (
          <VuiBox display="flex" alignItems="center">
            <SiEthereum size="20px" color="#627EEA" />
            <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
              ETH/USDT
            </VuiTypography>
          </VuiBox>
        ),
        confidence: (
          <VuiTypography variant="button" color="warning" fontWeight="bold">
            Med (65%)
          </VuiTypography>
        ),
        volatility: (
          <VuiTypography variant="button" color="white" fontWeight="bold">
            2.4%
          </VuiTypography>
        ),
        regime: (
          <VuiBox width="8rem" textAlign="left">
            <VuiTypography color="white" variant="button" fontWeight="bold">
              Mean Reverting
            </VuiTypography>
            <VuiProgress value={45} color="info" label={false} sx={{ background: "#2D2E5F" }} />
          </VuiBox>
        ),
      },
      {
        asset: (
          <VuiBox display="flex" alignItems="center">
            <IoAnalyticsSharp size="20px" color="#FFD700" />
            <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
              XAU/USD (Gold)
            </VuiTypography>
          </VuiBox>
        ),
        confidence: (
          <VuiTypography variant="button" color="success" fontWeight="bold">
            High (88%)
          </VuiTypography>
        ),
        volatility: (
          <VuiTypography variant="button" color="white" fontWeight="bold">
            0.6%
          </VuiTypography>
        ),
        regime: (
          <VuiBox width="8rem" textAlign="left">
            <VuiTypography color="white" variant="button" fontWeight="bold">
              Structural Bull
            </VuiTypography>
            <VuiProgress value={90} color="info" label={false} sx={{ background: "#2D2E5F" }} />
          </VuiBox>
        ),
      },
      {
        asset: (
          <VuiBox display="flex" alignItems="center">
            <IoEarthSharp size="20px" color="#0075FF" />
            <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
              SPY (S&P 500)
            </VuiTypography>
          </VuiBox>
        ),
        confidence: (
          <VuiTypography variant="button" color="error" fontWeight="bold">
            Low (15%)
          </VuiTypography>
        ),
        volatility: (
          <VuiTypography variant="button" color="white" fontWeight="bold">
            1.2%
          </VuiTypography>
        ),
        regime: (
          <VuiBox width="8rem" textAlign="left">
            <VuiTypography color="white" variant="button" fontWeight="bold">
              Distribution
            </VuiTypography>
            <VuiProgress value={20} color="info" label={false} sx={{ background: "#2D2E5F" }} />
          </VuiBox>
        ),
      },
      {
        asset: (
          <VuiBox display="flex" alignItems="center">
            <IoPulseSharp size="20px" color="#E31A1A" />
            <VuiTypography pl="16px" color="white" variant="button" fontWeight="medium">
              DXY (Dollar Index)
            </VuiTypography>
          </VuiBox>
        ),
        confidence: (
          <VuiTypography variant="button" color="info" fontWeight="bold">
            Neutral (50%)
          </VuiTypography>
        ),
        volatility: (
          <VuiTypography variant="button" color="white" fontWeight="bold">
            0.4%
          </VuiTypography>
        ),
        regime: (
          <VuiBox width="8rem" textAlign="left">
            <VuiTypography color="white" variant="button" fontWeight="bold">
              Consolidation
            </VuiTypography>
            <VuiProgress value={50} color="info" label={false} sx={{ background: "#2D2E5F" }} />
          </VuiBox>
        ),
      },
    ],
  };
}
