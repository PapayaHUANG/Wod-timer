import { haptic } from '../../utils/haptics';

const CHECKPOINT_CONFIG_KEY = 'wod_timer_checkpoint_config_v1';
const CHECKPOINT_RESULT_KEY = 'wod_timer_checkpoint_result_v1';

function pad2(n) {
	return String(n).padStart(2, '0');
}

function formatMMSS(ms) {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}:${pad2(seconds)}`;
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
		elapsedText: '0:00.00',
		closeText: '0:00',
		paused: false,
		overtime: false,
		markCount: 0,
		marks: [],
		countdownVisible: false,
		countdownNum: 3,
		inCountdown: false,
	},

	onLoad() {
		const config = wx.getStorageSync(CHECKPOINT_CONFIG_KEY);
		if (!config || !config.closeDuration) {
			wx.showToast({ title: 'Cap time not found', icon: 'none' });
			wx.redirectTo({ url: '/pages/checkpointSetup/index' });
			return;
		}

		this.closeDuration = Number(config.closeDuration);
		this.startAt = 0;
		this.pauseStartedAt = 0;
		this.pausedMs = 0;
		this.running = false;
		this.checkpoints = [];
		this.elapsedMs = 0;
		this._tickStep = 40;
		this._nextTickAt = 0;

		this.setData({ closeText: formatMMSS(this.closeDuration) });
		this._tick();
		this._start321(() => {
			this.startAt = Date.now();
			this.running = true;
			this.setData({ paused: false, inCountdown: false });
			this._startTickLoop();
		});
	},

	onShow() {
		this._setKeepScreenOn(true);
	},

	onHide() {
		this._setKeepScreenOn(false);
	},

	onUnload() {
		this._setKeepScreenOn(false);
		this._stop321();
		this._clearTimer();
	},

	_start321(done) {
		this._stop321();
		let n = 3;
		this.setData({
			countdownVisible: true,
			countdownNum: n,
			inCountdown: true,
			overtime: false,
		});

		this._countdownTimer = setInterval(() => {
			haptic('light');
			n -= 1;
			if (n <= 0) {
				this._stop321();
				this.setData({ countdownVisible: false });
				done && done();
				return;
			}
			this.setData({ countdownNum: n });
		}, 1000);
	},

	_stop321() {
		if (this._countdownTimer) {
			clearInterval(this._countdownTimer);
			this._countdownTimer = null;
		}
	},

	_startTickLoop() {
		this._clearTimer();
		this._nextTickAt = Date.now() + this._tickStep;

		const run = () => {
			this._tick();
			if (!this._loopRunning) return;
			this._nextTickAt += this._tickStep;
			const delay = Math.max(10, this._nextTickAt - Date.now());
			this._timer = setTimeout(run, delay);
		};

		this._loopRunning = true;
		this._timer = setTimeout(run, this._tickStep);
	},

	_tick() {
		const now = this.running ? Date.now() : this.pauseStartedAt;
		this.elapsedMs = Math.max(0, now - this.startAt - this.pausedMs);
		const overtime = this.elapsedMs > this.closeDuration;

		this.setData({
			elapsedText: formatMMSSCC(this.elapsedMs),
			overtime,
		});
	},

	pauseOrResume() {
		if (this.data.inCountdown) return;
		haptic('light');
		if (this.running) {
			this.running = false;
			this.pauseStartedAt = Date.now();
			this.setData({ paused: true });
			return;
		}

		const now = Date.now();
		this.pausedMs += Math.max(0, now - this.pauseStartedAt);
		this.pauseStartedAt = 0;
		this.running = true;
		this.setData({ paused: false });
		this._tick();
	},

	markCheckpoint() {
		if (this.data.inCountdown) return;
		if (!this.running) {
			wx.showToast({ title: 'Resume before marking', icon: 'none' });
			return;
		}

		haptic('light');
		this._tick();
		const value = this.elapsedMs;
		this.checkpoints.push(value);

		const marks = this.checkpoints
			.map((ms, idx) => ({
				label: `#${idx + 1}`,
				timeText: formatMMSSCC(ms),
				overtime: ms > this.closeDuration,
			}))
			.reverse();

		this.setData({
			markCount: this.checkpoints.length,
			marks,
		});
	},

	stop() {
		haptic('medium');
		this._stop321();
		this._tick();
		this._clearTimer();

		const result = {
			closeDuration: this.closeDuration,
			totalDuration: this.elapsedMs,
			checkpoints: this.checkpoints,
		};
		wx.setStorageSync(CHECKPOINT_RESULT_KEY, result);
		wx.redirectTo({ url: '/pages/checkpointSummary/index' });
	},

	_clearTimer() {
		this._loopRunning = false;
		if (!this._timer) return;
		clearTimeout(this._timer);
		this._timer = null;
	},

	_setKeepScreenOn(keepScreenOn) {
		wx.setKeepScreenOn({
			keepScreenOn,
			fail: () => {},
		});
	},
});
