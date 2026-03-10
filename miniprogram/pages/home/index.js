import { haptic } from '../../utils/haptics';

Page({
	goInterval() {
		haptic('light');
		wx.navigateTo({ url: '/pages/setup/index' });
	},

	goCheckpoint() {
		haptic('light');
		wx.navigateTo({ url: '/pages/checkpointSetup/index' });
	},
});
