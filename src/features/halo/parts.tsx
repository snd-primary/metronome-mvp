import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DotText } from "./DotText";
import { ACCENT, dots, micro } from "./style";

/** 角を斜めに落とした板。cut = 左上・右上・右下・左下 の落とし幅 */
type Cut = [number, number, number, number];
const platePath = (w: number, h: number, [tl, tr, br, bl]: Cut, inset = 0.5) => {
	const x0 = inset;
	const y0 = inset;
	const x1 = w - inset;
	const y1 = h - inset;
	return `M${x0 + tl} ${y0}H${x1 - tr}L${x1} ${y0 + tr}V${y1 - br}L${x1 - br} ${y1}H${x0 + bl}L${x0} ${y1 - bl}V${y0 + tl}Z`;
};

/**
 * 押した瞬間に動かす（離すのを待たない）。キーボードの Enter / Space は click で受ける。
 * マウスで押してもフォーカスは移さない（あとの Space が再生ではなくこのボタンに効いてしまうため）
 */
const press = (fn: () => void) => ({
	onPointerDown: (e: React.PointerEvent) => {
		if (e.button === 0) fn();
	},
	onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
	onClick: (e: React.MouseEvent) => {
		if (e.detail === 0) fn();
	},
});

export type PlateState = "idle" | "focus" | "on";

export const Plate = ({
	w,
	h,
	cut = [0, 8, 0, 8],
	state = "idle",
	dim = false,
	onPress,
	label,
	children,
	style,
}: {
	w: number;
	h: number;
	cut?: Cut;
	state?: PlateState;
	dim?: boolean;
	onPress?: () => void;
	/** 読み上げ用 */
	label?: string;
	children?: ReactNode;
	style?: CSSProperties;
}) => {
	const fill = state === "focus" ? ACCENT : state === "on" ? "white" : "transparent";
	const ink = state === "idle" ? "white" : "black";
	const body = (
		<>
			<svg width={w} height={h} style={{ position: "absolute", inset: 0 }} aria-hidden>
				<path
					className="halo-plate-bg"
					d={platePath(w, h, cut)}
					fill={fill}
					stroke={state === "focus" ? ACCENT : "white"}
					strokeWidth={0.75}
					strokeOpacity={dim ? 0.35 : 1}
				/>
			</svg>
			<div style={{ position: "relative", width: "100%", height: "100%", color: ink, opacity: dim ? 0.5 : 1 }}>
				{children}
			</div>
		</>
	);
	const box: CSSProperties = { position: "relative", width: w, height: h, flex: "none", display: "block", ...style };
	return onPress ? (
		<button type="button" className="halo-plate" aria-label={label} aria-pressed={state !== "idle"} {...press(onPress)} style={box}>
			{body}
		</button>
	) : (
		<div style={box}>{body}</div>
	);
};

/** 項目の板: 上に小さなラベル、下に値。押すとダイアルがその項目になる */
export const ParamPlate = ({
	w,
	h,
	label,
	value,
	focused,
	on = false,
	onPress,
}: {
	w: number;
	h: number;
	label: string;
	value: string;
	focused: boolean;
	on?: boolean;
	onPress: () => void;
}) => (
	<Plate w={w} h={h} state={focused ? "focus" : on ? "on" : "idle"} onPress={onPress} label={`${label} ${value}`}>
		<div
			style={{
				height: "100%",
				padding: h < 40 ? "0 8px" : "8px 9px 9px",
				display: "flex",
				flexDirection: h < 40 ? "row" : "column",
				alignItems: h < 40 ? "center" : "flex-start",
				justifyContent: "space-between",
				textAlign: "left",
			}}
		>
			<span style={{ ...micro, opacity: focused || on ? 0.8 : 0.55 }}>{label}</span>
			<DotText text={value} px={h < 40 ? 1.5 : 2} />
		</div>
	</Plate>
);

/** 押しているあいだ繰り返す ± ボタン */
export const NudgeButton = ({ w, h, sign, onStep }: { w: number; h: number; sign: 1 | -1; onStep: (d: number) => void }) => {
	const step = useRef(onStep);
	useEffect(() => {
		step.current = onStep;
	});
	const timers = useRef<{ wait?: number; rep?: number }>({});
	const stop = () => {
		window.clearTimeout(timers.current.wait);
		window.clearInterval(timers.current.rep);
	};
	useEffect(() => stop, []);
	const start = () => {
		stop();
		step.current(sign);
		timers.current.wait = window.setTimeout(() => {
			timers.current.rep = window.setInterval(() => step.current(sign), 70);
		}, 380);
	};
	return (
		<button
			type="button"
			className="halo-plate"
			aria-label={sign > 0 ? "increase" : "decrease"}
			onPointerDown={(e) => {
				if (e.button === 0) start();
			}}
			onMouseDown={(e) => e.preventDefault()}
			onPointerUp={stop}
			onPointerLeave={stop}
			onPointerCancel={stop}
			onKeyDown={(e) => {
				if (e.key === "Enter") onStep(sign);
			}}
			style={{ position: "relative", width: w, height: h, flex: "none", display: "block" }}
		>
			<svg width={w} height={h} style={{ position: "absolute", inset: 0 }} aria-hidden>
				<path
					className="halo-plate-bg"
					d={platePath(w, h, sign > 0 ? [0, 10, 0, 0] : [0, 0, 0, 10])}
					fill="transparent"
					stroke="white"
					strokeWidth={0.75}
				/>
				<path
					d={sign > 0 ? `M${w / 2 - 6} ${h / 2}h12M${w / 2} ${h / 2 - 6}v12` : `M${w / 2 - 6} ${h / 2}h12`}
					stroke="white"
					strokeWidth={1.25}
				/>
			</svg>
		</button>
	);
};

