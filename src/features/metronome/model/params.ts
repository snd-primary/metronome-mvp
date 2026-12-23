import {
	BPM_MAX,
	BPM_MIN,
	MAX_LOOP_BARS,
	SETS_NAME,
	type SetsConfig,
} from "./sets";

/** 拍ごとの鳴らし方: 強（小節頭の音）/ 普通 / 無音 */
export type BeatLevel = "accent" | "normal" | "mute";
export const BEAT_LEVELS: BeatLevel[] = ["accent", "normal", "mute"];

/** 拍子の分母。BPM はこの音符を1拍として数える */
export const BEAT_UNITS = [2, 4, 8, 16] as const;

/** クリックの音色 */
export const VOICES = ["click", "beep", "wood", "hat"] as const;
export type Voice = (typeof VOICES)[number];
const VOICE_SEG: Record<Voice, string> = { click: "cLc", beep: "bEP", wood: "uud", hat: "hAt" };

/** 拍インジケーターの見せ方: bar（横に並ぶ枠）/ donut（1拍 = 1つの輪） */
export const INDICATOR_VIEWS = ["bar", "donut"] as const;
export type IndicatorView = (typeof INDICATOR_VIEWS)[number];
const VIEW_SEG: Record<IndicatorView, string> = { bar: "bAr", donut: "dnt" };

export type Settings = {
	bpm: number;
	beatsPerBar: number; // 拍子の分子
	beatUnit: number; // 拍子の分母（BEAT_UNITS）
	subdivision: number; // 1拍の分割数
	/** 拍ごとの強弱。長さは beatsPerBar */
	beatLevels: BeatLevel[];
	voice: Voice;
	indicatorView: IndicatorView;
	sets: SetsConfig;
};

/** 拍の数に合わせて強弱の並びを伸び縮みさせる（足した拍は「普通」） */
export const resizeLevels = (levels: BeatLevel[], n: number): BeatLevel[] =>
	Array.from({ length: n }, (_, i) => levels[i] ?? (i === 0 ? "accent" : "normal"));

export const defaultLevels = (n: number): BeatLevel[] => resizeLevels([], n);

/** 拍のタップで 普通 → 強 → 無音 → 普通 と送る */
export const nextLevel = (l: BeatLevel): BeatLevel =>
	l === "normal" ? "accent" : l === "accent" ? "mute" : "normal";

export type ParamId =
	| "bpm"
	| "beatsPerBar"
	| "beatUnit"
	| "subdivision"
	| "voice"
	| "indicatorView"
	| "practice"
	| "playBars"
	| "restBars"
	| "loops"
	| "bpmStep"
	| "repeat";

export type ParamDef = {
	id: ParamId;
	label: string; // 行のラベル
	unit: string; // 行の単位・ダイアル上のラベル
	/**
	 * ダイアルの1カウントあたりの回転量（度）。
	 * 値の幅が狭い項目は大きい目盛り（30°）を1カウントにして合わせやすくする。
	 * 小さい目盛り = 3°、中くらい = 9°
	 */
	detentDeg: number;
	get: (s: Settings) => number;
	/** delta カウントぶん動かした新しい Settings を返す（範囲外は丸める） */
	step: (s: Settings, delta: number) => Settings;
	/** 行に出す値 */
	format: (v: number) => string;
	/** 7セグに出す値（3桁） */
	seg: (v: number) => string;
};

const clamp = (v: number, min: number, max: number) =>
	Math.min(max, Math.max(min, v));

const pad3 = (v: number | string) => String(v).padStart(3, " ");

const withSets = (s: Settings, patch: Partial<SetsConfig>): Settings => ({
	...s,
	sets: { ...s.sets, ...patch },
});

