import type { Playback } from "../../../metronome/hooks/useMetronome";
import type { LcdPanel, ParamId, Settings } from "../../../metronome/model/params";

/**
 * LCD の中身の案（playground の look > lcd concept で切り替える）
 * - current: いまの Figma どおり
 * - focus: 状態ごとに大きいものを1つだけ出す
 * - score: 練習全体の帯（ループの並び）が主役
 * - readout: どの状態でも同じ位置に並ぶ計器のグリッド
 */
export const LCD_CONCEPTS = ["current", "focus", "score", "readout"] as const;
export type LcdConcept = (typeof LCD_CONCEPTS)[number];

export type LcdContentProps = {
	settings: Settings;
	panel: LcdPanel | null;
	selected: ParamId | null;
	playback: Playback;
	elapsed: number;
	startBpm: number;
	flash: boolean;
	onSelect: (id: ParamId) => void;
	onTurn: (id: ParamId, delta: number) => void;
	onReset: () => void;
};

/** LCD の中で文字を置ける範囲（左上の四角い部分） */
export const AREA = { left: 14, top: 12, w: 358, h: 162 };
