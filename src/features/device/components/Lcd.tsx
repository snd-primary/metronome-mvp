import { useCallback, useRef, type CSSProperties, type ReactNode } from "react";
import { css, cx } from "../../../../styled-system/css";
import { GAUGE_W, useLcd, useLcdFace } from "../layout";
import {
	PANEL_ROWS,
	PARAMS,
	type LcdPanel,
	type ParamId,
	type Settings,
} from "../../metronome/model/params";
import {
	MAX_LOOP_BARS,
	SETS_NAME,
	clampBpm,
	formatClock,
	isBareSets,
	loopLength,
} from "../../metronome/model/sets";
import type { Playback } from "../../metronome/hooks/useMetronome";
import type { Tilt } from "../../../shared/tilt";
import { glowStyle, restFill, useTune } from "../../../shared/tune/tune";
import { LcdFilm } from "./LcdFilm";
import { LcdPager } from "./LcdPager";
import { SetsEdit } from "./SetsEdit";
import { Focus } from "./lcd/Focus";
import { Score } from "./lcd/Score";
import { Readout } from "./lcd/Readout";
import { FocusReadout, ReadoutFocus } from "./lcd/Hybrid";
import { BareGauge, SWEEP_TOP } from "./lcd/Bare";
import { ModeLabel } from "./lcd/ModeLabel";
import { EditGauge, PracticePage } from "./lcd/Edit";
import { RunGauge } from "./lcd/Run";

type Props = {
	/** 上側に置く拍のインジケーター */
	indicator: ReactNode;
	/** 計器と一緒に動くもの（拍子などと小節のカウンター）。LCD の下端を基準に置く */
	status: ReactNode;
	/** 下側にいつも出しておくもの（7セグと音量） */
	foot: ReactNode;
	playing: boolean;
	settings: Settings;
	panel: LcdPanel | null;
	selected: ParamId | null;
	playback: Playback;
	elapsed: number;
	startBpm: number;
	/** 現在のセルを拍に合わせて明滅させる */
	flash: boolean;
	/** いまは開けない設定 */
	isLocked: (panel: LcdPanel) => boolean;
	/** 設定のページを開く（ページを替えるときも） */
	onOpen: (panel: LcdPanel) => void;
	onClose: () => void;
	onSelect: (id: ParamId) => void;
	onTurn: (id: ParamId, delta: number) => void;
	onReset: () => void;
};

const text = css({ fontFamily: "michroma", whiteSpace: "nowrap", lineHeight: "normal" });
const small = css({ fontSize: "7px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.55)" });
const mid = css({ fontSize: "10px", letterSpacing: "1px", color: "rgba(255,255,255,0.8)" });

// 液晶の層と奥の反射板のあいだには厚みがあるので、表示の薄い影がわずかにずれて見える。ずれは傾きで動く（lcdGlare）
const GHOST = "drop-shadow(var(--ghost-x, 0px) var(--ghost-y, 0.5px) 0.4px rgba(170,185,215,0.28))";
// 表示の輪郭のにじみと、奥の反射板の色（lcdCell）
const SOFT = "blur(0.28px)";
const REFLECTOR = "#e4ecda";

