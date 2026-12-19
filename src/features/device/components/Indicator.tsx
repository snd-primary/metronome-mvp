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
				style={{ opacity: isRest && !dotsRest ? tune.restDim : 1, transition: `opacity ${tune.restFadeMs}ms` }}
			>
				{Array.from({ length: beatsPerBar }, (_, b) => {
					const level = levels[b] ?? "normal";
					const accent = level === "accent";
					const mute = level === "mute";
					return (
					<div key={b} className={css({ display: "contents" })}>
						{b > 0 && (
							<div className={css({ w: "1px", h: "84.4px", bg: "white", flexShrink: 0 })} />
						)}
						<button
							type="button"
							aria-label={`beat ${b + 1}: ${level}`}
							title="タップで 強 / 無音 / 普通 を切り替え"
							onClick={() => onBeatTap(b)}
							className={css({
								position: "relative",
								flex: "1 1 0",
								minW: 0,
								h: "full",
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								gap: "2px",
								p: "4px",
								bg: "transparent",
								border: "none",
								cursor: "pointer",
								WebkitTapHighlightColor: "transparent",
							})}
						>
							{/* 強拍の印: 拍の上に短い線 */}
							{accent && (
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
							{Array.from({ length: subdivision }, (_, s) => {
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
							})}
						</button>
					</div>
					);
				})}
			</div>
			<StatusView beatsPerBar={beatsPerBar} beatUnit={beatUnit} />
		</div>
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
