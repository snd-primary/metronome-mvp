import type { CSSProperties } from "react";
import { css } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { glowStyle, isFullFrame, isMatrix, lcdShift, restFill, useTune } from "../../../shared/tune/tune";
import { METER_BAR, NOTE_PIXELS, indicatorBg, indicatorBgFull } from "../assets/shapes";
import { donutLayout } from "../donutLayout";
import { DonutBeat } from "./DonutBeat";
import { MatrixBeat } from "./MatrixBeat";
import type { BeatLevel, IndicatorView } from "../../metronome/model/params";

type Props = {
	bpm: number;
	beatsPerBar: number;
	beatUnit: number;
	subdivision: number;
	/** 拍ごとの強弱。拍をタップで 普通 → 強 → 無音 と送る */
	levels: BeatLevel[];
	/** 見せ方。bar のときの描き方は TUNE.indicatorStyle で決まる */
	view: IndicatorView;
	onBeatTap: (beat: number) => void;
	/** 小節内の現在の tick。再生前は -1 */
	tick: number;
	isRest: boolean;
};

const beatButton = css({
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
});

const cellBase = {
	borderWidth: "0.5px",
	borderStyle: "solid",
	borderColor: "white",
	rounded: "2px",
} as const;

// bars（現行）: 幅14pxのセルを拍の中に均等に散らす。分割が少ないと間が空く
const barCell = css({ ...cellBase, flex: "0 1 14px", minW: "2px", h: "var(--cell-h)" });

// fill: セルが拍の幅いっぱいに伸びる。分割数が変わってもすき間は一定
const fillCell = css({ ...cellBase, flex: "1 1 0", minW: "2px", h: "var(--cell-h)", mx: "1px" });

// meter: セルを縦に積む（下から上へ点灯）。レベルメーターの見え方
const meterCell = css({ ...cellBase, flex: "1 1 0", w: "full", minH: "2px", my: "1px" });

const microNum = css({
	position: "absolute",
	left: "4px",
	top: "-9px",
	fontFamily: "michroma",
	fontSize: "5.5px",
	letterSpacing: "0.7px",
	lineHeight: "normal",
	color: "rgba(255,255,255,0.55)",
});

// ドーナツを並べる範囲。枠の内側ぎりぎりまで使い、下は拍子と音符の表示の手前まで
const DONUT_AREA = { x: 12, y: 9, w: 362, h: 98 };
// 切り欠きのない枠（donutFrame = full）では、拍子の表示がないぶん下まで使える
const DONUT_AREA_FULL = { x: 12, y: 13.4, w: 362, h: 126 };
const DONUT_GAP = 5; // 左右のすき間
const DONUT_MAX = 88;