// 1枚の LCD。画面の上端まで伸びていて、カメラが被る高さは空けておく。
// 中身（useLcd の範囲）は、ふだんは上に拍のインジケーター、下に計器（gaugeTop から LCD の下端までの1枚の面）。
// 7セグと音量（foot）だけは、設定を開いても動かさずに上に重ねておく。
// 計器の面を下へスワイプすると設定が降りてきて、左右のスワイプで拍と音符 / practice のページを替える（LcdPager）
export const Lcd = (props: Props) => {
	const { settings, panel } = props;
	const tune = useTune();
	const concept = tune.lcdConcept;
	const practicing = props.playing && !isBareSets(settings.sets);
	// practice で鳴っている間は LCD の地を変える。設定中は、選択色が読めるように設定の地のまま
	const pracLcd = practicing && panel === null ? tune.pracLcd : "off";
	const ground = panel ? tune.lcdEditBg : pracLcd === "tint" ? tune.pracTint : "black";
	const lcd = useLcdFace();
	const { top: bodyTop, h: bodyH, faceH, gaugeTop } = useLcd();
	const film = tune.lcdWear > 0 || tune.lcdGlare > 0;
	const soft = film && tune.lcdCell > 0;
	const cellFilter = [soft && SOFT, tune.lcdGlare > 0 && GHOST].filter(Boolean).join(" ");
	const cell = useRef<HTMLDivElement>(null);
	const moveGhost = useCallback((t: Tilt) => {
		cell.current?.style.setProperty("--ghost-x", `${(-t.x * 2.5).toFixed(2)}px`);
		cell.current?.style.setProperty("--ghost-y", `${(0.5 + (t.y - 0.8) * 2.5).toFixed(2)}px`);
	}, []);

	return (
		<div
			className={css({ position: "absolute" })}
			style={{ left: lcd.left, top: lcd.top, width: lcd.w, height: lcd.h, "--lcd-bg": ground, ...glowStyle(tune, "display") } as CSSProperties}
		>
			<div className={css({ position: "absolute", inset: 0 })} style={pracLcd === "invert" ? { filter: "invert(1) hue-rotate(180deg)" } : undefined}>
				<svg className={css({ position: "absolute", inset: 0 })} width={lcd.w} height={lcd.h} viewBox={`0 0 ${lcd.w} ${lcd.h}`}>
					<path d={lcd.path} style={{ fill: ground, transition: "fill 220ms ease-out" }} />
				</svg>
				<div ref={cell} className={css({ position: "absolute", inset: 0 })} style={{ filter: cellFilter || undefined, clipPath: `path("${lcd.path}")` }}>
					<div className={css({ position: "absolute", left: 0, right: 0 })} style={{ top: bodyTop, height: faceH }}>
						<LcdPager
							panel={panel}
							isLocked={props.isLocked}
							mode={isBareSets(settings.sets) ? "beat" : "sets"}
							onOpen={props.onOpen}
							onClose={props.onClose}
							indicator={props.indicator}
							gauge={
								<>
									<Centered h={bodyH - gaugeTop}><Gauge {...props} panel={null} /></Centered>
									{props.status}
								</>
							}
							beat={<Centered h={bodyH - gaugeTop}><Gauge {...props} panel="beat" /></Centered>}
							practice={
								concept === "score" && tune.editLcd === "ladder" ? (
									<Centered h={bodyH}><PracticePage {...props} panel="sets" /></Centered>
								) : (
									<div className={css({ position: "absolute", left: 0, right: 0 })} style={{ top: gaugeTop / 2 }}>
										<Centered h={bodyH - gaugeTop / 2}><Gauge {...props} panel="sets" /></Centered>
									</div>
								)
							}
						/>
					</div>
					{props.foot}
				</div>
			</div>
			{soft && (
				<div
					className={css({ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "multiply" })}
					style={{ background: REFLECTOR, opacity: tune.lcdCell, clipPath: `path("${lcd.path}")` }}
				/>
			)}
			{film && <LcdFilm onTilt={moveGhost} />}
		</div>
	);
};

/** 計器と設定は決まった幅で描く。LCD が横に伸びたときは中央に置く。h = 7セグの帯の上までの高さ */
const Centered = ({ h, children }: { h: number; children: ReactNode }) => (
	<div className={css({ position: "absolute", top: 0, left: "50%" })} style={{ height: h, width: GAUGE_W, marginLeft: -GAUGE_W / 2 }}>
		{children}
	</div>
);

