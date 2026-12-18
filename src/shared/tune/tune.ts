import { useSyncExternalStore } from "react";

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
	restDim: 0.35, // Rest中のインジケーターの明るさ
	restFadeMs: 120, // Rest切り替えのフェード

	// --- 案の切り替え（比較用） ---
	bareLcd: "now" as BareLcd, // SETSなし（素の状態）のLCDの中身
};

/**
 * 素の状態のLCD案。2026-12-18 比較中
 * now = 現状 / a = 配置 / b = 主役 / c = 情報 / d = 骨格
 */
export const BARE_LCD_OPTIONS = ["now", "a", "b", "c", "d"] as const;
export type BareLcd = (typeof BARE_LCD_OPTIONS)[number];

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