// view-indicator: (0,45) 386×(154 + lcdShift)。1小節の中をセルで見せる
export const Indicator = ({ bpm, beatsPerBar, beatUnit, subdivision, levels, view, onBeatTap, tick, isRest }: Props) => {
	const tune = useTune();
	// 網点の案では、Rest 中は全体を暗くする代わりに、済みセルを網点で塗る
	const dotsRest = isRest && tune.tone === "dots";
	const litStyle = dotsRest ? restFill("dots", 0.9) : { background: "white" };
	// アクセント色の案: 強拍の頭のセルを色で示す
	const headColor = tune.brushAccent ? tune.accentColor : undefined;
	const markColor = headColor ?? "white";
	const headLit = dotsRest ? litStyle : { background: headColor };
	const style = view === "donut" ? "donut" : tune.indicatorStyle;
	const donut = style === "donut";
	const full = isFullFrame(tune, view);
	const area = full ? DONUT_AREA_FULL : DONUT_AREA;
	const shift = lcdShift(tune);
	const bg = full ? indicatorBgFull(shift) : indicatorBg(shift);
	/** セルの高さ */
	const cellH = 84 + shift;
	// 速いテンポでは、次の音までに点灯・消灯が終わるように縮める
	const cellMs = 60000 / bpm / subdivision;
	const fadeInMs = Math.min(tune.donutFadeInMs, cellMs * 0.6);
	const fadeOutMs = Math.min(tune.donutFadeOutMs, cellMs);
	const areaH = area.h + shift;
	const donuts = donutLayout(beatsPerBar, {
		w: area.w,
		h: areaH,
		gap: DONUT_GAP,
		rowGap: tune.donutRowGap,
		max: full ? areaH : DONUT_MAX + shift,
		stagger: tune.donutStagger,
	});
	const donutArea: CSSProperties = { left: area.x, top: area.y, width: area.w, height: areaH };
	// 段をずらすと四角い範囲どうしが重なるので、タップの範囲も円にする
	const donutBox = (b: number): CSSProperties => ({
		position: "absolute",
		left: donuts.centers[b].x - donuts.size / 2,
		top: donuts.centers[b].y - donuts.size / 2,
		width: donuts.size,
		height: donuts.size,
		padding: 0,
		borderRadius: "50%",
	});
	// 1拍の内側の幅: 全体 350 から拍の間（線 1 + すき間 6×2）を引いて割り、左右の余白 4×2 を除く
	const beatW = (350 - (beatsPerBar - 1) * 13) / beatsPerBar - 8;
	return (
		<div
			className={css({ position: "absolute", left: 0, top: "45px", w: "386px" })}
			style={{ height: 154 + shift, ...glowStyle(tune, "display") }}
		>
			<svg
				className={css({ position: "absolute", left: 0, top: "1.4px" })}
				width={386}
				height={150 + shift}
				viewBox={`0 0 386 ${150 + shift}`}
			>
				<path d={bg} fill="black" />
				<InsetPath d={bg} />
			</svg>
			<div
				className={css({
					position: "absolute",
					left: "18px",
					top: "15.55px",
					w: "350px",
					display: "flex",
					alignItems: "center",
					gap: "6px",
				})}
				style={{
					"--cell-h": `${cellH}px`,
					height: cellH + 0.4,
					opacity: isRest && !dotsRest ? tune.restDim : 1,
					transition: `opacity ${tune.restFadeMs}ms`,
					...(donut ? donutArea : undefined),
				} as CSSProperties}
			>
				{Array.from({ length: beatsPerBar }, (_, b) => {
					const level = levels[b] ?? "normal";
					const accent = level === "accent";
					const mute = level === "mute";
					/** 拍の中の s 番目のセルの塗り */
					const cellStyle = (s: number): CSSProperties => {
						const head = s === 0 && accent;
						const lit = b * subdivision + s <= tick;
						// 無音の拍: 破線の枠、済みでも薄くしか塗らない
						if (mute)
							return {
								borderStyle: "dashed",
								borderColor: "rgba(255,255,255,0.4)",
								background: lit ? "rgba(255,255,255,0.18)" : "transparent",
							};
						return {
							...(lit ? (head && headColor ? headLit : litStyle) : { background: "transparent" }),
							...(head ? { borderWidth: "1px", borderColor: markColor } : undefined),
						};
					};
					const cells = Array.from({ length: subdivision }, (_, s) => s);
					return (
						<div key={b} className={css({ display: "contents" })}>
							{b > 0 && !donut && <div className={css({ w: "1px", h: "full", bg: "white", flexShrink: 0 })} />}
							<button
								type="button"
								aria-label={`beat ${b + 1}: ${level}`}
								title="タップで 強 / 無音 / 普通 を切り替え"
								onClick={() => onBeatTap(b)}
								className={beatButton}
								style={{
									flexDirection: style === "meter" ? "column-reverse" : "row",
									...(donut ? donutBox(b) : undefined),
								}}
							>
								{/* 強拍の印: 拍の上に短い線（ドーナツは外周を太くして示す） */}
								{accent && !donut && (
									<span
										className={css({ position: "absolute", left: "4px", right: "4px", top: "-7px", h: "2px", rounded: "1px" })}
										style={{ background: markColor }}
									/>
								)}
								{tune.brushMicro && <span className={microNum}>{String(b + 1).padStart(2, "0")}</span>}
								{donut && (
									<DonutBeat
										size={donuts.size}
										subdivision={subdivision}
										corner={tune.donutCorner}
										fadeInMs={fadeInMs}
										fadeOutMs={fadeOutMs}
										litCount={tick - b * subdivision + 1}
										accent={accent}
										mute={mute}
										dotsRest={dotsRest}
										markColor={markColor}
										headColor={headColor}
									/>
								)}
								{style === "bars" &&
									cells.map((s) => <div key={s} className={barCell} style={cellStyle(s)} />)}
								{style === "fill" &&
									cells.map((s) => <div key={s} className={fillCell} style={cellStyle(s)} />)}
								{style === "meter" &&
									cells.map((s) => <div key={s} className={meterCell} style={cellStyle(s)} />)}
								{style === "segment" && (
									<SegmentBeat cells={cells} cellStyle={cellStyle} mute={mute} accent={accent} markColor={markColor} tuplet={tune.tupletMark} />
								)}
								{isMatrix(style) && (
									<div className={css({ h: "var(--cell-h)", display: "flex", flexDir: "column", gap: "4px" })}>
										<MatrixBeat
											variant={style}
											shape={tune.matrixDot}
											width={beatW}
											height={tune.tupletMark ? cellH - 14 : cellH}
											subdivision={subdivision}
											local={tick - b * subdivision}
											accent={accent}
											mute={mute}
											small={dotsRest}
											offColor={tune.segOffColor}
											headColor={markColor}
										/>
										{tune.tupletMark && <TupletBracket n={subdivision} dim={mute} />}
									</div>
								)}
								{style === "ruler" && (
									<RulerBeat
										subdivision={subdivision}
										done={Math.min(subdivision, Math.max(0, tick - b * subdivision + 1))}
										current={tick >= b * subdivision && tick < (b + 1) * subdivision}
										mute={mute}
										accent={accent}
										markColor={markColor}
										dotsRest={dotsRest}
									/>
								)}
							</button>
						</div>
					);
				})}
			</div>
			{!full && <StatusView beatsPerBar={beatsPerBar} beatUnit={beatUnit} shift={shift} />}
		</div>
	);
};

