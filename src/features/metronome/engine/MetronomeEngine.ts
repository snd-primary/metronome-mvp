import { getTune } from "../../../shared/tune/tune";
import {
	clampBpm,
	isBareSets,
	loopLength,
	type SetsConfig,
	DEFAULT_SETS,
} from "../model/sets";

/** 再生位置。tick = 小節内のセグメント番号（拍 × 分割） */
export type Position = {
	bar: number; // 通算の小節（0始まり）
	tick: number;
	loop: number; // 何周目か（0始まり）
	barInLoop: number; // ループ内の小節（0始まり）
};

export type TickEvent = {
	time: number; // AudioContext の時刻
	pos: Position;
	bpm: number; // このtickを鳴らしたBPM
	isRest: boolean;
	/** このtickでBPMステップが適用された（UIの表示を更新する） */
	bpmChanged?: number;
	/** セッション終了の印（音は鳴らさない） */
	end?: boolean;
};

export const ZERO_POSITION: Position = { bar: 0, tick: 0, loop: 0, barInLoop: 0 };

const LOOKAHEAD_SEC = 0.12;
const TIMER_MS = 25;

type Sound = { freq: number; gain: number; decay: number };
type SoundKind = "accent" | "beat" | "sub" | "rest";

// 音の値は shared/tune（playgroundで調整できる）から毎回読む
const sound = (kind: SoundKind): Sound => {
	const t = getTune();
	return { freq: t[`${kind}Freq`], gain: t[`${kind}Gain`], decay: t[`${kind}Decay`] };
};

/**
 * Web Audio の先読みスケジューラ。
 * 音は AudioContext の時刻で正確に予約し、UI は drain() で「鳴り終わった tick」を受け取って描画する。
 */
export class MetronomeEngine {
	private ctx: AudioContext | null = null;
	private master: GainNode | null = null;
	private timer: number | null = null;
	private queue: TickEvent[] = [];
	private voices: { time: number; osc: OscillatorNode }[] = [];

	private pos: Position = { ...ZERO_POSITION };
	private nextTime = 0;
	private ended = false;

	private bpm = 120;
	private startBpm = 120;
	private beatsPerBar = 4;
	private subdivision = 4;
	private sets: SetsConfig = DEFAULT_SETS;
	private volume = 0.6;

	private elapsedBase = 0;
	private playStartedAt = 0;
	playing = false;

	// --- 設定 ---
	setBpm(bpm: number) {
		this.bpm = clampBpm(bpm);
		if (!this.playing && this.isAtStart()) this.startBpm = this.bpm;
	}
	setMeter(beatsPerBar: number, subdivision: number) {
		this.beatsPerBar = beatsPerBar;
		this.subdivision = subdivision;
	}
	setSets(sets: SetsConfig) {
		this.sets = sets;
	}
	setVolume(v: number) {
		this.volume = v;
		if (this.master && this.ctx) {
			this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
		}
	}
	getStartBpm() {
		return this.startBpm;
	}

	isAtStart() {
		const p = this.pos;
		return p.bar === 0 && p.tick === 0 && p.loop === 0 && p.barInLoop === 0;
	}

	// --- 時間 ---
	now() {
		return this.ctx?.currentTime ?? 0;
	}
	elapsed() {
		if (!this.playing || !this.ctx) return this.elapsedBase;
		return this.elapsedBase + Math.max(0, this.ctx.currentTime - this.playStartedAt);
	}

	// --- 再生制御 ---
	async start() {
		if (this.playing) return;
		if (!this.ctx) {
			this.ctx = new AudioContext();
			this.master = this.ctx.createGain();
			this.master.gain.value = this.volume;
			this.master.connect(this.ctx.destination);
		}
		if (this.ctx.state !== "running") await this.ctx.resume();
		if (this.isAtStart()) this.startBpm = this.bpm;
		this.ended = false;
		this.playing = true;
		this.nextTime = this.ctx.currentTime + 0.05;
		this.playStartedAt = this.nextTime;
		this.schedule();
		this.timer = window.setInterval(() => this.schedule(), TIMER_MS);
	}

	/** 一時停止。まだ鳴っていない tick の位置まで戻して、次は止めた位置から再開する */
	stop() {
		if (!this.playing) return;
		const now = this.now();
		this.elapsedBase = this.elapsed();
		this.playing = false;
		if (this.timer !== null) window.clearInterval(this.timer);
		this.timer = null;

		const firstUnplayed = this.queue.find((e) => e.time > now);
		if (firstUnplayed?.end) {
			// 終了の直前で止めた: 頭に戻しておく
			this.pos = { ...ZERO_POSITION };
			this.elapsedBase = 0;
			this.bpm = this.startBpm;
			this.pendingBpmChange = null;
		} else if (firstUnplayed) {
			this.pos = { ...firstUnplayed.pos };
			this.bpm = firstUnplayed.bpm;
			this.pendingBpmChange = firstUnplayed.bpmChanged ?? null;
		}
		this.ended = false;
		this.queue = [];
		for (const v of this.voices) {
			if (v.time > now) {
				try {
					v.osc.stop();
				} catch {
					/* already stopped */
				}
			}
		}
		this.voices = [];
	}

