import { useSyncExternalStore } from "react";
import type { ChipStyle } from "../../features/device/components/chipStyles";
import type { LcdConcept } from "../../features/device/components/lcd/types";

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

/** 素の状態（SETS なし）の LCD の案。list = 前の表示（lcd/Bare.tsx） */
export const BARE_LCDS = ["list", "sweep", "sweep-tape", "tape", "panel"] as const;
export type BareLcd = (typeof BARE_LCDS)[number];

/** 設定中（拍と音符 / practice）の LCD の案。score = 前の表示（lcd/Edit.tsx） */
export const EDIT_LCDS = ["score", "arc", "ladder", "graph"] as const;
export type EditLcd = (typeof EDIT_LCDS)[number];

/** SETS を設定したときの、ふだんの LCD の案。score = 前の表示（lcd/Run.tsx） */
export const SETS_LCDS = ["score", "arc", "ladder", "stairs"] as const;
export type SetsLcd = (typeof SETS_LCDS)[number];

/** practice で鳴っている間の LCD の地。off = 黒のまま / tint = pracTint の色 / invert = 白黒反転 */
export const PRAC_LCDS = ["off", "tint", "invert"] as const;
export type PracLcd = (typeof PRAC_LCDS)[number];

/** 再生ボタンの内側の面の案（RubberPad.tsx）。none = 線だけ */
export const PAD_STYLES = ["none", "silicone", "grip", "halftone"] as const;
export type PadStyle = (typeof PAD_STYLES)[number];

/** LCD の AR コートの傷み方（LcdFilm.tsx、shaders/） */
export const WEAR_KINDS = ["peel", "scratch", "mix"] as const;
export type WearKind = (typeof WEAR_KINDS)[number];

/** カメラの切り欠きの見本 */
export const CUTOUTS = ["none", "island", "punch"] as const;
export type Cutout = (typeof CUTOUTS)[number];

/** 発光フィルタ（App に置く SVG フィルタ）の id */
export const GLOW_FILTER_ID = "device-glow";

/**
 * 体験の手触りに関わる調整値。ここが正本。
 * playground（#playground）では調整パネルからライブで上書きでき、
 * 「copy values」で出てきた値をここに貼り戻せば確定する。
 */
