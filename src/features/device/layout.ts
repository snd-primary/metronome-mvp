import { createContext, useContext } from "react";
import { useTune, type Tune } from "../../shared/tune/tune";
import { LCD_STEP, lcdBg } from "./assets/shapes";

/**
 * 画面の割り付け。画面全体を1枚の face（金属のフレーム）とみなし、LCD・ダイアル・ボタンをはめ込む。金属はいつも画面の端まで広がる。
 * もとの形は幅 402。これを画面の幅いっぱいに広げ、縦の余りは LCD の高さで吸収する。
 * 縦が足りない画面では、まず LCD の中身を低くし、それでも足りなければ全体を縮める。
 * 縮めて横に空いたぶんは、LCD とボタンを右へ伸ばして埋める（PARTS_MAX まで。その先は、部品を中央に置いて金属を広げる）。
 * LCD は画面の上端まで伸ばし、カメラ（パンチホール・Dynamic Island）はその中に被る。
 * LCD より下（ダイアル・ボタン）は高さを変えず、画面の下端にそろえる
 */

/** 部品のもとの幅 */
export const ROOT_W = 402;
/** 部品を横に伸ばす上限 */
const PARTS_MAX = 480;
/** face のもとの高さ。ダイアルとボタンは、この高さの座標で置く */
export const FACE_H = 872;
/** face の左右と上の縁の太さ */
const RIM = { x: 8, top: 6 };
/** LCD の計器と設定の幅。LCD を伸ばしても変えず、中央に置く */
export const GAUGE_W = ROOT_W - RIM.x * 2;
/** もとの座標での、LCD の下端（右の張り出しの下） */
const LCD_BOTTOM = 525.5;
/** LCD の下側に固定で置く、7セグと音量の帯の高さ（張り出しは含まない） */
const FOOT = 72;
/** インジケーターと計器（スワイプできる範囲）のあいだの余白 */
const GAUGE_GAP = 12;
/** 中身（インジケーターと計器）の下端から、画面の下端まで */
const BELOW_BODY = FACE_H - LCD_BOTTOM + LCD_STEP + FOOT;
/** 中身の高さの範囲。これより低くなる画面では全体を縮め、高くなる画面では LCD の上を空ける */
const BODY_MIN = 276;
const BODY_MAX = 472;
/** 縦が足りない画面で、上の余白をここまで詰める */
const TIGHT_TOP = 16;

export type Viewport = {
	w: number;
	h: number;
	/** カメラや時計を避けるための上の余白（env(safe-area-inset-top)）。ブラウザのタブで開いたときは 0 */
	safeTop: number;
};

export type Layout = {
	scale: number;
	/** 全体（金属の面）の大きさ。画面いっぱい */
	w: number;
	h: number;
	/** 部品を置く範囲の左端 */
	x: number;
	/** 部品を、もとの幅から横に伸ばす量 */
	stretch: number;
	lcd: {
		w: number;
		/** LCD 全体の高さ（右の張り出しの下まで） */
		h: number;
		/** 中身を置く範囲。LCD の上端から bodyTop まではカメラのために空ける */
		bodyTop: number;
		bodyH: number;
	};
	/** ダイアルとボタンを、もとの座標からずらす量 */
	controlsY: number;
};

export const layoutOf = ({ w, h, safeTop }: Viewport, minTop: number): Layout => {
	// Dynamic Island の機種（50px より大きい）は、カメラの下端より 11px ほど広く取られるので、その分を詰める
	const safe = safeTop > 50 ? safeTop - 8 : safeTop;
	const tight = Math.max(TIGHT_TOP, safe);
	const scale = Math.max(0.1, Math.min(w / ROOT_W, (h - tight) / (BELOW_BODY + BODY_MIN)));
	// カメラの余白は、中身の高さが足りなくなる画面では詰める
	const total = h / scale;
	const spare = total - BELOW_BODY - BODY_MIN;
	const minBodyTop = Math.max(tight / scale, Math.min(Math.max(minTop, safe) / scale, spare));
	const bodyH = Math.min(BODY_MAX, total - minBodyTop - BELOW_BODY);
	const top = total - bodyH - BELOW_BODY;
	const width = w / scale;
	const partsW = Math.min(PARTS_MAX, width);
	const controlsY = total - FACE_H;
	return {
		scale,
		w: width,
		h: total,
		x: (width - partsW) / 2,
		stretch: partsW - ROOT_W,
		lcd: { w: partsW - RIM.x * 2, h: LCD_BOTTOM + controlsY - RIM.top, bodyTop: top - RIM.top, bodyH },
		controlsY,
	};
};

export const LayoutContext = createContext<Layout>(layoutOf({ w: 402, h: 874, safeTop: 0 }, 0));

/** 計器の高さ（下の帯の上まで）。採用した組み合わせは下の帯と1枚の面として詰めて並べ、そのぶんインジケーターを広げる。比較用の案は中身の背が高い */
const gaugeH = (t: Tune) => {
	if (t.lcdConcept !== "score") return 176;
	return t.bareLcd === "sweep" && t.setsLcd === "score" && t.editLcd === "ladder" ? 120 : 157;
};

/** 全体の拡大率（root 座標 → 画面の px） */
export const useScale = () => useContext(LayoutContext).scale;

/** LCD 全体の位置と大きさ（root 座標）と外形 */
export const useLcdFace = () => {
	const { x, lcd } = useContext(LayoutContext);
	return { left: x + RIM.x, top: RIM.top, w: lcd.w, h: lcd.h, path: lcdBg(lcd.w, lcd.h) };
};

/** LCD の中身（インジケーターと計器）を置く範囲。top は LCD の上端から。gaugeTop = 計器（拍の下の表示）が始まる高さ、indicatorBottom = インジケーターを描いてよい下端、faceH = LCD の下端までの高さ（7セグと音量の帯、右の張り出しを含む） */
export const useLcd = () => {
	const { lcd } = useContext(LayoutContext);
	const tune = useTune();
	const gaugeTop = lcd.bodyH - gaugeH(tune);
	return { top: lcd.bodyTop, w: lcd.w, h: lcd.bodyH, faceH: lcd.h - lcd.bodyTop, gaugeTop, indicatorBottom: gaugeTop - GAUGE_GAP };
};
