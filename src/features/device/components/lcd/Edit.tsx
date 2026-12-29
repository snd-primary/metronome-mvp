import { useRef, type ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import { SevenSeg } from "../../../../shared/ui/SevenSeg";
import { restFill, useTune, type EditLcd } from "../../../../shared/tune/tune";
import { BEAT_UNITS, INDICATOR_VIEWS, PARAMS, VOICES, type LcdPanel, type ParamId, type Settings } from "../../../metronome/model/params";
import { BPM_MAX, BPM_MIN, MAX_LOOP_BARS, bpmForLoop } from "../../../metronome/model/sets";
import { axisOf } from "../../gesture";
import { useLcd } from "../../layout";
import { ARC } from "./arc";
import { SUBDIVISION_NAMES, derive, signed } from "./derive";
import { ModeLabel } from "./ModeLabel";
import { plain, text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 設定中（拍と音符 / practice）の LCD を、通常表示（sweep）のトンマナに寄せる案。
 * playground の look > edit lcd で切り替える。
 * - arc: 通常表示の弧が、選んだ項目の目盛りに変わる
 * - ladder: 項目ごとに縦のメーターを並べる。全部の値がいつも見え、メーターを直接なぞって変えられる（採用）
 * - graph: 設定した結果を図で見せる（拍と音符 = 1小節、sets = 練習全体の BPM の階段）
 *
 * どれも、項目はタップで選び、ダイアルで変える。選んでいるものだけ選択色。
 * 白い枠はボタンだけに使うので、ここでは使わない
 */

type Props = LcdContentProps & { panel: LcdPanel };

const OFF = "rgba(255,255,255,0.13)"; // 編集中の明るい地での消灯
const DIM = "rgba(255,255,255,0.28)";

/** 項目の目盛り。i 番目のセルが何の値で、いまどう点くか */
type Scale = {
	/** 目盛りの数 */
	n: number;
	lit: (i: number) => boolean;
	/** いまの値がある目盛り（-1 = 目盛りの下。0 小節など） */
	index: number;
	/** 目盛りの下の文字（空 = 書かない） */
	label: (i: number) => string;
	/** いまは選べない範囲（1ループの上限を超えるなど） */
	locked?: (i: number) => boolean;
};

const choice = (names: readonly string[], cur: number): Scale => ({
	n: names.length,
	lit: (i) => i === cur,
	index: cur,
	label: (i) => names[i],
});

const scaleOf = (id: ParamId, s: Settings): Scale => {
	const v = PARAMS[id].get(s);
	switch (id) {
		case "subdivision":
			return { n: 6, index: v - 1, lit: (i) => i < v, label: (i) => String(i + 1) };
		case "beatsPerBar":
			return { n: 12, index: v - 1, lit: (i) => i < v, label: (i) => String(i + 1) };
		case "voice":
			return choice(VOICES, v);
		case "indicatorView":
			return choice(INDICATOR_VIEWS, v);
		case "beatUnit":
			return choice(BEAT_UNITS.map((u) => `1/${u}`), BEAT_UNITS.indexOf(v as (typeof BEAT_UNITS)[number]));
		case "repeat":
			return choice(["off", "on"], v);
		case "playBars":
		case "restBars": {
			const other = id === "playBars" ? s.sets.restBars : s.sets.playBars;
			return {
				n: MAX_LOOP_BARS,
				index: v - 1,
				lit: (i) => i < v,
				label: (i) => (i === 0 || (i + 1) % 4 === 0 ? String(i + 1) : ""),
				locked: (i) => i >= MAX_LOOP_BARS - other,
			};
		}
		case "loops":
			// 0 = ∞ を左端に置く
			return {
				n: 100,
				index: v,
				lit: (i) => i <= v,
				label: (i) => (i === 0 ? "∞" : i % 20 === 0 || i === 99 ? String(i) : ""),
			};
		case "bpmStep":
			// 中央が 0
			return {
				n: 101,
				index: v + 50,
				lit: (i) => (v >= 0 ? i >= 50 && i <= 50 + v : i <= 50 && i >= 50 + v),
				label: (i) => (i % 25 === 0 ? signed(i - 50) : ""),
			};
		default:
			return {
				n: (BPM_MAX - BPM_MIN) / 4,
				index: Math.floor((v - BPM_MIN) / 4),
				lit: (i) => BPM_MIN + i * 4 < v,
				label: (i) => ((BPM_MIN + i * 4) % 60 === 0 ? String(BPM_MIN + i * 4) : ""),
			};
	}
};

/** 選んでいる項目で決まる結果（大きい字・小さい字） */
const outcome = (id: ParamId, p: Props): [string, string] => {
	const d = derive(p);
	const { settings } = p;
	switch (id) {
		case "subdivision":
			return [SUBDIVISION_NAMES[settings.subdivision] ?? "", `${settings.subdivision} per beat`];
		case "voice":
			return [settings.voice, "sound"];
		case "beatsPerBar":
		case "beatUnit":
			return [`${settings.beatsPerBar} / ${settings.beatUnit}`, "meter"];
		case "indicatorView":
			return [settings.indicatorView, "indicator"];
		case "playBars":
		case "restBars":
			return [`${d.s.playBars} + ${d.s.restBars}`, `loop ${d.len} / ${MAX_LOOP_BARS} bars`];
		case "loops":
			return [d.totalText, "total time"];
		case "bpmStep":
			return [`${d.start} → ${d.end ?? "∞"}`, "bpm"];
		case "repeat":
			return [d.s.repeat ? "loop back" : "stop", "after last loop"];
		default:
			return [String(settings.bpm), "bpm"];
	}
};

const valueText = (id: ParamId, s: Settings) => PARAMS[id].format(PARAMS[id].get(s));

/** 下の行: 項目の一覧。通常表示のステータスと同じく、文字と細い区切り線だけ */
const ParamRow = ({ p, rows }: { p: Props; rows: ParamId[] }) => {
	const tune = useTune();
	return (
		<div
			className={cx(text, css({ position: "absolute", left: "28px", top: "121px", w: "340px", display: "grid" }))}
			style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }}
		>
			{rows.map((id, i) => {
				const sel = p.selected === id;
				return (
					<button
						key={id}
						type="button"
						onClick={() => p.onSelect(id)}
						className={cx(plain, css({ h: "26px", display: "flex", flexDir: "column", alignItems: "center", justifyContent: "space-between" }))}
						style={{ borderLeft: i > 0 ? `0.5px solid ${DIM}` : undefined, color: sel ? tune.selectColor : "white" }}
					>
						<span className={tiny} style={sel ? { color: tune.selectColor } : undefined}>
							{PARAMS[id].label}
						</span>
						<span className={css({ fontSize: "10px", letterSpacing: "0.6px" })}>{valueText(id, p.settings)}</span>
					</button>
				);
			})}
		</div>
	);
};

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

