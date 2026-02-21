import React, { useState, useEffect } from 'react';

import { Card } from '@mui/material';
import VuiBox from 'components/VuiBox';
import VuiTypography from 'components/VuiTypography';
import { BsShieldCheck } from 'react-icons/bs';
import colors from 'assets/theme/base/colors';
import linearGradient from 'assets/theme/functions/linearGradient';
import CircularProgress from '@mui/material/CircularProgress';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const RiskAlignment = () => {
	const { info, gradients } = colors;
	const { cardContent } = gradients;

	const [riskData, setRiskData] = useState({
		hedge_integrity: 0,
		beta_to_market: 0,
		sector_concentration: "Loading...",
	});
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchRiskData = async () => {
			try {
				const response = await fetch(`${API_BASE}/api/dashboard/risk/alignment`);
				if (response.ok) {
					const data = await response.json();
					setRiskData(data);
				}
			} catch (error) {
				console.warn("Risk alignment fetch failed:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchRiskData();
		const interval = setInterval(fetchRiskData, 20000); // Poll every 20 seconds
		return () => clearInterval(interval);
	}, []);

	return (
		<Card sx={{ height: '340px' }}>
			<VuiBox display='flex' flexDirection='column'>
				<VuiTypography variant='lg' color='white' fontWeight='bold' mb='4px'>
					Risk Alignment
				</VuiTypography>
				<VuiTypography variant='button' color='text' fontWeight='regular' mb='20px'>
					Portfolio Parity Status • β={riskData.beta_to_market.toFixed(2)}
				</VuiTypography>
				<VuiBox sx={{ alignSelf: 'center', justifySelf: 'center', zIndex: '1' }}>
					<VuiBox sx={{ position: 'relative', display: 'inline-flex' }}>
						<CircularProgress
							variant='determinate'
							value={loading ? 0 : riskData.hedge_integrity}
							size={170}
							color='info'
						/>
						<VuiBox
							sx={{
								top: 0,
								left: 0,
								bottom: 0,
								right: 0,
								position: 'absolute',
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center'
							}}>
							<VuiBox
								sx={{
									background: info.main,
									transform: 'translateY(-50%)',
									width: '50px',
									height: '50px',
									borderRadius: '50%',
									display: 'flex',
									justifyContent: 'center',
									alignItems: 'center'
								}}>
								<BsShieldCheck size='30px' color='#fff' />
							</VuiBox>
						</VuiBox>
					</VuiBox>
				</VuiBox>
				<VuiBox
					sx={({ breakpoints }) => ({
						width: '90%',
						padding: '18px 22px',
						display: 'flex',
						justifyContent: 'space-between',
						flexDirection: 'row',
						height: '82px',
						mx: 'auto',
						borderRadius: '20px',
						background: linearGradient(cardContent.main, cardContent.state, cardContent.deg),
						transform: 'translateY(-90%)',
						zIndex: '1000'
					})}>
					<VuiTypography color='text' variant='caption' display='inline-block' fontWeight='regular'>
						Low
					</VuiTypography>
					<VuiBox
						flexDirection='column'
						display='flex'
						justifyContent='center'
						alignItems='center'
						sx={{ minWidth: '80px' }}>
						<VuiTypography color='white' variant='h3'>
							{loading ? "..." : `${riskData.hedge_integrity}%`}
						</VuiTypography>
						<VuiTypography color='text' variant='caption' fontWeight='regular'>
							Hedge Integrity
						</VuiTypography>
					</VuiBox>
					<VuiTypography color='text' variant='caption' display='inline-block' fontWeight='regular'>
						Optimal
					</VuiTypography>
				</VuiBox>
			</VuiBox>
		</Card>
	);
};

export default RiskAlignment;
