import type { ReactNode } from "react";
import { css, cx } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { useTune } from "../../../shared/tune/tune";
import arrowUrl from "../assets/sets-arrow.svg";
import colonUrl from "../assets/sets-colon.svg";
import {
	PARAMS,
	type ParamId,
	type Settings,
} from "../../metronome/model/params";
import {
	MAX_LOOP_BARS,
	bpmForLoop,
	formatClock,
	loopLength,
	totalSeconds,
} from "../../metronome/model/sets";

// Figma: sets-edit-B 改修中3 / sets-edit (14,12) 365×163
// ブロック・チップをタップで選び、ダイアルで値を変える

type Props = {
	settings: Settings;
	selected: ParamId | null;
	onSelect: (id: ParamId) => void;
	/** 値を delta だけ動かす（空き枠のタップで1小節足す） */
	onTurn: (id: ParamId, delta: number) => void;
	/** 再生中は再生を始めたときのBPM */
	startBpm: number;
};

const text = css({ fontFamily: "michroma", whiteSpace: "nowrap", lineHeight: "normal" });
const small = css({ fontSize: "7px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.55)" });
const label10 = css({ fontSize: "10px", letterSpacing: "1px", color: "rgba(255,255,255,0.7)" });
const reset = css({ cursor: "pointer", p: 0, bg: "transparent", border: "none", color: "inherit" });

const TIMELINE_W = 358;
const TIMELINE_GAP = 3;
/** Rest 0 のときに出す細いブロックの幅 */
const EMPTY_REST_W = 44;

// 7セグの倍率（高さ / 54.79）
const CHIP_SEG = 28 / 54.79;
const MINI_SEG = 14.982 / 54.79;
const TOTAL_SEG = 19.277 / 54.79;

