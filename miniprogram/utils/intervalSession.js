import Timer from './timer';

class IntervalSession {
	constructor(config) {
		this.config = {
			rounds: config.rounds,
			workDuration: config.workDuration, // ms
			restDuration: config.restDuration, // ms
			skipLastRest: !!config.skipLastRest,
		};

		this.status = 'idle'; // idle | work | rest | finished
		this.currentRound = 1;

		this.phaseStartTimestamp = null;
		this.phaseElapsed = 0;
		this._phaseAccumulated = false;

		this.sessionStartAt = null;
		this.totalElapsed = 0;

		this._lastCountdownSecond = null;
		this._stats = {
			actualRounds: 0,
			workTotalDuration: 0,
			restTotalDuration: 0,
		};

		// 相位更新更高频，进度扇形会更丝滑
		this.timer = new Timer({ interval: 60 });

		this._onTick = () => {};
		this._onPhaseChange = () => {};
		this._onCountdown = () => {};
		this._onFinish = () => {};

		this.timer.onTick(() => this._updatePhase());

		this.sessionTimer = new Timer(); // ✅ 统计整个 session 的“真实进行时间”
	}

	start() {
		if (this.status !== 'idle') return;

		this.totalElapsed = 0;
		this._stats = {
			actualRounds: 0,
			workTotalDuration: 0,
			restTotalDuration: 0,
		};
		this.sessionTimer.reset();
		this.sessionTimer.start(); // ✅ 开始统计总时长（只统计进行中）

		this.status = 'work';
		this.currentRound = 1;
		this.phaseElapsed = 0;
		this._phaseAccumulated = false;
		this._startPhase();
	}

	pause() {
		if (this.status === 'idle' || this.status === 'finished') return;

		// 固化本阶段 elapsed
		if (this.phaseStartTimestamp) {
			this.phaseElapsed = Date.now() - this.phaseStartTimestamp;
		}

		this.timer.pause();
		this.sessionTimer.pause(); // ✅ 总计时也暂停
	}

	resume() {
		if (this.status === 'idle' || this.status === 'finished') return;

		const now = Date.now();
		this.phaseStartTimestamp = now - this.phaseElapsed;

		this.timer.start();
		this.sessionTimer.start(); // ✅ Timer.start 会从 elapsed 继续
	}

	stop() {
		if (this.status === 'finished') return;

		this._accumulateCurrentPhase({ clampToDuration: false });
		this.totalElapsed = this.sessionTimer.getElapsed(); // ✅ 真实总时长
		this.timer.stop();
		this.sessionTimer.stop();

		this.status = 'finished';
		this._onFinish(this._buildResult());
	}

	reset() {
		this.timer.reset();
		this.sessionTimer.reset(); // ✅
		this.status = 'idle';
		this.currentRound = 1;
		this.phaseStartTimestamp = null;
		this.phaseElapsed = 0;
		this._phaseAccumulated = false;
		this.sessionStartAt = null;
		this.totalElapsed = 0;
		this._lastCountdownSecond = null;
		this._stats = {
			actualRounds: 0,
			workTotalDuration: 0,
			restTotalDuration: 0,
		};
	}

	onTick(fn) {
		this._onTick = fn;
	}
	onPhaseChange(fn) {
		this._onPhaseChange = fn;
	}
	onCountdown(fn) {
		this._onCountdown = fn;
	}
	onFinish(fn) {
		this._onFinish = fn;
	}

	_startPhase() {
		const now = Date.now();
		this.phaseStartTimestamp = now - this.phaseElapsed;
		this._lastCountdownSecond = null;
		this._phaseAccumulated = false;

		this.timer.start();

		this._onPhaseChange({
			status: this.status,
			round: this.currentRound,
		});

		// ✅ 立即推一帧 tick
		const duration = this._currentPhaseDuration();
		const remaining = Math.max(duration - this.phaseElapsed, 0);
		this._onTick({
			status: this.status,
			round: this.currentRound,
			remaining,
			duration,
		});
	}

