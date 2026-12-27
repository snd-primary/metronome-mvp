import { css, cx } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import type { Playback } from "../../metronome/hooks/useMetronome";
import { LCD_STEP } from "../assets/shapes";
import { FOOT_SEG_OFF } from "./BpmView";
import { text, tiny } from "./lcd/styles";

const SCALE = 0.55;

/** 小節のカウンター（3桁）。LCD の右下、音量の上に置き、下端を BPM の7セグとそろえる */
export const BarCounter = ({ playback }: { playback: Playback }) => {
	const n = playback.started ? playback.pos.bar + 1 : 0;
	return (
		<div
			className={cx(text, css({ position: "absolute", right: "18px", display: "flex", alignItems: "flex-end", gap: "8px", pointerEvents: "none" }))}
			style={{ bottom: LCD_STEP + 18.6 }}
		>
			<span className={tiny}>bar</span>
			{/* 1000 小節からは、幅が変わらないように縮める */}
			<SevenSeg value={String(n).padStart(3, " ")} scale={n > 999 ? SCALE * 0.74 : SCALE} offColor={FOOT_SEG_OFF} className={css({ display: "block" })} />
		</div>
	);
};