export const SetsEdit = ({ settings, selected, onSelect, onTurn, startBpm }: Props) => {
	const tune = useTune();
	const s = settings.sets;
	const len = loopLength(s);
	const free = MAX_LOOP_BARS - len;
	const hasRest = s.restBars > 0;

	// タイムライン: 1小節あたりの幅は、16小節で並べたときに合わせる
	const blocks = 1 + 1 + (free > 0 ? 1 : 0);
	const restExtra = hasRest ? 0 : EMPTY_REST_W;
	const perBar = (TIMELINE_W - TIMELINE_GAP * (blocks - 1) - restExtra) / MAX_LOOP_BARS;

	const end = s.loops > 0 ? bpmForLoop(startBpm, s, s.loops - 1) : null;
	const total = totalSeconds(startBpm, s, settings.beatsPerBar);
	const sel = (id: ParamId) => selected === id;
	// 空き枠のタップ: rest を選んでいれば rest、それ以外は play に1小節足す
	const addTarget: ParamId = selected === "restBars" ? "restBars" : "playBars";
	const onAdd = () => {
		onTurn(addTarget, 1);
		if (selected !== addTarget) onSelect(addTarget);
	};

	return (
		<div
			className={cx(
				text,
				css({
					position: "absolute",
					left: "14px",
					top: "12px",
					w: "365px",
					display: "flex",
					flexWrap: "wrap",
					alignContent: "flex-start",
					rowGap: "6px",
					columnGap: "22px",
				}),
			)}
		>
			{/* header */}
			<div className={css({ w: "358px", display: "flex", justifyContent: "space-between", alignItems: "baseline" })}>
				<span className={small}>editing</span>
				<span className={small}>
					{len} / {MAX_LOOP_BARS} bars
				</span>
			</div>

			{/* loop-timeline */}
			<div className={css({ w: "358px", h: "62px", display: "flex", gap: "3px", alignItems: "center" })}>
				<PlayBlock
					bars={s.playBars}
					width={perBar * s.playBars}
					selected={sel("playBars")}
					color={tune.selectColor}
					onClick={() => onSelect("playBars")}
				/>
				<RestBlock
					bars={s.restBars}
					width={hasRest ? perBar * s.restBars : EMPTY_REST_W}
					selected={sel("restBars")}
					color={tune.selectColor}
					onClick={() => onSelect("restBars")}
				/>
				{free > 0 && (
					<button
						type="button"
						onClick={onAdd}
						title={`${addTarget === "restBars" ? "rest" : "play"} に1小節足す`}
						className={cx(
							reset,
							css({
								flex: "1 0 0",
								minW: 0,
								h: "full",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								overflow: "hidden",
								border: "0.5px dashed rgba(255,255,255,0.3) !important",
								rounded: "4px",
								color: "rgba(255,255,255,0.35)",
								letterSpacing: "1.7333px",
							}),
						)}
						style={{ fontSize: free >= 6 ? 17.333 : 12 }}
					>
						{free >= 6 ? `+ ${free} bars free` : `+${free}`}
					</button>
				)}
			</div>

			{/* chips: bpm / loops / bpm step */}
			<div className={css({ display: "flex", gap: "8px", alignItems: "stretch" })}>
				{(["bpm", "loops", "bpmStep"] as const).map((id) => (
					<Chip
						key={id}
						label={PARAMS[id].label}
						value={PARAMS[id].seg(PARAMS[id].get(settings))}
						text={PARAMS[id].format(PARAMS[id].get(settings))}
						selected={sel(id)}
						onClick={() => onSelect(id)}
					/>
				))}
			</div>

			{/* 右の列: start ▸▸ end / repeat / total */}
			<div className={css({ display: "flex", flexDir: "column", gap: "7px", alignItems: "flex-start" })}>
				<div className={css({ display: "flex", gap: "4px", alignItems: "stretch" })}>
					<Labeled label="start">
						<MiniSeg value={String(startBpm).padStart(3, " ")} />
					</Labeled>
					<div className={css({ display: "flex", gap: "1px", alignItems: "center", pt: "14px" })}>
						<img src={arrowUrl} width={4.2668} height={5} alt="" />
						<img src={arrowUrl} width={4.2668} height={5} alt="" />
					</div>
					<Labeled label="end">
						<MiniSeg value={end === null ? "InF" : String(end).padStart(3, " ")} />
					</Labeled>
				</div>
				<button
					type="button"
					disabled={s.loops === 0}
					onClick={() => onSelect("repeat")}
					className={cx(reset, css({ display: "flex", gap: "2px", alignItems: "center", _disabled: { opacity: 0.35, cursor: "default" } }))}
					title={s.loops === 0 ? "loops が ∞ のときは使えません" : undefined}
				>
					<span className={label10}>repeat</span>
					<img src={colonUrl} width={1.65948} height={9.76} alt="" />
					<MiniSeg
						value={PARAMS.repeat.seg(PARAMS.repeat.get(settings))}
						color={sel("repeat") ? tune.selectColor : undefined}
						dim
					/>
				</button>
				<div className={css({ display: "flex", gap: "8px", alignItems: "center" })}>
					<span className={label10}>total</span>
					<img src={colonUrl} width={1.65948} height={9.76} alt="" />
					<div className={css({ bg: "black", px: "6.4px", py: "3.2px", rounded: "4.8px", display: "flex" })}>
						<SevenSeg
							value={total === null ? "--:--" : formatClock(total)}
							scale={TOTAL_SEG}
							onColor="#f2f2ef"
						/>
					</div>
				</div>
			</div>
		</div>
	);
};

const PlayBlock = ({
	bars,
	width,
	selected,
	color,
	onClick,
}: {
	bars: number;
	width: number;
	selected: boolean;
	color: string;
	onClick: () => void;
}) => (
	<button
		type="button"
		onClick={onClick}
		className={cx(reset, css({ h: "full", flexShrink: 0, p: "1.5px !important", rounded: "6px", display: "flex" }))}
		style={{ width, border: `1px solid ${selected ? color : "transparent"}` }}
	>
		<div
			className={css({
				flex: 1,
				minW: 0,
				rounded: "4px",
				display: "flex",
				flexDir: "column",
				alignItems: "center",
				justifyContent: "center",
				overflow: "hidden",
				color: "black",
			})}
			style={{ background: selected ? color : "white" }}
		>
			<span className={css({ fontSize: "12px" })}>{bars}</span>
			{width >= 40 && <span className={css({ fontSize: "10px", letterSpacing: "1px" })}>bars</span>}
		</div>
	</button>
);

// 斜線（Figma の rest アセット: 横4px間隔・0.8px・白75%）
const REST_HATCH =
	"repeating-linear-gradient(124deg, rgba(255,255,255,0.75) 0 0.8px, transparent 0.8px 3.31px)";