	_updatePhase() {
		const now = Date.now();
		this.phaseElapsed = now - this.phaseStartTimestamp;

		const duration = this._currentPhaseDuration();
		const remaining = Math.max(duration - this.phaseElapsed, 0);

		// 最后 3 秒提醒：3/2/1 各触发一次
		const remainingSeconds = Math.ceil(remaining / 1000);
		if (
			remainingSeconds <= 3 &&
			remainingSeconds > 0 &&
			remainingSeconds !== this._lastCountdownSecond
		) {
			this._lastCountdownSecond = remainingSeconds;
			this._onCountdown(remainingSeconds);
		}

		this._onTick({
			status: this.status,
			round: this.currentRound,
			remaining,
			duration,
		});

		if (this.phaseElapsed >= duration) {
			this._nextPhase();
		}
	}

	_jumpToWork(round) {
		if (this.status === 'idle' || this.status === 'finished') return;

		const r = Math.max(1, Math.min(this.config.rounds, Number(round) || 1));
		this.status = 'work';
		this.currentRound = r;

		this.phaseElapsed = 0;
		this._startPhase();
	}

	jumpToNextWork() {
		if (this.status === 'idle' || this.status === 'finished') return;

		if (this.currentRound >= this.config.rounds) {
			this._finish({ accumulateCurrent: true });
			return;
		}
		this._jumpToWork(this.currentRound + 1);
	}

	jumpToPrevWork() {
		if (this.status === 'idle' || this.status === 'finished') return;

		if (this.status === 'rest') {
			this._jumpToWork(this.currentRound);
			return;
		}

		if (this.currentRound <= 1) {
			this._jumpToWork(1);
			return;
		}
		this._jumpToWork(this.currentRound - 1);
	}

	_nextPhase() {
		if (this.status === 'work') {
			this._accumulateCurrentPhase({ clampToDuration: true });
			this.phaseElapsed = 0;

			const isLastRound = this.currentRound === this.config.rounds;
			const noRest = (Number(this.config.restDuration) || 0) <= 0;

			// 最后一组且无需休息：直接结束
			if (isLastRound && (this.config.skipLastRest || noRest)) {
				this._finish({ accumulateCurrent: false });
				return;
			}

			// 休息为 0：直接进入下一组 work，不显示 rest
			if (noRest) {
				this.currentRound += 1;
				this.status = 'work';
				this._startPhase();
				return;
			}

			this.status = 'rest';
			this._startPhase();
			return;
		}

		if (this.status === 'rest') {
			this._accumulateCurrentPhase({ clampToDuration: true });
			this.phaseElapsed = 0;

			this.currentRound += 1;
			this.status = 'work';
			this._startPhase();
		}
	}

	_accumulateCurrentPhase({ clampToDuration }) {
		if (this.status !== 'work' && this.status !== 'rest') return;
		if (!this.phaseStartTimestamp) return;
		if (this._phaseAccumulated) return;

		const now = Date.now();
		const rawElapsed = this.timer.running
			? Math.max(now - this.phaseStartTimestamp, 0)
			: Math.max(this.phaseElapsed, 0);
		const duration = this._currentPhaseDuration();
		const elapsed = clampToDuration
			? Math.min(rawElapsed, duration)
			: rawElapsed;

		if (this.status === 'work') {
			this._stats.workTotalDuration += elapsed;
			this._stats.actualRounds = Math.max(
				this._stats.actualRounds,
				this.currentRound
			);
		} else if (this.status === 'rest') {
			this._stats.restTotalDuration += elapsed;
		}
		this._phaseAccumulated = true;
	}

	_currentPhaseDuration() {
		return this.status === 'work'
			? this.config.workDuration
			: this.config.restDuration;
	}

	_finish({ accumulateCurrent = false } = {}) {
		if (accumulateCurrent) {
			this._accumulateCurrentPhase({ clampToDuration: false });
		}
		this.totalElapsed = this.sessionTimer.getElapsed(); // ✅ 真实总时长
		this.timer.stop();
		this.sessionTimer.stop();

		this.status = 'finished';
		this._onFinish(this._buildResult());
	}

	_buildResult() {
		return {
			type: 'Interval',
			rounds: this.config.rounds,
			workDuration: this.config.workDuration,
			restDuration: this.config.restDuration,
			actualRounds: this._stats.actualRounds,
			workTotalDuration: this._stats.workTotalDuration,
			restTotalDuration: this._stats.restTotalDuration,
			skipLastRest: this.config.skipLastRest,
			totalDuration: this.totalElapsed,
			finishedAt: Date.now(),
		};
	}
}

export default IntervalSession;
