import { css } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { glowStyle, useTune } from "../../../shared/tune/tune";

// view-bpm: (-4.19,392)。7セグは選択中の値、右下のラベルはその単位（通常は bpm）
// 7セグの高さ 62.827 / 54.79
const SEG_SCALE = 1.1467;

export const BpmView = ({
	value,
	unit,
	color = "white",
}: {
	value: string;
	unit: string;
	/** 値を選んでいるときは選択色 */
	color?: string;
}) => (
	<div
		className={css({
			position: "absolute",
			left: "-4.19px",
			top: "392px",
			display: "flex",
			alignItems: "flex-end",
			gap: "6.88px",
		})}
		style={glowStyle(useTune(), "display")}
	>
		<div className={css({ p: "4.586px", display: "flex" })}>
			<SevenSeg value={value} scale={SEG_SCALE} onColor={color} />
		</div>
		<p
			className={css({
				fontFamily: "michroma",
				fontSize: "20.639px",
				letterSpacing: "2.0639px",
				whiteSpace: "nowrap",
				lineHeight: "normal",
			})}
			style={{ color }}
		>
			{unit}
		</p>
	</div>
);
