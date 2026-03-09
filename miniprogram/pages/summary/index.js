import { haptic } from '../../utils/haptics';

const LAST_RESULT_KEY = 'wod_timer_last_result_v1';

// ✅ Summary 专用：总时长用 floor，避免多 1 秒
function formatTimeFloor(ms) {
	const totalSeconds = Math.max(0, Math.floor((ms || 0) / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

Page({
	data: {
		totalTime: '0:00',
		rounds: 0,
		workTime: '0:00',
		restTime: '0:00',
		skipLastRest: true,
	},

	onLoad() {
		const result = wx.getStorageSync(LAST_RESULT_KEY);
		if (!result) {
			wx.redirectTo({ url: '/pages/setup/index' });
			return;
		}

		this.setData({
			// ✅ 总时长：floor
			totalTime: formatTimeFloor(result.totalDuration || 0),

			rounds: Number.isFinite(result.actualRounds)
				? result.actualRounds
				: result.rounds,
			workTime: formatTimeFloor(
				Number.isFinite(result.workTotalDuration)
					? result.workTotalDuration
					: result.workDuration
			),
			restTime: formatTimeFloor(
				Number.isFinite(result.restTotalDuration)
					? result.restTotalDuration
					: result.restDuration
			),
			skipLastRest: result.skipLastRest,
		});
	},

	repeat() {
		haptic('light');
		wx.redirectTo({ url: '/pages/timer/index' });
	},

	back() {
		haptic('light');
		wx.redirectTo({ url: '/pages/setup/index' });
	},
});
