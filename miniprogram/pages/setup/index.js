import { haptic } from '../../utils/haptics';

const ACTIVE_CONFIG_KEY = 'wod_timer_active_config_v1';

function pad2(n) {
	return String(n).padStart(2, '0');
}

function formatMMSS(minutes, seconds) {
	return `${pad2(minutes)}:${pad2(seconds)}`;
}

function normalize(form) {
	return {
		rounds: Number(form.rounds),
		workDuration: (form.work.minutes * 60 + form.work.seconds) * 1000,
		restDuration: (form.rest.minutes * 60 + form.rest.seconds) * 1000,
		skipLastRest: !!form.skipLastRest,
	};
}

function validateConfig(config) {
	const errors = {};
	if (!Number.isFinite(config.rounds) || config.rounds < 1)
		errors.rounds = '组数至少 1';
	if (!Number.isFinite(config.workDuration) || config.workDuration <= 0)
		errors.work = 'Work time must be greater than 0';
	if (!Number.isFinite(config.restDuration) || config.restDuration < 0)
		errors.rest = '休息时间不能为负';
	return errors;
}

function formatTotal(ms) {
	const sec = Math.floor(ms / 1000);
	const m = Math.floor(sec / 60);
	const s = sec % 60;
	return `${m}:${pad2(s)}`;
}

Page({
	data: {
		form: {
			rounds: 6,
			work: { minutes: 0, seconds: 40 },
			rest: { minutes: 0, seconds: 20 },
			skipLastRest: true,
		},
		workText: '00:40',
		restText: '00:20',
		totalText: '0:00',
		errors: {},

		pickerVisible: false,
		pickerField: 'work',
		pickerValue: [0, 0],
		pickerPreviewText: '00:00',
		minutes: [],
		seconds: [],
	},

	onLoad() {
		const minutes = Array.from({ length: 60 }, (_, i) => ({
			value: i,
			label: pad2(i),
		}));
		const seconds = Array.from({ length: 60 }, (_, i) => ({
			value: i,
			label: pad2(i),
		}));

		this.setData({ minutes, seconds });
		this._syncAll();
	},

	_syncAll() {
		const { form } = this.data;
		const workText = formatMMSS(form.work.minutes, form.work.seconds);
		const restText = formatMMSS(form.rest.minutes, form.rest.seconds);

		const cfg = normalize(form);
		const restRounds = cfg.skipLastRest
			? Math.max(cfg.rounds - 1, 0)
			: cfg.rounds;
		const totalMs =
			cfg.rounds * cfg.workDuration + restRounds * cfg.restDuration;

		this.setData({
			workText,
			restText,
			totalText: formatTotal(totalMs),
		});
	},

	incRounds() {
		haptic();
		this.setData({ 'form.rounds': this.data.form.rounds + 1 });
		this._syncAll();
	},

	decRounds() {
		haptic();
		this.setData({ 'form.rounds': Math.max(1, this.data.form.rounds - 1) });
		this._syncAll();
	},

	toggleSkipRest(e) {
		haptic();
		const values = Array.isArray(e.detail.value) ? e.detail.value : [];
		const checked = values.includes('skip');

		this.setData({ 'form.skipLastRest': checked });
		this._syncAll();
	},

	// 点击 WORK/REST 卡片会走这里
	openPicker(e) {
		haptic();
		const field = e.currentTarget.dataset.field; // work/rest
		const cur = this.data.form[field];
		const pickerValue = [cur.minutes, cur.seconds];
		this._pickerDraftValue = pickerValue;
		this._lastPickerChangeValue = pickerValue;
		this._lastPickerHapticAt = 0;
		this.setData({
			pickerVisible: true,
			pickerField: field,
			pickerValue, // 索引 = 值本身
			pickerPreviewText: formatMMSS(cur.minutes, cur.seconds),
		});
	},

	closePicker() {
		haptic();
		this._pickerDraftValue = null;
		this._lastPickerChangeValue = null;
		this._lastPickerHapticAt = 0;
		const { minutes, seconds } = this.data.form.work;
		this._syncWorkTimeError(minutes, seconds);
		this.setData({ pickerVisible: false });
	},

	onPickerChange(e) {
		// 滑动中实时更新顶部值
		const value = e.detail.value;
		this._pickerDraftValue = value;
		const [m, s] = value;
		this.setData({ pickerPreviewText: formatMMSS(m, s) });

		if (this.data.pickerField === 'work') {
			this._syncWorkTimeError(m, s);
		}

		// 仅当值变化时给轻反馈；节流避免过密振动
		const last = this._lastPickerChangeValue || [];
		const changed = last[0] !== m || last[1] !== s;
		if (changed) {
			const now = Date.now();
			if (!this._lastPickerHapticAt || now - this._lastPickerHapticAt >= 80) {
				haptic('light');
				this._lastPickerHapticAt = now;
			}
			this._lastPickerChangeValue = [m, s];
		}
	},

	confirmPicker() {
		haptic();
		const [m, s] = this._pickerDraftValue || this.data.pickerValue;
		const field = this.data.pickerField;
		this._pickerDraftValue = null;
		this._lastPickerChangeValue = null;
		this._lastPickerHapticAt = 0;
		this.setData({
			[`form.${field}`]: { minutes: m, seconds: s },
			pickerValue: [m, s],
			pickerVisible: false,
		});
		if (field === 'work') {
			this._syncWorkTimeError(m, s);
		}
		this._syncAll();
	},

	_syncWorkTimeError(minutes, seconds) {
		const invalid = Number(minutes) === 0 && Number(seconds) === 0;
		const nextErrors = { ...(this.data.errors || {}) };
		if (invalid) {
			nextErrors.work = 'Work time must be greater than 0';
		} else if (nextErrors.work) {
			delete nextErrors.work;
		}
		this.setData({ errors: nextErrors });
	},

	startWorkout() {
		haptic();

		const config = normalize(this.data.form);
		const errors = validateConfig(config);
		if (Object.keys(errors).length) {
			this.setData({ errors });
			wx.showToast({ title: '请先修正配置', icon: 'none' });
			return;
		}
		wx.setStorageSync(ACTIVE_CONFIG_KEY, config);
		wx.redirectTo({ url: '/pages/timer/index' });
	},
});
