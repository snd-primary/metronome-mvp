import type { CSSProperties } from "react";

/** いま触れているもの・いま鳴っているものの色（これまでの選択色と同じ） */
export const ACCENT = "#f6ff75";
export const FONT = '"Michroma", sans-serif';

/** 極小の文字 */
export const micro: CSSProperties = {
	fontFamily: FONT,
	fontSize: 7,
	letterSpacing: "0.1em",
	lineHeight: 1,
	textTransform: "lowercase",
	whiteSpace: "nowrap",
};

/** 45°の網点（Rest・消灯の面） */
export const dots = (alpha = 0.7, pitch = 3): CSSProperties => {
	const dot = `radial-gradient(circle, rgba(255,255,255,${alpha}) 0 0.7px, transparent 0.95px)`;
	return {
		backgroundImage: `${dot}, ${dot}`,
		backgroundSize: `${pitch}px ${pitch}px, ${pitch}px ${pitch}px`,
		backgroundPosition: `0 0, ${pitch / 2}px ${pitch / 2}px`,
	};
};
