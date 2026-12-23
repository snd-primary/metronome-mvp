import { css } from "../../../../styled-system/css";
import { CONTROLS_H, ROOT_W } from "../layout";

/** 細部の密度の案（brushMicro）: 極小の文字を、空いている場所に置く。いまの設定から出る値だけを書く */
export const MicroLabels = ({ volume }: { volume: number }) => (
	<svg
		className={css({ position: "absolute", inset: 0, pointerEvents: "none", fontFamily: "michroma" })}
		width={ROOT_W}
		height={CONTROLS_H}
		fontSize={5.5}
		letterSpacing={0.7}
		aria-hidden
	>
		<text x={372} y={805} textAnchor="end" fill="rgba(255,255,255,0.35)">
			02 level {String(volume).padStart(2, "0")}
		</text>
	</svg>
);
