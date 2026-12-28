import { css } from "../../../../styled-system/css";
import { HOLE_R, holes } from "../assets/shapes";
import { FACE_H, ROOT_W } from "../layout";

/** ボタンの下のスピーカーの穴。見た目だけで、機能はない */
export const SpeakerHoles = ({ stretch }: { stretch: number }) => (
	<svg
		className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" })}
		width={ROOT_W + stretch}
		height={FACE_H}
		viewBox={`0 0 ${ROOT_W + stretch} ${FACE_H}`}
		aria-hidden
	>
		{holes(stretch).map(({ x, y }) => (
			<circle key={`${x},${y}`} cx={x} cy={y} r={HOLE_R} />
		))}
	</svg>
);
