import { getTune } from "../../../shared/tune/tune";
import type { BeatLevel, Voice } from "../model/params";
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
	private voices: { time: number; src: AudioScheduledSourceNode }[] = [];
	private noise: AudioBuffer | null = null;
	private last: TickEvent | null = null;
	private starting = false;
	private lastUiTick = 0;

	private pos: Position = { ...ZERO_POSITION };
	private nextTime = 0;
	private ended = false;

	private bpm = 120;
	private startBpm = 120;
	private beatsPerBar = 4;
	private subdivision = 4;
	private levels: BeatLevel[] = ["accent", "normal", "normal", "normal"];
	private voice: Voice = "click";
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
	setMeter(beatsPerBar: number, subdivision: number, levels: BeatLevel[]) {
		this.beatsPerBar = beatsPerBar;
		this.subdivision = subdivision;
		this.levels = levels;
	}
	setVoice(voice: Voice) {
		this.voice = voice;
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
	/**
	 * いま耳に届いている音の時刻。予約した音は出力の遅れ（スピーカー・Bluetooth など）のぶん遅れて聞こえるので、
	 * 絵はこの時刻に合わせる
	 */
	heard() {
		if (!this.ctx) return 0;
		const lag = this.ctx.outputLatency || this.ctx.baseLatency || 0;
		return this.ctx.currentTime - Math.min(0.3, Math.max(0, lag));
	}
	elapsed() {
		if (!this.playing || !this.ctx) return this.elapsedBase;
		return this.elapsedBase + Math.max(0, this.ctx.currentTime - this.playStartedAt);
	}

	// --- 再生制御 ---
	private ensureContext() {
		if (!this.ctx) {
			this.ctx = new AudioContext({ latencyHint: "interactive" });
			this.master = this.ctx.createGain();
			this.master.gain.value = this.volume;
			this.master.connect(this.ctx.destination);
		}
		return this.ctx;
	}

	/** 最初の操作のときに音の準備を済ませておく（再生を押してから鳴るまでを短くする） */
	prime() {
		const ctx = this.ensureContext();
		if (ctx.state !== "running") void ctx.resume().catch(() => {});
	}

	async start() {
		if (this.playing || this.starting) return;
		this.starting = true;
		try {
			const ctx = this.ensureContext();
			if (ctx.state !== "running") await ctx.resume();
		} finally {
			this.starting = false;
		}
		if (!this.ctx) return;
		if (this.isAtStart()) this.startBpm = this.bpm;
		this.ended = false;
		this.playing = true;
		this.nextTime = this.ctx.currentTime + 0.03;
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
		this.last = null;
		for (const v of this.voices) {
			if (v.time > now) {
				try {
					v.src.stop();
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
		const now = this.heard();
		const out: TickEvent[] = [];
		while (this.queue.length && this.queue[0].time <= now) {
			const ev = this.queue.shift()!;
			if (!ev.end) this.last = ev;
			out.push(ev);
		}
		return out;
	}

	/**
	 * いま鳴っている tick（なめらかな描画用）。
	 * drain を待たずに音の時計から直接読むので、tick の途中の位置まで求められる
	 */
	current(): TickEvent | null {
		if (!this.playing) return null;
		const now = this.heard();
		let cur = this.last;
		for (const e of this.queue) {
			if (e.time > now || e.end) break;
			cur = e;
		}
		return cur;
	}

	// --- 操作の手応え（止まっているときだけ鳴らす。再生中はクリックと紛れるので鳴らさない） ---

	/** 操作音。0 = 刻み、1 = 区切りのよい刻み、2 = 端に当たった */
	uiTick(strength: 0 | 1 | 2) {
		const ctx = this.ctx;
		if (!ctx || !this.master || this.playing || ctx.state !== "running") return;
		const now = ctx.currentTime;
		if (now - this.lastUiTick < 0.012) return;
		this.lastUiTick = now;
		const [freq, gain, len] = ([
			[3400, 0.16, 0.012],
			[2300, 0.3, 0.018],
			[520, 0.4, 0.05],
		] as const)[strength];
		const src = ctx.createBufferSource();
		src.buffer = this.noiseBuffer();
		const bq = ctx.createBiquadFilter();
		bq.type = "bandpass";
		bq.frequency.value = freq;
		bq.Q.value = strength === 2 ? 1.2 : 2.5;
		const env = ctx.createGain();
		env.gain.setValueAtTime(gain, now);
		env.gain.exponentialRampToValueAtTime(0.0001, now + len);
		src.connect(bq).connect(env).connect(this.master);
		src.start(now, Math.random() * 0.1);
		src.stop(now + len + 0.01);
	}

	/** いまの音色でひとつ鳴らして聞かせる（音色・音量・拍の強弱を変えたとき） */
	audition(kind: "accent" | "beat" | "sub") {
		const ctx = this.ctx;
		if (!ctx || this.playing || ctx.state !== "running") return;
		this.playSound(kind, ctx.currentTime + 0.005);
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
		const level = this.levels[Math.floor(this.pos.tick / this.subdivision)] ?? "normal";

		// 無音の拍は、拍頭も分割も鳴らさない
		if (level === "mute") {
			// no sound
		} else if (isRest) {
			if (isBeat) this.playSound("rest", this.nextTime);
		} else if (isBeat) {
			this.playSound(level === "accent" ? "accent" : "beat", this.nextTime);
		} else {
			this.playSound("sub", this.nextTime);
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

	private noiseBuffer() {
		const ctx = this.ctx!;
		if (!this.noise) {
			const len = Math.floor(ctx.sampleRate * 0.2);
			this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
			const data = this.noise.getChannelData(0);
			for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
		}
		return this.noise;
	}

	/**
	 * 1打を予約する。音の高さ・大きさ・長さは tune から（種類ごと）、音色で鳴らし方を変える。
	 * click = 発振器（tune.wave）/ beep = 正弦波で長め / wood = 帯域を絞ったノイズ＋低い芯 / hat = 高域のノイズ
	 */
	private playSound(kind: SoundKind, time: number) {
		const ctx = this.ctx!;
		const { freq, gain, decay } = sound(kind);
		const env = ctx.createGain();
		env.connect(this.master!);
		const envelope = (peak: number, len: number) => {
			env.gain.setValueAtTime(0.0001, time);
			env.gain.exponentialRampToValueAtTime(peak, time + 0.002);
			env.gain.exponentialRampToValueAtTime(0.0001, time + len);
		};
		const add = (src: AudioScheduledSourceNode, len: number) => {
			src.start(time);
			src.stop(time + len + 0.01);
			this.voices.push({ time, src });
		};
		const osc = (type: OscillatorType, f: number, len: number, to: AudioNode = env) => {
			const o = ctx.createOscillator();
			o.type = type;
			o.frequency.value = f;
			o.connect(to);
			add(o, len);
			return o;
		};
		const noise = (filter: BiquadFilterType, f: number, q: number, len: number) => {
			const n = ctx.createBufferSource();
			n.buffer = this.noiseBuffer();
			const bq = ctx.createBiquadFilter();
			bq.type = filter;
			bq.frequency.value = f;
			bq.Q.value = q;
			n.connect(bq).connect(env);
			add(n, len);
		};

		switch (this.voice) {
			case "beep": {
				const len = Math.max(0.06, decay * 2.2);
				envelope(gain * 0.8, len);
				osc("sine", freq * 0.6, len);
				break;
			}
			case "wood": {
				const len = Math.max(0.04, decay * 1.3);
				envelope(gain, len);
				noise("bandpass", freq * 0.75, 6, len);
				const core = osc("sine", freq * 0.4, len);
				core.frequency.setValueAtTime(freq * 0.45, time);
				core.frequency.exponentialRampToValueAtTime(freq * 0.35, time + len);
				break;
			}
			case "hat": {
				const len = Math.max(0.025, decay * 0.9);
				envelope(gain * 0.9, len);
				noise("highpass", kind === "accent" ? 5000 : kind === "rest" ? 3000 : 7000, 0.7, len);
				break;
			}
			default:
				envelope(gain, decay);
				osc(getTune().wave, freq, decay);
		}
		// 古いものを捨てる
		if (this.voices.length > 64) this.voices.splice(0, this.voices.length - 64);
	}
}
