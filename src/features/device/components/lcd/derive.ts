import { PANEL_ROWS, type ParamId, type Settings } from "../../../metronome/model/params";
import {
	MAX_LOOP_BARS,
	bpmForLoop,
	formatClock,
	isBareSets,
	loopLength,
	totalSeconds,
} from "../../../metronome/model/sets";
import type { LcdContentProps } from "./types";

/** LCD のどの案でも使う、表示用にまとめた値 */
export const derive = ({ settings, playback, startBpm, panel }: LcdContentProps) => {
	const s = settings.sets;
	const start = playback.started ? startBpm : settings.bpm;
	const end = s.loops > 0 ? bpmForLoop(start, s, s.loops - 1) : null;
	const total = totalSeconds(start, s, settings.beatsPerBar);
	const len = loopLength(s);
	return {
		s,
		start,
		end,
		total,
		totalText: total === null ? "∞" : formatClock(total),
		len,
		bare: isBareSets(s),
		running: playback.started,
		loopNo: playback.pos.loop + 1,
		barInLoop: playback.pos.barInLoop + 1,
		barNo: playback.started ? playback.pos.bar + 1 : 0,
		rows: panel ? visibleRows(settings, PANEL_ROWS[panel]) : [],
	};
};

/** 回数∞のときは repeat を出さない */
export const visibleRows = (settings: Settings, ids: ParamId[]) =>
	ids.filter((id) => !(id === "repeat" && settings.sets.loops === 0));

/** 1拍の分割の呼び名 */
export const SUBDIVISION_NAMES: Record<number, string> = {
	1: "quarter",
	2: "8th",
	3: "triplet",
	4: "16th",
	5: "quintuplet",
	6: "sextuplet",
};

export const signed = (v: number) => (v > 0 ? `+${v}` : String(v));

/** 選んでいる値を変えると、何がどうなるか */
export const consequence = (id: ParamId, props: LcdContentProps): string[] => {
	const d = derive(props);
	const { settings } = props;
	switch (id) {
		case "bpm":
			return d.bare ? [] : [`${d.start} → ${d.end ?? "∞"} bpm`, `total ${d.totalText}`];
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
			return [`${settings.beatsPerBar} / ${settings.beatUnit}`];
		default:
			return [];
	}
};