/** 音量: 平行四辺形 8 個。押す・なぞるで変える */
export const Volume = ({ w, h, value, steps, onChange }: { w: number; h: number; value: number; steps: number; onChange: (v: number) => void }) => {
	const ref = useRef<SVGSVGElement>(null);
	const LABEL = 42;
	const SLANT = 9;
	const pitch = (w - LABEL - SLANT) / steps;
	const set = (e: React.PointerEvent) => {
		const rect = ref.current!.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * w - LABEL - SLANT / 2;
		const v = Math.min(steps, Math.max(0, Math.ceil(x / pitch)));
		if (v !== value) onChange(v);
	};
	return (
		<svg
			ref={ref}
			width={w}
			height={h}
			role="slider"
			aria-label="volume"
			aria-valuemin={0}
			aria-valuemax={steps}
			aria-valuenow={value}
			style={{ touchAction: "none", cursor: "pointer", flex: "none" }}
			onPointerDown={(e) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				set(e);
			}}
			onPointerMove={(e) => {
				if (e.buttons || e.pointerType === "touch") set(e);
			}}
		>
			<defs>
				<pattern id="halo-vol-dots" width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
					<circle cx={1.5} cy={1.5} r={0.6} fill="white" opacity={0.6} />
				</pattern>
			</defs>
			<text x={0} y={h / 2 - 2} fill="white" opacity={0.55} style={{ ...micro }}>
				vol
			</text>
			<text x={0} y={h / 2 + 10} fill="white" style={{ ...micro, fontSize: 9 }}>
				{String(value).padStart(2, "0")}
			</text>
			{Array.from({ length: steps }, (_, i) => {
				const x = LABEL + i * pitch;
				const on = i < value;
				return (
					<path
						key={i}
						d={`M${x + SLANT} 0.5H${x + SLANT + pitch - 5}L${x + pitch - 5} ${h - 0.5}H${x}Z`}
						fill={on ? "white" : "url(#halo-vol-dots)"}
						stroke="white"
						strokeWidth={0.75}
						strokeOpacity={on ? 1 : 0.5}
					/>
				);
			})}
		</svg>
	);
};

/** SETS の小節の並び: 演奏 = 枠、Rest = 網点、空き = 破線 */
export const SetsBars = ({
	w,
	slots,
	playBars,
	restBars,
	armed,
	current,
	onPlay,
	onRest,
}: {
	w: number;
	slots: number;
	playBars: number;
	restBars: number;
	/** SETS が効いているか */
	armed: boolean;
	/** いまの小節（ループ内）。止まっているときは -1 */
	current: number;
	onPlay: () => void;
	onRest: () => void;
}) => {
	const GAP = 3;
	const bw = (w - GAP * (slots - 1)) / slots;
	return (
		<div style={{ display: "flex", gap: GAP, height: 28, opacity: armed ? 1 : 0.45 }}>
			{Array.from({ length: slots }, (_, i) => {
				const kind = i < playBars ? "play" : i < playBars + restBars ? "rest" : "empty";
				const done = current >= 0 && i < current;
				const now = i === current;
				const base: CSSProperties = { width: bw, height: 20, display: "block", transition: "background-color 120ms" };
				const look: CSSProperties =
					kind === "play"
						? { border: `0.75px solid ${now ? ACCENT : "white"}`, background: now ? ACCENT : done ? "white" : "transparent" }
						: kind === "rest"
							? { border: `0.75px solid rgba(255,255,255,${now ? 1 : 0.6})`, ...dots(now ? 1 : done ? 0.8 : 0.45) }
							: { border: "0.75px dashed rgba(255,255,255,0.28)" };
				return (
					// 当たり判定は見た目より上下に広くとる
					<button
						key={i}
						type="button"
						className="halo-bar"
						aria-label={kind === "play" ? "play bars" : "rest bars"}
						{...press(kind === "play" ? onPlay : onRest)}
						style={{ width: bw, height: 28, flex: "none", padding: "4px 0", display: "block" }}
					>
						<span style={{ ...base, ...look }} />
					</button>
				);
			})}
		</div>
	);
};

/** 長押しで頭に戻す（経過時間と小節数を 0 に） */
export const HoldToReset = ({ onReset, children, style }: { onReset: () => void; children: ReactNode; style?: CSSProperties }) => {
	const HOLD_MS = 650;
	const [holding, setHolding] = useState(false);
	const timer = useRef<number | undefined>(undefined);
	const cancel = () => {
		window.clearTimeout(timer.current);
		setHolding(false);
	};
	useEffect(() => () => window.clearTimeout(timer.current), []);
	return (
		<button
			type="button"
			aria-label="hold to reset"
			onPointerDown={() => {
				setHolding(true);
				timer.current = window.setTimeout(() => {
					setHolding(false);
					onReset();
					navigator.vibrate?.(12);
				}, HOLD_MS);
			}}
			onPointerUp={cancel}
			onPointerLeave={cancel}
			onPointerCancel={cancel}
			style={{ position: "relative", display: "block", width: "100%", textAlign: "left", ...style }}
		>
			{children}
			<span
				style={{
					position: "absolute",
					left: 0,
					bottom: 0,
					height: 1.5,
					background: ACCENT,
					width: holding ? "100%" : "0%",
					transition: holding ? `width ${HOLD_MS}ms linear` : "none",
				}}
			/>
		</button>
	);
};
