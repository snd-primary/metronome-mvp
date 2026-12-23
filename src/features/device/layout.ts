import { createContext, useContext } from "react";
import { useTune, type Tune } from "../../shared/tune/tune";
import { lcdBg } from "./assets/shapes";

/**
 * 画面の割り付け。幅 386 を画面の幅いっぱいに広げ、縦の余りは LCD の高さで吸収する。
 * LCD より下（7セグ・ダイアル・ボタン）は大きさを変えず、画面の下端にそろえる
 */

export const ROOT_W = 386;
/** LCD より下の部品を置く座標系。もとの座標の 387（LCD の下端）〜 853（ダイアルの下端） */
const LCD_BOTTOM = 387;
export const CONTROLS_H = 853;
const BELOW_LCD = CONTROLS_H - LCD_BOTTOM;
/** LCD の高さの範囲。これより低くなる画面では全体を縮め（左右が空く）、高くなる画面では上下を空ける */
const LCD_MIN = 300;
const LCD_MAX = 460;

export type Viewport = {
	w: number;
	h: number;
	/** カメラや時計を避けるための上の余白（env(safe-area-inset-top)）。ブラウザのタブで開いたときは 0 */
	safeTop: number;
};

export type Layout = {
	scale: number;
	/** 全体の高さ */
	h: number;
	lcd: { top: number; h: number };
	/** LCD より下の部品を、もとの座標からずらす量 */
	controlsY: number;
};

export const layoutOf = ({ w, h, safeTop }: Viewport, minTop: number): Layout => {
	// Dynamic Island の機種（50px より大きい）は、カメラの下端より 11px ほど広く取られるので、その分を詰める
	const top = Math.max(minTop, safeTop > 50 ? safeTop - 8 : safeTop);
	const scale = Math.max(0.1, Math.min(w / ROOT_W, (h - top) / (BELOW_LCD + LCD_MIN)));
	const lcdTop = top / scale;
	const lcdH = Math.min(LCD_MAX, h / scale - lcdTop - BELOW_LCD);
	const bottom = lcdTop + lcdH;
	return { scale, h: bottom + BELOW_LCD, lcd: { top: lcdTop, h: lcdH }, controlsY: bottom - LCD_BOTTOM };
};

export const LayoutContext = createContext<Layout>(layoutOf({ w: 402, h: 874, safeTop: 0 }, 0));

/** 計器の高さ。score 以外の案は中身の背が高い */
const gaugeH = (t: Tune) => (t.lcdConcept === "score" ? 157 : 176);

/** LCD の位置と大きさ（root 座標）と、その中で計器（拍の下の表示）が始まる高さ */
export const useLcd = () => {
	const { lcd } = useContext(LayoutContext);
	const tune = useTune();
	return { ...lcd, w: ROOT_W, path: lcdBg(ROOT_W, lcd.h), gaugeTop: lcd.h - gaugeH(tune) };
};
