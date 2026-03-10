import { haptic } from '../../utils/haptics';

const CHECKPOINT_CONFIG_KEY = 'wod_timer_checkpoint_config_v1';

function pad2(n) {
	return String(n).padStart(2, '0');
}

function formatMMSS(minutes, seconds) {
	return `${pad2(minutes)}:${pad2(seconds)}`;
}

Page({
	data: {
		form: {
			closeTime: { minutes: 20, seconds: 0 },
		},
		closeText: '20:00',
		errors: {},
		pickerVisible: false,
		pickerValue: [20, 0],
		pickerPreviewText: '20:00',
		minutes: [],
		seconds: [],
	},

	onLoad() {
		const minutes = Array.from({ length: 100 }, (_, i) => ({
			value: i,
			label: pad2(i),
		}));
		const seconds = Array.from({ length: 60 }, (_, i) => ({
			value: i,
			label: pad2(i),
		}));
		this.setData({ minutes, seconds });
		this._syncCloseText();
	},

	_syncCloseText() {
		const { minutes, seconds } = this.data.form.closeTime;
		this.setData({ closeText: formatMMSS(minutes, seconds) });
	},

	openPicker() {
		haptic();
		const cur = this.data.form.closeTime;
		const pickerValue = [cur.minutes, cur.seconds];
		this._pickerDraftValue = pickerValue;
		this.setData({
			pickerVisible: true,
			pickerValue,
			pickerPreviewText: formatMMSS(cur.minutes, cur.seconds),
		});
	},

	closePicker() {
		haptic();
		this._pickerDraftValue = null;
		this.setData({ pickerVisible: false });
	},

	onPickerChange(e) {
		const value = e.detail.value;
		this._pickerDraftValue = value;
		const [m, s] = value;
		this.setData({
			pickerPreviewText: formatMMSS(m, s),
			errors: m === 0 && s === 0 ? { closeTime: 'Cap time must be greater than 0' } : {},
		});
	},

	confirmPicker() {
		haptic();
		const [m, s] = this._pickerDraftValue || this.data.pickerValue;
		this._pickerDraftValue = null;
		this.setData({
			'form.closeTime': { minutes: m, seconds: s },
			pickerValue: [m, s],
			pickerVisible: false,
			errors: m === 0 && s === 0 ? { closeTime: 'Cap time must be greater than 0' } : {},
		});
		this._syncCloseText();
	},

	startCheckpointTimer() {
		haptic();
		const { minutes, seconds } = this.data.form.closeTime;
		const closeDuration = (minutes * 60 + seconds) * 1000;
		if (closeDuration <= 0) {
			this.setData({ errors: { closeTime: 'Cap time must be greater than 0' } });
			wx.showToast({ title: 'Please set cap time', icon: 'none' });
			return;
		}
		wx.setStorageSync(CHECKPOINT_CONFIG_KEY, { closeDuration });
		wx.redirectTo({ url: '/pages/checkpointTimer/index' });
	},
});