export const PARAMS: Record<ParamId, ParamDef> = {
	bpm: {
		id: "bpm",
		label: "bpm",
		unit: "bpm",
		detentDeg: 3,
		get: (s) => s.bpm,
		step: (s, d) => ({ ...s, bpm: clamp(s.bpm + d, BPM_MIN, BPM_MAX) }),
		format: (v) => String(v),
		seg: pad3,
	},
	beatsPerBar: {
		id: "beatsPerBar",
		label: "beats",
		unit: "beats",
		detentDeg: 30,
		get: (s) => s.beatsPerBar,
		step: (s, d) => {
			const beatsPerBar = clamp(s.beatsPerBar + d, 1, 12);
			return { ...s, beatsPerBar, beatLevels: resizeLevels(s.beatLevels, beatsPerBar) };
		},
		format: (v) => String(v),
		seg: pad3,
	},
	beatUnit: {
		id: "beatUnit",
		label: "unit",
		unit: "note",
		detentDeg: 30,
		get: (s) => s.beatUnit,
		step: (s, d) => {
			const i = Math.max(0, BEAT_UNITS.indexOf(s.beatUnit as (typeof BEAT_UNITS)[number]));
			return { ...s, beatUnit: BEAT_UNITS[clamp(i + d, 0, BEAT_UNITS.length - 1)] };
		},
		format: (v) => `1/${v}`,
		seg: pad3,
	},
	subdivision: {
		id: "subdivision",
		label: "subdivision",
		unit: "/ beat",
		detentDeg: 30,
		get: (s) => s.subdivision,
		step: (s, d) => ({ ...s, subdivision: clamp(s.subdivision + d, 1, 6) }),
		format: (v) => String(v),
		seg: pad3,
	},
	voice: {
		id: "voice",
		label: "sound",
		unit: "sound",
		detentDeg: 30,
		get: (s) => VOICES.indexOf(s.voice),
		step: (s, d) => ({
			...s,
			voice: VOICES[clamp(VOICES.indexOf(s.voice) + d, 0, VOICES.length - 1)],
		}),
		format: (v) => VOICES[v] ?? "",
		seg: (v) => VOICE_SEG[VOICES[v]] ?? "   ",
	},
	indicatorView: {
		id: "indicatorView",
		label: "view",
		unit: "view",
		detentDeg: 30,
		get: (s) => INDICATOR_VIEWS.indexOf(s.indicatorView),
		step: (s, d) => ({
			...s,
			indicatorView:
				INDICATOR_VIEWS[clamp(INDICATOR_VIEWS.indexOf(s.indicatorView) + d, 0, INDICATOR_VIEWS.length - 1)],
		}),
		format: (v) => INDICATOR_VIEWS[v] ?? "",
		seg: (v) => VIEW_SEG[INDICATOR_VIEWS[v]] ?? "   ",
	},
	practice: {
		id: "practice",
		label: SETS_NAME,
		unit: SETS_NAME,
		detentDeg: 30,
		get: (s) => (s.sets.enabled ? 1 : 0),
		step: (s, d) => (d === 0 ? s : withSets(s, { enabled: d > 0 })),
		format: (v) => (v ? "on" : "off"),
		seg: (v) => (v ? " on" : "oFF"),
	},
	playBars: {
		id: "playBars",
		label: "play",
		unit: "bars",
		detentDeg: 30,
		get: (s) => s.sets.playBars,
		step: (s, d) =>
			withSets(s, {
				playBars: clamp(
					s.sets.playBars + d,
					1,
					MAX_LOOP_BARS - s.sets.restBars,
				),
			}),
		format: (v) => String(v),
		seg: pad3,
	},
	restBars: {
		id: "restBars",
		label: "rest",
		unit: "bars",
		detentDeg: 30,
		get: (s) => s.sets.restBars,
		step: (s, d) =>
			withSets(s, {
				restBars: clamp(
					s.sets.restBars + d,
					0,
					MAX_LOOP_BARS - s.sets.playBars,
				),
			}),
		format: (v) => String(v),
		seg: pad3,
	},
	loops: {
		id: "loops",
		label: "loops",
		unit: "times",
		detentDeg: 30,
		get: (s) => s.sets.loops,
		// 0 = 無限
		step: (s, d) => withSets(s, { loops: clamp(s.sets.loops + d, 0, 99) }),
		format: (v) => (v === 0 ? "∞" : String(v)),
		seg: (v) => (v === 0 ? "InF" : pad3(v)),
	},
	bpmStep: {
		id: "bpmStep",
		label: "bpm step",
		unit: "/ loop",
		detentDeg: 9,
		get: (s) => s.sets.bpmStep,
		step: (s, d) =>
			withSets(s, { bpmStep: clamp(s.sets.bpmStep + d, -50, 50) }),
		format: (v) => (v > 0 ? `+${v}` : String(v)),
		seg: pad3,
	},
	repeat: {
		id: "repeat",
		label: "repeat",
		unit: "repeat",
		detentDeg: 30,
		get: (s) => (s.sets.repeat ? 1 : 0),
		step: (s, d) =>
			d === 0 ? s : withSets(s, { repeat: d > 0 }),
		format: (v) => (v ? "on" : "off"),
		seg: (v) => (v ? " on" : "oFF"),
	},
};

/** LCD に開く設定画面。beat = 拍と音符（インジケーターの長押し）/ sets = practice（prac キー） */
export type LcdPanel = "beat" | "sets";

export const PANEL_ROWS: Record<LcdPanel, ParamId[]> = {
	beat: ["beatsPerBar", "beatUnit", "subdivision", "voice", "indicatorView"],
	sets: ["practice", "playBars", "restBars", "loops", "bpmStep", "repeat"],
};

/** 設定画面を開いたときに最初に選ぶ項目。practice がオフのときはスイッチ、オンのときは中身の先頭 */
export const firstParam = (panel: LcdPanel, s: Settings): ParamId =>
	panel === "sets" && s.sets.enabled ? "playBars" : PANEL_ROWS[panel][0];