// status-view: 拍子（小さい7セグを縦積み）と音符アイコン
const SMALL = 6.442 / 28.49;

const StatusView = ({ beatsPerBar, beatUnit, shift }: { beatsPerBar: number; beatUnit: number; shift: number }) => (
	<div
		className={css({
			position: "absolute",
			left: "18px",
			display: "flex",
			gap: "10px",
			alignItems: "flex-start",
		})}
		style={{ top: 109.95 + shift }}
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

type SegmentProps = {
	cells: number[];
	cellStyle: (s: number) => CSSProperties;
	mute: boolean;
	accent: boolean;
	markColor: string;
	/** 連符の括弧を下に出す（その分、枠は低くなる） */
	tuplet: boolean;
};

/**
 * segment: 1拍 = 1本の枠。中を分割数で区切り、すき間なしで塗っていく。
 * 3連でも16分でも枠の大きさは同じで、仕切りの本数だけが変わる。
 */
const SegmentBeat = ({ cells, cellStyle, mute, accent, markColor, tuplet }: SegmentProps) => (
	<div className={css({ flex: "1 1 0", minW: 0, h: "var(--cell-h)", display: "flex", flexDir: "column", gap: "4px" })}>
	<div
		className={css({ flex: "1 1 0", minH: 0, display: "flex", overflow: "hidden", rounded: "2px" })}
		style={{
			border: mute ? "0.5px dashed rgba(255,255,255,0.4)" : `${accent ? 1 : 0.5}px solid ${accent ? markColor : "white"}`,
		}}
	>
		{cells.map((s) => {
			// 枠線は外側の枠が持つので、セル側は塗りだけ使う
			const fill = { ...cellStyle(s), borderStyle: undefined, borderColor: undefined, borderWidth: undefined };
			return (
				<div
					key={s}
					className={css({ flex: "1 1 0", h: "full" })}
					style={{
						...fill,
						// 塗った中でも区切りが読めるよう、済みのセルの仕切りは黒で抜く
						borderLeft:
							s === 0
								? undefined
								: fill.background === "transparent"
									? `0.5px ${mute ? "dashed" : "solid"} rgba(255,255,255,0.45)`
									: "1px solid black",
					}}
				/>
			);
		})}
	</div>
		{tuplet && <TupletBracket n={cells.length} dim={mute} />}
	</div>
);

/** 2や4で割れない分割（3連・5連・6連）か */
const isTuplet = (n: number) => n > 1 && (n & (n - 1)) !== 0;

/**
 * 連符の印: 拍の下に、上向きに開いた括弧と分割数（楽譜の連符の括弧と同じ読み方）。
 * 連符でないときも高さは空けておき、分割を変えても枠の大きさが動かないようにする
 */
const TupletBracket = ({ n, dim }: { n: number; dim: boolean }) => (
	<div className={css({ position: "relative", flexShrink: 0, h: "10px" })} style={{ opacity: dim ? 0.4 : 1 }}>
		{isTuplet(n) && (
			<>
				<div
					className={css({
						position: "absolute",
						left: 0,
						right: 0,
						top: 0,
						h: "5px",
						borderWidth: "0 0.5px 0.5px 0.5px",
						borderStyle: "solid",
						borderColor: "white",
					})}
				/>
				<span
					className={css({
						position: "absolute",
						left: "50%",
						top: "0",
						transform: "translateX(-50%)",
						px: "3px",
						bg: "black",
						fontFamily: "michroma",
						fontSize: "8px",
						lineHeight: "10px",
						color: "white",
					})}
				>
					{n}
				</span>
			</>
		)}
	</div>
);

type RulerProps = {
	subdivision: number;
	/** この拍で鳴り終えた（鳴っている）セルの数 */
	done: number;
	/** いまこの拍を鳴らしているか */
	current: boolean;
	mute: boolean;
	accent: boolean;
	markColor: string;
	dotsRest: boolean;
};

/**
 * ruler: 1拍を時間の物差しとして描く。目盛りは拍の中の実際のタイミングの位置。
 * 鳴った目盛りが伸び、いま鳴った目盛りだけが太く最後まで伸びる。
 */
const RulerBeat = ({ subdivision, done, current, mute, accent, markColor, dotsRest }: RulerProps) => {
	const W = 100;
	const H = 84;
	const line = mute ? "rgba(255,255,255,0.4)" : "white";
	return (
		<svg
			className={css({ flex: "1 1 0", h: "var(--cell-h)", overflow: "visible" })}
			viewBox={`0 0 ${W} ${H}`}
			preserveAspectRatio="none"
			aria-hidden
		>
			{/* 基線 */}
			<line x1={0} y1={H - 0.25} x2={W} y2={H - 0.25} stroke={line} strokeWidth={0.5} vectorEffect="non-scaling-stroke" strokeDasharray={mute ? "2 2" : undefined} />
			{Array.from({ length: subdivision }, (_, s) => {
				// 拍頭の目盛りは拍の幅の少し内側から。分割の目盛りは拍の幅を時間どおりに割る
				const x = 1 + ((W - 2) * s) / subdivision;
				const lit = s < done;
				const now = current && s === done - 1;
				const head = s === 0;
				const h = now ? H : lit ? H * 0.72 : head ? H * 0.38 : H * 0.22;
				const color = head && accent ? markColor : line;
				return (
					<line
						key={s}
						x1={x}
						x2={x}
						y1={H - h}
						y2={H}
						stroke={color}
						strokeWidth={now ? 5 : lit ? 2.5 : head ? 1.5 : 0.75}
						opacity={lit ? (dotsRest ? 0.45 : 1) : 0.6}
						vectorEffect="non-scaling-stroke"
						strokeDasharray={mute ? "2 2" : undefined}
					/>
				);
			})}
		</svg>
	);
};