// ---- arc ----

/** 弧の細かいセグメントのおおよその数。粗い目盛りも、この細かさに割って通常表示と粒をそろえる */
const ARC_FINE = 72;

const ArcEdit = ({ p, rows }: { p: Props; rows: ParamId[] }) => {
	const tune = useTune();
	const id = p.selected ?? "bpm";
	const s = scaleOf(id, p.settings);
	const per = Math.max(1, Math.round(ARC_FINE / s.n));
	const gap = per > 1 ? 0.008 : 0; // 目盛りどうしのすき間
	const on = p.selected ? tune.selectColor : "white";
	const [big, small] = outcome(id, p);
	return (
		<>
			<Canvas>
				{Array.from({ length: s.n }, (_, i) => {
					const from = i / s.n;
					const w = 1 / s.n - gap;
					const fill = s.lit(i) ? on : OFF;
					const m = ARC.point(per > 1 ? from + w / 2 : from);
					const label = s.label(i);
					return (
						<g key={i}>
							{Array.from({ length: per }, (_, k) => (
								<path key={k} d={ARC.cell(from + (w * k) / per, from + (w * (k + 1)) / per)} fill={fill} opacity={s.locked?.(i) ? 0.35 : 1} />
							))}
							{label && (
								<>
									<path
										d={`M${m.x + m.nx * 3} ${m.y + m.ny * 3}L${m.x + m.nx * 7} ${m.y + m.ny * 7}`}
										stroke={s.lit(i) && per > 1 ? on : "rgba(255,255,255,0.6)"}
										strokeWidth={0.75}
									/>
									<text
										x={m.x + m.nx * 12 + (label.length > 2 ? 2 : 0)}
										y={m.y + m.ny * (from < 0.05 ? 10 : 15) + 2.5}
										fontSize={7}
										fill={s.lit(i) && per > 1 ? on : "rgba(255,255,255,0.7)"}
										textAnchor={i / s.n > 0.95 ? "end" : from < 0.35 ? "start" : "middle"}
									>
										{label}
									</text>
								</>
							)}
						</g>
					);
				})}
			</Canvas>
			<div className={cx(text, css({ position: "absolute", right: "18px", top: "66px", display: "flex", flexDir: "column", alignItems: "flex-end", gap: "4px" }))}>
				<span className={css({ fontSize: "22px", letterSpacing: "1.5px", lineHeight: "1.1", color: "white" })}>{big}</span>
				<span className={tiny}>{small}</span>
			</div>
			<ParamRow p={p} rows={rows} />
		</>
	);
};

