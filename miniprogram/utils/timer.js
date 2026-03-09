class Timer {
	constructor({ interval = 200 } = {}) {
		this.interval = interval;
		this.running = false;
		this.startTimestamp = null;
		this.elapsed = 0;
		this._timer = null;
		this._onTick = () => {};
		this._onStop = () => {};
	}

	start() {
		if (this.running) return;
		const now = Date.now();
		this.startTimestamp = now - this.elapsed;
		this.running = true;
		this._startTick();
	}

	pause() {
		if (!this.running) return;
		this._updateElapsed();
		this.running = false;
		clearInterval(this._timer);
		this._timer = null;
	}

	stop() {
		if (!this.running) return;
		this._updateElapsed();
		this.running = false;
		clearInterval(this._timer);
		this._timer = null;
		this._onStop(this.elapsed);
	}

	reset() {
		this.running = false;
		this.startTimestamp = null;
		this.elapsed = 0;
		clearInterval(this._timer);
		this._timer = null;
		this._onTick(this.elapsed);
	}

	getElapsed() {
		if (this.running && this.startTimestamp)
			return Date.now() - this.startTimestamp;
		return this.elapsed;
	}

	onTick(fn) {
		this._onTick = fn;
	}
	onStop(fn) {
		this._onStop = fn;
	}

	_startTick() {
		if (this._timer) return;
		this._timer = setInterval(() => {
			this._updateElapsed();
			this._onTick(this.elapsed);
		}, this.interval);
	}

	_updateElapsed() {
		if (!this.startTimestamp) return;
		this.elapsed = Date.now() - this.startTimestamp;
	}
}

export default Timer;
