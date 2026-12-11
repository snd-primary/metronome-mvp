import { PANEL_ROWS, type LcdPanel, type ParamId, type Settings } from "../metronome/model/params";
import type { LcdConcept } from "./components/lcd/types";

/**
 * 矢印キーでの選択の移動（LCD の外に置く仮の ◀ ▶ / ▲ ▼ キー）。
 * ◀ ▶ = 同じ行の前後の項目、▲ ▼ = 上下の行。ダイアルは選んだ値を変える。
 */

export const ARROW_MODES = ["none", "lr", "4way"] as const;
export type ArrowMode = (typeof ARROW_MODES)[number];
export type Dir = "left" | "right" | "up" | "down";

/** 回数∞のときは repeat を飛ばす */
const withoutRepeat = (rows: ParamId[][], s: Settings) =>
	rows
		.map((r) => r.filter((id) => !(id === "repeat" && s.sets.loops === 0)))
		.filter((r) => r.length > 0);

/** 案と開いているキーごとの、画面上の並び（行ごと） */
export const navRows = (concept: LcdConcept, panel: LcdPanel | null, s: Settings): ParamId[][] => {
	// グリッドの案は、キーに関係なく全部のマスを動ける
	if (concept === "readout" || concept === "readoutFocus" || (concept === "focusReadout" && panel)) {
		return withoutRepeat(
			[
				["bpm", "beatsPerBar", "subdivision"],
				["playBars", "restBars", "loops", "repeat", "bpmStep"],
			],
			s,
		);
	}
	if (!panel) return [];
	if (panel !== "sets") return [PANEL_ROWS[panel]];
	switch (concept) {
		case "current":
			// 帯 / チップ / 右の列
			return withoutRepeat([["playBars", "restBars"], ["bpm", "loops", "bpmStep"], ["repeat"]], s);
		case "score":
			// 回数（上） / 帯 / BPM の数字（下）
			return withoutRepeat([["loops", "repeat"], ["playBars", "restBars"], ["bpmStep"]], s);
		default:
			return withoutRepeat([PANEL_ROWS.sets], s);
	}
};

/** グリッドの案は、キーを開かなくても矢印で選べる */
export const navWithoutPanel = (concept: LcdConcept) =>
	concept === "readout" || concept === "readoutFocus";

/**
 * 次に選ぶ項目。何も選んでいない（または並びにない）ときは、開いているキーの最初の項目、
 * なければ並びの最初。端では止まる。
 */
export const moveSelection = (
	rows: ParamId[][],
	selected: ParamId | null,
	dir: Dir,
	first: ParamId | null,
): ParamId | null => {
	if (rows.length === 0) return null;
	let r = -1;
	let c = -1;
	rows.forEach((row, ri) => {
		const ci = selected ? row.indexOf(selected) : -1;
		if (ci >= 0) [r, c] = [ri, ci];
	});
	if (r < 0) return first && rows.some((row) => row.includes(first)) ? first : rows[0][0];

	if (dir === "left" || dir === "right") {
		// 行をまたいで前後に送る
		const flat = rows.flat();
		const i = flat.indexOf(rows[r][c]);
		const j = Math.min(flat.length - 1, Math.max(0, i + (dir === "right" ? 1 : -1)));
		return flat[j];
	}
	const nr = Math.min(rows.length - 1, Math.max(0, r + (dir === "down" ? 1 : -1)));
	return rows[nr][Math.min(c, rows[nr].length - 1)];
};
