import { css } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { useTune } from "../../../shared/tune/tune";
import { VOLUME_FRAME, VOLUME_SEGMENTS } from "../assets/shapes";

/** もとの絵の大きさと、セグメントの帯の左右 */
const ART = { w: 229, h: 34, from: 27, to: 218 };
const W = 166;
/** 絵は細いので、指で触れる高さは広げておく */
const HIT_H = 44;

/** 音量。LCD の右下の張り出しに置く。タップするか、横になぞって変える */
export const LcdVolume = ({ value, steps, onChange }: { value: number; steps: number; onChange: (v: number) => void }) => {
	const tune = useTune();
	const fromPointer = (e: React.PointerEvent) => {
		const r = e.currentTarget.getBoundingClientRect();
		const x = ((e.clientX - r.left) / r.width) * ART.w;
		const v = Math.round(((x - ART.from) / (ART.to - ART.from)) * steps);
		onChange(Math.min(steps, Math.max(0, v)));
	};
	return (
		<div
			className={css({ position: "absolute", right: "15px", bottom: "11px", display: "flex", alignItems: "center", touchAction: "none", cursor: "pointer" })}
			style={{ width: W, height: HIT_H }}
			role="slider"
			aria-label="volume"
			aria-valuemin={0}
			aria-valuemax={steps}
			aria-valuenow={value}
			onPointerDown={(e) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				fromPointer(e);
			}}
			onPointerMove={(e) => {
				if (e.buttons) fromPointer(e);
			}}
		>
			<svg width={W} height={(W * ART.h) / ART.w} viewBox={`0 0 ${ART.w} ${ART.h}`} aria-hidden>
				<defs>
					<pattern id="vol-dots" width={5} height={5} patternUnits="userSpaceOnUse">
						<circle cx={1.25} cy={1.25} r={0.8} fill="white" />
						<circle cx={3.75} cy={3.75} r={0.8} fill="white" />
					</pattern>
				</defs>
				{VOLUME_SEGMENTS.map((d, i) => (
					<InsetPath
						key={i}
						d={d}
						strokeWidth={2}
						fill={i < value || !tune.brushHalftone ? "white" : "url(#vol-dots)"}
						fillOpacity={i < value ? 1 : tune.brushHalftone ? 0.5 : 0}
					/>
				))}
				<InsetPath d={VOLUME_FRAME} />
			</svg>
			{tune.brushMicro && (
				<span className={css({ position: "absolute", right: 0, top: 0, fontFamily: "michroma", fontSize: "5.5px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.35)" })}>
					level {String(value).padStart(2, "0")}
				</span>
			)}
		</div>
	);
};