// ---- ladder ----

const LADDER = { top: 18, w: 14 };
/** メーターをつかむまで押さえる時間（ms） */
const GRAB_MS = 220;
const PRACTICE_LADDER_TOP = 138;
/** 値を7セグで横に置ける列の幅。狭いときは項目名の下に文字で出し、メーターをその下から始める */
const LADDER_ROOMY = 150;
const LADDER_TOP_NARROW = 32;

const Ladder = ({ p, id, w, bottom }: { p: Props; id: ParamId; w: number; bottom: number }) => {
	const tune = useTune();
	const meter = useRef<SVGSVGElement>(null);
	const press = useRef<{ x: number; y: number; timer: number } | null>(null);
	/** 押さえてメーターをつかんだか。離したあとのクリックを捨てるのにも使う */
	const grabbed = useRef(false);
	const release = () => {
		if (press.current) window.clearTimeout(press.current.timer);
		press.current = null;
	};
	const sel = p.selected === id;
	const color = sel ? tune.selectColor : "white";
	const s = scaleOf(id, p.settings);
	// 細かすぎる目盛りはまとめる
	const n = Math.min(s.n, 25);
	const group = s.n / n;
	const roomy = w > LADDER_ROOMY;
	const top = roomy ? LADDER.top : LADDER_TOP_NARROW;
	const h = bottom - top;
	const step = h / n;
	// 段ごとに数字が出る細かい目盛り（beats）では、上下の数字がくっつかない大きさにする
	const labelSize = n === s.n && n <= 12 ? Math.min(6.5, step * 0.85) : 6.5;
	const seg = PARAMS[id].seg(PARAMS[id].get(p.settings));
	const names = id === "voice" || id === "indicatorView" || id === "beatUnit" || id === "repeat";
	const cells = Array.from({ length: n }, (_, i) => {
		const a = Math.floor(i * group);
		const b = Math.max(a, Math.floor((i + 1) * group) - 1);
		const members = Array.from({ length: b - a + 1 }, (_, k) => a + k);
		return { y: h - (i + 1) * step, lit: members.some(s.lit), locked: s.locked?.(a) ?? false, label: members.map(s.label).find(Boolean) ?? "" };
	});
	// ポインターの高さの値にする
	const follow = (y: number, r: DOMRect) => {
		const i = Math.min(s.n - 1, Math.floor(((r.bottom - y) / r.height) * s.n));
		// 範囲の端（下は 0 や先頭、上は1ループの上限）は PARAMS 側で丸める
		const delta = i - s.index;
		if (delta !== 0) p.onTurn(id, delta);
	};

	return (
		// 項目名と値を押すと選ぶだけ。メーターを押すと選んでその高さの値にする。
		// 払うのは LCD のスワイプ（設定を閉じる・ページを替える）なので、少し押さえてつかんでから動かすと付いてくる。
		// 指だと隣のボタンに吸われることがあるので、列全体を1つの要素で受けて高さで分ける
		<div
			role="slider"
			aria-label={PARAMS[id].label}
			aria-orientation="vertical"
			aria-valuemin={0}
			aria-valuemax={s.n - 1}
			aria-valuenow={Math.max(0, s.index)}
			aria-valuetext={valueText(id, p.settings)}
			className={css({ position: "relative", touchAction: "none", cursor: "pointer" })}
			style={{ color }}
			onPointerDown={(e) => {
				const r = meter.current?.getBoundingClientRect();
				if (e.button !== 0 || !e.isPrimary || !r) return;
				release();
				grabbed.current = false;
				// メーターの外から始めたときは、押さえてもつかまない
				if (e.clientY < r.top - 2) return;
				const el = e.currentTarget;
				const { clientX: x, clientY: y, pointerId } = e;
				press.current = {
					x,
					y,
					timer: window.setTimeout(() => {
						grabbed.current = true;
						el.setPointerCapture(pointerId);
						if (!sel) p.onSelect(id);
						follow(y, r);
					}, GRAB_MS),
				};
			}}
			onPointerMove={(e) => {
				const r = meter.current?.getBoundingClientRect();
				const s0 = press.current;
				if (!r || !s0) return;
				if (grabbed.current) {
					// つかんでいるあいだは、LCD のスワイプにしない
					e.stopPropagation();
					follow(e.clientY, r);
				} else if (axisOf(e.clientX - s0.x, e.clientY - s0.y)) release();
			}}
			onPointerUp={release}
			onPointerCancel={release}
			onPointerLeave={(e) => {
				if (!e.currentTarget.hasPointerCapture(e.pointerId)) release();
			}}
			onClick={(e) => {
				const r = meter.current?.getBoundingClientRect();
				if (!r || grabbed.current) return;
				if (e.clientY < r.top - 2) {
					p.onSelect(id);
					return;
				}
				if (!sel) p.onSelect(id);
				follow(e.clientY, r);
			}}
		>
			<span className={cx(tiny, css({ position: "absolute", left: "8px", top: 0 }))} style={sel ? { color } : undefined}>
				{PARAMS[id].label}
			</span>
			{!roomy && (
				<span className={css({ position: "absolute", left: "8px", top: "11px", fontSize: "12px", letterSpacing: "0.8px" })}>{valueText(id, p.settings)}</span>
			)}
			<div className={css({ position: "absolute", left: 0, w: "full", bottom: 0 })} style={{ top }}>
				<svg ref={meter} className={css({ position: "absolute", left: "8px", top: 0, overflow: "visible", fontFamily: "michroma" })} width={LADDER.w} height={h} aria-hidden>
					{cells.map((c, i) => (
						<g key={i}>
							<rect
								x={0}
								y={c.y + 0.75}
								width={LADDER.w}
								height={step - 1.5}
								fill={c.lit ? color : OFF}
								opacity={c.locked ? 0.35 : 1}
							/>
							{c.label && (
								<text x={LADDER.w + 5} y={c.y + step / 2 + labelSize * 0.35} fontSize={labelSize} fill={c.lit && names ? color : "rgba(255,255,255,0.55)"}>
									{c.label}
								</text>
							)}
						</g>
					))}
				</svg>
				{roomy && (
					<span className={css({ position: "absolute", right: "8px", bottom: "3px" })}>
						<SevenSeg value={seg} scale={0.95} onColor={color} offColor={OFF} className={css({ display: "block" })} />
					</span>
				)}
			</div>
		</div>
	);
};

