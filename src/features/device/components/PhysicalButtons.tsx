import { useState } from "react";
import { css } from "../../../../styled-system/css";
import { RubberPad } from "./RubberPad";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { useTune } from "../../../shared/tune/tune";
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

/** 網点の面（brushHalftone）で使う SVG パターン */
const DotPattern = ({ id, color = "white" }: { id: string; color?: string }) => (
	<defs>
		<pattern id={id} width={5} height={5} patternUnits="userSpaceOnUse">
			<circle cx={1.25} cy={1.25} r={0.8} fill={color} />
			<circle cx={3.75} cy={3.75} r={0.8} fill={color} />
		</pattern>
	</defs>
);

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

// play/pause: frame (151,503) 234×186
export const PlayButton = ({
	playing,
	onPress,
}: {
	playing: boolean;
	onPress: () => void;
}) => {
	const { pressed, bind } = usePress();
	const tune = useTune();
	const lit = pressed;
	// 面の塗り: 押下 = 白。案に応じて、アクセント色のベタ / 網点 / 両方（色つきの網点）
	const accent = tune.brushAccent ? tune.accentColor : undefined;
	const face = lit
		? { fill: "white", fillOpacity: 1 }
		: tune.brushHalftone
			? { fill: "url(#play-dots)", fillOpacity: playing ? 1 : 0.6 }
			: accent
				? { fill: accent, fillOpacity: 1 }
				: { fill: "white", fillOpacity: playing ? 0.08 : 0 };
	const pad = tune.playPad;
	const labelDark = pad === "none" && (lit || (!!accent && !tune.brushHalftone));
	const onDots = pad === "none" ? tune.brushHalftone : pad === "halftone";
	return (
		<div
			className={css({ position: "absolute", left: "151px", top: "503px", w: "234px", h: "186px", pointerEvents: "none" })}
		>
			<svg
				className={hitStyle}
				style={{ left: 22.14, top: 0, pointerEvents: "none" }}
				width={212}
				height={186}
				viewBox="0 0 212 186"
			>
				<DotPattern id="play-dots" color={accent} />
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
					{pad === "none" ? (
						<InsetPath
							d={PLAY_INNER}
							strokeWidth={0.7}
							fill={face.fill}
							fillOpacity={face.fillOpacity}
						/>
					) : (
						<RubberPad d={PLAY_INNER} kind={pad} pressed={pressed} playing={playing} />
					)}
				</g>
			</svg>
			<p
				className={labelStyle}
				style={{
					left: 117,
					top: 66,
					color: labelDark ? "black" : "white",
					// 網点の上でも読めるように、文字の下だけ黒く抜く
					background: onDots && !(pad === "none" && lit) ? "black" : undefined,
					padding: onDots ? "2px 4px" : undefined,
					margin: onDots ? "-2px -4px" : undefined,
				}}
			>
				play/pause
			</p>
		</div>
	);
};

// tap tempo: frame (210,641) 176×144
export const TapTempoButton = ({ onTap }: { onTap: () => void }) => {
	const { pressed, bind } = usePress();
	const tune = useTune();
	const dots = tune.brushHalftone && !pressed;
	return (
		<div
			className={css({ position: "absolute", left: "210px", top: "654px", w: "176px", h: "144px", pointerEvents: "none" })}
		>
			<svg
				className={hitStyle}
				style={{ left: 5.03, top: 0, pointerEvents: "none" }}
				width={171}
				height={144}
				viewBox="0 0 171 144"
			>
				<DotPattern id="tap-dots" />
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
					<InsetPath
						d={TAP_INNER}
						fill={dots ? "url(#tap-dots)" : "white"}
						fillOpacity={pressed ? 1 : dots ? 0.3 : 0}
					/>
				</g>
			</svg>
			<p
				className={labelStyle}
				style={{
					left: 62,
					top: 83,
					color: pressed ? "black" : "white",
					background: dots ? "black" : undefined,
					padding: tune.brushHalftone ? "2px 4px" : undefined,
					margin: tune.brushHalftone ? "-2px -4px" : undefined,
				}}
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
	const tune = useTune();
	return (
		<svg
			className={css({ position: "absolute", left: "157px", top: "809px", touchAction: "none", cursor: "pointer" })}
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
			<DotPattern id="vol-dots" />
			<path d={VOLUME_FRAME} fill="black" />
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
	);
};
