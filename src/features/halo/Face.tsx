import { useEffect, useLayoutEffect, useRef } from "react";
import type { MetronomeEngine } from "../metronome/engine/MetronomeEngine";
import type { BeatLevel } from "../metronome/model/params";
import { SevenSeg } from "../../shared/ui/SevenSeg";
import { DotText } from "./DotText";
import { ACCENT, FONT, micro } from "./style";

/**
 * 文字盤。1周 = 1小節。
 * 外から順に: 値の目盛りと数字（回すと動く。ラジオの周波数盤のように前後の値が見える）/ 拍 × 分割のセル / 網点の面（拍で波が広がる）/ 7セグ
 * 面のどこを回しても値が変わり、セルの輪をタップすると拍の強弱が変わる。
 */

export const FACE = 402;
const C = FACE / 2;
const R_RULER = 192;
const R_SCALE = 173.5; // 目盛りの数字
const R_CELL_OUT = 166;
const R_CELL_IN = 148;
const R_DOT_OUT = 140;
const R_DOT_IN = 100;
const DOT_PITCH = 6.5;
const TAU = Math.PI * 2;

const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (r: number, deg: number) =>
	`${(C + r * Math.cos(rad(deg))).toFixed(2)} ${(C + r * Math.sin(rad(deg))).toFixed(2)}`;

/** r0〜r1、a0〜a1（度、上が -90）の扇形 */
const sector = (r0: number, r1: number, a0: number, a1: number) => {
	const end = Math.min(a1, a0 + 359.99);
	const large = end - a0 > 180 ? 1 : 0;
	return `M${pt(r1, a0)}A${r1} ${r1} 0 ${large} 1 ${pt(r1, end)}L${pt(r0, end)}A${r0} ${r0} 0 ${large} 0 ${pt(r0, a0)}Z`;
};
const arc = (r: number, a0: number, a1: number) => {
	const end = Math.min(a1, a0 + 359.99);
	return `M${pt(r, a0)}A${r} ${r} 0 ${end - a0 > 180 ? 1 : 0} 1 ${pt(r, end)}`;
};

// 網点の格子（45°）。面の輪の中にある点だけ
const DOTS = (() => {
	const out: { x: number; y: number; r: number; turn: number }[] = [];
	const n = Math.ceil(R_DOT_OUT / DOT_PITCH) + 2;
	const k = Math.SQRT1_2;
	for (let i = -n * 2; i <= n * 2; i++) {
		for (let j = -n * 2; j <= n * 2; j++) {
			const gx = i * DOT_PITCH;
			const gy = j * DOT_PITCH;
			const x = (gx - gy) * k;
			const y = (gx + gy) * k;
			const r = Math.hypot(x, y);
			if (r < R_DOT_IN || r > R_DOT_OUT) continue;
			// 上から時計回りに 0〜1
			const turn = ((Math.atan2(y, x) + Math.PI / 2 + TAU) % TAU) / TAU;
			out.push({ x: C + x, y: C + y, r, turn });
		}
	}
	return out;
})();

type Props = {
	engine: MetronomeEngine;
	scale: number;
	playing: boolean;
	started: boolean;
	isRest: boolean;
	tick: number;
	beatsPerBar: number;
	subdivision: number;
	levels: BeatLevel[];
	/** 中央の表示 */
	label: string;
	value: string;
	unit: string;
	caption: string;
	focused: boolean;
	/** 目盛りの回転（度） */
	rulerDeg: number;
	/** 目盛りに添える値。deg = 上からの角度（時計回りが正） */
	marks: { key: string; deg: number; text: string }[];
	/** 1カウントあたりの回転量（度） */
	detentDeg: number;
	/** delta カウント動かす。値が動いたら true、端に当たっていたら false */
	onStep: (delta: number) => boolean;
	onBeatTap: (beat: number) => void;
	onCenterTap: () => void;
};