/** 並びの左端と、7セグの単位の文字（最長）が終わる位置。これより右の列は、7セグの横まで下へ伸ばす */
const LADDER_X = 20;
const SEG_END = 225;
/** 下へ伸ばす長さ。音量の上で止める */
const LADDER_EXTRA = 74;

/** 縦メーターの並び。高さは、拍と音符のページでは下半分に合わせ、practice のページでは図の下いっぱい（h で渡す） */
const LadderEdit = ({ p, rows, top = 8, h: fixed }: { p: Props; rows: ParamId[]; top?: number; h?: number }) => {
	const lcd = useLcd();
	const h = fixed ?? lcd.h - lcd.gaugeTop - 26;
	const w = 350 / rows.length;
	return (
		<div
			className={cx(text, css({ position: "absolute", w: "350px", display: "grid", alignItems: "start" }))}
			style={{ left: LADDER_X, top, height: h, gridTemplateColumns: `repeat(${rows.length}, 1fr)` }}
		>
			{rows.map((id, i) => {
				const colH = LADDER_X + i * w > SEG_END ? h + LADDER_EXTRA : h;
				return (
					<div key={id} className={css({ position: "relative", display: "grid" })} style={{ height: colH, borderLeft: i > 0 ? `0.5px solid ${DIM}` : undefined }}>
						<Ladder p={p} id={id} w={w} bottom={colH - 1} />
					</div>
				);
			})}
		</div>
	);
};

