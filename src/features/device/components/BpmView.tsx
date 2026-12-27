import { css } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { LCD_STEP } from "../assets/shapes";

// LCD の左下。7セグは選択中の値、右下のラベルはその単位（通常は bpm）
// 大きさは time の7セグとそろえる
const SEG_SCALE = 0.95;
// 消灯。LCD の地の色（設定中・practice）が変わっても沈まないよう、白を薄く重ねる
export const FOOT_SEG_OFF = "rgba(255,255,255,0.15)";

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
			left: "18px",
			display: "flex",
			alignItems: "flex-end",
			gap: "6.88px",
		})}
		style={{ bottom: LCD_STEP + 14 }}
	>
		<div className={css({ p: "4.586px", display: "flex" })}>
			<SevenSeg value={value} scale={SEG_SCALE} onColor={color} offColor={FOOT_SEG_OFF} />
		</div>
		<p
			className={css({
				fontFamily: "michroma",
				fontSize: "17px",
				letterSpacing: "1.7px",
				whiteSpace: "nowrap",
				lineHeight: "normal",
			})}
			style={{ color }}
		>
			{unit}
		</p>
	</div>
);
