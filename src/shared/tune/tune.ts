import { useSyncExternalStore } from "react";
import type { ChipStyle } from "../../features/device/components/chipStyles";
import type { LcdConcept } from "../../features/device/components/lcd/types";
import type { ArrowMode } from "../../features/device/nav";

export const GLOW_MODES = ["none", "display", "all"] as const;
export type GlowMode = (typeof GLOW_MODES)[number];
export const TONE_MODES = ["hatch", "dots"] as const;
export type ToneMode = (typeof TONE_MODES)[number];
/** 拍インジケーターの見せ方の案。bars = 現行 */
export const INDICATOR_STYLES = ["bars", "fill", "segment", "meter", "ruler", "matrix", "matrix-level", "matrix-trail", "donut"] as const;
export type IndicatorStyle = (typeof INDICATOR_STYLES)[number];
/** ドットマトリクスの案（MatrixBeat.tsx） */
export type MatrixStyle = Extract<IndicatorStyle, `matrix${string}`>;
export const isMatrix = (s: IndicatorStyle): s is MatrixStyle => s.startsWith("matrix");
/** matrix 系の点の形 */
export const DOT_SHAPES = ["round", "square"] as const;
export type DotShape = (typeof DOT_SHAPES)[number];

/** donut のときの外枠。notch = bar と同じ形（右下に切り欠き）/ full = 切り欠きなしの角丸長方形。拍子の表示は LCD へ移す（置き場所は仮） */
export const DONUT_FRAMES = ["notch", "full"] as const;
export type DonutFrame = (typeof DONUT_FRAMES)[number];

/** 素の状態（SETS なし）の LCD の案。list = 前の表示（lcd/Bare.tsx） */
export const BARE_LCDS = ["list", "sweep", "sweep-tape", "tape", "panel"] as const;
export type BareLcd = (typeof BARE_LCDS)[number];

/** 設定中（note / meter / sets キー）の LCD の案。score = 前の表示（lcd/Edit.tsx） */
export const EDIT_LCDS = ["score", "arc", "ladder", "graph"] as const;
export type EditLcd = (typeof EDIT_LCDS)[number];

/** SETS を設定したときの、ふだんの LCD の案。score = 前の表示（lcd/Run.tsx） */
export const SETS_LCDS = ["score", "arc", "ladder", "stairs"] as const;
export type SetsLcd = (typeof SETS_LCDS)[number];

/** practice で鳴っている間の LCD の地。off = 黒のまま / tint = pracTint の色 / invert = 白黒反転 */
export const PRAC_LCDS = ["off", "tint", "invert"] as const;
export type PracLcd = (typeof PRAC_LCDS)[number];

/** 発光フィルタ（App に置く SVG フィルタ）の id */
export const GLOW_FILTER_ID = "device-glow";

/**
 * 体験の手触りに関わる調整値。ここが正本。
 * playground（#playground）では調整パネルからライブで上書きでき、
 * 「copy values」で出てきた値をここに貼り戻せば確定する。
 */
