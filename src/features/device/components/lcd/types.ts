import type { Playback } from "../../../metronome/hooks/useMetronome";
import type { LcdPanel, ParamId, Settings } from "../../../metronome/model/params";

/**
 * LCD の中身の案（playground の look > lcd concept で切り替える）
 * - current: いまの Figma どおり
 * - focus: 状態ごとに大きいものを1つだけ出す
 * - readout: どの状態でも同じ位置に並ぶ計器のグリッド
 * - readoutFocus: 小さい計器の列を常に置き、下に大事なものを1つ大きく（折衷案 H1）
 * - focusReadout: ふだんは focus、編集のときだけ readout（折衷案 H2）
 * - score: 練習全体の帯が主役（候補から外したが、コードは残してある）
 */
export const LCD_CONCEPTS = ["current", "focus", "readout", "readoutFocus", "focusReadout", "score"] as const;
export type LcdConcept = (typeof LCD_CONCEPTS)[number];

export type LcdContentProps = {
	settings: Settings;
	panel: LcdPanel | null;
	playing: boolean;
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
