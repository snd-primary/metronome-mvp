import { useContext } from "react";
import { css } from "../../../../styled-system/css";
import { useTune } from "../../../shared/tune/tune";
import { DIAL, DIAL_R, PLAY_BUTTON, SPEAKER_HOLES, TAP_BUTTON } from "../assets/shapes";
import { LayoutContext, ROOT_W, useLcdFace } from "../layout";

/** face（金属のフレーム）の縁の線。LCD・ダイアル・ボタンをはめ込む穴と、スピーカーの穴の輪郭をなぞる */
export const FaceOutline = () => {
	const { h, controlsY } = useContext(LayoutContext);
	const lcd = useLcdFace();
	const { faceStroke, faceStrokeW } = useTune();
	if (faceStrokeW <= 0) return null;
	return (
		<svg
			className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" })}
			width={ROOT_W}
			height={h}
			viewBox={`0 0 ${ROOT_W} ${h}`}
			fill="none"
			stroke={faceStroke}
			strokeWidth={faceStrokeW}
			aria-hidden
		>
			<path d={lcd.path} transform={`translate(${lcd.left} ${lcd.top})`} />
			<g transform={`translate(0 ${controlsY})`}>
				<circle cx={DIAL.x} cy={DIAL.y} r={DIAL_R} />
				<path d={PLAY_BUTTON} />
				<path d={TAP_BUTTON} />
				<path d={SPEAKER_HOLES} />
			</g>
		</svg>
	);
};
