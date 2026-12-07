import {
	BPM_MAX,
	BPM_MIN,
	MAX_LOOP_BARS,
	type SetsConfig,
} from "./sets";

export type Settings = {
	bpm: number;
	beatsPerBar: number; // 拍子の分子（分母は4固定）
	subdivision: number; // 1拍の分割数
	sets: SetsConfig;
};

export type ParamId =
	| "bpm"
	| "beatsPerBar"
	| "subdivision"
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
		step: (s, d) => ({ ...s, beatsPerBar: clamp(s.beatsPerBar + d, 1, 12) }),
		format: (v) => String(v),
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

/** LCDのキーごとに並べる行 */
export type LcdPanel = "note" | "meter" | "sets";

export const PANEL_ROWS: Record<LcdPanel, ParamId[]> = {
	note: ["subdivision"],
	meter: ["beatsPerBar"],
	sets: ["playBars", "restBars", "loops", "bpmStep", "repeat"],
};
