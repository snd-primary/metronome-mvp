import { css } from "../../../../styled-system/css";
import { HOLES, HOLE_R } from "../assets/shapes";
import { FACE_H, ROOT_W } from "../layout";

/** ボタンの下のスピーカーの穴。見た目だけで、機能はない */
export const SpeakerHoles = () => (
	<svg
		className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" })}
		width={ROOT_W}
		height={FACE_H}
		viewBox={`0 0 ${ROOT_W} ${FACE_H}`}
		aria-hidden
	>
		{HOLES.map(({ x, y }) => (
			<circle key={`${x},${y}`} cx={x} cy={y} r={HOLE_R} />
		))}
	</svg>
);
