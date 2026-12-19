import { useRef } from "react";
import { css } from "../../../../styled-system/css";
import { polarToCartesian } from "../../../shared/utils/svg";
import { DIAL_POINTER } from "../assets/shapes";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { useTune } from "../../../shared/tune/tune";

// ダイアルの中心（root座標）と描画範囲
const CX = 56;
const CY = 672;
const R = 187;

const MINOR_TICKS = Array.from({ length: 120 }, (_, i) => i * 3);
const MAJOR_TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

const tick = (deg: number, r1: number, r2: number) => {
	const a = polarToCartesian(R, R, r1, deg);
	const b = polarToCartesian(R, R, r2, deg);
	return `M${a.x} ${a.y}L${b.x} ${b.y}`;
};
const MINOR_PATH = MINOR_TICKS.map((d) => tick(d, 160, 170)).join("");
const MAJOR_PATH = MAJOR_TICKS.map((d) => tick(d, 150.5, 170.5)).join("");

// 網点の面（brushHalftone）: 中心ほど小さく、縁ほど大きい点。ダイアルと一緒に回る
const FACE_R = 128;
const FACE_DOTS = (() => {
	const step = 7;
	let d = "";
	for (let gy = -FACE_R; gy <= FACE_R; gy += step) {
		// 1行おきに半分ずらして 45° の網にする
		const shift = Math.round(gy / step) % 2 === 0 ? 0 : step / 2;
		for (let gx = -FACE_R; gx <= FACE_R; gx += step) {
			const x = gx + shift;
			const dist = Math.hypot(x, gy);
			if (dist > FACE_R) continue;
			const r = 0.25 + 1.9 * (dist / FACE_R) ** 2;
			d += `M${(R + x - r).toFixed(2)} ${R + gy}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0`;
		}
	}
	return d;
})();

type Props = {
	/** 1カウントあたりの回転量（度） */
	detentDeg: number;
	onStep: (delta: number) => void;
	/** 指針と大きい目盛りの色（値を選んでいるときは選択色） */
	color?: string;
};

const angleOf = (el: Element, x: number, y: number) => {
	const r = el.getBoundingClientRect();
	return (Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180) / Math.PI;
};

export const Dial = ({ detentDeg, onStep, color = "white" }: Props) => {
	const rotor = useRef<SVGGElement>(null);
	const drag = useRef<{ last: number; acc: number } | null>(null);
	const rotation = useRef(0);
	const tune = useTune();

	const rotate = (deg: number) => {
		rotation.current += deg;
		rotor.current?.setAttribute("transform", `rotate(${rotation.current} ${R} ${R})`);
	};

	const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		drag.current = { last: angleOf(e.currentTarget, e.clientX, e.clientY), acc: 0 };
	};

	const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
		const d = drag.current;
		if (!d) return;
		const a = angleOf(e.currentTarget, e.clientX, e.clientY);
		let delta = a - d.last;
		if (delta > 180) delta -= 360;
		if (delta < -180) delta += 360;
		d.last = a;
		rotate(delta);
		d.acc += delta;
		let steps = 0;
		while (Math.abs(d.acc) >= detentDeg) {
			const s = Math.sign(d.acc);
			steps += s;
			d.acc -= s * detentDeg;
		}
		if (steps !== 0) onStep(steps);
	};

	const onPointerUp = () => {
		drag.current = null;
	};

	const onWheel = (e: React.WheelEvent) => {
		const s = e.deltaY > 0 ? -1 : 1;
		rotate(s * detentDeg);
		onStep(s);
	};

	return (
		<>
			<svg
				className={css({
					position: "absolute",
					touchAction: "none",
					cursor: "grab",
					_active: { cursor: "grabbing" },
				})}
				style={{ left: CX - R, top: CY - R }}
				width={R * 2}
				height={R * 2}
				viewBox={`0 0 ${R * 2} ${R * 2}`}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={onPointerUp}
				onWheel={onWheel}
				aria-label="dial"
			>
				<circle cx={R} cy={R} r={181} fill="black" pointerEvents="fill" />
				<g ref={rotor}>
					<circle cx={R} cy={R} r={180.85} stroke="white" strokeWidth={0.3} fill="none" />
					<circle cx={R} cy={R} r={171.1} stroke="white" strokeWidth={0.8} fill="none" />
					<circle cx={R} cy={R} r={147.1} stroke="white" strokeWidth={0.8} fill="none" />
					<path d={MINOR_PATH} stroke="white" strokeWidth={0.3} />
					<path d={MAJOR_PATH} stroke={color} strokeWidth={0.8} />
					{tune.brushHalftone && <path d={FACE_DOTS} fill="rgba(255,255,255,0.8)" />}
					{tune.brushMicro &&
						MAJOR_TICKS.map((deg, i) => {
							const p = polarToCartesian(R, R, 139, deg);
							return (
								<text
									key={deg}
									x={p.x}
									y={p.y}
									transform={`rotate(${deg} ${p.x} ${p.y})`}
									textAnchor="middle"
									dominantBaseline="central"
									fontFamily="Michroma"
									fontSize={5.5}
									fill="rgba(255,255,255,0.6)"
								>
									{String(i).padStart(2, "0")}
								</text>
							);
						})}
				</g>
			</svg>
			<svg
				className={css({ position: "absolute", pointerEvents: "none" })}
				style={{ left: CX - 8, top: 470 }}
				width={16}
				height={14}
				viewBox="0 0 16 14"
			>
				<InsetPath d={DIAL_POINTER} stroke={color} />
			</svg>
		</>
	);
};
