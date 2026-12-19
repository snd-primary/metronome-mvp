import { useId } from "react";
import { css, cx } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { glowStyle, restFill, useTune } from "../../../shared/tune/tune";
import { INDICATOR_BG, METER_BAR, NOTE_PIXELS } from "../assets/shapes";
import type { BeatLevel } from "../../metronome/model/params";

type Props = {
	beatsPerBar: number;
	beatUnit: number;
	subdivision: number;
	/** 拍ごとの強弱。拍をタップで 普通 → 強 → 無音 と送る */
	levels: BeatLevel[];
	onBeatTap: (beat: number) => void;
	/** 小節内の現在の tick。再生前は -1 */
	tick: number;
	isRest: boolean;
};

const cell = css({
	flex: "0 1 14px",
	minW: "2px",
	h: "84px",
	borderWidth: "0.5px",
	borderStyle: "solid",
	borderColor: "white",
	rounded: "2px",
});

// view-indicator: (0,45) 386×154。1小節の中をセルで見せる
export const Indicator = ({ beatsPerBar, beatUnit, subdivision, levels, onBeatTap, tick, isRest }: Props) => {
	const tune = useTune();
	// 網点の案では、Rest 中は全体を暗くする代わりに、済みセルを網点で塗る
	const dotsRest = isRest && tune.tone === "dots";
	const litStyle = dotsRest ? restFill("dots", 0.9) : { background: "white" };
	// アクセント色の案: 強拍の頭のセルを色で示す
	const headColor = tune.brushAccent ? tune.accentColor : undefined;
	const markColor = headColor ?? "white";
	const headLit = dotsRest ? litStyle : { background: headColor };
	const donut = tune.indicatorShape === "donut";
	// ドーナツは拍が多いと小さくなりすぎるので、7拍以上は2段に折り返す
	const donutRows = donut && beatsPerBar >= 7 ? 2 : 1;
	const donutCols = Math.ceil(beatsPerBar / donutRows);
	const beatBox =
		donutRows > 1
			? { flex: `0 0 calc((100% - ${(donutCols - 1) * 6}px) / ${donutCols})`, height: "calc(50% - 1px)", padding: "1px" }
			: undefined;
	return (
		<div
			className={css({ position: "absolute", left: 0, top: "45px", w: "386px", h: "154px" })}
			style={glowStyle(tune, "display")}
		>
			<svg
				className={css({ position: "absolute", left: 0, top: "1.4px" })}
				width={386}
				height={150}
				viewBox="0 0 386 150"
			>
				<path d={INDICATOR_BG} fill="black" />
				<InsetPath d={INDICATOR_BG} />
			</svg>
			<div
				className={css({
					position: "absolute",
					left: "18px",
					top: "15.55px",
					w: "350px",
					h: "84.4px",
					display: "flex",
					alignItems: "center",
					gap: "6px",
				})}
				style={{
					opacity: isRest && !dotsRest ? tune.restDim : 1,
					transition: `opacity ${tune.restFadeMs}ms`,
					...(donutRows > 1 ? { flexWrap: "wrap", rowGap: "2px", alignContent: "center" } : undefined),
				}}
			>
				{Array.from({ length: beatsPerBar }, (_, b) => {
					const level = levels[b] ?? "normal";
					const accent = level === "accent";
					const mute = level === "mute";
					return (
					<div key={b} className={css({ display: "contents" })}>
						{b > 0 && !donut && (
							<div className={css({ w: "1px", h: "84.4px", bg: "white", flexShrink: 0 })} />
						)}
						<button
							type="button"
							aria-label={`beat ${b + 1}: ${level}`}
							title="タップで 強 / 無音 / 普通 を切り替え"
							onClick={() => onBeatTap(b)}
							style={beatBox}
							className={css({
								position: "relative",
								flex: "1 1 0",
								minW: 0,
								h: "full",
								display: "flex",
								alignItems: "center",
								justifyContent: donut ? "center" : "space-between",
								gap: "2px",
								p: "4px",
								bg: "transparent",
								border: "none",
								cursor: "pointer",
								WebkitTapHighlightColor: "transparent",
							})}
						>
							{/* 強拍の印: 拍の上に短い線（ドーナツでは外周を太くして示す） */}
							{accent && !donut && (
								<span
									className={css({ position: "absolute", left: "4px", right: "4px", top: "-7px", h: "2px", rounded: "1px" })}
									style={{ background: markColor }}
								/>
							)}
							{tune.brushMicro && (
								<span
									className={css({
										position: "absolute",
										left: "4px",
										top: "-9px",
										fontFamily: "michroma",
										fontSize: "5.5px",
										letterSpacing: "0.7px",
										lineHeight: "normal",
										color: "rgba(255,255,255,0.55)",
									})}
								>
									{String(b + 1).padStart(2, "0")}
								</span>
							)}
							{donut ? (
								<Donut
									subdivision={subdivision}
									litCount={tick - b * subdivision + 1}
									accent={accent}
									mute={mute}
									dotsRest={dotsRest}
									markColor={markColor}
									headColor={headColor}
								/>
							) : (
							Array.from({ length: subdivision }, (_, s) => {
								const i = b * subdivision + s;
								const head = s === 0 && accent;
								const lit = i <= tick;
								// 無音の拍: 破線の枠、済みでも薄くしか塗らない
								const style = mute
									? {
											borderStyle: "dashed",
											borderColor: "rgba(255,255,255,0.4)",
											background: lit ? "rgba(255,255,255,0.18)" : "transparent",
										}
									: {
											...(lit ? (head && headColor ? headLit : litStyle) : { background: "transparent" }),
											...(head ? { borderWidth: "1px", borderColor: markColor } : undefined),
										};
								return <div key={s} className={cx(cell)} style={style} />;
							})
							)}
						</button>
					</div>
					);
				})}
			</div>
			<StatusView beatsPerBar={beatsPerBar} beatUnit={beatUnit} />
		</div>
	);
};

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

const Donut = ({ subdivision, litCount, accent, mute, dotsRest, markColor, headColor }: DonutProps) => {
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

// status-view: 拍子（小さい7セグを縦積み）と音符アイコン
const SMALL = 6.442 / 28.49;

const StatusView = ({ beatsPerBar, beatUnit }: { beatsPerBar: number; beatUnit: number }) => (
	<div
		className={css({
			position: "absolute",
			left: "18px",
			top: "109.95px",
			display: "flex",
			gap: "10px",
			alignItems: "flex-start",
		})}
	>
		<div className={css({ position: "relative", display: "flex", flexDir: "column", alignItems: "center", h: "28.5px" })}>
			<SevenSeg value={String(beatsPerBar)} scale={SMALL} offColor="transparent" />
			<svg width={6.44} height={28.5} viewBox="0 0 6.44 28.5" className={css({ position: "absolute", left: "50%", top: 0, transform: "translateX(-50%)" })}>
				<path d={METER_BAR} fill="white" />
			</svg>
			<SevenSeg
				value={String(beatUnit)}
				scale={SMALL}
				offColor="transparent"
				className={css({ position: "absolute", top: "16.1px", left: "50%", transform: "translateX(-50%)" })}
			/>
		</div>
		<svg width={21} height={28} viewBox="0 0 21 28" aria-label="note">
			{NOTE_PIXELS.map(([c, r]) => (
				<rect key={`${c}-${r}`} x={0.158 + c * 1.75} y={0.157 + r * 1.75} width={1.434} height={1.434} fill="white" />
			))}
		</svg>
	</div>
);
