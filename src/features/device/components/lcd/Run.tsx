import type { ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import { SevenSeg } from "../../../../shared/ui/SevenSeg";
import { restFill, useTune, type SetsLcd } from "../../../../shared/tune/tune";
import { bpmForLoop, clampBpm } from "../../../metronome/model/sets";
import { ARC } from "./arc";
import { At, Canvas } from "./Bare";
import { TimeReadout } from "./TimeReadout";
import { derive } from "./derive";
import { text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * SETS を設定したときの、ふだん（キーを開いていないとき）の LCD の案。
 * playground の look > sets lcd で切り替える。
 * - arc: 通常表示の弧が、1セット（play + rest）の進み具合になる
 * - ladder: 設定画面の縦メーターが、そのまま進み具合になる
 * - stairs: 練習全体を1小節1セルで並べ、高さで BPM を見せる
 *
 * どれも「何小節目か」「何セット目か」を大きな7セグで出し、休みは網点で描く。
 * 選択色は設定中だけのものなので、ここでは使わない
 */

const DIM = "rgba(255,255,255,0.28)";
const TODO = "rgba(255,255,255,0.16)";
/** いまの小節の、拍と拍の間の明るさ */
const NOW_LOW = "rgba(255,255,255,0.5)";

const runOf = (p: LcdContentProps) => {
	const { settings, playback } = p;
	const d = derive(p);
	const { s, running } = d;
	const { pos, isRest } = playback;
	const finite = s.loops > 0;
	const last = finite && running && pos.loop >= s.loops - 1;
	// 休みに入った時点で、BPM はもう次のセットの値になっている
	const next = s.bpmStep === 0 ? null : last ? (s.repeat ? d.start : null) : isRest ? settings.bpm : clampBpm(settings.bpm + s.bpmStep);
	const rest = running && isRest;
	return {
		...d,
		finite,
		next,
		rest,
		/** セットの中で終わった小節の数（始める前は -1） */
		bar: running ? pos.barInLoop : -1,
		set: running ? pos.loop : -1,
		/** いまの小節の進み具合（拍ごと） */
		inBar: running ? Math.floor(pos.tick / settings.subdivision) / settings.beatsPerBar : 0,
		/** play / rest の何小節目か */
		count: running ? pos.barInLoop + 1 - (rest ? s.playBars : 0) : 0,
		of: rest ? s.restBars : s.playBars,
		/** いまのセットには休みがない（繰り返さないときの、最後のセット） */
		noRest: last && !s.repeat,
		/** 最後のセットのあとの休みは、繰り返すときだけ */
		restIn: (loop: number) => (finite && !s.repeat && loop === s.loops - 1 ? 0 : s.restBars),
	};
};
type Run = ReturnType<typeof runOf>;

/** 大きい数字と、その右に項目名と全体の数 */
const Count = ({ label, value, of, digits = 2, scale }: { label: string; value: number | null; of?: string; digits?: number; scale: number }) => {
	const str = value === null ? "-".repeat(digits) : String(value).padStart(digits, " ");
	return (
		<div className={cx(text, css({ display: "flex", gap: "7px" }))}>
			{/* 桁があふれたら、幅が変わらないように縮める */}
			<span className={css({ display: "flex", alignItems: "flex-end" })} style={{ height: 54.79 * scale }}>
				<SevenSeg value={str} scale={str.length > digits ? (scale * digits) / str.length : scale} className={css({ display: "block" })} />
			</span>
			<span className={css({ display: "flex", flexDir: "column", justifyContent: "space-between" })}>
				<span className={css({ fontSize: "9px", letterSpacing: "0.7px", color: "white" })}>{label}</span>
				{of && <span className={css({ fontSize: "12px", letterSpacing: "0.6px", color: "rgba(255,255,255,0.8)" })}>/ {of}</span>}
			</span>
		</div>
	);
};

const BarCount = ({ r, scale }: { r: Run; scale: number }) => <Count label={r.rest ? "rest" : "play"} value={r.count} of={String(r.of)} scale={scale} />;
const SetCount = ({ r, scale }: { r: Run; scale: number }) => <Count label="set" value={r.set + 1} of={r.finite ? String(r.s.loops) : "∞"} scale={scale} />;

/** 下の行。通常表示のステータスと同じ、文字と細い区切り線 */
const Status = ({ p, r, showNext }: { p: LcdContentProps; r: Run; showNext: boolean }) => {
	const { settings, elapsed, onReset } = p;
	const cells: { k: string; v: ReactNode }[] = [
		{ k: "meter", v: `${settings.beatsPerBar} / ${settings.beatUnit}` },
		{
			k: "time",
			v: (
				<TimeReadout elapsed={elapsed} onReset={onReset}>
					{(clock) => `${clock} / ${r.totalText}`}
				</TimeReadout>
			),
		},
	];
	if (r.s.bpmStep !== 0) {
		// 始める前は、どこからどこまで上がるか
		cells.push({
			k: "bpm",
			v: !r.running || !showNext ? `${r.start} → ${r.end ?? "∞"}` : r.next === null ? "last set" : `next ${r.next}`,
		});
	} else if (r.finite) cells.push({ k: "end", v: r.s.repeat ? "repeat" : "stop" });
	return (
		<div
			className={cx(text, css({ position: "absolute", left: "28px", top: "128px", w: "340px", display: "grid" }))}
			style={{ gridTemplateColumns: cells.map((c) => (c.k === "meter" ? "2fr" : "3fr")).join(" ") }}
		>
			{cells.map((c, i) => (
				<div
					key={c.k}
					className={css({ h: "16px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", letterSpacing: "0.6px", color: "white" })}
					style={{ borderLeft: i > 0 ? `0.5px solid ${DIM}` : undefined }}
				>
					{c.v}
				</div>
			))}
		</div>
	);
};

/** 休みの網点（SVG 用）。濃さは塗る側の opacity で変える */
const DOTS_ID = "sets-rest-dots";
const Dots = () => (
	<defs>
		<pattern id={DOTS_ID} width={3} height={3} patternUnits="userSpaceOnUse">
			<rect width={3} height={3} fill="black" />
			<circle cx={0.75} cy={0.75} r={0.75} fill="white" />
			<circle cx={2.25} cy={2.25} r={0.75} fill="white" />
		</pattern>
	</defs>
);
const DOTS = `url(#${DOTS_ID})`;

// ---- arc ----

/** 弧の細かいセグメントのおおよその数（通常表示の弧と粒をそろえる） */
const ARC_FINE = 72;
const BAR_GAP = 0.01;

const ArcRun = ({ p, r }: { p: LcdContentProps; r: Run }) => {
	const per = Math.max(3, Math.round(ARC_FINE / r.len));
	const w = 1 / r.len - BAR_GAP;
	return (
		<>
			<Canvas>
				<Dots />
				{Array.from({ length: r.len }, (_, i) => {
					const from = i / r.len;
					const isRest = i >= r.s.playBars;
					if (isRest && r.noRest) return null;
					const lit = i < r.bar ? per : i === r.bar ? Math.max(1, Math.round(r.inBar * per)) : 0;
					const m = ARC.point(from + w / 2);
					return (
						<g key={i}>
							{Array.from({ length: per }, (_, k) => (
								<path
									key={k}
									d={ARC.cell(from + (w * k) / per, from + (w * (k + 1)) / per)}
									fill={isRest ? DOTS : k < lit ? "white" : TODO}
									opacity={isRest && k >= lit ? 0.35 : 1}
								/>
							))}
							<text
								x={m.x + m.nx * 9}
								y={m.y + m.ny * 9 + 3}
								fontSize={7}
								textAnchor="middle"
								fill={i === r.bar ? "white" : "rgba(255,255,255,0.45)"}
							>
								{isRest ? (i === r.s.playBars ? "r" : "") : i + 1}
							</text>
						</g>
					);
				})}
			</Canvas>
			<At x={142} y={65}>
				<BarCount r={r} scale={0.95} />
			</At>
			<At x={268} y={65}>
				<SetCount r={r} scale={0.95} />
			</At>
			<Status p={p} r={r} showNext />
		</>
	);
};

// ---- ladder ----

const LADDER = { top: 16, h: 102, w: 14 };
const MAX_STEPS = 25;

type Step = { fill: string; opacity?: number };

const Column = ({ steps, children, dotted }: { steps: Step[]; children: ReactNode; dotted?: boolean }) => {
	const { tone } = useTune();
	const h = LADDER.h / Math.max(1, steps.length);
	return (
		<div className={css({ position: "relative" })}>
			{dotted ? (
				<div className={css({ position: "absolute", left: "8px", top: 0 })} style={{ width: LADDER.w, height: LADDER.h, ...restFill(tone, 0.3) }} />
			) : (
				<svg className={css({ position: "absolute", left: "8px", top: 0 })} width={LADDER.w} height={LADDER.h} aria-hidden>
					<Dots />
					{steps.map((s, i) => (
						<rect key={i} x={0} y={LADDER.h - (i + 1) * h + 0.75} width={LADDER.w} height={h - 1.5} fill={s.fill} opacity={s.opacity} />
					))}
				</svg>
			)}
			<div className={css({ position: "absolute", left: "30px", bottom: 0 })}>{children}</div>
		</div>
	);
};

const LadderRun = ({ p, r }: { p: LcdContentProps; r: Run }) => {
	const now = p.flash ? "white" : NOW_LOW;
	const bars = Array.from({ length: r.len }, (_, i): Step => {
		if (i >= r.s.playBars) return { fill: r.noRest ? "none" : DOTS, opacity: i < r.bar || (i === r.bar && p.flash) ? 1 : 0.35 };
		return { fill: i < r.bar ? "white" : i === r.bar ? now : TODO };
	});
	// 多すぎるセットはまとめる
	const n = Math.min(r.s.loops, MAX_STEPS);
	const at = r.running ? Math.floor((r.set * n) / Math.max(1, r.s.loops)) : -1;
	const sets = Array.from({ length: n }, (_, i): Step => ({ fill: i <= at ? "white" : TODO }));
	const hasNext = r.s.bpmStep !== 0;
	const scale = hasNext ? 0.68 : 1.1;
	return (
		<>
			<div
				className={cx(text, css({ position: "absolute", left: "20px", w: "350px", display: "grid" }))}
				style={{ top: LADDER.top, height: LADDER.h, gridTemplateColumns: hasNext ? "116px 116px 1fr" : "1fr 1fr" }}
			>
				<Column steps={bars}>
					<BarCount r={r} scale={scale} />
				</Column>
				<div className={css({ display: "grid" })} style={{ borderLeft: `0.5px solid ${DIM}` }}>
					<Column steps={sets} dotted={!r.finite}>
						<SetCount r={r} scale={scale} />
					</Column>
				</div>
				{hasNext && (
					<div className={css({ position: "relative" })} style={{ borderLeft: `0.5px solid ${DIM}` }}>
						<div className={css({ position: "absolute", right: "6px", bottom: 0, display: "flex", flexDir: "column", alignItems: "flex-end", gap: "9px" })}>
							<span className={css({ fontSize: "9px", letterSpacing: "0.7px" })} style={{ color: r.rest ? "white" : "rgba(255,255,255,0.7)" }}>
								next bpm
							</span>
							<SevenSeg value={r.next === null ? "---" : String(r.next).padStart(3, " ")} scale={scale} className={css({ display: "block" })} />
						</div>
					</div>
				)}
			</div>
			<Status p={p} r={r} showNext={false} />
		</>
	);
};

// ---- stairs ----

const G = { x: 20, w: 350, top: 14, bottom: 66 };
/** ∞ のときに1画面に並べるセットの数 */
const INFINITE_SHOWN = 6;
/** 1セルがこれより細くなるときは、1セットを1本にまとめる */
const MIN_CELL = 2.5;

const StairsRun = ({ p, r }: { p: LcdContentProps; r: Run }) => {
	const { s, finite } = r;
	const n = finite ? s.loops : INFINITE_SHOWN;
	// ∞ のときは、並べた分が終わったら次の分へ送る
	const first = finite ? 0 : Math.floor(Math.max(0, r.set) / n) * n;
	const gap = n > 40 ? 1 : 4;
	const loopW = (G.w - gap * (n - 1)) / n;
	const cw = loopW / r.len;
	const perBar = cw >= MIN_CELL;
	const bpms = Array.from({ length: n }, (_, i) => bpmForLoop(r.start, s, first + i));
	const lo = Math.min(...bpms);
	const hi = Math.max(...bpms);
	const h = G.bottom - G.top;
	const heightOf = (bpm: number) => (hi === lo ? h * 0.6 : h * (0.35 + (0.65 * (bpm - lo)) / (hi - lo)));
	const now = p.flash ? "white" : NOW_LOW;
	const hasNext = s.bpmStep !== 0;
	return (
		<>
			<Canvas>
				<Dots />
				{bpms.map((bpm, i) => {
					const loop = first + i;
					const x = G.x + i * (loopW + gap);
					const ch = heightOf(bpm);
					const y = G.bottom - ch;
					const opacity = finite ? 1 : 1 - (i / n) * 0.7;
					if (!perBar) return <rect key={loop} x={x} y={y} width={loopW} height={ch} fill={loop < r.set ? "white" : loop === r.set ? now : TODO} opacity={opacity} />;
					return (
						<g key={loop} opacity={opacity}>
							{Array.from({ length: s.playBars + r.restIn(loop) }, (_, k) => {
								const done = loop < r.set || (loop === r.set && k < r.bar);
								const cur = loop === r.set && k === r.bar;
								const isRest = k >= s.playBars;
								return (
									<rect
										key={k}
										x={x + k * cw}
										y={y}
										width={cw - (cw > 5 ? 1.5 : 0.75)}
										height={ch}
										fill={isRest ? DOTS : done ? "white" : cur ? now : TODO}
										opacity={isRest && !done && !(cur && p.flash) ? 0.35 : 1}
									/>
								);
							})}
						</g>
					);
				})}
			</Canvas>
			<At x={G.x} y={76}>
				<BarCount r={r} scale={0.8} />
			</At>
			<At x={hasNext ? 142 : 200} y={76}>
				<SetCount r={r} scale={0.8} />
			</At>
			{hasNext && (
				<At right={16} y={76}>
					<div className={css({ display: "flex", gap: "7px" })}>
						<span className={tiny} style={r.rest ? { color: "white" } : undefined}>
							next
						</span>
						<SevenSeg value={r.next === null ? "---" : String(r.next).padStart(3, " ")} scale={0.8} className={css({ display: "block" })} />
					</div>
				</At>
			)}
			<Status p={p} r={r} showNext={false} />
		</>
	);
};

export const RunGauge = ({ kind, ...p }: LcdContentProps & { kind: Exclude<SetsLcd, "score"> }) => {
	const r = runOf(p);
	return kind === "arc" ? <ArcRun p={p} r={r} /> : kind === "ladder" ? <LadderRun p={p} r={r} /> : <StairsRun p={p} r={r} />;
};
