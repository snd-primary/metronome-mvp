import { css, cx } from "../../../../../styled-system/css";
import { SETS_NAME } from "../../../metronome/model/sets";
import { text } from "./styles";

/** LCD の左上: いまのモード。ふだんは控えめに、practice のときは白くはっきり出す */
export const ModeLabel = ({ practice }: { practice: boolean }) => (
	<span
		className={cx(text, css({ fontSize: "7.5px", letterSpacing: "0.75px" }))}
		style={{ color: practice ? "white" : "rgba(255,255,255,0.55)" }}
	>
		{practice ? SETS_NAME : "metro"} mode
	</span>
);