	/** 頭に戻す（時間と小節数を0に）。BPMは開始時の値に戻す */
	reset(): number {
		const wasPlaying = this.playing;
		if (wasPlaying) this.stop();
		this.pos = { ...ZERO_POSITION };
		this.elapsedBase = 0;
		this.bpm = this.startBpm;
		this.ended = false;
		if (wasPlaying) void this.start();
		return this.bpm;
	}

	/** 鳴り終わったイベントを取り出す（UI用） */
	drain(): TickEvent[] {
		const now = this.now();
		const out: TickEvent[] = [];
		while (this.queue.length && this.queue[0].time <= now) {
			out.push(this.queue.shift()!);
		}
		return out;
	}

	// --- スケジューラ ---
	private schedule() {
		if (!this.ctx) return;
		while (!this.ended && this.nextTime < this.ctx.currentTime + LOOKAHEAD_SEC) {
			this.scheduleTick();
		}
	}

	private ticksPerBar() {
		return this.beatsPerBar * this.subdivision;
	}

	private scheduleTick() {
		const s = this.sets;
		const bare = isBareSets(s);
		const isRest = !bare && this.pos.barInLoop >= s.playBars;
		const isBeat = this.pos.tick % this.subdivision === 0;

		if (isRest) {
			if (isBeat) this.playSound(sound("rest"), this.nextTime);
		} else if (this.pos.tick === 0) {
			this.playSound(sound("accent"), this.nextTime);
		} else if (isBeat) {
			this.playSound(sound("beat"), this.nextTime);
		} else {
			this.playSound(sound("sub"), this.nextTime);
		}

		const ev: TickEvent = {
			time: this.nextTime,
			pos: { ...this.pos },
			bpm: this.bpm,
			isRest,
		};
		if (this.pendingBpmChange !== null) {
			ev.bpmChanged = this.pendingBpmChange;
			this.pendingBpmChange = null;
		}
		this.queue.push(ev);

		this.nextTime += 60 / this.bpm / this.subdivision;
		this.advance(bare);
	}

	private pendingBpmChange: number | null = null;

	private changeBpm(bpm: number) {
		const next = clampBpm(bpm);
		if (next === this.bpm) return;
		this.bpm = next;
		this.pendingBpmChange = next;
	}

	private advance(bare: boolean) {
		const p = this.pos;
		p.tick++;
		if (p.tick < this.ticksPerBar()) return;

		// 小節の頭
		p.tick = 0;
		p.bar++;
		if (bare) {
			p.loop = 0;
			p.barInLoop = 0;
			return;
		}

		const s = this.sets;
		const len = loopLength(s);
		p.barInLoop++;
		const finite = s.loops > 0;
		const isLastLoop = finite && p.loop >= s.loops - 1;

		// Restの頭（BPMステップはここで切り替える）
		if (p.barInLoop === s.playBars && s.restBars > 0) {
			if (isLastLoop && !s.repeat) {
				// 最後のループのあとのRestは省いて終了
				this.finish();
				return;
			}
			if (!isLastLoop) this.changeBpm(this.bpm + s.bpmStep);
		}

		// ループの頭
		if (p.barInLoop >= len) {
			p.barInLoop = 0;
			p.loop++;
			if (finite && p.loop >= s.loops) {
				if (s.repeat) {
					p.loop = 0;
					this.changeBpm(this.startBpm);
				} else {
					this.finish();
				}
				return;
			}
			// Rest=0 のときは次のループの頭で切り替える
			if (s.restBars === 0) this.changeBpm(this.bpm + s.bpmStep);
		}
	}

	private finish() {
		this.ended = true;
		this.queue.push({
			time: this.nextTime,
			pos: { ...this.pos },
			bpm: this.bpm,
			isRest: false,
			end: true,
		});
	}

	private playSound(sound: Sound, time: number) {
		const ctx = this.ctx!;
		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.type = getTune().wave;
		osc.frequency.value = sound.freq;
		env.gain.setValueAtTime(0.0001, time);
		env.gain.exponentialRampToValueAtTime(sound.gain, time + 0.002);
		env.gain.exponentialRampToValueAtTime(0.0001, time + sound.decay);
		osc.connect(env).connect(this.master!);
		osc.start(time);
		osc.stop(time + sound.decay + 0.01);
		this.voices.push({ time, osc });
		// 古いものを捨てる
		if (this.voices.length > 64) this.voices.splice(0, this.voices.length - 64);
	}
}
