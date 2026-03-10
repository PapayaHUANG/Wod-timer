import { haptic } from '../../utils/haptics';

const CHECKPOINT_RESULT_KEY = 'wod_timer_checkpoint_result_v1';

function pad2(n) {
	return String(n).padStart(2, '0');
}

function formatMMSSCC(ms) {
	const safe = Math.max(0, Math.floor(ms));
	const totalSeconds = Math.floor(safe / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	const centi = Math.floor((safe % 1000) / 10);
	return `${minutes}:${pad2(seconds)}.${pad2(centi)}`;
}

Page({
	data: {
		capText: '0:00.00',
		totalText: '0:00.00',
		markCount: 0,
		onTimeCount: 0,
		overtimeCount: 0,
		records: [],
	},

	onLoad() {
		const result = wx.getStorageSync(CHECKPOINT_RESULT_KEY);
		if (!result || !result.closeDuration) {
			wx.redirectTo({ url: '/pages/checkpointSetup/index' });
			return;
		}

		const checkpoints = Array.isArray(result.checkpoints) ? result.checkpoints : [];
		const ranked = checkpoints
			.map((ms, idx) => ({
				origin: idx + 1,
				timeMs: Number(ms) || 0,
			}))
			.sort((a, b) => a.timeMs - b.timeMs)
			.map((item, idx) => ({
				rank: idx + 1,
				origin: item.origin,
				timeText: formatMMSSCC(item.timeMs),
				overtime: item.timeMs > result.closeDuration,
			}));

		const onTimeCount = ranked.filter((x) => !x.overtime).length;
		const overtimeCount = ranked.length - onTimeCount;

		this.setData({
			capText: formatMMSSCC(result.closeDuration),
			totalText: formatMMSSCC(result.totalDuration || 0),
			markCount: ranked.length,
			onTimeCount,
			overtimeCount,
			records: ranked,
		});
	},

	repeat() {
		haptic('light');
		wx.redirectTo({ url: '/pages/checkpointSetup/index' });
	},

	backHome() {
		haptic('light');
		wx.redirectTo({ url: '/pages/home/index' });
	},
});
