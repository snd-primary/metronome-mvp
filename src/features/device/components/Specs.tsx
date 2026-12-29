import { css, cx } from "../../../../styled-system/css";
import type { Settings } from "../../metronome/model/params";
import { isBareSets, SETS_NAME } from "../../metronome/model/sets";
import { LCD_STEP } from "../assets/shapes";
import { text } from "./lcd/styles";

const LINE = "0.5px solid rgba(255,255,255,0.28)";

/** 拍子・分割・音色・practice を 2×2 にまとめたもの。LCD の下の帯で、BPM と小節のカウンターのあいだに置く。文字だけ（枠はボタンと紛れる） */
export const Specs = ({ settings }: { settings: Settings }) => {
	const cells = [
		{ k: "meter", v: `${settings.beatsPerBar} / ${settings.beatUnit}`, on: true },
		{ k: "note", v: `${settings.subdivision} / beat`, on: true },
		{ k: "sound", v: settings.voice as string, on: true },
		{ k: SETS_NAME, v: SETS_NAME, on: !isBareSets(settings.sets) },
	];
	return (
		<div
			className={cx(
				text,
				css({ position: "absolute", left: "184px", w: "100px", h: "50px", display: "grid", gridTemplateColumns: "46px 54px", gridTemplateRows: "1fr 1fr", pointerEvents: "none" }),
			)}
			style={{ bottom: LCD_STEP + 18.6 }}
		>
			{cells.map((c, i) => (
				<div
					key={c.k}
					className={css({ display: "flex", alignItems: "center", justifyContent: "center", fontSize: "8px", letterSpacing: "0.4px", color: "white" })}
					style={{ borderLeft: i % 2 ? LINE : undefined, borderTop: i > 1 ? LINE : undefined }}
				>
					<span className={css({ position: "relative" })}>
						{c.v}
						{/* 切ってあるものは斜線で消す */}
						{!c.on && (
							<svg className={css({ position: "absolute", left: "-4px", top: "-1px", overflow: "visible" })} style={{ width: "calc(100% + 8px)", height: "calc(100% + 2px)" }} viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="off">
								<path d="M0 100L100 0" stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" />
							</svg>
						)}
					</span>
				</div>
			))}
		</div>
	);
};
