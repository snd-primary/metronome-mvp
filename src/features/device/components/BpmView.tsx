import { css } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";
import { LCD_STEP } from "../assets/shapes";
import { NoteGlyph } from "./NoteGlyph";

// LCD の左下。7セグは選択中の値、右下のラベルはその単位（通常は bpm）
// 大きさは time の7セグとそろえる
const SEG_SCALE = 0.95;
// 消灯。LCD の地の色（設定中・practice）が変わっても沈まないよう、白を薄く重ねる
export const FOOT_SEG_OFF = "rgba(255,255,255,0.15)";

export const BpmView = ({
	value,
	unit,
	note,
	color = "white",
}: {
	value: string;
	unit: string;
	/** 1拍と数える音符（拍子の分母）。単位の上に出す。BPM と関係ない値のときは渡さない */
	note?: number;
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
			// スワイプは下の面（LcdPager）が受ける
			pointerEvents: "none",
		})}
		style={{ bottom: LCD_STEP + 14 }}
	>
		<div className={css({ p: "4.586px", display: "flex" })}>
			<SevenSeg value={value} scale={SEG_SCALE} onColor={color} offColor={FOOT_SEG_OFF} />
		</div>
		<p
			className={css({
				display: "flex",
				flexDir: "column",
				gap: "5px",
				fontFamily: "michroma",
				fontSize: "17px",
				letterSpacing: "1.7px",
				whiteSpace: "nowrap",
				lineHeight: "normal",
			})}
			style={{ color }}
		>
			{note !== undefined && <NoteGlyph unit={note} height={25} />}
			{unit}
		</p>
	</div>
);
