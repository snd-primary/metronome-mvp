import { useState } from "react";
import { css } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import {
	PLAY_INNER,
	PLAY_OUTER,
	TAP_INNER,
	TAP_OUTER,
	VOLUME_FRAME,
	VOLUME_SEGMENTS,
} from "../assets/shapes";

const labelStyle = css({
	position: "absolute",
	fontFamily: "michroma",
	fontSize: "10px",
	letterSpacing: "1.6px",
	whiteSpace: "nowrap",
	pointerEvents: "none",
	transition: "color 60ms",
});

const hitStyle = css({
	position: "absolute",
	cursor: "pointer",
	touchAction: "manipulation",
	WebkitTapHighlightColor: "transparent",
	overflow: "visible",
});

/** 押している間だけ内側を光らせる */
const usePress = () => {
	const [pressed, setPressed] = useState(false);
	return {
		pressed,
		bind: {
			onPointerDown: () => setPressed(true),
			onPointerUp: () => setPressed(false),
			onPointerLeave: () => setPressed(false),
			onPointerCancel: () => setPressed(false),
		},
	};
};

// play/pause: frame (151,490) 234×186
export const PlayButton = ({
	playing,
	onPress,
}: {
	playing: boolean;
	onPress: () => void;
}) => {
	const { pressed, bind } = usePress();
	const lit = pressed;
	return (
		<div
			className={css({ position: "absolute", left: "151px", top: "490px", w: "234px", h: "186px", pointerEvents: "none" })}
		>
			<svg
				className={hitStyle}
				style={{ left: 22.14, top: 0, pointerEvents: "none" }}
				width={212}
				height={186}
				viewBox="0 0 212 186"
			>
				<path
					d={PLAY_OUTER}
					fill="black"
					pointerEvents="fill"
					onPointerDown={(e) => {
						bind.onPointerDown();
						e.preventDefault();
						onPress();
					}}
					onPointerUp={bind.onPointerUp}
					onPointerLeave={bind.onPointerLeave}
					onPointerCancel={bind.onPointerCancel}
				/>
				<InsetPath d={PLAY_OUTER} />
				<g transform="translate(47.03 14)" pointerEvents="none">
					<InsetPath
						d={PLAY_INNER}
						strokeWidth={0.7}
						fill="white"
						fillOpacity={lit ? 1 : playing ? 0.08 : 0}
					/>
				</g>
			</svg>
			<p
				className={labelStyle}
				style={{ left: 117, top: 66, color: lit ? "black" : "white" }}
			>
				play/pause
			</p>
		</div>
	);
};

// tap tempo: frame (210,641) 176×144
export const TapTempoButton = ({ onTap }: { onTap: () => void }) => {
	const { pressed, bind } = usePress();
	return (
		<div
			className={css({ position: "absolute", left: "210px", top: "641px", w: "176px", h: "144px", pointerEvents: "none" })}
		>
			<svg
				className={hitStyle}
				style={{ left: 5.03, top: 0, pointerEvents: "none" }}
				width={171}
				height={144}
				viewBox="0 0 171 144"
			>
				<path
					d={TAP_OUTER}
					fill="black"
					pointerEvents="fill"
					onPointerDown={(e) => {
						bind.onPointerDown();
						e.preventDefault();
						onTap();
					}}
					onPointerUp={bind.onPointerUp}
					onPointerLeave={bind.onPointerLeave}
					onPointerCancel={bind.onPointerCancel}
				/>
				<InsetPath d={TAP_OUTER} />
				<g transform="translate(27.2 18)" pointerEvents="none">
					<InsetPath d={TAP_INNER} fill="white" fillOpacity={pressed ? 1 : 0} />
				</g>
			</svg>
			<p
				className={labelStyle}
				style={{ left: 62, top: 83, color: pressed ? "black" : "white" }}
			>
				tap tempo
			</p>
		</div>
	);
};

// volume: (157,796) 229×34
export const VolumeSlider = ({
	value,
	steps,
	onChange,
}: {
	value: number;
	steps: number;
	onChange: (v: number) => void;
}) => {
	const fromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
		const r = e.currentTarget.getBoundingClientRect();
		const x = ((e.clientX - r.left) / r.width) * 229;
		// セグメントの帯はおよそ x=27〜218
		const v = Math.round(((x - 27) / (218 - 27)) * steps);
		onChange(Math.min(steps, Math.max(0, v)));
	};
	return (
		<svg
			className={css({ position: "absolute", left: "157px", top: "796px", touchAction: "none", cursor: "pointer" })}
			width={229}
			height={34}
			viewBox="0 0 229 34"
			onPointerDown={(e) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				fromPointer(e);
			}}
			onPointerMove={(e) => {
				if (e.buttons) fromPointer(e);
			}}
			aria-label={`volume ${value}`}
		>
			<path d={VOLUME_FRAME} fill="black" />
			{VOLUME_SEGMENTS.map((d, i) => (
				<InsetPath key={i} d={d} strokeWidth={2} fill="white" fillOpacity={i < value ? 1 : 0} />
			))}
			<InsetPath d={VOLUME_FRAME} />
		</svg>
	);
};
