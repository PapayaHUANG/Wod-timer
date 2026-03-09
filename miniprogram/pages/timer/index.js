import IntervalSession from '../../utils/intervalSession';
import { formatTime } from '../../utils/time';
import { haptic } from '../../utils/haptics';

const ACTIVE_CONFIG_KEY = 'wod_timer_active_config_v1';
const LAST_RESULT_KEY = 'wod_timer_last_result_v1';

Page({
	data: {
		time: '0:00',
		status: 'idle',
		round: 1,
		totalRounds: 0,
		paused: false,

		// countdown overlay
		countdownVisible: false,
		countdownNum: 3,
		inCountdown: false,

		// canvas size
		canvasRpx: 520,
		canvasPx: 520,

		// UI: last 3s warning
		isFinal5s: false,
	},

	onLoad() {
		const config = wx.getStorageSync(ACTIVE_CONFIG_KEY);
		if (!config || !config.rounds) {
			wx.showToast({ title: '未找到训练配置', icon: 'none' });
			wx.redirectTo({ url: '/pages/setup/index' });
			return;
		}

		this.setData({ totalRounds: config.rounds });
		this.session = new IntervalSession(config);

		this._suspendDraw = false;

		// 去重（减少 setData）
		this._last = {
			time: this.data.time,
			status: this.data.status,
			round: this.data.round,
			progress: -1,
			isFinal5s: this.data.isFinal5s,
		};

		this._initCanvas();

		this.session.onPhaseChange(({ status, round }) => {
			const patch = {};
			let changed = false;

			if (status !== this._last.status) {
				this._last.status = status;
				patch.status = status;
				changed = true;
			}
			if (round !== this._last.round) {
				this._last.round = round;
				patch.round = round;
				changed = true;
			}

			// phase 切换时，最后三秒标记重置
			if (this._last.isFinal5s !== false) {
				this._last.isFinal5s = false;
				patch.isFinal5s = false;
				changed = true;
			}

			if (changed) this.setData(patch);
		});

		this.session.onTick(({ remaining, duration, status, round }) => {
			const nextTime = formatTime(remaining);

			// 最后三秒：work/rest 才生效（remaining 是 ms）
			const isFinal5s =
				(status === 'work' || status === 'rest') &&
				remaining > 0 &&
				remaining <= 5000;

			const patch = {};
			let changed = false;

			if (nextTime !== this._last.time) {
				this._last.time = nextTime;
				patch.time = nextTime;
				changed = true;
			}

			// 兜底同步 status/round（避免极端情况下 phaseChange 丢）
			if (status !== this._last.status) {
				this._last.status = status;
				patch.status = status;
				changed = true;
			}
			if (round !== this._last.round) {
				this._last.round = round;
				patch.round = round;
				changed = true;
			}

			if (isFinal5s !== this._last.isFinal5s) {
				this._last.isFinal5s = isFinal5s;
				patch.isFinal5s = isFinal5s;
				changed = true;
			}

			if (changed) this.setData(patch);

			// 倒计时期间不画；非 work/rest 不画
			if (this._suspendDraw) return;
			if (!(status === 'work' || status === 'rest')) return;

			this._drawProgress({
				status,
				remaining,
				duration,
				timeText: nextTime,
				isFinal5s,
			});
		});

		this.session.onFinish((result) => {
			wx.setStorageSync(LAST_RESULT_KEY, result);
			wx.redirectTo({ url: '/pages/summary/index' });
		});

		// 3-2-1 结束：start
		this._start321(() => {
			this.session.start();
			this.setData({ paused: false, inCountdown: false });
		});
	},

	onShow() {
		this._setKeepScreenOn(true);
	},

	onHide() {
		this._setKeepScreenOn(false);
	},

	_initCanvas() {
		const sys = wx.getSystemInfoSync();
		const dpr = sys.pixelRatio || 1;
		this._dpr = dpr;

		const canvasRpx = 520;

		// rpx -> 逻辑 px（不乘 dpr）
		const logicalPx = Math.floor((sys.windowWidth / 750) * canvasRpx);
		const realPx = Math.floor(logicalPx * dpr);

		this._canvasLogicalPx = logicalPx;

		this.setData({
			canvasRpx,
			canvasPx: realPx,
		});

		this._ctx = wx.createCanvasContext('progressCanvas', this);
		this._ctx.scale(dpr, dpr);

		// 初始清一下（避免残影）
		this._ctx.clearRect(0, 0, logicalPx, logicalPx);
		this._ctx.draw();
		this._last.progress = -1;
	},

	_drawProgress({ status, remaining, duration, timeText, isFinal5s }) {
		if (!this._ctx) return;

		const d = Math.max(1, Number(duration) || 1);
		const r = Math.max(0, Number(remaining) || 0);

		const progress = Math.max(0, Math.min(1, (d - r) / d));

		// 节流
		if (Math.abs(progress - this._last.progress) < 0.002 && r !== 0 && r !== d)
			return;
		this._last.progress = progress;

		this._drawFilledPie(this._ctx, this._canvasLogicalPx, {
			status,
			progress,
			timeText,
			isFinal5s,
		});
	},

	_drawFilledPie(ctx, size, { status, progress, timeText, isFinal5s }) {
		const s = Math.max(10, Number(size) || 10);
		const cx = s / 2;
		const cy = s / 2;

		const radius = s * 0.46;
		const start = -Math.PI / 2;
		const end = start + Math.PI * 2 * progress;

		// 底圆（灰）
		ctx.clearRect(0, 0, s, s);
		ctx.setFillStyle('rgba(255,255,255,0.08)');
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.closePath();
		ctx.fill();

		// pie：绿/蓝
		let fill = 'rgba(255,255,255,0.25)';
		if (status === 'work') fill = 'rgba(166,255,0,0.70)';
		if (status === 'rest') fill = 'rgba(120,190,255,0.70)';

		// 扇形
		ctx.setFillStyle(fill);
		ctx.beginPath();
		ctx.moveTo(cx, cy);
		ctx.arc(cx, cy, radius, start, end, false);
		ctx.closePath();
		ctx.fill();

		// 轻描边
		ctx.setStrokeStyle('rgba(255,255,255,0.06)');
		ctx.setLineWidth(Math.max(1, Math.floor(s * 0.01)));
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.stroke();

		// 时间文本最后绘制，确保始终在扇形上方
		const fontSize = Math.max(26, Math.floor(s * 0.34));
		const displayTime = typeof timeText === 'string' ? timeText : this.data.time;
		const textColor = isFinal5s ? '#ff3b30' : 'rgba(255, 255, 255, 0.95)';
		const glow = isFinal5s
			? 'rgba(255, 59, 48, 0.35)'
			: 'rgba(166, 255, 0, 0.18)';

		ctx.setFillStyle(textColor);
		ctx.setFontSize(fontSize);
		ctx.setTextAlign('center');
		ctx.setTextBaseline('middle');
		ctx.setShadow(0, 0, Math.max(6, Math.floor(s * 0.045)), glow);
		ctx.fillText(displayTime, cx, cy, s * 0.8);
		ctx.setShadow(0, 0, 0, 'rgba(0,0,0,0)');

		ctx.draw();
	},

	_start321(done) {
		this._suspendDraw = true;

		this._stop321();
		let n = 3;

		this.setData({
			countdownVisible: true,
			countdownNum: n,
			inCountdown: true,
			isFinal5s: false, // 倒计时不触发最后三秒红字
		});
		this._last.isFinal5s = false;

		this._countdownTimer = setInterval(() => {
			haptic('light');

			n -= 1;
			if (n <= 0) {
				this._stop321();
				this.setData({ countdownVisible: false });
				this._suspendDraw = false;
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

	pause() {
		haptic('light');
		this.session.pause();
		this.setData({ paused: true });
	},

	resume() {
		haptic('light');
		this.session.resume();
		this.setData({ paused: false });
	},

	stop() {
		haptic('medium');
		this.session.stop();
	},

	onUnload() {
		this._setKeepScreenOn(false);
		this._stop321();
		try {
			this.session?.pause();
		} catch (e) {}
	},

	_setKeepScreenOn(keepScreenOn) {
		wx.setKeepScreenOn({
			keepScreenOn,
			fail: () => {},
		});
	},
});
