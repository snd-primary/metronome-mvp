import { css } from "../../../../styled-system/css";
import type { Cutout } from "../../../shared/tune/tune";

/** 画面の px での大きさと上端からの位置。island は iPhone 16/17 Pro、punch は一般的な Android の目安 */
const SHAPE = {
	island: { w: 126, h: 37, top: 14 },
	punch: { w: 26, h: 26, top: 16 },
};

/** カメラの切り欠きの見本（TUNE.cutout）。LCD の中身がカメラに隠れないかを見るためのもの */
export const CameraCutout = ({ kind, scale }: { kind: Cutout; scale: number }) => {
	if (kind === "none") return null;
	const s = SHAPE[kind];
	return (
		<div
			className={css({ position: "absolute", left: "50%", bg: "black", rounded: "999px", outline: "0.5px solid rgba(255,255,255,0.25)", pointerEvents: "none" })}
			style={{ width: s.w / scale, height: s.h / scale, top: s.top / scale, transform: "translateX(-50%)" }}
			aria-hidden
		/>
	);
};
