import { css } from "../../../../../styled-system/css";

export const text = css({ fontFamily: "michroma", whiteSpace: "nowrap", lineHeight: "normal" });
export const tiny = css({ fontSize: "7px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.55)" });
export const mid = css({ fontSize: "10px", letterSpacing: "1px", color: "rgba(255,255,255,0.8)" });
export const plain = css({ cursor: "pointer", p: 0, bg: "transparent", border: "none", color: "inherit", font: "inherit" });
export const area = css({ position: "absolute", left: "14px", top: "12px", w: "358px", h: "162px", color: "white" });

/** Rest の斜線（Figma の rest アセットに合わせた間隔） */
export const REST_HATCH =
	"repeating-linear-gradient(124deg, rgba(255,255,255,0.75) 0 0.8px, transparent 0.8px 3.31px)";