type Live = Pick<Props, "playing" | "started" | "isRest" | "tick" | "beatsPerBar" | "subdivision" | "levels">;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** 網点の面と針を描く。再生中は音の時計から位置を読むので、tick の間もなめらかに動く */
const paint = (ctx: CanvasRenderingContext2D, k: number, engine: MetronomeEngine, live: Live) => {
	const { beatsPerBar, subdivision: sub, levels } = live;
	const ticksPerBar = beatsPerBar * sub;
	ctx.setTransform(k, 0, 0, k, 0, 0);
	ctx.clearRect(0, 0, FACE, FACE);

	let phase = live.started ? live.tick / ticksPerBar : -1; // 小節内の位置 0〜1
	let isRest = live.isRest;
	let wave = -1; // 拍からの波の進み 0〜1
	let amp = 0;
	const ev = live.playing ? engine.current() : null;
	if (ev) {
		const tickDur = 60 / ev.bpm / sub;
		const tickF = ev.pos.tick + Math.min(0.999, Math.max(0, (engine.heard() - ev.time) / tickDur));
		phase = tickF / ticksPerBar;
		isRest = ev.isRest;
		const beat = Math.floor(tickF / sub);
		const sinceBeat = (tickF - beat * sub) * tickDur;
		const level = levels[beat] ?? "normal";
		const span = Math.min(sub * tickDur, 0.42);
		if (level !== "mute" && sinceBeat < span && !reducedMotion()) {
			wave = sinceBeat / span;
			amp = (isRest ? 0.3 : level === "accent" ? 1 : 0.6) * (1 - wave) ** 1.5;
		}
	}

	const waveR = R_DOT_IN - 6 + (R_DOT_OUT - R_DOT_IN + 18) * wave;
	for (const pass of [0, 1] as const) {
		// 0 = まだの点（暗い）、1 = 済んだ点（明るい）
		ctx.fillStyle = pass === 0 ? "rgba(255,255,255,0.32)" : isRest ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.95)";
		ctx.beginPath();
		for (const d of DOTS) {
			const done = phase >= 0 && d.turn <= phase;
			if (done !== (pass === 1)) continue;
			let r = done ? (isRest ? 0.75 : 1.15) : 0.6;
			if (amp > 0) {
				const dist = (d.r - waveR) / 9;
				r += amp * 1.7 * Math.exp(-dist * dist);
			}
			ctx.moveTo(d.x + r, d.y);
			ctx.arc(d.x, d.y, r, 0, TAU);
		}
		ctx.fill();
	}

	// 針
	if (phase >= 0) {
		const a = phase * TAU - Math.PI / 2;
		const cos = Math.cos(a);
		const sin = Math.sin(a);
		ctx.strokeStyle = isRest ? "rgba(255,255,255,0.6)" : ACCENT;
		ctx.fillStyle = ctx.strokeStyle;
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(C + cos * (R_DOT_IN - 4), C + sin * (R_DOT_IN - 4));
		ctx.lineTo(C + cos * (R_CELL_OUT + 5), C + sin * (R_CELL_OUT + 5));
		ctx.stroke();
		// 内側の三角マーカー
		const tip = R_DOT_IN - 5;
		const base = tip - 8;
		ctx.beginPath();
		ctx.moveTo(C + cos * tip, C + sin * tip);
		ctx.lineTo(C + cos * base - sin * 4, C + sin * base + cos * 4);
		ctx.lineTo(C + cos * base + sin * 4, C + sin * base - cos * 4);
		ctx.closePath();
		ctx.fill();
	}
};

/** 指を離したあとの回り方 */
const COAST_MIN = 0.3; // これより速く離したら惰性で回る（度/ms）
const COAST_TAU = 260; // 惰性の減り方（ms）
const SETTLE = "transform 240ms cubic-bezier(0.25, 1.5, 0.5, 1)"; // 刻みに落ち着く（少し行き過ぎて戻る）
const FOLLOW = "transform 130ms cubic-bezier(0.3, 1.4, 0.5, 1)"; // ±・キーで動かしたとき

type Gesture = {
	active: boolean; // 指で回している、または惰性で回っている
	down: boolean;
	a: number; // 直前の角度
	a0: number; // 押した位置
	r0: number;
	moved: number;
	t: number; // 直前の時刻
	v: number; // 角速度（度/ms）
	startDeg: number; // 押したときの目盛りの角度
	applied: number; // 進めたカウント
	acc: number; // 刻みに満たない端数（度）
	endDir: number; // 端に当たっている向き（0 = 当たっていない）
	raf: number;
};