const RestBlock = ({
	bars,
	width,
	selected,
	color,
	onClick,
}: {
	bars: number;
	width: number;
	selected: boolean;
	color: string;
	onClick: () => void;
}) => (
	<button
		type="button"
		onClick={onClick}
		className={cx(
			reset,
			css({
				h: "full",
				flexShrink: 0,
				rounded: "4px",
				bg: "black",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				overflow: "hidden",
			}),
		)}
		style={{
			width,
			backgroundImage: bars > 0 ? REST_HATCH : undefined,
			border: selected
				? `1px solid ${color}`
				: bars > 0
					? "0.5px solid rgba(255,255,255,0.9)"
					: "0.5px dashed rgba(255,255,255,0.3)",
		}}
	>
		<div
			className={css({
				bg: "black",
				rounded: "2px",
				h: "51px",
				px: "3px",
				py: "2px",
				display: "flex",
				flexDir: "column",
				alignItems: "center",
				justifyContent: "center",
				gap: "1px",
			})}
			style={{ width: Math.max(0, Math.min(36, width - 8)), paddingInline: width < 40 ? 0 : 3 }}
		>
			<span className={css({ fontSize: "12px" })} style={{ color: selected ? color : "white" }}>
				{bars}
			</span>
			{/* 1小節ぶんの幅では入らないので数だけ */}
			{width >= 40 && (
				<span
					className={css({ fontSize: "10px", letterSpacing: "1px" })}
					style={{ color: selected ? color : "rgba(255,255,255,0.8)" }}
				>
					rest
				</span>
			)}
		</div>
	</button>
);

const Chip = ({
	label,
	value,
	text: textValue,
	selected,
	onClick,
}: {
	label: string;
	/** 7セグ用（3桁） */
	value: string;
	/** 文字で出すとき用 */
	text: string;
	selected: boolean;
	onClick: () => void;
}) => {
	const tune = useTune();
	const style = tune.setsChipStyle;
	const on = selected ? tune.selectColor : "#f2f2ef";
	const hierarchy = style === "hierarchy";
	// noBox / text は黒い箱を描かない（並びが詰まらないよう余白は残す）
	const boxed = style !== "noBox" && style !== "text";
	return (
		<button
			type="button"
			onClick={onClick}
			className={cx(reset, css({ display: "flex", flexDir: "column", alignItems: "center" }))}
			style={{ gap: hierarchy ? 3 : 10 }}
		>
			<span
				style={
					hierarchy
						? { fontSize: 8, letterSpacing: 0.8, color: selected ? tune.selectColor : "rgba(255,255,255,0.55)" }
						: { fontSize: 12, letterSpacing: 0.96, color: selected ? tune.selectColor : "white" }
				}
			>
				{label}
			</span>
			<span
				className={css({ display: "flex", alignItems: "center", justifyContent: "center" })}
				style={{ padding: "4px 8px", borderRadius: 7, background: boxed ? "black" : "transparent" }}
			>
				{style === "text" ? (
					<span style={{ fontSize: 20, letterSpacing: 1, color: on, lineHeight: "28px" }}>{textValue}</span>
				) : (
					<SevenSeg
						value={value}
						scale={hierarchy ? 31 / 54.79 : CHIP_SEG}
						onColor={on}
						offColor={style === "noGhost" ? "transparent" : boxed ? tune.segOffDimColor : undefined}
					/>
				)}
			</span>
		</button>
	);
};

const Labeled = ({ label, children }: { label: string; children: ReactNode }) => (
	<div className={css({ display: "flex", flexDir: "column", gap: "2px", alignItems: "center" })}>
		<span className={label10}>{label}</span>
		{children}
	</div>
);

const MiniSeg = ({ value, color, dim = false }: { value: string; color?: string; dim?: boolean }) => {
	const tune = useTune();
	return (
		<span
			className={css({ bg: "black", px: "4.966px", py: "2.483px", rounded: "3.724px", display: "flex" })}
		>
			<SevenSeg
				value={value}
				scale={MINI_SEG}
				onColor={color ?? "#f2f2ef"}
				offColor={dim ? tune.segOffDimColor : undefined}
			/>
		</span>
	);
};
