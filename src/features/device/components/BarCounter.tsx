import { css, cx } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { useTune } from "../../../shared/tune/tune";
import type { Playback } from "../../metronome/hooks/useMetronome";
import { LCD_STEP } from "../assets/shapes";
import { FOOT_SEG_OFF } from "./BpmView";
import { text, tiny } from "./lcd/styles";

const SCALE = 0.55;

/** タリーランプ。再生中は点きっぱなしにする（拍では明滅させない）。消灯の色は7セグの消灯と同じ */
const Tally = ({ on }: { on: boolean }) => {
	const { tallyColor } = useTune();
	return (
		<span
			className={css({ w: "10px", h: "10px", rounded: "full" })}
			style={on ? { background: tallyColor, boxShadow: `0 0 6px ${tallyColor}` } : { background: FOOT_SEG_OFF }}
			role="img"
			aria-label={on ? "再生中" : "停止中"}
		/>
	);
};

/** 小節のカウンター（3桁）。LCD の右下、音量の上に置き、下端を BPM の7セグとそろえる。数字の左にタリーランプ */
export const BarCounter = ({ playback, playing }: { playback: Playback; playing: boolean }) => {
	const n = playback.started ? playback.pos.bar + 1 : 0;
	return (
		<div
			className={cx(text, css({ position: "absolute", right: "18px", display: "flex", alignItems: "flex-end", gap: "8px", pointerEvents: "none" }))}
			style={{ bottom: LCD_STEP + 18.6 }}
		>
			<span className={css({ alignSelf: "stretch", display: "flex", flexDir: "column", alignItems: "center", justifyContent: "space-between" })}>
				<Tally on={playing} />
				<span className={tiny}>bar</span>
			</span>
			{/* 1000 小節からは、幅が変わらないように縮める */}
			<SevenSeg value={String(n).padStart(3, " ")} scale={n > 999 ? SCALE * 0.74 : SCALE} offColor={FOOT_SEG_OFF} className={css({ display: "block" })} />
		</div>
	);
};