// ---- graph ----

const G = { x: 24, w: 344, top: 30, bottom: 96 };

/** 拍と音符: いまの1小節。1セル = 1つの音、高さ = 強さ */
const BarGraph = ({ p }: { p: Props }) => {
	const tune = useTune();
	const { beatsPerBar, subdivision, beatLevels, beatUnit, voice } = p.settings;
	const beatW = G.w / beatsPerBar;
	const inner = beatW - 6;
	const h = G.bottom - G.top;
	const sel = p.selected;
	const y = tune.selectColor;
	return (
		<>
			<Canvas>
				<text x={G.x} y={21} fontSize={7} letterSpacing={0.7} fill="rgba(255,255,255,0.55)">
					1 bar
				</text>
				<text x={G.x + G.w} y={21} fontSize={7} letterSpacing={0.7} textAnchor="end" fill="rgba(255,255,255,0.55)">
					<tspan fill={sel === "beatsPerBar" || sel === "beatUnit" ? y : undefined}>{`${beatsPerBar} / ${beatUnit}`}</tspan>
					{" · "}
					<tspan fill={sel === "subdivision" ? y : undefined}>{SUBDIVISION_NAMES[subdivision]}</tspan>
					{" · "}
					<tspan fill={sel === "voice" ? y : undefined}>{voice}</tspan>
				</text>
				{Array.from({ length: beatsPerBar }, (_, b) => {
					const x = G.x + b * beatW;
					const level = beatLevels[b] ?? "normal";
					const cw = inner / subdivision;
					return (
						<g key={b}>
							{Array.from({ length: subdivision }, (_, k) => {
								const ch = k > 0 ? h * 0.42 : level === "accent" ? h : h * 0.72;
								const mute = level === "mute";
								return (
									<rect
										key={k}
										x={x + k * cw}
										y={G.bottom - ch}
										width={Math.max(1, cw - 1.5)}
										height={ch}
										// 分割を選んでいるときは最初の1拍、拍数のときは拍の頭を色で示す
										fill={mute ? OFF : (sel === "subdivision" && b === 0) || (sel === "beatsPerBar" && k === 0) ? y : k > 0 ? "rgba(255,255,255,0.55)" : "white"}
									/>
								);
							})}
							<text x={x} y={G.bottom + 12} fontSize={7} fill={sel === "beatsPerBar" ? y : "rgba(255,255,255,0.7)"}>
								{b + 1}
							</text>
						</g>
					);
				})}
			</Canvas>
		</>
	);
};

/** ∞ のときに描くループの数 */
const INFINITE_SHOWN = 6;
/** これより多い小節は、1ループを1セルにまとめる */
const MAX_CELLS = 110;

