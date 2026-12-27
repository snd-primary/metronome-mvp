import { useState } from "react";
import { css } from "../../../../styled-system/css";
import { RubberPad } from "./RubberPad";
import { useTune } from "../../../shared/tune/tune";
import { PLAY_BUTTON, SPARE_BUTTON, TAP_BUTTON } from "../assets/shapes";
import { FACE_H, ROOT_W } from "../layout";

/** 3つのボタンの文字をそろえる位置（face の座標） */
const LABEL_X = 328;

const labelStyle = css({
	position: "absolute",
	transform: "translate(-50%, -50%)",
	fontFamily: "michroma",
	fontSize: "10px",
	letterSpacing: "1.6px",
	whiteSpace: "nowrap",
	pointerEvents: "none",
	transition: "color 60ms",
});

const layer = css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" });

/** 物理ボタン1つ。外形は face の座標で描き、押した瞬間に動く。押しているあいだは面が白く光る */
const FaceButton = ({
	id,
	d,
	y,
	label,
	onPress,
	playing = false,
	primary = false,
}: {
	id: string;
	d: string;
	/** 文字の中心の高さ */
	y: number;
	label: string;
	onPress: () => void;
	playing?: boolean;
	/** 再生ボタン。アクセント色とゴムパッドの案の対象 */
	primary?: boolean;
}) => {
	const [pressed, setPressed] = useState(false);
	const release = () => setPressed(false);
	const tune = useTune();
	const pad = primary ? tune.playPad : "none";
	const accent = primary && tune.brushAccent ? tune.accentColor : undefined;
	const dots = tune.brushHalftone && !pressed;
	// 面の塗り: 押下 = 白。案に応じて、アクセント色のベタ / 網点 / 両方（色つきの網点）
	const face = pressed
		? { fill: "white", fillOpacity: 1 }
		: dots
			? { fill: `url(#${id}-dots)`, fillOpacity: primary ? (playing ? 1 : 0.6) : 0.3 }
			: accent
				? { fill: accent, fillOpacity: 1 }
				: { fill: "white", fillOpacity: playing ? 0.12 : 0 };
	const labelDark = pad === "none" && (pressed || (!!accent && !dots));
	const onDots = pad === "none" ? dots : pad === "halftone";
	return (
		<>
			<svg className={layer} width={ROOT_W} height={FACE_H} viewBox={`0 0 ${ROOT_W} ${FACE_H}`}>
				<defs>
					<pattern id={`${id}-dots`} width={5} height={5} patternUnits="userSpaceOnUse">
						<circle cx={1.25} cy={1.25} r={0.8} fill={accent ?? "white"} />
						<circle cx={3.75} cy={3.75} r={0.8} fill={accent ?? "white"} />
					</pattern>
				</defs>
				<path
					d={d}
					fill="black"
					role="button"
					aria-label={label}
					className={css({ cursor: "pointer", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" })}
					pointerEvents="fill"
					onPointerDown={(e) => {
						setPressed(true);
						e.preventDefault();
						onPress();
					}}
					onPointerUp={release}
					onPointerLeave={release}
					onPointerCancel={release}
				/>
				<g pointerEvents="none">
					{pad === "none" ? <path d={d} {...face} /> : <RubberPad d={d} kind={pad} pressed={pressed} playing={playing} />}
				</g>
			</svg>
			<p
				className={labelStyle}
				style={{
					left: LABEL_X,
					top: y,
					color: labelDark ? "black" : "white",
					// 網点の上でも読めるように、文字の下だけ黒く抜く
					background: onDots ? "black" : undefined,
					padding: onDots ? "2px 4px" : undefined,
				}}
			>
				{label}
			</p>
		</>
	);
};

export const PlayButton = ({ playing, onPress }: { playing: boolean; onPress: () => void }) => (
	<FaceButton id="play" d={PLAY_BUTTON} y={605.5} label="play/pause" onPress={onPress} playing={playing} primary />
);

export const TapTempoButton = ({ onTap }: { onTap: () => void }) => (
	<FaceButton id="tap" d={TAP_BUTTON} y={725.5} label="tap tempo" onPress={onTap} />
);

/** 一番下。まだ何も割り当てていないので、形だけ置く */
export const SpareButton = () => (
	<svg className={layer} width={ROOT_W} height={FACE_H} viewBox={`0 0 ${ROOT_W} ${FACE_H}`} aria-hidden>
		<path d={SPARE_BUTTON} fill="black" />
	</svg>
);
