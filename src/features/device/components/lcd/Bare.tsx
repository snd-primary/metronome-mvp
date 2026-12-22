import type { ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import { SevenSeg } from "../../../../shared/ui/SevenSeg";
import { restFill, useTune, type BareLcd } from "../../../../shared/tune/tune";
import { BPM_MAX, BPM_MIN } from "../../../metronome/model/sets";
import { DIAL_POINTER } from "../../assets/shapes";
import { TimeReadout } from "./TimeReadout";
import { text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 素の状態（SETS なし・キーを開いていない）の LCD を計器らしくする案。
 * playground の look > bare lcd で切り替える。
 * - sweep: 車のメーター。BPM の弧が主役で、下に時計とステータス表示（採用）
 * - sweep-tape: sweep の左上に小節の物差しの小窓を足したもの（動きが多いため採用は保留）
 * - tape: 送り目盛り。小節の物差しが中央の指針の下を流れる
 * - panel: 小窓の集合。60秒の円形目盛りと、区切った窓
 *
 * 座標は LCD の左上が原点。使えるのは x 14〜372、y 12〜148 あたりまで（lcdShift = 28 のとき）
 */

const LINE = "rgba(255,255,255,0.45)";
const DIM = "rgba(255,255,255,0.28)";

const specs = ({ settings }: LcdContentProps): { k: string; v: string; on: boolean }[] => [
	{ k: "meter", v: `${settings.beatsPerBar} / ${settings.beatUnit}`, on: true },
	{ k: "note", v: `${settings.subdivision} / beat`, on: true },
	{ k: "sound", v: settings.voice, on: true },
	{ k: "sets", v: "off", on: false },
];

/** 小節番号の7セグ（3桁）。1000 小節からは、幅が変わらないように縮める */
const BarNo = ({ p, scale }: { p: LcdContentProps; scale: number }) => {
	const n = p.playback.started ? p.playback.pos.bar + 1 : 0;
	return <SevenSeg value={String(n).padStart(3, " ")} scale={n > 999 ? scale * 0.74 : scale} />;
};

const At = ({ x, y, w, children, right }: { x?: number; y: number; w?: number; right?: number; children: ReactNode }) => (
	<div className={cx(text, css({ position: "absolute", display: "flex" }))} style={{ left: x, right, top: y, width: w }}>
		{children}
	</div>
);

/** 経過時間の7セグ（長押しでリセット） */
const Clock = ({ p, scale }: { p: LcdContentProps; scale: number }) => (
	<TimeReadout elapsed={p.elapsed} onReset={p.onReset}>
		{/* 100分を超えたら、幅が変わらないように縮める */}
		{(clock) => <SevenSeg value={clock} scale={clock.length > 5 ? scale * 0.81 : scale} className={css({ display: "block" })} />}
	</TimeReadout>
);

const Canvas = ({ children }: { children: ReactNode }) => (
	<svg
		className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none", fontFamily: "michroma" })}
		width={386}
		height={180}
		viewBox="0 0 386 180"
		aria-hidden
	>
		{children}
	</svg>
);

// ---- 小節の物差し（tape と sweep で使う） ----

/**
 * 指針の位置（x）を「いま」として流れる目盛り。小節頭・拍・分割の順に短くなる。
 * 切り抜きは親がする。hang = 上の縁から下げる
 */
const Strip = ({
	p,
	x,
	h,
	beatPx,
	before,
	after,
	head,
	accent,
	beat,
	sub,
	hang = false,
}: {
	p: LcdContentProps;
	x: number;
	h: number;
	beatPx: number;
	/** 指針の左右に見える幅 */
	before: number;
	after: number;
	/** 目盛りの長さ */
	head: number;
	accent: number;
	beat: number;
	sub: number;
	hang?: boolean;
}) => {
	const tune = useTune();
	const { beatsPerBar, subdivision, beatLevels, bpm } = p.settings;
	const { pos, started } = p.playback;
	const now = started ? pos.bar * beatsPerBar + pos.tick / subdivision : 0;
	// 小節番号が端で急に消えないよう、左は1拍余分に描く
	const first = Math.max(0, Math.floor(now - before / beatPx) - 1);
	const last = Math.ceil(now + after / beatPx);
	const beats = Array.from({ length: last - first + 1 }, (_, i) => first + i);
	// 目盛りの送りは音の間隔より短く
	const ms = Math.min(90, (60000 / bpm / subdivision) * 0.6);
	const line = (tx: number, len: number) => `M${tx} ${hang ? 0 : h}v${hang ? len : -len}`;
	return (
		<div
			className={css({ position: "absolute", left: 0, top: 0 })}
			style={{ transform: `translateX(${x - now * beatPx}px)`, transition: started ? `transform ${ms}ms ease-out` : undefined }}
		>
			{/* 始まりより前は網点 */}
			<div
				className={css({ position: "absolute", top: 0 })}
				style={{ left: -before, width: before, height: h, ...restFill(tune.tone, 0.3) }}
			/>
			<svg
				className={css({ position: "absolute", left: 0, top: 0, overflow: "visible", fontFamily: "michroma" })}
				width={before + after}
				height={h}
				aria-hidden
			>
				{beats.map((b) => {
					const tx = b * beatPx;
					const inBar = b % beatsPerBar;
					const isHead = inBar === 0;
					const level = beatLevels[inBar] ?? "normal";
					return (
						<g key={b}>
							<path
								d={line(tx, isHead ? head : level === "accent" ? accent : beat)}
								stroke="white"
								strokeWidth={isHead || level === "accent" ? 1.5 : 1}
								strokeDasharray={level === "mute" ? "1.5 2" : undefined}
							/>
							{Array.from({ length: subdivision - 1 }, (_, i) => (
								<path
									key={i}
									d={line(tx + ((i + 1) / subdivision) * beatPx, sub)}
									stroke={LINE}
									strokeWidth={beatPx / subdivision < 4 ? 0.5 : 0.75}
								/>
							))}
							{isHead && (
								<text x={tx + 4} y={hang ? head : h - head + 7} fontSize={9} fill="white">
									{b / beatsPerBar + 1}
								</text>
							)}
						</g>
					);
				})}
			</svg>
		</div>
	);
};

// ---- sweep ----

type Curve = readonly [number, number][];
/** 弧の太さ。右へ行くほど太くする（f = 長さの割合） */
const sweepWidth = (f: number) => 7 + 9 * f;
const SWEEP_STEP = 4; // 1セグメントあたりの BPM

/** 3次ベジェの4点から、弧のセグメントと目盛りをつくる */
const makeArc = (c: Curve) => {
	/** 弧の上の点と法線（t = 0〜1） */
	const pointAt = (t: number) => {
		const u = 1 - t;
		const at = (i: 0 | 1) => u ** 3 * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t ** 3 * c[3][i];
		const d = (i: 0 | 1) =>
			3 * u * u * (c[1][i] - c[0][i]) + 6 * u * t * (c[2][i] - c[1][i]) + 3 * t * t * (c[3][i] - c[2][i]);
		const len = Math.hypot(d(0), d(1));
		return { x: at(0), y: at(1), nx: -d(1) / len, ny: d(0) / len };
	};
	// 弧を等間隔に進むための対応表（長さの割合 → t）
	const n = 400;
	const acc = [0];
	for (let i = 1; i <= n; i++) {
		const a = pointAt((i - 1) / n);
		const b = pointAt(i / n);
		acc.push(acc[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
	}
	const point = (f: number) => {
		const target = Math.min(1, Math.max(0, f)) * acc[n];
		const i = acc.findIndex((v) => v >= target);
		return pointAt(i <= 0 ? 0 : (i - 1 + (target - acc[i - 1]) / (acc[i] - acc[i - 1])) / n);
	};
	const span = BPM_MAX - BPM_MIN;
	const cells = Array.from({ length: span / SWEEP_STEP }, (_, i) => {
		const from = (i * SWEEP_STEP) / span;
		const a = point(from + 0.0012);
		const b = point(((i + 1) * SWEEP_STEP) / span - 0.0036);
		const w = sweepWidth(from);
		const p = (q: typeof a, k: number) => `${(q.x - q.nx * k).toFixed(2)} ${(q.y - q.ny * k).toFixed(2)}`;
		return { bpm: BPM_MIN + i * SWEEP_STEP, d: `M${p(a, 0)}L${p(b, 0)}L${p(b, w)}L${p(a, w)}Z` };
	});
	const marks = Array.from({ length: span / 10 + 1 }, (_, i) => {
		const bpm = BPM_MIN + i * 10;
		return { bpm, major: bpm % 50 === 0, ...point((bpm - BPM_MIN) / span) };
	});
	return { point, cells, marks };
};

const ARC = makeArc([
	[24, 112],
	[74, 50],
	[176, 26],
	[370, 26],
]);
/** 小窓を置くために少し下げた弧 */
const ARC_LOW = makeArc([
	[24, 116],
	[92, 62],
	[180, 30],
	[370, 30],
]);

/** 左上の小窓。下の縁は弧に沿わせる */
const WINDOW = { left: 14, top: 12, bottom: 60, right: 164, index: 74 };
const WINDOW_PATH = (() => {
	const gap = 6;
	const edge = Array.from({ length: 200 }, (_, i) => i / 400)
		.map((f) => {
			const q = ARC_LOW.point(f);
			const k = sweepWidth(f) + gap;
			return [q.x - q.nx * k, q.y - q.ny * k] as const;
		})
		.filter(([x, y]) => y < WINDOW.bottom && x < WINDOW.right);
	const [sx] = edge[0];
	const [ex, ey] = edge[edge.length - 1];
	// 角の丸みのぶん、縁の両端を少し手前で止める
	const mid = edge.filter(([x]) => x > sx + 3 && x < ex - 4);
	const { left: l, top: t, bottom: b } = WINDOW;
	return `M${l + 20} ${t}H${ex - 4}Q${ex} ${t} ${ex} ${t + 4}V${(ey - 3).toFixed(2)}Q${ex} ${ey.toFixed(2)} ${mid[mid.length - 1].map((v) => v.toFixed(2)).join(" ")}${[...mid]
		.reverse()
		.map(([x, y]) => `L${x.toFixed(2)} ${y.toFixed(2)}`)
		.join("")}Q${sx.toFixed(2)} ${b} ${(sx - 5).toFixed(2)} ${b}H${l + 4}Q${l} ${b} ${l} ${b - 4}V${t + 20}Q${l} ${t} ${l + 20} ${t}Z`;
})();

/** 小節の物差しの小窓。目盛りは上の縁から下げ、指針は下から指す */
const BarWindow = ({ p }: { p: LcdContentProps }) => (
	<>
		<div className={css({ position: "absolute", left: 0, top: 0, w: "386px", h: "180px", pointerEvents: "none" })} style={{ clipPath: `path("${WINDOW_PATH}")` }}>
			<div className={css({ position: "absolute", left: 0 })} style={{ top: WINDOW.top }}>
				<Strip
					p={p}
					x={WINDOW.index}
					h={WINDOW.bottom - WINDOW.top}
					beatPx={18}
					before={WINDOW.index - WINDOW.left}
					after={WINDOW.right - WINDOW.index}
					head={20}
					accent={14}
					beat={10}
					sub={5}
					hang
				/>
			</div>
		</div>
		<Canvas>
			<path d={WINDOW_PATH} fill="none" stroke={LINE} strokeWidth={0.5} />
			<path d={`M${WINDOW.index} ${WINDOW.top}V46`} stroke="white" strokeWidth={2} />
			<path d={DIAL_POINTER} transform={`translate(${WINDOW.index + 4.6} 54) rotate(180) scale(0.6)`} fill="white" />
		</Canvas>
	</>
);

const Sweep = ({ window = false, ...p }: LcdContentProps & { window?: boolean }) => {
	const arc = window ? ARC_LOW : ARC;
	const tune = useTune();
	const { bpm } = p.settings;
	return (
		<>
			<Canvas>
				{arc.cells.map((c) => (
					<path key={c.bpm} d={c.d} fill={c.bpm < bpm ? "white" : tune.segOffColor} />
				))}
				{arc.marks.map((m) => {
					const r = m.major ? 8 : 5;
					return (
						<g key={m.bpm}>
							<path
								d={`M${m.x + m.nx * 3} ${m.y + m.ny * 3}L${m.x + m.nx * r} ${m.y + m.ny * r}`}
								stroke={m.major ? "white" : LINE}
								strokeWidth={m.major ? 1 : 0.5}
							/>
							{m.major && (
								<text
									x={m.x + m.nx * 16}
									y={m.y + m.ny * 16 + 2.5}
									fontSize={7}
									fill="rgba(255,255,255,0.8)"
									textAnchor={m.bpm === BPM_MAX ? "end" : "middle"}
								>
									{m.bpm}
								</text>
							)}
						</g>
					);
				})}
			</Canvas>
			{window && <BarWindow p={p} />}
			<At x={146} y={78}>
				<span className={tiny}>bar</span>
			</At>
			<At x={146} y={90}>
				<BarNo p={p} scale={0.45} />
			</At>
			<At right={18} y={63}>
				<div className={css({ display: "flex", alignItems: "flex-end", gap: "8px" })}>
					<span className={tiny}>time</span>
					<Clock p={p} scale={0.95} />
				</div>
			</At>
			{/* ステータス: 文字だけ（枠はボタンと紛れる）。細い線で区切り、切ってあるものは斜線で消す */}
			<div className={cx(text, css({ position: "absolute", left: "28px", top: "128px", w: "340px", display: "grid", gridTemplateColumns: "repeat(4, 1fr)" }))}>
				{specs(p).map((s, i) => (
					<div
						key={s.k}
						className={css({ h: "16px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", letterSpacing: "0.6px", color: "white" })}
						style={{ borderLeft: i > 0 ? `0.5px solid ${DIM}` : undefined }}
					>
						<span className={css({ position: "relative" })}>
							{s.k === "sets" ? "sets" : s.v}
							{!s.on && (
								<svg className={css({ position: "absolute", left: "-4px", top: "-1px", overflow: "visible" })} style={{ width: "calc(100% + 8px)", height: "calc(100% + 2px)" }} viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="off">
									<path d="M0 100L100 0" stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" />
								</svg>
							)}
						</span>
					</div>
				))}
			</div>
		</>
	);
};

// ---- tape ----

const BEAT_PX = 26;
const TAPE = { x: 14, y: 12, w: 358, h: 62 };
const TAPE_MID = TAPE.w / 2;

const Tape = (p: LcdContentProps) => {
	return (
		<>
			<div
				className={css({ position: "absolute", overflow: "hidden", rounded: "20px 20px 4px 4px", border: "0.5px solid" })}
				style={{ left: TAPE.x, top: TAPE.y, width: TAPE.w, height: TAPE.h, borderColor: LINE }}
			>
				<Strip p={p} x={TAPE_MID} h={TAPE.h} beatPx={BEAT_PX} before={TAPE_MID} after={TAPE_MID} head={30} accent={22} beat={15} sub={7} />
				{/* 指針 */}
				<svg className={css({ position: "absolute", inset: 0 })} width={TAPE.w} height={TAPE.h} aria-hidden>
					<path d={DIAL_POINTER} transform={`translate(${TAPE_MID - 5.35} 3) scale(0.7)`} fill="white" />
					<path d={`M${TAPE_MID} 12V${TAPE.h}`} stroke="white" strokeWidth={2} />
				</svg>
			</div>
			<At x={28} y={82}>
				<span className={tiny}>bar</span>
			</At>
			<At x={28} y={94}>
				<BarNo p={p} scale={0.8} />
			</At>
			<At x={128} y={82}>
				<span className={tiny}>time</span>
			</At>
			<At x={128} y={94}>
				<Clock p={p} scale={0.8} />
			</At>
			<Canvas>
				<path d="M116.5 84V138M256.5 84V138" stroke={DIM} strokeWidth={0.5} />
			</Canvas>
			<At x={268} y={83} w={104}>
				<div className={css({ display: "flex", flexDir: "column", gap: "2.5px", w: "full" })}>
					{specs(p).map((s) => (
						<div key={s.k} className={css({ display: "flex", justifyContent: "space-between", alignItems: "baseline" })}>
							<span className={tiny}>{s.k}</span>
							<span
								className={css({ fontSize: "8.5px", letterSpacing: "0.6px" })}
								style={{ color: s.on ? "white" : "rgba(255,255,255,0.4)" }}
							>
								{s.v}
							</span>
						</div>
					))}
				</div>
			</At>
		</>
	);
};

// ---- panel ----

const RING = { x: 81, y: 81, r: 63 };
const polar = (r: number, sec: number): [number, number] => {
	const a = (sec / 60) * Math.PI * 2 - Math.PI / 2;
	return [RING.x + r * Math.cos(a), RING.y + r * Math.sin(a)];
};
const radial = (r0: number, r1: number, sec: number) => `M${polar(r0, sec).join(" ")}L${polar(r1, sec).join(" ")}`;

const Panel = (p: LcdContentProps) => {
	const tune = useTune();
	const sec = p.elapsed % 60;
	return (
		<>
			<Canvas>
				{/* 60秒の目盛り。過ぎた秒が点く */}
				<circle cx={RING.x} cy={RING.y} r={RING.r + 3} fill="none" stroke={LINE} strokeWidth={0.5} />
				{Array.from({ length: 60 }, (_, i) => (
					<path
						key={i}
						d={radial(RING.r - (i % 5 === 0 ? 11 : 8), RING.r, i + 0.5)}
						stroke={i < sec ? "white" : tune.segOffColor}
						strokeWidth={3.6}
					/>
				))}
				{Array.from({ length: 12 }, (_, i) => (
					<path key={i} d={radial(RING.r - 17, RING.r - 13.5, i * 5)} stroke={LINE} strokeWidth={0.75} />
				))}
				{[0, 15, 30, 45].map((v) => {
					const [x, y] = polar(RING.r - 24, v);
					return (
						<text key={v} x={x} y={y + 2.5} fontSize={7} textAnchor="middle" fill="rgba(255,255,255,0.8)">
							{v === 0 ? 60 : v}
						</text>
					);
				})}
				<path d={radial(-8, RING.r - 31, sec)} stroke="white" strokeWidth={1.25} strokeLinecap="round" />
				<circle cx={RING.x} cy={RING.y} r={3.5} fill="black" stroke="white" strokeWidth={1} />

				{/* 時計の窓。左上を切り欠いてラベルを置く */}
				<path
					d="M208 14.5H352C363 14.5 371.5 23 371.5 34V88.5C371.5 90.7 369.7 92.5 367.5 92.5H164C161.8 92.5 160 90.7 160 88.5V30C160 27.8 161.8 26 164 26H193C195 26 196.5 25.3 197.8 24L205 16.5C206 15.2 206.7 14.5 208 14.5Z"
					fill="none"
					stroke="white"
					strokeWidth={0.75}
				/>
				<path d="M318.5 34V84" stroke={DIM} strokeWidth={0.5} />
				{/* 設定の窓 */}
				<rect x={160} y={98.5} width={211.5} height={46} rx={4} fill="none" stroke="white" strokeWidth={0.75} />
				{[1, 2, 3].map((i) => (
					<path key={i} d={`M${160 + i * 52.9} 98.5V144.5`} stroke={LINE} strokeWidth={0.5} />
				))}
			</Canvas>
			<At x={164} y={14}>
				<span className={tiny}>time</span>
			</At>
			<At x={172} y={36}>
				<Clock p={p} scale={0.9} />
			</At>
			<At x={325} y={36}>
				<span className={tiny}>bar</span>
			</At>
			<At x={325} y={62}>
				<BarNo p={p} scale={0.42} />
			</At>
			{specs(p).map((s, i) => (
				<div
					key={s.k}
					className={cx(text, css({ position: "absolute", top: "98.5px", h: "46px", px: "6px", pt: "6px", pb: "8px", display: "flex", flexDir: "column", justifyContent: "space-between" }))}
					style={{ left: 160 + i * 52.9, width: 52.9 }}
				>
					<span className={tiny}>{s.k}</span>
					<span
						className={css({ fontSize: "9px", letterSpacing: "0.3px" })}
						style={{ color: s.on ? "white" : "rgba(255,255,255,0.4)" }}
					>
						{s.k === "note" ? `1 : ${p.settings.subdivision}` : s.v.replaceAll(" ", "")}
					</span>
				</div>
			))}
		</>
	);
};

export const BareGauge = ({ kind, ...p }: LcdContentProps & { kind: Exclude<BareLcd, "list"> }) =>
	kind === "tape" ? <Tape {...p} /> : kind === "panel" ? <Panel {...p} /> : <Sweep {...p} window={kind === "sweep-tape"} />;
