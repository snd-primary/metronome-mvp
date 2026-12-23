import {
	BEAT_LEVELS,
	BEAT_UNITS,
	INDICATOR_VIEWS,
	VOICES,
	defaultLevels,
	resizeLevels,
	type BeatLevel,
	type Settings,
} from "../model/params";
import { BPM_MAX, BPM_MIN, DEFAULT_SETS, MAX_LOOP_BARS } from "../model/sets";

/** 設定の保存（localStorage）。読めない値は初期値に戻す */

const KEY = "metronome-mvp:settings:v1";

export type Saved = { settings: Settings; volume: number };

export const DEFAULT_SETTINGS: Settings = {
	bpm: 120,
	beatsPerBar: 4,
	beatUnit: 4,
	subdivision: 4,
	beatLevels: defaultLevels(4),
	voice: "click",
	indicatorView: "bar",
	sets: DEFAULT_SETS,
};

const int = (v: unknown, min: number, max: number, fallback: number) =>
	typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

const pick = <T>(v: unknown, list: readonly T[], fallback: T): T =>
	list.includes(v as T) ? (v as T) : fallback;

export const loadSaved = (defaultVolume: number, maxVolume: number): Saved => {
	const d = DEFAULT_SETTINGS;
	let raw: Record<string, unknown> = {};
	try {
		raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
	} catch {
		raw = {};
	}
	const s = (raw.settings ?? {}) as Record<string, unknown>;
	const sets = (s.sets ?? {}) as Record<string, unknown>;
	const beatsPerBar = int(s.beatsPerBar, 1, 12, d.beatsPerBar);
	const levels = Array.isArray(s.beatLevels)
		? s.beatLevels.map((l) => pick<BeatLevel>(l, BEAT_LEVELS, "normal"))
		: [];
	const playBars = int(sets.playBars, 1, MAX_LOOP_BARS, DEFAULT_SETS.playBars);
	const restBars = int(sets.restBars, 0, MAX_LOOP_BARS - playBars, DEFAULT_SETS.restBars);
	const loops = int(sets.loops, 0, 99, DEFAULT_SETS.loops);
	const bpmStep = int(sets.bpmStep, -50, 50, DEFAULT_SETS.bpmStep);
	return {
		volume: int(raw.volume, 0, maxVolume, defaultVolume),
		settings: {
			bpm: int(s.bpm, BPM_MIN, BPM_MAX, d.bpm),
			beatsPerBar,
			beatUnit: pick(s.beatUnit, BEAT_UNITS, 4),
			subdivision: int(s.subdivision, 1, 6, d.subdivision),
			beatLevels: resizeLevels(levels, beatsPerBar),
			voice: pick(s.voice, VOICES, d.voice),
			indicatorView: pick(s.indicatorView, INDICATOR_VIEWS, d.indicatorView),
			sets: {
				// オン・オフを保存していなかったころの値: 値を設定してあれば、オンだった
				enabled: typeof sets.enabled === "boolean" ? sets.enabled : restBars > 0 || loops > 0 || bpmStep !== 0,
				playBars,
				restBars,
				loops,
				bpmStep,
				repeat: typeof sets.repeat === "boolean" ? sets.repeat : DEFAULT_SETS.repeat,
			},
		},
	};
};

export const save = (saved: Saved) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(saved));
	} catch {
		/* 容量オーバー・プライベートモードなどは諦める */
	}
};
