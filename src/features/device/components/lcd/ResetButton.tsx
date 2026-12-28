import { css, cx } from "../../../../../styled-system/css";
import { plain, text } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 時間と小節数を0に戻すボタン（SETS 中は頭に戻る）。
 * 元に戻せないので、止まっていて、戻すものがあるときだけ出す。枠のまわりの余白も押せる
 */
export const ResetButton = ({ p, className }: { p: LcdContentProps; className?: string }) => {
	if (p.playing || !(p.playback.started || p.elapsed > 0)) return null;
	return (
		<button type="button" onClick={p.onReset} className={cx(plain, text, css({ px: "8px", py: "10px", mx: "-8px", my: "-10px" }), className)}>
			<span
				className={css({
					display: "flex",
					alignItems: "center",
					h: "16px",
					px: "7px",
					border: "0.75px solid rgba(255,255,255,0.7)",
					rounded: "3px",
					fontSize: "8px",
					letterSpacing: "0.7px",
					color: "white",
				})}
			>
				reset
			</span>
		</button>
	);
};
