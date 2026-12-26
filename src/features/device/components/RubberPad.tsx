import type { PadStyle } from "../../../shared/tune/tune";
import { InsetPath } from "../../../shared/ui/InsetPath";

type Props = {
	d: string;
	kind: Exclude<PadStyle, "none">;
	pressed: boolean;
	playing: boolean;
};

/** 光の向き。ふだんは左上から。へこんだときは右下からにすると、凹んで見える */
const LIGHT = { up: 235, down: 55 };

/** 輪郭のアルファ（面の模様で薄くなっている分を戻して、形だけにする） */
const Shape = () => (
	<feComponentTransfer in="SourceAlpha" result="shape">
		<feFuncA type="linear" slope={4} />
	</feComponentTransfer>
);

/**
 * silicone / grip の質感。アルファを高さとみなして光を当てる。
 * 高さ = 縁のふくらみ（広いぼかし）+ 面の凹凸（silicone はノイズ、grip は並んだ突起）
 */
const RubberFilter = ({ id, kind, pressed, playing }: { id: string; kind: "silicone" | "grip"; pressed: boolean; playing: boolean }) => {
	const azimuth = pressed ? LIGHT.down : LIGHT.up;
	return (
		<filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
			<Shape />
			<feGaussianBlur in="shape" stdDeviation={pressed ? 5 : 3.5} result="pillow" />
			{kind === "silicone" ? (
				<>
					<feTurbulence type="fractalNoise" baseFrequency={1.7} numOctaves={1} seed={4} result="noise" />
					<feComposite in="pillow" in2="noise" operator="arithmetic" k2={0.95} k3={0.05} result="height" />
				</>
			) : (
				<>
					<feGaussianBlur in="SourceAlpha" stdDeviation={0.35} result="bumps" />
					<feComposite in="pillow" in2="bumps" operator="arithmetic" k2={0.5} k3={0.5} result="height" />
				</>
			)}
			<feDiffuseLighting in="height" surfaceScale={pressed ? 5 : 7} diffuseConstant={1} lightingColor={pressed ? "#2b2b2b" : playing ? "#4a4a4a" : "#3d3d3d"} result="body">
				<feDistantLight azimuth={azimuth} elevation={50} />
			</feDiffuseLighting>
			{/* ゴムなので、つやは広くて弱い */}
			<feSpecularLighting in="height" surfaceScale={5} specularConstant={pressed ? 0.12 : 0.35} specularExponent={9} lightingColor="white" result="sheen">
				<feDistantLight azimuth={azimuth} elevation={38} />
			</feSpecularLighting>
			<feComposite in="body" in2="sheen" operator="arithmetic" k2={1} k3={0.6} result="lit" />
			<feComposite in="lit" in2="shape" operator="in" />
		</filter>
	);
};

/**
 * halftone の質感。同じふくらみに当てた光を、網点の大きさに置き換える（白と黒だけ）。
 * 面に敷いた円錐状の点（R）と明るさを足して、しきい値で切る
 */
const HalftoneFilter = ({ id, pressed, playing }: { id: string; pressed: boolean; playing: boolean }) => (
	<filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
		<Shape />
		<feGaussianBlur in="shape" stdDeviation={6} result="pillow" />
		<feDiffuseLighting in="pillow" surfaceScale={10} diffuseConstant={1} lightingColor="white" result="body">
			<feDistantLight azimuth={pressed ? LIGHT.down : LIGHT.up} elevation={40} />
		</feDiffuseLighting>
		<feComposite in="body" in2="SourceGraphic" operator="arithmetic" k2={0.7} k3={1} k4={pressed ? -0.86 : playing ? -0.72 : -0.8} result="sum" />
		<feComponentTransfer in="sum" result="dots">
			<feFuncR type="linear" slope={5} intercept={-1.5} />
			<feFuncG type="linear" slope={5} intercept={-1.5} />
			<feFuncB type="linear" slope={5} intercept={-1.5} />
			<feFuncA type="linear" slope={0} intercept={1} />
		</feComponentTransfer>
		<feComposite in="dots" in2="shape" operator="in" />
	</filter>
);

/** ボタンの内側のラインの中を、ゴムパッドの見た目にする（TUNE.playPad）。押すとへこむ */
export const RubberPad = ({ d, kind, pressed, playing }: Props) => (
	<>
		<defs>
			{kind === "halftone" ? (
				<HalftoneFilter id="pad-filter" pressed={pressed} playing={playing} />
			) : (
				<RubberFilter id="pad-filter" kind={kind} pressed={pressed} playing={playing} />
			)}
			<radialGradient id="pad-cone">
				<stop offset={0} stopColor="white" />
				<stop offset={1} stopColor="black" />
			</radialGradient>
			<radialGradient id="pad-bump">
				<stop offset={0.45} stopColor="white" stopOpacity={0.5} />
				<stop offset={1} stopColor="white" stopOpacity={0} />
			</radialGradient>
			<pattern id="pad-halftone" width={3.2} height={3.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
				<rect width={3.2} height={3.2} fill="black" />
				<circle cx={1.6} cy={1.6} r={2.2} fill="url(#pad-cone)" />
			</pattern>
			<pattern id="pad-grip" width={5.6} height={5.6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
				<rect width={5.6} height={5.6} fill="white" fillOpacity={0.5} />
				<circle cx={2.8} cy={2.8} r={1.9} fill="url(#pad-bump)" />
			</pattern>
		</defs>
		{/* 枠とパッドのすき間。パッドが一段低くはまっているように見せる */}
		<path d={d} fill="black" />
		<g
			style={{
				transformBox: "fill-box",
				transformOrigin: "center",
				transform: `scale(${pressed ? 0.95 : 0.97})`,
				transition: "transform 70ms ease-out",
			}}
		>
			<path
				d={d}
				fill={kind === "halftone" ? "url(#pad-halftone)" : kind === "grip" ? "url(#pad-grip)" : "white"}
				filter="url(#pad-filter)"
			/>
		</g>
		<InsetPath d={d} strokeWidth={0.7} />
	</>
);
