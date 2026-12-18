import type { ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import type { LcdPanel, ParamId } from "../../../metronome/model/params";
import { useTune } from "../../../../shared/tune/tune";
import { SUBDIVISION_NAMES, derive, signed } from "./derive";
import { TimeReadout } from "./TimeReadout";
import { Token } from "./Token";
import { area, mid, plain, text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 案C Readout: どの状態でも同じ位置に同じ計器が並ぶ。
 * 画面の形は変えず、状態によって「どれが点いているか」と「どれを選んでいるか」だけが変わる。
 * どのマスもタップで選べ、ダイアルで変える。
 */

type Group = "always" | LcdPanel;

export const Readout = (props: LcdContentProps) => {
	const d = derive(props);
	const { s } = d;
	const { settings, panel, selected, onSelect, playback, elapsed, onReset } = props;

	// そのマスを点けるか
	const lit = (g: Group) => {
		if (panel) return g === panel;
		return g !== "sets" || !d.bare;
	};
	// 再生中（一時停止含む）は進み具合を出す。編集中は値を出す
	const setsRunning = d.running && !d.bare && !panel;

	return (
		<div className={cx(area, text, css({ display: "flex", flexDir: "column", gap: "6px" }))}>
			<div className={css({ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "5px" })}>
				<Cell label="bpm" lit={lit("always")} sel={selected === "bpm"} onClick={() => onSelect("bpm")}>
					{settings.bpm}
				</Cell>
				<Cell
					label="meter"
					lit={lit("meter")}
					sel={selected === "beatsPerBar"}
					onClick={() => onSelect("beatsPerBar")}
				>
					{settings.beatsPerBar}
					<Small>/ 4</Small>
				</Cell>
				<Cell
					label="note"
					lit={lit("note")}
					sel={selected === "subdivision"}
					onClick={() => onSelect("subdivision")}
				>
					<span className={css({ fontSize: "16px" })}>{SUBDIVISION_NAMES[settings.subdivision]}</span>
				</Cell>

				<LoopCell {...props} lit={lit("sets")} running={setsRunning} />
				<Cell
					label="loops"
					lit={lit("sets")}
					sel={selected === "loops"}
					onClick={() => onSelect("loops")}
					corner={
						s.loops > 0 && (
							<Token
								selected={selected === "repeat"}
								dim={!s.repeat}
								onClick={() => onSelect("repeat")}
								className={tiny}
							>
								rep {s.repeat ? "on" : "off"}
							</Token>
						)
					}
				>
					{setsRunning && s.loops > 0 ? (
						<>
							{d.loopNo}
							<Small>/ {s.loops}</Small>
						</>
					) : (
						<>
							<Small>×</Small>
							{s.loops > 0 ? s.loops : "∞"}
						</>
					)}
				</Cell>
				<Cell label="bpm step" lit={lit("sets")} sel={selected === "bpmStep"} onClick={() => onSelect("bpmStep")}>
					{signed(s.bpmStep)}
					{s.bpmStep !== 0 && <Small>→ {d.end ?? "∞"}</Small>}
				</Cell>
			</div>

			{/* 下の行: 小節・経過時間・合計 */}
			<div className={css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", px: "2px" })}>
				<span className={tiny}>
					bar {d.barNo}
					{playback.isRest && " · rest"}
				</span>
				<TimeReadout elapsed={elapsed} onReset={onReset}>
					{(clock) => (
						<span className={css({ display: "flex", gap: "6px", alignItems: "baseline" })}>
							<span className={tiny}>time</span>
							<span className={css({ fontSize: "16px", letterSpacing: "1px" })}>{clock}</span>
							{!d.bare && <span className={tiny}>/ {d.totalText}</span>}
						</span>
					)}
				</TimeReadout>
			</div>
		</div>
	);
};

// play + rest を1マスに。左右それぞれタップで選ぶ
const LoopCell = ({
	settings,
	selected,
	onSelect,
	lit,
	running,
	playback,
}: LcdContentProps & { lit: boolean; running: boolean }) => {
	const tune = useTune();
	const s = settings.sets;
	const color = (id: ParamId) => (selected === id ? tune.selectColor : "white");
	const isSel = selected === "playBars" || selected === "restBars";
	return (
		<Frame label="loop" lit={lit} sel={isSel}>
			{running ? (
				<span className={css({ fontSize: "22px" })} style={{ opacity: playback.isRest ? 0.5 : 1 }}>
					{playback.pos.barInLoop + 1}
					<Small>/ {s.playBars + s.restBars}</Small>
				</span>
			) : (
				<span className={css({ display: "flex", alignItems: "baseline", gap: "4px" })}>
					<button
						type="button"
						className={cx(plain, css({ fontSize: "22px" }))}
						style={{ color: color("playBars") }}
						onClick={() => onSelect("playBars")}
					>
						{s.playBars}
					</button>
					<Small>+</Small>
					<button
						type="button"
						className={cx(plain, css({ fontSize: "22px" }))}
						style={{ color: color("restBars") }}
						onClick={() => onSelect("restBars")}
					>
						{s.restBars}
					</button>
					<Small>rest</Small>
				</span>
			)}
		</Frame>
	);
};

const Cell = ({
	label,
	lit,
	sel,
	onClick,
	corner,
	children,
}: {
	label: string;
	lit: boolean;
	sel: boolean;
	onClick: () => void;
	corner?: ReactNode;
	children: ReactNode;
}) => {
	const tune = useTune();
	return (
		<Frame label={label} lit={lit} sel={sel} corner={corner}>
			<button
				type="button"
				onClick={onClick}
				className={cx(plain, css({ fontSize: "22px", letterSpacing: "1px", textAlign: "left" }))}
				style={{ color: sel ? tune.selectColor : "white" }}
			>
				{children}
			</button>
		</Frame>
	);
};

const Frame = ({
	label,
	lit,
	sel,
	corner,
	children,
}: {
	label: string;
	lit: boolean;
	sel: boolean;
	corner?: ReactNode;
	children: ReactNode;
}) => {
	const tune = useTune();
	return (
		<div
			className={css({
				position: "relative",
				h: "60px",
				rounded: "4px",
				px: "8px",
				pt: "6px",
				display: "flex",
				flexDir: "column",
				justifyContent: "space-between",
				pb: "6px",
				transition: "opacity 120ms",
			})}
			style={{
				opacity: lit || sel ? 1 : 0.3,
				border: sel ? `1px solid ${tune.selectColor}` : "0.5px solid rgba(255,255,255,0.3)",
			}}
		>
			<div className={css({ display: "flex", justifyContent: "space-between" })}>
				<span className={tiny} style={sel ? { color: tune.selectColor } : undefined}>
					{label}
				</span>
				{corner}
			</div>
			{children}
		</div>
	);
};

const Small = ({ children }: { children: ReactNode }) => (
	<span className={cx(mid, css({ ml: "3px", color: "rgba(255,255,255,0.55)" }))}>{children}</span>
);
