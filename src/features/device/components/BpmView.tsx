import { css } from "../../../../styled-system/css";
import { SevenSeg } from "../../../shared/ui/SevenSeg";

// view-bpm: (0,389)。7セグは選択中の値、右下のラベルはその単位（通常は bpm）
export const BpmView = ({ value, unit }: { value: string; unit: string }) => (
	<div className={css({ position: "absolute", left: 0, top: "389px", h: "63px" })}>
		<SevenSeg value={value} className={css({ position: "absolute", left: "4px", top: "4px" })} />
		<p
			className={css({
				position: "absolute",
				left: "113px",
				top: "43px",
				fontFamily: "michroma",
				fontSize: "17px",
				letterSpacing: "0.68px",
				color: "white",
				whiteSpace: "nowrap",
				lineHeight: "normal",
			})}
		>
			{unit}
		</p>
	</div>
);