export const TUNE = {
	// --- 音（クリック） ---
	wave: "triangle" as OscillatorType,
	accentFreq: 1760, // 小節頭
	accentGain: 1,
	accentDecay: 0.05, // 秒
	beatFreq: 1320, // 拍頭
	beatGain: 0.7,
	beatDecay: 0.04,
	subFreq: 880, // 分割
	subGain: 0.3,
	subDecay: 0.03,
	restFreq: 330, // Rest中の拍頭（仮）
	restGain: 0.15,
	restDecay: 0.03,

	// --- 見た目 ---
	segOffColor: "#272727", // 7セグの消灯セグメント
	segOffDimColor: "#181818", // SETS 編集のチップ内の7セグの消灯セグメント
	selectColor: "#f6ff75", // 選択中の値（ブロック・7セグ・ダイアルの指針）
	lcdEditBg: "#1f1f1f", // SETS 編集中の LCD の地
	arrowKeys: "lr" as ArrowMode, // LCD 操作用の ◀ ▶ キー（仮置き）: none / lr
	lcdConcept: "score" as LcdConcept, // 設定画面の骨組みは score を採用 // LCD の中身の案（候補は lcd/types.ts）
	lcdShift: 28, // 上のLCD（インジケーター）を高くし、下の LCD を同じだけ低くする量（px）
	editLcd: "ladder" as EditLcd, // 設定中の LCD は ladder（項目ごとの縦メーター）を採用。候補は EDIT_LCDS
	setsLcd: "score" as SetsLcd, // SETS を設定したときのふだんの LCD（再生中の進み具合）。候補は SETS_LCDS
	pracLcd: "tint" as PracLcd, // practice で鳴っている間の LCD の地。候補は PRAC_LCDS
	pracTint: "#1424c4", // ↑ tint の色
	pracLampColor: "#ff2d2d", // practice で鳴っている間に光る、prac キーの表示灯の色
	modeLabel: true, // LCD の左上に、いまのモード（metro / prac）を出す
	lcdTabLift: 20, // 下の LCD の右下の出っ張り（note / meter / sets キーのところ）を引っ込める量（px）。20 でキーの上端が左側の下端とそろう
	bareLcd: "sweep" as BareLcd, // 素の状態の LCD は sweep（BPM の弧）を一旦採用。候補は BARE_LCDS
	setsChipStyle: "figma" as ChipStyle, // SETS の bpm / loops / bpm step の見せ方（候補は SetsEdit.tsx）
	glow: "none" as GlowMode, // 発光（にじみ）: none / display（表示部だけ）/ all（線も含めて全部）
	glowSize: 2.5, // にじみの広がり（px）
	glowGain: 1.2, // にじみの強さ
	tone: "dots" as ToneMode, // Rest の階調の出し方は dots（網点）を採用。候補: hatch（斜線）/ dots
	// ブラッシュアップの案（それぞれ独立に重ねられる）
	brushMicro: false, // 細部の密度: 極小の文字・番号・目盛りを足す
	brushHalftone: false, // 網点の拡張: ダイアルの面・ボタンの面・音量も網点で描く
	brushAccent: false, // アクセント色を面で使う: 再生ボタン・小節頭のセル・BPM
	accentColor: "#ff5a1f", // ↑の色
	indicatorStyle: "segment" as IndicatorStyle, // 拍インジケーターの見せ方は segment を採用（候補は INDICATOR_STYLES）。設定の view が donut のときはそちらが優先
	matrixDot: "round" as DotShape, // matrix 系の点の形: round / square
	tupletMark: true, // segment と matrix 系の下に連符の括弧と数字（3連・5連・6連のとき）
	donutCorner: 4, // donut のセルの角丸（輪の直径を 100 としたときの大きさ。0 = 角のまま）
	donutFrame: "full" as DonutFrame, // donut のときの外枠は full（切り欠きなし）を採用（候補は DONUT_FRAMES）
	donutStagger: true, // donut が2段のとき、段を左右にずらして輪を大きくする（12拍は横幅が足りないのでそろえたまま）
	donutRowGap: 10, // donut が2段のときの上下（ずらしたときは斜め）のすき間（px）。広げるとその分だけ輪が小さくなる
	donutFadeInMs: 0, // donut のセルが点くときのイージング（ms）。速いテンポで遅れて見えるため、なしを採用
	donutFadeOutMs: 0, // donut のセルが消えるときのイージング（ms）。同上
	restDim: 0.35, // Rest中のインジケーターの明るさ
	restFadeMs: 120, // Rest切り替えのフェード
};

export type Tune = typeof TUNE;

let current: Tune = TUNE;
const listeners = new Set<() => void>();

export const getTune = () => current;

export const setTune = (patch: Partial<Tune>) => {
	current = { ...current, ...patch };
	listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => listeners.delete(l);
};

export const useTune = () => useSyncExternalStore(subscribe, getTune);

/** 上下の LCD の境目を下げる量。下の LCD の中身が score のときだけ（ほかの案は元の高さで作ってあるため） */
export const lcdShift = (t: Tune) => (t.lcdConcept === "score" ? t.lcdShift : 0);

/** 右下の出っ張りを引っ込める量。lcdShift と同じ理由で score のときだけ */
export const lcdTabLift = (t: Tune) => (t.lcdConcept === "score" ? t.lcdTabLift : 0);

/** 切り欠きのない枠で描くか（bar は案に関係なく現行の枠） */
export const isFullFrame = (t: Tune, view: string) =>
	t.donutFrame === "full" && (view === "donut" || t.indicatorStyle === "donut");

/** scope に発光をかけるときの style。display = 表示部（インジケーター・7セグ・LCD）、all = 画面全体 */
export const glowStyle = (t: Tune, scope: "display" | "all") =>
	t.glow === scope ? { filter: `url(#${GLOW_FILTER_ID})` } : undefined;

/**
 * Rest の塗り。hatch = 斜線、dots = 45°の網点。
 * alpha は濃さ（網点は点の濃さで表す）
 */
export const restFill = (tone: ToneMode, alpha = 0.75, hatchDeg = 124, hatchPitch = 3.31) => {
	if (tone === "dots") {
		const dot = `radial-gradient(circle, rgba(255,255,255,${alpha}) 0 0.7px, transparent 0.95px)`;
		return {
			backgroundImage: `${dot}, ${dot}`,
			backgroundSize: "3px 3px, 3px 3px",
			backgroundPosition: "0 0, 1.5px 1.5px",
		};
	}
	return {
		backgroundImage: `repeating-linear-gradient(${hatchDeg}deg, rgba(255,255,255,${alpha}) 0 0.8px, transparent 0.8px ${hatchPitch}px)`,
	};
};
