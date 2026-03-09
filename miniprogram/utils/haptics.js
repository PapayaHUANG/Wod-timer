// utils/haptics.js
export function haptic(type = 'light') {
	// type: 'light' | 'medium' | 'heavy'（部分机型可能忽略）
	try {
		wx.vibrateShort({ type });
	} catch (e) {
		// 兼容旧基础库/部分机型
		try {
			wx.vibrateShort();
		} catch (_) {}
	}
}