export const Face = (p: Props) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const root = useRef<HTMLDivElement>(null);
	const spin = useRef<SVGGElement>(null);
	const shown = useRef(p.rulerDeg);
	const g = useRef<Gesture>({
		active: false,
		down: false,
		a: 0,
		a0: 0,
		r0: 0,
		moved: 0,
		t: 0,
		v: 0,
		startDeg: 0,
		applied: 0,
		acc: 0,
		endDir: 0,
		raf: 0,
	});
	// 惰性で回っているあいだも最新の値を使う
	const latest = useRef(p);
	useEffect(() => {
		latest.current = p;
	});

	const { engine, scale, playing, started, isRest, tick, beatsPerBar, subdivision, levels } = p;
	const k = Math.max(1, (window.devicePixelRatio || 1) * scale);

	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx) return;
		const live: Live = { playing, started, isRest, tick, beatsPerBar, subdivision, levels };
		paint(ctx, k, engine, live);
		if (!playing) return;
		let raf = 0;
		const loop = () => {
			paint(ctx, k, engine, live);
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	}, [engine, k, playing, started, isRest, tick, beatsPerBar, subdivision, levels]);

	// --- 目盛りの回転 ---
	// 回しているあいだは指の角度にそのまま付いていく（刻みで止めない）。離すと刻みに落ち着く
	const setSpin = (deg: number, transition: string) => {
		const el = spin.current;
		if (!el) return;
		el.style.transition = transition;
		el.style.transform = `rotate(${deg}deg)`;
		shown.current = deg;
	};
	useLayoutEffect(() => {
		if (g.current.active) return;
		// 項目を切り替えたときなど、大きく飛ぶときは回さずに置き換える
		const jump = Math.abs(p.rulerDeg - shown.current) > 60;
		setSpin(p.rulerDeg, jump ? "none" : FOLLOW);
	}, [p.rulerDeg]);
	useEffect(() => () => cancelAnimationFrame(g.current.raf), []);

	/** delta 度ぶん回す */
	const rotate = (delta: number) => {
		const d = g.current;
		const { detentDeg, onStep } = latest.current;
		d.acc += delta;
		const want = Math.trunc(d.acc / detentDeg);
		if (want !== 0 && Math.sign(want) !== d.endDir) {
			if (onStep(want)) {
				d.acc -= want * detentDeg;
				d.applied += want;
				d.endDir = 0;
			} else {
				d.endDir = Math.sign(want);
			}
		}
		let rest = d.acc;
		if (d.endDir !== 0) {
			// 端: 押し返されるように、行き過ぎを縮めて見せる
			d.acc = Math.max(-70, Math.min(70, d.acc));
			if (Math.sign(d.acc) !== d.endDir) d.endDir = 0;
			rest = d.endDir === 0 ? d.acc : Math.sign(d.acc) * 11 * (1 - Math.exp(-Math.abs(d.acc) / 36));
		}
		setSpin(d.startDeg + d.applied * detentDeg + rest, "none");
	};
	const settle = () => {
		const d = g.current;
		cancelAnimationFrame(d.raf);
		// 刻みの半分を越えていたら、次の刻みに吸い込まれる（戻されない）
		const { detentDeg, onStep } = latest.current;
		if (d.endDir === 0 && Math.abs(d.acc) > detentDeg / 2) {
			const one = Math.sign(d.acc);
			if (onStep(one)) d.applied += one;
		}
		d.acc = 0;
		d.active = false;
		setSpin(d.startDeg + d.applied * detentDeg, SETTLE);
		if (root.current) root.current.style.cursor = "grab";
	};
	const coast = () => {
		const d = g.current;
		let last = performance.now();
		const loop = (now: number) => {
			const dt = Math.min(40, now - last);
			last = now;
			rotate(d.v * dt);
			d.v *= Math.exp(-dt / COAST_TAU);
			if (d.endDir !== 0 || Math.abs(d.v) < 0.03) settle();
			else d.raf = requestAnimationFrame(loop);
		};
		d.raf = requestAnimationFrame(loop);
	};

	// --- 操作 ---
	const polar = (e: { clientX: number; clientY: number }) => {
		const rect = root.current!.getBoundingClientRect();
		const s = rect.width / FACE;
		const x = (e.clientX - rect.left) / s - C;
		const y = (e.clientY - rect.top) / s - C;
		return { r: Math.hypot(x, y), a: (Math.atan2(y, x) * 180) / Math.PI };
	};
	const onPointerDown = (e: React.PointerEvent) => {
		if (e.button !== 0) return;
		const { r, a } = polar(e);
		if (r > C) return;
		e.currentTarget.setPointerCapture?.(e.pointerId);
		const d = g.current;
		// 惰性で回っているところを押さえたら、その場で止まる
		const wasCoasting = d.active && !d.down;
		cancelAnimationFrame(d.raf);
		const startDeg = wasCoasting ? d.startDeg + d.applied * p.detentDeg : p.rulerDeg;
		Object.assign(d, { active: true, down: true, a, a0: a, r0: r, moved: wasCoasting ? 4 : 0, t: e.timeStamp, v: 0, startDeg, applied: 0, acc: 0, endDir: 0 });
		if (root.current) root.current.style.cursor = "grabbing";
	};
	const onPointerMove = (e: React.PointerEvent) => {
		const d = g.current;
		if (!d.down) return;
		const { r, a } = polar(e);
		if (r < 24) return; // 中心の近くは角度が暴れる
		let delta = a - d.a;
		if (delta > 180) delta -= 360;
		if (delta < -180) delta += 360;
		const dt = Math.max(1, e.timeStamp - d.t);
		d.a = a;
		d.t = e.timeStamp;
		d.v = Math.max(-3, Math.min(3, d.v * 0.6 + (delta / dt) * 0.4));
		const before = d.moved;
		d.moved += Math.abs(delta);
		if (d.moved < 4) return;
		// 動き始めの遊びは捨てる（タップと回すの見分けに使ったぶん）
		rotate(before < 4 ? Math.sign(delta) * (d.moved - 4) : delta);
	};
	const onPointerUp = (e: React.PointerEvent) => {
		const d = g.current;
		if (!d.down) return;
		d.down = false;
		if (d.moved < 4) {
			d.active = false;
			if (root.current) root.current.style.cursor = "grab";
			if (d.r0 < R_DOT_IN - 4) p.onCenterTap();
			else if (d.r0 > R_CELL_IN - 8 && d.r0 < R_CELL_OUT + 10) {
				const turn = ((d.a0 + 90 + 360) % 360) / 360;
				p.onBeatTap(Math.min(beatsPerBar - 1, Math.floor(turn * beatsPerBar)));
			}
			return;
		}
		// しばらく止めてから離したら惰性なし
		if (e.timeStamp - d.t > 80) d.v = 0;
		if (Math.abs(d.v) > COAST_MIN && d.endDir === 0) coast();
		else settle();
	};

	// ホイール・トラックパッド: 動かした量に応じて進める（イベント1回 = 1カウントにしない）
	useEffect(() => {
		const el = root.current;
		if (!el) return;
		let acc = 0;
		const onWheel = (e: WheelEvent) => {
			e.preventDefault();
			acc -= e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
			const steps = Math.trunc(acc / 16);
			if (steps !== 0) {
				acc -= steps * 16;
				if (!latest.current.onStep(steps)) acc = 0;
			}
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, []);

	// --- セル ---
	const beatSpan = 360 / beatsPerBar;
	const beatGap = beatsPerBar > 1 ? Math.min(4, beatSpan * 0.12) : 0;
	const cellGap = subdivision > 1 ? Math.min(0.9, (beatSpan - beatGap) / subdivision / 5) : 0;
	const color = p.focused ? ACCENT : "white";

	return (
		<div
			ref={root}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			onPointerCancel={onPointerUp}
			onContextMenu={(e) => e.preventDefault()}
			style={{ position: "relative", width: FACE, height: FACE, touchAction: "none", cursor: "grab", flex: "none" }}
		>
			<svg width={FACE} height={FACE} viewBox={`0 0 ${FACE} ${FACE}`} style={{ position: "absolute", inset: 0 }}>
				<defs>
					<pattern id="halo-dots" width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
						<circle cx={1.5} cy={1.5} r={0.75} fill="white" />
					</pattern>
				</defs>

				{/* 値の目盛りと数字: 回すと一緒に動く。3°ごとに小、30°ごとに大。上の三角に来た値が、いまの値 */}
				<g ref={spin} style={{ transformOrigin: `${C}px ${C}px`, willChange: "transform" }}>
					<g stroke={color}>
						{Array.from({ length: 120 }, (_, i) => {
							const major = i % 10 === 0;
							const a = i * 3 - 90;
							return (
								<path
									key={i}
									d={`M${pt(major ? R_RULER - 8 : R_RULER - 4, a)}L${pt(R_RULER, a)}`}
									strokeWidth={major ? 1 : 0.5}
									opacity={major ? 0.9 : 0.45}
								/>
							);
						})}
					</g>
					{p.marks.map((m) => (
						<text
							key={m.key}
							x={C}
							y={C - R_SCALE}
							textAnchor="middle"
							fill={color}
							style={{
								fontFamily: FONT,
								fontSize: 6,
								letterSpacing: "0.06em",
								// 目盛りの上での位置（目盛りごと回る）
								transform: `rotate(${m.deg - p.rulerDeg}deg)`,
								transformOrigin: `${C}px ${C}px`,
								opacity: Math.max(0.25, 1 - Math.abs(m.deg) / 190),
								transition: "opacity 120ms",
							}}
						>
							{m.text}
						</text>
					))}
				</g>
				{/* 目盛りの基準（上） */}
				<path d={`M${C - 5} 0H${C + 5}L${C} 8Z`} fill={color} />

				{/* 拍 × 分割のセル */}
				{levels.map((level, b) => {
					const a0 = -90 + b * beatSpan + beatGap / 2;
					const span = beatSpan - beatGap;
					const mute = level === "mute";
					return (
						<g key={b} opacity={mute ? 0.55 : 1}>
							{level === "accent" && (
								<path d={arc(R_CELL_OUT + 2.75, a0, a0 + span)} stroke="white" strokeWidth={1.5} fill="none" />
							)}
							{Array.from({ length: subdivision }, (_, s) => {
								const i = b * subdivision + s;
								const c0 = a0 + (span / subdivision) * s + cellGap / 2;
								const c1 = a0 + (span / subdivision) * (s + 1) - cellGap / 2;
								const done = started && i < tick;
								const now = started && i === tick;
								const fill = mute
									? done || now
										? "#3a3a3a"
										: "none"
									: isRest
										? done || now
											? "url(#halo-dots)"
											: "none"
										: now
											? ACCENT
											: done
												? "white"
												: "none";
								return (
									<path
										key={s}
										d={sector(R_CELL_IN, R_CELL_OUT, c0, c1)}
										fill={fill}
										stroke={now && !isRest && !mute ? ACCENT : "white"}
										strokeWidth={0.75}
										strokeOpacity={done || now ? 1 : 0.6}
										strokeDasharray={mute ? "2 2" : undefined}
									/>
								);
							})}
						</g>
					);
				})}

				{/* 面の縁 */}
				<circle cx={C} cy={C} r={R_DOT_OUT + 4} stroke="white" strokeOpacity={0.25} strokeWidth={0.5} fill="none" />
				<circle cx={C} cy={C} r={R_DOT_IN - 4} stroke="white" strokeOpacity={0.25} strokeWidth={0.5} fill="none" />
			</svg>

			<canvas
				ref={canvas}
				width={Math.round(FACE * k)}
				height={Math.round(FACE * k)}
				style={{ position: "absolute", inset: 0, width: FACE, height: FACE, pointerEvents: "none" }}
			/>

			{/* 中央: 値 */}
			<div
				style={{
					position: "absolute",
					inset: 0,
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					gap: 9,
					pointerEvents: "none",
					color,
				}}
			>
				<div style={{ ...micro, fontSize: 8, opacity: p.focused ? 1 : 0.6 }}>{p.label}</div>
				<SevenSeg value={p.value} scale={1.38} onColor={color} />
				<div style={{ fontFamily: FONT, fontSize: 13, letterSpacing: "0.08em", lineHeight: 1 }}>{p.unit}</div>
				<DotText text={p.caption} px={1.5} opacity={p.focused ? 1 : 0.75} style={{ marginTop: 1 }} />
			</div>
		</div>
	);
};