/** 計器。ふだんの表示（panel = null）と、比較用の案も含めた設定画面 */
const Gauge = (p: Props) => {
	const { settings, panel, playback, elapsed, flash } = p;
	const tune = useTune();
	const concept = tune.lcdConcept;
	const sets = settings.sets;
	const bare = isBareSets(sets);
	const showLoop = panel === "sets" || (!bare && panel === null);
	// 素の状態（SETSなし）は専用の表示。比較用のほかの案では、その案自身の表示を見せる
	const bareView = panel === null && bare && (concept === "score" || concept === "current");
	const barNo = playback.started ? playback.pos.bar + 1 : 0;
	// 左上が空いている表示だけ。score は見出しの行に自分で出す
	const showMode = tune.modeLabel && panel === null && concept === "score" && (bare ? tune.bareLcd === "sweep" : tune.setsLcd === "arc");

	let center = "";
	if (panel === "sets") center = `${loopLength(sets)} / ${MAX_LOOP_BARS} bars`;
	else if (!bare && playback.started) {
		center =
			sets.loops > 0
				? `set ${playback.pos.loop + 1} / ${sets.loops}`
				: `loop ${playback.pos.loop + 1}`;
	}

	return (
		<>
			{bareView ? (
				tune.bareLcd === "list" ? <BareView {...p} /> : <BareGauge kind={tune.bareLcd} {...p} />
			) : concept === "score" && panel && tune.editLcd !== "score" ? (
				<EditGauge kind={tune.editLcd} {...p} panel={panel} />
			) : concept === "score" && !panel && tune.setsLcd !== "score" ? (
				<RunGauge kind={tune.setsLcd} {...p} />
			) : concept === "focus" ? (
				<Focus {...p} />
			) : concept === "score" ? (
				<Score {...p} />
			) : concept === "readout" ? (
				<Readout {...p} />
			) : concept === "readoutFocus" ? (
				<ReadoutFocus {...p} />
			) : concept === "focusReadout" ? (
				<FocusReadout {...p} />
			) : panel === "sets" ? (
				<SetsEdit
					settings={settings}
					selected={p.selected}
					onSelect={p.onSelect}
					onTurn={p.onTurn}
					startBpm={playback.started ? p.startBpm : settings.bpm}
				/>
			) : (
				<div
					className={css({
						position: "absolute",
						left: "14px",
						top: "11px",
						w: "358px",
						display: "flex",
						flexDir: "column",
						gap: "5px",
					})}
				>
					{/* header: bar / 中央の読み出し / time */}
					<div className={cx(text, css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", h: "14px" }))}>
						<div className={css({ display: "flex", gap: "4px", alignItems: "baseline" })}>
							<span className={small}>bar</span>
							<span className={mid}>{barNo}</span>
						</div>
						<span className={small}>{center}</span>
						<TimeReadout elapsed={elapsed} onReset={p.onReset} />
					</div>

					{showLoop && <LoopTimeline {...p} />}
					{panel && <Rows {...p} panel={panel} />}
				</div>
			)}

			{concept === "current" && <SetsResult {...p} flash={flash} />}
			{showMode && (
				<div className={css({ position: "absolute", left: "26px", pointerEvents: "none" })} style={{ top: bare ? 16 + SWEEP_TOP : 16 }}>
					<ModeLabel practice={!bare} />
				</div>
			)}
		</>
	);
};

// 経過時間。長押しで時間と小節数を0に戻す
const TimeReadout = ({
	elapsed,
	onReset,
	valueClass = mid,
}: {
	elapsed: number;
	onReset: () => void;
	valueClass?: string;
}) => {
	const timer = useRef<number | null>(null);
	const cancel = () => {
		if (timer.current !== null) window.clearTimeout(timer.current);
		timer.current = null;
	};
	return (
		<div
			className={cx(text, css({ display: "flex", gap: "4px", alignItems: "baseline", cursor: "pointer", userSelect: "none", touchAction: "none" }))}
			title="長押しでリセット"
			onPointerDown={() => {
				cancel();
				timer.current = window.setTimeout(() => {
					timer.current = null;
					onReset();
				}, 600);
			}}
			onPointerUp={cancel}
			onPointerLeave={cancel}
			onPointerCancel={cancel}
		>
			<span className={small}>time</span>
			<span
				className={valueClass}
			>
				{formatClock(elapsed)}
			</span>
		</div>
	);
};

// ---- 素の状態（SETSなし）----
// 左上に bar、右に大きく time、空いた左側に「いま何で鳴っているか」を添える
// 2026-12-18 比較案 a〜d から c を採用（一旦）

const big = css({ fontSize: "34px", letterSpacing: "2px", color: "white", lineHeight: "1" });

const BareView = ({ settings, playback, elapsed, onReset }: Props) => {
	const barNo = playback.started ? playback.pos.bar + 1 : 0;
	const lines: [string, string][] = [
		["meter", `${settings.beatsPerBar} / ${settings.beatUnit}`],
		["note", `${settings.subdivision} / beat`],
		["sound", settings.voice],
		[SETS_NAME, "off"],
	];
	return (
		<div className={css({ position: "absolute", left: "14px", top: "11px", w: "358px" })}>
			<div className={cx(text, css({ display: "flex", alignItems: "baseline", h: "14px", gap: "4px" }))}>
				<span className={small}>bar</span>
				<span className={mid}>{barNo}</span>
			</div>
			<div className={css({ display: "flex", justifyContent: "space-between", alignItems: "flex-end", pt: "18px", px: "4px" })}>
				<div className={cx(text, css({ display: "grid", gridTemplateColumns: "auto auto", columnGap: "10px", rowGap: "5px", alignItems: "baseline" }))}>
					{lines.map(([k, v]) => (
						<div key={k} className={css({ display: "contents" })}>
							<span className={small}>{k}</span>
							<span className={mid}>{v}</span>
						</div>
					))}
				</div>
				<TimeReadout elapsed={elapsed} onReset={onReset} valueClass={big} />
			</div>
		</div>
	);
};

// 1ループ分のタイムラインと、セッション全体の細いバー
const LoopTimeline = ({ settings, panel, playback, flash }: Props) => {
	const { tone } = useTune();
	const s = settings.sets;
	const len = loopLength(s);
	const progress = playback.started;
	const cur = playback.pos.barInLoop;
	const ticksPerBar = settings.beatsPerBar * settings.subdivision;

	return (
		<>
			<div className={css({ display: "flex", gap: "2px", w: "full" })}>
				{Array.from({ length: MAX_LOOP_BARS }, (_, i) => {
					if (i >= len) {
						return (
							<div
								key={i}
								className={css({ flex: "1 1 0", h: "14px", border: "0.5px dashed rgba(255,255,255,0.3)", rounded: "2px" })}
							/>
						);
					}
					const isRest = i >= s.playBars;
					// 済み = 白ベタ / 現在 = 拍に合わせて明滅 / これから = 枠だけ
					const state = !progress ? "preview" : i < cur ? "done" : i === cur ? "current" : "todo";
					const on = state === "preview" || state === "done" || (state === "current" && flash);
					if (!isRest) {
						return (
							<div
								key={i}
								className={css({ flex: "1 1 0", h: "14px", rounded: "2px", border: "0.5px solid white" })}
								style={{ background: on ? "white" : "transparent" }}
							/>
						);
					}
					return (
						<div
							key={i}
							className={css({ flex: "1 1 0", h: "14px", rounded: "4px", border: "0.5px solid rgba(255,255,255,0.9)", bg: "black" })}
							style={restFill(tone, on ? 0.75 : 0.25, 135, 2.8)}
						/>
					);
				})}
			</div>
			{(s.loops > 0 || panel === "sets") && (
				<div className={css({ display: "flex", gap: "2px", w: "full" })}>
					{Array.from({ length: Math.max(1, s.loops || 8) }, (_, i) => {
						let fill = 0;
						if (progress && s.loops > 0) {
							if (i < playback.pos.loop) fill = 1;
							else if (i === playback.pos.loop)
								fill = (cur + playback.pos.tick / ticksPerBar) / len;
						}
						return (
							<div
								key={i}
								className={css({ flex: "1 1 0", h: "3px", rounded: "1px", border: "0.5px solid rgba(255,255,255,0.45)", overflow: "hidden" })}
								style={{ opacity: s.loops === 0 ? 0.4 : 1 }}
							>
								<div className={css({ h: "full", bg: "white" })} style={{ width: `${fill * 100}%` }} />
							</div>
						);
					})}
				</div>
			)}
		</>
	);
};

// 行リスト。タップで選択（反転）し、ダイアルで値を変える
const Rows = ({
	settings,
	selected,
	onSelect,
	panel,
}: Props & { panel: LcdPanel }) => {
	const ids = PANEL_ROWS[panel].filter(
		// 回数∞のときは repeat を隠す
		(id) => !(id === "repeat" && settings.sets.loops === 0),
	);
	return (
		<div className={css({ display: "flex", flexDir: "column", gap: "2px", w: "full" })}>
			{ids.map((id) => {
				const p = PARAMS[id];
				const v = p.get(settings);
				const sel = selected === id;
				const showUnit = id !== "repeat" && !(id === "loops" && v === 0);
				return (
					<button
						key={id}
						type="button"
						onClick={() => onSelect(id)}
						className={cx(
							text,
							css({
								display: "flex",
								alignItems: "center",
								gap: "6px",
								h: "16px",
								px: "7px",
								rounded: "3px",
								w: "full",
								cursor: "pointer",
								textAlign: "left",
							}),
						)}
						style={
							sel
								? { background: "white", color: "black", border: "0.5px solid white" }
								: { background: "transparent", color: "white", border: "0.5px solid rgba(255,255,255,0.25)" }
						}
					>
						<span className={css({ flex: 1, fontSize: "7px", letterSpacing: "0.7px" })} style={{ opacity: sel ? 1 : 0.75 }}>
							{p.label}
						</span>
						<span className={css({ display: "flex", gap: "3px", alignItems: "baseline" })}>
							<span className={css({ fontSize: "10px", letterSpacing: "1px" })} style={{ opacity: sel ? 1 : 0.95 }}>
								{p.format(v)}
							</span>
							{showUnit && (
								<span className={css({ fontSize: "6px", letterSpacing: "0.6px" })} style={{ opacity: 0.6 }}>
									{p.unit}
								</span>
							)}
						</span>
					</button>
				);
			})}
		</div>
	);
};

// キーの上の小さな読み出し: 再生中は次のBPM
const SetsResult = ({ settings, panel, playback }: Props) => {
	const s = settings.sets;
	const items: { text: string; strong?: boolean }[] = [];

	// SETS 編集中は SetsEdit の右の列に出す
	if (panel === null && s.bpmStep !== 0 && playback.started) {
		const finite = s.loops > 0;
		const isLast = finite && playback.pos.loop >= s.loops - 1;
		if (!isLast) {
			// Rest中は次のBPMがもう鳴っているので強調する
			const next = playback.isRest ? settings.bpm : clampBpm(settings.bpm + s.bpmStep);
			items.push({ text: `next ${next}`, strong: playback.isRest });
		}
	}
	if (!items.length) return null;
	return (
		<div
			className={cx(
				text,
				css({ position: "absolute", left: "200px", top: "158px", display: "flex", gap: "8px", fontSize: "7px", letterSpacing: "0.7px" }),
			)}
		>
			{items.map((it) => (
				<span key={it.text} style={{ color: it.strong ? "white" : "rgba(255,255,255,0.7)" }}>
					{it.text}
				</span>
			))}
		</div>
	);
};