/** sets: 練習全体。1セル = 1小節、高さ = BPM、休みは網点 */
const SetsGraph = ({ p }: { p: Props }) => {
	const tune = useTune();
	const d = derive(p);
	const { s } = d;
	const y = tune.selectColor;
	const sel = p.selected;
	const finite = s.loops > 0;
	const n = finite ? s.loops : INFINITE_SHOWN;
	const h = G.bottom - G.top;
	const bpms = Array.from({ length: n }, (_, i) => bpmForLoop(d.start, s, i));
	const lo = Math.min(...bpms);
	const hi = Math.max(...bpms);
	const heightOf = (bpm: number) => (hi === lo ? h * 0.6 : h * (0.4 + (0.6 * (bpm - lo)) / (hi - lo)));
	const perBar = n * d.len <= MAX_CELLS;
	const loopGap = n > 40 ? 1 : 4;
	const loopW = (G.w - loopGap * (n - 1)) / n;
	const cw = perBar ? loopW / d.len : loopW;
	const labelEvery = Math.ceil(26 / (loopW + loopGap));
	return (
		<>
			{/* 休み */}
			{perBar &&
				s.restBars > 0 &&
				bpms.map((bpm, i) => {
					// 最後のループのあとの休みは、繰り返すときだけ
					if (finite && i === n - 1 && !s.repeat) return null;
					const ch = heightOf(bpm);
					return (
						<div
							key={i}
							className={css({ position: "absolute" })}
							style={{
								left: G.x + i * (loopW + loopGap) + s.playBars * cw,
								top: G.bottom - ch,
								width: s.restBars * cw - 1,
								height: ch,
								opacity: finite ? 1 : 1 - i / INFINITE_SHOWN,
								...restFill(tune.tone, sel === "restBars" ? 0 : 0.6),
								...(sel === "restBars" && {
									backgroundImage: `radial-gradient(circle, ${y} 0 0.8px, transparent 1.05px), radial-gradient(circle, ${y} 0 0.8px, transparent 1.05px)`,
									backgroundSize: "3px 3px, 3px 3px",
									backgroundPosition: "0 0, 1.5px 1.5px",
								}),
							}}
						/>
					);
				})}
			<Canvas>
				<text x={G.x} y={21} fontSize={7} letterSpacing={0.7} fill={sel === "loops" || sel === "repeat" ? y : "rgba(255,255,255,0.55)"}>
					{`× ${finite ? s.loops : "∞"} loops${finite && s.repeat ? " · repeat" : ""}`}
				</text>
				<text x={G.x + G.w} y={21} fontSize={7} letterSpacing={0.7} textAnchor="end" fill="rgba(255,255,255,0.55)">
					{`${s.bpmStep !== 0 ? `${d.start} → ${d.end ?? "∞"} bpm · ` : ""}total ${d.totalText}`}
				</text>
				{bpms.map((bpm, i) => {
					const x = G.x + i * (loopW + loopGap);
					const ch = heightOf(bpm);
					return (
						<g key={i} opacity={finite ? 1 : 1 - i / INFINITE_SHOWN}>
							{Array.from({ length: perBar ? s.playBars : 1 }, (_, k) => (
								<rect
									key={k}
									x={x + k * cw}
									y={G.bottom - ch}
									width={Math.max(1, cw - (perBar ? 1.5 : 0))}
									height={ch}
									fill={sel === "playBars" ? y : "white"}
								/>
							))}
							{i % labelEvery === 0 && (
								<text x={x} y={G.bottom + 12} fontSize={7} fill={sel === "bpmStep" ? y : "rgba(255,255,255,0.7)"}>
									{bpm}
								</text>
							)}
						</g>
					);
				})}
			</Canvas>
		</>
	);
};

const GraphEdit = ({ p, rows }: { p: Props; rows: ParamId[] }) => (
	<>
		{p.panel === "sets" ? <SetsGraph p={p} /> : <BarGraph p={p} />}
		<ParamRow p={p} rows={rows} />
	</>
);

export const EditGauge = ({ kind, ...p }: Props & { kind: Exclude<EditLcd, "score"> }) => {
	const { rows } = derive(p);
	return kind === "arc" ? <ArcEdit p={p} rows={rows} /> : kind === "ladder" ? <LadderEdit p={p} rows={rows} /> : <GraphEdit p={p} rows={rows} />;
};

/** practice のページ。LCD 全体を使い、上に練習全体の図、下に縦メーターを並べる */
export const PracticePage = (p: Props) => {
	const lcd = useLcd();
	const { rows } = derive(p);
	return (
		<>
			<div className={css({ position: "absolute", left: 0, right: 0, top: "9px", display: "flex", justifyContent: "center" })}>
				<ModeLabel practice />
			</div>
			<div className={css({ position: "absolute", left: 0, right: 0, top: "10px" })}>
				<SetsGraph p={p} />
			</div>
			<LadderEdit p={p} rows={rows} top={PRACTICE_LADDER_TOP} h={lcd.h - PRACTICE_LADDER_TOP - 18} />
		</>
	);
};
