import { useId } from "react";
import { css } from "../../../../styled-system/css";

// ドーナツ: 1拍を1つの輪にし、分割数でセルに切る。12時から時計回りに塗っていく
const OUTER = 49; // 外枠
const CELL_OUT = 45; // セルの外周
const CELL_IN = 19; // セルの内周
const GAP = 4; // セル間のすき間（viewBox 単位。内外で同じ幅になるよう角度に直す）

const polar = (r: number, a: number) => {
	const t = a - Math.PI / 2;
	return `${(50 + r * Math.cos(t)).toFixed(3)} ${(50 + r * Math.sin(t)).toFixed(3)}`;
};

const sectorPath = (n: number, s: number) => {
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
	const large = step - go * 2 > Math.PI ? 1 : 0;
	return [
		`M ${polar(CELL_OUT, a0 + go)}`,
		`A ${CELL_OUT} ${CELL_OUT} 0 ${large} 1 ${polar(CELL_OUT, a1 - go)}`,
		`L ${polar(CELL_IN, a1 - gi)}`,
		`A ${CELL_IN} ${CELL_IN} 0 ${large} 0 ${polar(CELL_IN, a0 + gi)}`,
		"Z",
	].join(" ");
};

type DonutProps = {
	subdivision: number;
	/** この拍で塗るセルの数（0 以下なら未到達） */
	litCount: number;
	accent: boolean;
	mute: boolean;
	dotsRest: boolean;
	markColor: string;
	headColor: string | undefined;
};

export const DonutBeat = ({ subdivision, litCount, accent, mute, dotsRest, markColor, headColor }: DonutProps) => {
	const dotsId = useId();
	const litFill = dotsRest ? `url(#${CSS.escape(dotsId)})` : "white";
	return (
		<svg
			viewBox="0 0 100 100"
			className={css({ w: "full", h: "full", maxW: "84px", maxH: "84px", overflow: "visible" })}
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
				fill="black"
				stroke={accent ? markColor : "white"}
				strokeWidth={accent ? 2 : 0.75}
				strokeDasharray={mute ? "3 3" : undefined}
				strokeOpacity={mute ? 0.4 : 1}
				vectorEffect="non-scaling-stroke"
			/>
			{Array.from({ length: subdivision }, (_, s) => {
				const lit = s < litCount;
				const head = s === 0 && accent;
				const fill = mute
					? lit
						? "rgba(255,255,255,0.18)"
						: "transparent"
					: lit
						? head && headColor && !dotsRest
							? headColor
							: litFill
						: "transparent";
				return (
					<path
						key={s}
						d={sectorPath(subdivision, s)}
						fill={fill}
						fillRule="evenodd"
						stroke={mute ? "rgba(255,255,255,0.4)" : head ? markColor : "white"}
						strokeWidth={head ? 1 : 0.5}
						strokeDasharray={mute ? "2 2" : undefined}
						strokeLinejoin="round"
						vectorEffect="non-scaling-stroke"
					/>
				);
			})}
		</svg>
	);
};
