import { useSyncExternalStore } from "react";
import type { ChipStyle } from "../../features/device/components/chipStyles";
import type { LcdConcept } from "../../features/device/components/lcd/types";
import type { ArrowMode } from "../../features/device/nav";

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
	setsChipStyle: "figma" as ChipStyle, // SETS の bpm / loops / bpm step の見せ方（候補は SetsEdit.tsx）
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
