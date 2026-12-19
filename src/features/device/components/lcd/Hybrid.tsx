import type { ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import { PARAMS, type LcdPanel, type ParamId } from "../../../metronome/model/params";
import { useTune } from "../../../../shared/tune/tune";
import { SUBDIVISION_NAMES, consequence, derive, signed } from "./derive";
import { FocusRun } from "./Focus";
import { Readout } from "./Readout";
import { Token } from "./Token";
import { area, mid, plain, text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 折衷案 H1 readout+focus:
 * 上に6マスの計器を小さく1列で常に同じ位置に置き、下の大きい枠に「いま一番大事なもの」を1つ出す。
 * - 何も選んでいない: focus と同じ（経過時間 / SETS 再生中はループ内の小節）
 * - 値を選んでいる: その値を大きく、変えると何が起きるかを横に
 */
export const ReadoutFocus = (props: LcdContentProps) => {
	const d = derive(props);
	const { selected } = props;
	return (
		<div className={cx(area, text, css({ display: "flex", flexDir: "column", gap: "6px" }))}>
			<CompactGrid {...props} />
			<div className={css({ flex: 1, display: "flex", flexDir: "column", minH: 0 })}>
				{selected ? <SelectedHero {...props} id={selected} /> : <FocusRun {...props} d={d} />}
			</div>
		</div>
	);
};

/**
 * 折衷案 H2 focus+readout:
 * ふだん（止まっている / 再生中）は focus、キーを開いて編集するときだけ readout のグリッドになる。
 */
export const FocusReadout = (props: LcdContentProps) => {
	const d = derive(props);
	if (props.panel) return <Readout {...props} />;
	return (
		<div className={cx(area, text, css({ display: "flex", flexDir: "column" }))}>
			<FocusRun {...props} d={d} />
		</div>
	);
};

type Group = "always" | LcdPanel;

const CompactGrid = (props: LcdContentProps) => {
	const tune = useTune();
	const d = derive(props);
	const { s } = d;
	const { settings, panel, selected, onSelect } = props;
	const lit = (g: Group) => (panel ? g === panel : g !== "sets" || !d.bare);
	const c = (id: ParamId) => (selected === id ? tune.selectColor : undefined);

	return (
		<div className={css({ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "4px", flexShrink: 0 })}>
			<Mini label="bpm" lit={lit("always")} sel={selected === "bpm"} onClick={() => onSelect("bpm")}>
				{settings.bpm}
			</Mini>
			<Mini label="meter" lit={lit("meter")} sel={selected === "beatsPerBar"} onClick={() => onSelect("beatsPerBar")}>
				{settings.beatsPerBar}/{settings.beatUnit}
			</Mini>
			<Mini label="note" lit={lit("note")} sel={selected === "subdivision"} onClick={() => onSelect("subdivision")}>
				{SUBDIVISION_NAMES[settings.subdivision]}
			</Mini>
			<Mini label="loop" lit={lit("sets")} sel={selected === "playBars" || selected === "restBars"}>
				<button type="button" className={plain} style={{ color: c("playBars") }} onClick={() => onSelect("playBars")}>
					{s.playBars}
				</button>
				<span className={css({ color: "rgba(255,255,255,0.5)" })}>+</span>
				<button type="button" className={plain} style={{ color: c("restBars") }} onClick={() => onSelect("restBars")}>
					{s.restBars}
				</button>
			</Mini>
			<Mini label="loops" lit={lit("sets")} sel={selected === "loops" || selected === "repeat"}>
				<button type="button" className={plain} style={{ color: c("loops") }} onClick={() => onSelect("loops")}>
					×{s.loops > 0 ? s.loops : "∞"}
				</button>
				{s.loops > 0 && (
					<button
						type="button"
						className={cx(plain, css({ fontSize: "7px" }))}
						style={{ color: c("repeat") ?? (s.repeat ? "white" : "rgba(255,255,255,0.4)") }}
						onClick={() => onSelect("repeat")}
						title="repeat"
					>
						↻
					</button>
				)}
			</Mini>
			<Mini label="step" lit={lit("sets")} sel={selected === "bpmStep"} onClick={() => onSelect("bpmStep")}>
				{signed(s.bpmStep)}
			</Mini>
		</div>
	);
};

const Mini = ({
	label,
	lit,
	sel,
	onClick,
	children,
}: {
	label: string;
	lit: boolean;
	sel: boolean;
	onClick?: () => void;
	children: ReactNode;
}) => {
	const tune = useTune();
	return (
		<div
			role={onClick ? "button" : undefined}
			onClick={onClick}
			className={css({
				h: "34px",
				rounded: "3px",
				px: "5px",
				py: "3px",
				display: "flex",
				flexDir: "column",
				justifyContent: "space-between",
				overflow: "hidden",
				transition: "opacity 120ms",
			})}
			style={{
				cursor: onClick ? "pointer" : undefined,
				opacity: lit || sel ? 1 : 0.3,
				border: sel ? `1px solid ${tune.selectColor}` : "0.5px solid rgba(255,255,255,0.3)",
			}}
		>
			<span className={tiny} style={sel ? { color: tune.selectColor } : undefined}>
				{label}
			</span>
			<span
				className={css({ display: "flex", gap: "3px", alignItems: "baseline", fontSize: "12px", letterSpacing: "0.6px" })}
				style={{ color: sel && onClick ? tune.selectColor : "white" }}
			>
				{children}
			</span>
		</div>
	);
};

const SelectedHero = (props: LcdContentProps & { id: ParamId }) => {
	const tune = useTune();
	const { id, settings, onSelect } = props;
	const p = PARAMS[id];
	const v = p.get(settings);
	// play / rest、loops / repeat は同じマスなので、大きい枠の中で切り替えられるようにする
	const pair: ParamId[] | null =
		id === "playBars" || id === "restBars"
			? ["playBars", "restBars"]
			: (id === "loops" || id === "repeat") && settings.sets.loops > 0
				? ["loops", "repeat"]
				: null;
	return (
		<div className={css({ flex: 1, display: "flex", alignItems: "center", gap: "18px", px: "6px" })}>
			<div className={css({ display: "flex", flexDir: "column", gap: "2px", minW: "150px" })}>
				<div className={css({ display: "flex", gap: "10px" })}>
					{pair ? (
						pair.map((pid) => (
							<Token
								key={pid}
								selected={pid === id}
								dim={pid !== id}
								onClick={() => onSelect(pid)}
								className={css({ fontSize: "11px", letterSpacing: "1.1px" })}
							>
								{PARAMS[pid].label}
							</Token>
						))
					) : (
						<span className={css({ fontSize: "11px", letterSpacing: "1.1px", color: "rgba(255,255,255,0.6)" })}>
							{p.label}
						</span>
					)}
				</div>
				<div className={css({ display: "flex", alignItems: "baseline", gap: "8px" })}>
					<span className={css({ fontSize: "46px", letterSpacing: "2px" })} style={{ color: tune.selectColor }}>
						{id === "bpmStep" ? signed(v) : p.format(v)}
					</span>
					<span className={css({ fontSize: "12px", color: "rgba(255,255,255,0.6)" })}>
						{id === "repeat" || (id === "loops" && v === 0) ? "" : p.unit}
					</span>
				</div>
			</div>
			<div className={cx(mid, css({ display: "flex", flexDir: "column", gap: "4px" }))}>
				{consequence(id, props).map((line) => (
					<span key={line}>{line}</span>
				))}
			</div>
		</div>
	);
};
