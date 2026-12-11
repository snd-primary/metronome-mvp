import { css, cx } from "../../../../../styled-system/css";
import { PARAMS, type ParamId } from "../../../metronome/model/params";
import { MAX_LOOP_BARS } from "../../../metronome/model/sets";
import { SevenSeg } from "../../../../shared/ui/SevenSeg";
import { useTune } from "../../../../shared/tune/tune";
import { SUBDIVISION_NAMES, derive, signed } from "./derive";
import { TimeReadout } from "./TimeReadout";
import { Token } from "./Token";
import { area, mid, text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 案A Focus: 状態ごとに大きいものを1つだけ出す。
 * - ふだん: 経過時間（SETS の再生中はループ内の小節 n / N）
 * - 編集: 選んでいる値だけを大きく。ほかの項目は下に名前だけ並べ、タップで移る
 */
export const Focus = (props: LcdContentProps) => {
	const d = derive(props);
	return (
		<div className={cx(area, text, css({ display: "flex", flexDir: "column" }))}>
			{props.panel ? <Edit {...props} /> : <Run {...props} d={d} />}
		</div>
	);
};

const Run = (props: LcdContentProps & { d: ReturnType<typeof derive> }) => {
	const { d, playback, elapsed, onReset } = props;
	const setsRunning = !d.bare && d.running;
	const state = !d.running ? "stopped" : playback.isRest ? "rest" : "playing";
	return (
		<>
			<div className={css({ display: "flex", justifyContent: "space-between", h: "12px" })}>
				<span className={tiny}>
					{state}
					{setsRunning && ` · ${d.s.loops > 0 ? `set ${d.loopNo} / ${d.s.loops}` : `loop ${d.loopNo}`}`}
				</span>
				{setsRunning ? (
					<TimeReadout elapsed={elapsed} onReset={onReset} className={mid} />
				) : (
					<span className={tiny}>bar {d.barNo}</span>
				)}
			</div>

			<div className={css({ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" })}>
				{setsRunning ? (
					<div
						className={css({ display: "flex", alignItems: "baseline", gap: "10px" })}
						style={{ opacity: playback.isRest ? 0.45 : 1 }}
					>
						<span className={css({ fontSize: "48px", letterSpacing: "2px" })}>{d.barInLoop}</span>
						<span className={css({ fontSize: "20px", color: "rgba(255,255,255,0.5)" })}>/ {d.len}</span>
						<span className={css({ fontSize: "12px", letterSpacing: "1.2px", color: "rgba(255,255,255,0.7)" })}>
							{playback.isRest ? "rest" : "bars"}
						</span>
					</div>
				) : (
					<TimeReadout elapsed={elapsed} onReset={onReset}>
						{(clock) => <SevenSeg value={clock} />}
					</TimeReadout>
				)}
			</div>

			<div className={css({ h: "14px", display: "flex", justifyContent: "center" })}>
				{!d.bare && (
					<span className={tiny}>
						{d.s.playBars}
						{d.s.restBars > 0 && ` + ${d.s.restBars} rest`} bars
						{` × ${d.s.loops > 0 ? d.s.loops : "∞"}`}
						{d.s.bpmStep !== 0 && ` · ${d.start} → ${d.end ?? "∞"} bpm`}
						{d.total !== null && ` · ${d.totalText}`}
					</span>
				)}
			</div>
		</>
	);
};

const Edit = (props: LcdContentProps) => {
	const tune = useTune();
	const d = derive(props);
	const { selected, settings, onSelect } = props;
	const focus: ParamId = selected && d.rows.includes(selected) ? selected : d.rows[0];
	const p = PARAMS[focus];
	const v = p.get(settings);
	const isSelected = selected === focus;

	return (
		<>
			<div className={css({ display: "flex", justifyContent: "space-between", h: "12px" })}>
				<span className={tiny}>{props.panel}</span>
				<span className={tiny}>turn the dial</span>
			</div>

			<div className={css({ flex: 1, display: "flex", alignItems: "center", gap: "18px", px: "6px" })}>
				<div className={css({ display: "flex", flexDir: "column", gap: "2px", minW: "150px" })}>
					<span className={css({ fontSize: "11px", letterSpacing: "1.1px", color: "rgba(255,255,255,0.6)" })}>
						{p.label}
					</span>
					<div className={css({ display: "flex", alignItems: "baseline", gap: "8px" })}>
						<span
							className={css({ fontSize: "46px", letterSpacing: "2px" })}
							style={{ color: isSelected ? tune.selectColor : "white" }}
						>
							{p.format(v)}
						</span>
						<span className={css({ fontSize: "12px", color: "rgba(255,255,255,0.6)" })}>
							{focus === "repeat" || (focus === "loops" && v === 0) ? "" : p.unit}
						</span>
					</div>
				</div>
				<div className={cx(mid, css({ display: "flex", flexDir: "column", gap: "4px" }))}>
					{consequence(focus, props).map((line) => (
						<span key={line}>{line}</span>
					))}
				</div>
			</div>

			<div className={css({ h: "16px", display: "flex", gap: "14px", justifyContent: "center" })}>
				{d.rows.length > 1 &&
					d.rows.map((id) => (
						<Token
							key={id}
							selected={id === focus}
							dim={id !== focus}
							onClick={() => onSelect(id)}
							className={css({ fontSize: "9px", letterSpacing: "0.9px" })}
						>
							{PARAMS[id].label}
						</Token>
					))}
			</div>
		</>
	);
};

/** 選んでいる値を変えると、何がどうなるか */
const consequence = (id: ParamId, props: LcdContentProps): string[] => {
	const d = derive(props);
	const { settings } = props;
	switch (id) {
		case "playBars":
		case "restBars":
			return [`loop ${d.len} bars`, `${MAX_LOOP_BARS - d.len} bars free`];
		case "loops":
			return [d.s.loops === 0 ? "until you stop" : `total ${d.totalText}`, `${d.start} → ${d.end ?? "∞"} bpm`];
		case "bpmStep":
			return [`${signed(d.s.bpmStep)} bpm each loop`, `${d.start} → ${d.end ?? "∞"} bpm`];
		case "repeat":
			return [d.s.repeat ? "back to the start" : "stop after the last loop"];
		case "subdivision":
			return [SUBDIVISION_NAMES[settings.subdivision] ?? "", `${settings.subdivision} per beat`];
		case "beatsPerBar":
			return [`${settings.beatsPerBar} / 4`];
		default:
			return [];
	}
};