export const TUNE = {
	// --- face（金属のフレーム） ---
	faceColor: "#2a2a2a", // 全体のフレーム（金属の face）の色
	faceMetal: true, // face をヘアライン仕上げのアルミニウムにする（FaceMetal.tsx、shaders/metal.frag.glsl）。反射はスマホの傾き（PC ではマウス）で動く。false = faceColor の単色
	faceHairline: 1, // ↑ のヘアラインの濃さ。0 = なし
	faceGrainDeg: 0, // ↑ のヘアラインの向き（度）。0 = 横、90 = 縦
	faceEdge: 3.4, // face の縁（LCD・ダイアル・ボタン・外周）の丸みの半径（px）。0 = 丸めない。LCD の横の枠が 8px なので、4 が上限
	faceOuter: false, // ↑ の丸みを、画面の外周にも付ける。アプリでは画面いっぱいに出すので、付けない
	faceCorner: 53, // faceOuter のときの、画面の外周の角の半径（px）

	// --- 光（face の金属と LCD のガラスに当たる1つの点光源） ---
	faceLight: 0.45, // 光の強さ。0 = なし
	faceLightSpread: 130, // 光の広がり（px）。大きいほど、遠くまでなだらかに届く
	faceLightDist: 1.25, // 光源の、face からの距離。1 = 基準。近いほど強く狭く、遠いほど弱く広くなり、傾けたときの動きも大きくなる
	faceLightX: 0.28, // ふつうに持ったときの光の位置。0 = 左端、1 = 右端。傾けると、ここから動く
	faceLightY: 0.57, // 0 = 上端、1 = 下端

	// --- LCD: 画面 ---
	lcdConcept: "score" as LcdConcept, // 設定画面の骨組みは score を採用 // LCD の中身の案（候補は lcd/types.ts）
	bareLcd: "sweep" as BareLcd, // 素の状態の LCD は sweep（BPM の弧）を一旦採用。候補は BARE_LCDS
	setsLcd: "score" as SetsLcd, // SETS を設定したときのふだんの LCD（再生中の進み具合）。候補は SETS_LCDS
	editLcd: "ladder" as EditLcd, // 設定中の LCD は ladder（項目ごとの縦メーター）を採用。候補は EDIT_LCDS
	lcdEditBg: "#1f1f1f", // SETS 編集中の LCD の地
	setsChipStyle: "figma" as ChipStyle, // SETS の bpm / loops / bpm step の見せ方（候補は SetsEdit.tsx）
	modeLabel: true, // LCD の左上に、いまのモード（metro / prac）を出す
	pracLcd: "tint" as PracLcd, // practice で鳴っている間の LCD の地。候補は PRAC_LCDS
	pracTint: "#1424c4", // ↑ tint の色
	tallyColor: "#ff2d1f", // bar の横のタリーランプ（再生中に点く）の色

	// --- LCD: 7セグ ---
	segOffColor: "#272727", // 7セグの消灯セグメント
	segOffDimColor: "#181818", // SETS 編集のチップ内の7セグの消灯セグメント

	// --- LCD: ガラス ---
	lcdGlare: 0.95, // LCD のガラスの映り込みの強さ。スマホの傾き（PC ではマウス）で動く。0 = なし
	lcdGlint: 0.75, // コートが剥げた所と傷が、まわりより明るく光る強さ
	lcdCell: 0.2, // 表示をパネルになじませる強さ（画素、にじみ、角度による薄れ）。0 = 白い線のまま。lcdWear か lcdGlare が 0 より大きいときに効く
	lcdWear: 0.21, // LCD のガラスの AR（反射防止）コートの傷み。0 = なし、1 = ひどい。試作（LcdFilm.tsx、shaders/）
	lcdWearKind: "mix" as WearKind, // ↑ の傷み方: peel（面で剥がれる）/ scratch（擦り傷と縁の欠け）/ mix（両方）
	lcdWearSeed: 9, // ↑ 傷の出かた

	// --- インジケーター ---
	indicatorStyle: "segment" as IndicatorStyle, // 拍インジケーターの見せ方は segment を採用（候補は INDICATOR_STYLES）。設定の view が donut のときはそちらが優先
	lcdCellH: 98, // LCD の上側に置く拍のセルの高さ（px。連符の括弧の分 14 を含む）。LCD の高さが 337 のときの値で、LCD が高い画面では伸びる
	tupletMark: true, // segment と matrix 系の下に連符の括弧と数字（3連・5連・6連のとき）
	dotField: true, // インジケーターの領域全体に細かい点を敷き、どの見せ方（indicatorStyle / donut）も点の点灯で描く。false = 線と面で描く前の表示
	dotPitch: 2, // ↑ の点の間隔（px）
	matrixDot: "round" as DotShape, // 点の形（dotField と matrix 系）: round / square
	dotOffColor: "#ffffff00", // dotField の消灯の点の色（末尾2桁は濃さ）。00 = 見せず、地を真っ黒にする。26 で薄いグレーの点が見える
	dotBg: "#000000", // dotField の点の後ろの色。#000000 のときは塗らず、LCD の地の色のまま（practice の青や設定中の灰色も透ける）
	donutCorner: 4, // donut のセルの角丸（輪の直径を 100 としたときの大きさ。0 = 角のまま）
	donutStagger: true, // donut が2段のとき、段を左右にずらして輪を大きくする（12拍は横幅が足りないのでそろえたまま）
	donutRowGap: 10, // donut が2段のときの上下（ずらしたときは斜め）のすき間（px）。広げるとその分だけ輪が小さくなる
	donutFadeInMs: 0, // donut のセルが点くときのイージング（ms）。速いテンポで遅れて見えるため、なしを採用
	donutFadeOutMs: 0, // donut のセルが消えるときのイージング（ms）。同上
	restDim: 0.35, // Rest中のインジケーターの明るさ
	restFadeMs: 120, // Rest切り替えのフェード

	// --- 再生ボタン ---
	playPad: "none" as PadStyle, // 再生ボタンの内側をゴムパッドにする案: none / silicone（さらっとしたマット）/ grip（突起つき）/ halftone（網点だけで凹凸）

	// --- カメラ ---
	cutout: "none" as Cutout, // カメラの形を画面に重ねて、被り方を確かめる（見本。端末では none）
	topMargin: 48, // LCD の中で、カメラ（パンチホール・Dynamic Island）のために空ける、画面の上端からの高さ（px）。端末が伝えてくる分が大きければそちらに合わせる

	// --- いくつもの部品にまたがるもの ---
	selectColor: "#f6ff75", // 選択中の値（ブロック・7セグ・ダイアルの指針）
	tone: "dots" as ToneMode, // Rest の階調の出し方は dots（網点）を採用。候補: hatch（斜線）/ dots
	brushAccent: false, // アクセント色を面で使う: 再生ボタン・小節頭のセル・BPM
	accentColor: "#ff5a1f", // ↑ の色
	brushMicro: false, // 細部の密度: 極小の文字・番号・目盛りを足す
	brushHalftone: false, // 網点の拡張: ダイアルの面・ボタンの面・音量も網点で描く
	glow: "none" as GlowMode, // 発光（にじみ）: none / display（表示部だけ）/ all（線も含めて全部）
	glowSize: 2.5, // にじみの広がり（px）
	glowGain: 1.2, // にじみの強さ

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
