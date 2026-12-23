import { useId } from "react";
import { css } from "../../../../styled-system/css";

// ドーナツ: 1拍を1つの輪にし、分割数でセルに切る。12時から時計回りに塗っていく
const OUTER = 49; // 外枠
const CELL_OUT = 45; // セルの外周
const CELL_IN = 19; // セルの内周
const GAP = 4; // セル間のすき間（viewBox 単位。内外で同じ幅になるよう角度に直す）

type Point = [number, number];

const polar = (r: number, a: number): Point => {
	const t = a - Math.PI / 2;
	return [50 + r * Math.cos(t), 50 + r * Math.sin(t)];
};
/** a から b へ d だけ進んだ点 */
const toward = (a: Point, b: Point, d: number): Point => {
	const k = d / Math.hypot(b[0] - a[0], b[1] - a[1]);
	return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
};
const at = ([x, y]: Point) => `${x.toFixed(3)} ${y.toFixed(3)}`;

/** n 分割の s 番目のセル。corner は角丸の大きさ（viewBox 単位） */
const sectorPath = (n: number, s: number, corner: number) => {
	if (n <= 1) {
		// 分割なし: 輪をまるごと 1 セルに
		const ring = (r: number) => `M ${50 - r} 50 a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
		return `${ring(CELL_OUT)} ${ring(CELL_IN)}`;
	}
	const step = (Math.PI * 2) / n;
	const a0 = step * s;
	const a1 = a0 + step;
	const go = GAP / 2 / CELL_OUT;
	const gi = GAP / 2 / CELL_IN;
	// 内側の弧が短いときは、角丸どうしがぶつからない大きさまでにする
	const c = Math.min(corner, (CELL_IN * (step - gi * 2)) / 2);
	const co = c / CELL_OUT;
	const ci = c / CELL_IN;
	const out0 = polar(CELL_OUT, a0 + go);
	const out1 = polar(CELL_OUT, a1 - go);
	const in1 = polar(CELL_IN, a1 - gi);
	const in0 = polar(CELL_IN, a0 + gi);
	const largeOut = step - (go + co) * 2 > Math.PI ? 1 : 0;
	const largeIn = step - (gi + ci) * 2 > Math.PI ? 1 : 0;
	// 四隅は、角の点を制御点にした曲線でつなぐ
	return [
		`M ${at(polar(CELL_OUT, a0 + go + co))}`,
		`A ${CELL_OUT} ${CELL_OUT} 0 ${largeOut} 1 ${at(polar(CELL_OUT, a1 - go - co))}`,
		`Q ${at(out1)} ${at(toward(out1, in1, c))}`,
		`L ${at(toward(in1, out1, c))}`,
		`Q ${at(in1)} ${at(polar(CELL_IN, a1 - gi - ci))}`,
		`A ${CELL_IN} ${CELL_IN} 0 ${largeIn} 0 ${at(polar(CELL_IN, a0 + gi + ci))}`,
		`Q ${at(in0)} ${at(toward(in0, out0, c))}`,
		`L ${at(toward(out0, in0, c))}`,
		`Q ${at(out0)} ${at(polar(CELL_OUT, a0 + go + co))}`,
		"Z",
	].join(" ");
};

type DonutProps = {
	/** 直径（px） */
	size: number;
	subdivision: number;
	/** セルの角丸の大きさ（直径 100 に対する長さ） */
	corner: number;
	/** 点灯・消灯にかける時間（ms） */
	fadeInMs: number;
	fadeOutMs: number;
	/** この拍で塗るセルの数（0 以下なら未到達） */
	litCount: number;
	accent: boolean;
	mute: boolean;
	dotsRest: boolean;
	markColor: string;
	headColor: string | undefined;
};

export const DonutBeat = ({ size, subdivision, corner, fadeInMs, fadeOutMs, litCount, accent, mute, dotsRest, markColor, headColor }: DonutProps) => {
	const dotsId = useId();
	const litFill = dotsRest ? `url(#${CSS.escape(dotsId)})` : "white";
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 100 100"
			className={css({ flexShrink: 0, overflow: "visible" })}
			aria-hidden
		>
			{dotsRest && (
				<defs>
					<pattern id={dotsId} width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
						<circle cx={1.5} cy={1.5} r={0.8} fill="rgba(255,255,255,0.9)" />
					</pattern>
				</defs>
			)}
			<circle
				cx={50}
				cy={50}
				r={OUTER}
				fill="var(--lcd-bg, black)"
				stroke={accent ? markColor : "white"}
				strokeWidth={accent ? 2 : 0.75}
				strokeDasharray={mute ? "3 3" : undefined}
				strokeOpacity={mute ? 0.4 : 1}
				vectorEffect="non-scaling-stroke"
			/>
			{Array.from({ length: subdivision }, (_, s) => {
				const lit = s < litCount;
				const head = s === 0 && accent;
				const fill = mute ? "rgba(255,255,255,0.18)" : head && headColor && !dotsRest ? headColor : litFill;
				const d = sectorPath(subdivision, s, corner);
				return (
					<g key={s}>
						{/* 塗りは常に置いておき、濃さだけを動かす（網点の塗りは色として補間できないため） */}
						<path
							d={d}
							fill={fill}
							fillRule="evenodd"
							style={{
								opacity: lit ? 1 : 0,
								transition: `opacity ${lit ? fadeInMs : fadeOutMs}ms ease-out`,
							}}
						/>
						<path
							d={d}
							fill="none"
							stroke={mute ? "rgba(255,255,255,0.4)" : head ? markColor : "white"}
							strokeWidth={head ? 1 : 0.5}
							strokeDasharray={mute ? "2 2" : undefined}
							strokeLinejoin="round"
							vectorEffect="non-scaling-stroke"
						/>
					</g>
				);
			})}
		</svg>
	);
};
