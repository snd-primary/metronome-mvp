import { useRef, type CSSProperties, type ReactNode } from "react";
import { css, cx } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { LCD, LCD_BG } from "../assets/shapes";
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
import { glowStyle, lcdGaugeTop, restFill, useTune } from "../../../shared/tune/tune";
import { SetsEdit } from "./SetsEdit";
import { Focus } from "./lcd/Focus";
import { Score } from "./lcd/Score";
import { Readout } from "./lcd/Readout";
import { FocusReadout, ReadoutFocus } from "./lcd/Hybrid";
import { BareGauge } from "./lcd/Bare";
import { ModeLabel } from "./lcd/ModeLabel";
import { EditGauge } from "./lcd/Edit";
import { RunGauge } from "./lcd/Run";

type Props = {
	/** 上側に置く拍のインジケーター */
	indicator: ReactNode;
	playing: boolean;
	settings: Settings;
	panel: LcdPanel | null;
	selected: ParamId | null;
	playback: Playback;
	elapsed: number;
	startBpm: number;
	/** 現在のセルを拍に合わせて明滅させる */
	flash: boolean;
	/** いまは開けないキー */
	isLocked: (panel: LcdPanel) => boolean;
	onKey: (panel: LcdPanel) => void;
	onSelect: (id: ParamId) => void;
	onTurn: (id: ParamId, delta: number) => void;
	onReset: () => void;
};

const text = css({ fontFamily: "michroma", whiteSpace: "nowrap", lineHeight: "normal" });
const small = css({ fontSize: "7px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.55)" });
const mid = css({ fontSize: "10px", letterSpacing: "1px", color: "rgba(255,255,255,0.8)" });

// 1枚の LCD。上に拍のインジケーター、下に計器（lcdGaugeTop から）。note / meter / prac キーは LCD の外（下）に置く
export const Lcd = (props: Props) => {
	const { settings, panel, playback, elapsed, flash } = props;
	const tune = useTune();
	const concept = tune.lcdConcept;
	// 編集中の地: current は SETS のときだけ、ほかの案はどのキーでも
	const editBg = concept === "current" ? panel === "sets" : panel !== null;
	const sets = settings.sets;
	const bare = isBareSets(sets);
	const showLoop = panel === "sets" || (!bare && panel === null);
	// 素の状態（SETSなし）は専用の表示。比較用のほかの案では、その案自身の表示を見せる
	const bareView = panel === null && bare && (concept === "score" || concept === "current");
	const barNo = playback.started ? playback.pos.bar + 1 : 0;
	const practice: Practice = bare ? "off" : props.playing ? "on" : "ready";
	// practice で鳴っている間は LCD の地を変える。設定中は、選択色が読めるように設定の地のまま
	const pracLcd = practice === "on" && panel === null ? tune.pracLcd : "off";
	// 左上が空いている表示だけ。score は見出しの行に自分で出す
	const showMode = tune.modeLabel && panel === null && concept === "score" && (bare ? tune.bareLcd === "sweep" : tune.setsLcd === "arc");

	const ground = editBg ? tune.lcdEditBg : pracLcd === "tint" ? tune.pracTint : "black";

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
		<div
			className={css({ position: "absolute", left: 0 })}
			style={{ top: LCD.top, width: LCD.w, height: LCD.h, "--lcd-bg": ground, ...glowStyle(tune, "display") } as CSSProperties}
		>
			<div className={css({ position: "absolute", inset: 0 })} style={pracLcd === "invert" ? { filter: "invert(1) hue-rotate(180deg)" } : undefined}>
			<svg className={css({ position: "absolute", inset: 0 })} width={LCD.w} height={LCD.h} viewBox={`0 0 ${LCD.w} ${LCD.h}`}>
				<path d={LCD_BG} fill={ground} />
				<InsetPath d={LCD_BG} />
			</svg>

			{props.indicator}

			<div className={css({ position: "absolute", left: 0, right: 0, bottom: 0 })} style={{ top: lcdGaugeTop(tune) }}>
			{bareView ? (
				tune.bareLcd === "list" ? <BareView {...props} /> : <BareGauge kind={tune.bareLcd} {...props} />
			) : concept === "score" && panel && tune.editLcd !== "score" ? (
				<EditGauge kind={tune.editLcd} {...props} panel={panel} />
			) : concept === "score" && !panel && tune.setsLcd !== "score" ? (
				<RunGauge kind={tune.setsLcd} {...props} />
			) : concept === "focus" ? (
				<Focus {...props} />
			) : concept === "score" ? (
				<Score {...props} />
			) : concept === "readout" ? (
				<Readout {...props} />
			) : concept === "readoutFocus" ? (
				<ReadoutFocus {...props} />
			) : concept === "focusReadout" ? (
				<FocusReadout {...props} />
			) : panel === "sets" ? (
				<SetsEdit
					settings={settings}
					selected={props.selected}
					onSelect={props.onSelect}
					onTurn={props.onTurn}
					startBpm={playback.started ? props.startBpm : settings.bpm}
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
						<TimeReadout elapsed={elapsed} onReset={props.onReset} />
					</div>

					{showLoop && <LoopTimeline {...props} />}
					{panel && <Rows {...props} panel={panel} />}
				</div>
			)}

			{concept === "current" && <SetsResult {...props} flash={flash} />}
			{showMode && (
				<div className={css({ position: "absolute", left: "26px", top: "16px", pointerEvents: "none" })}>
					<ModeLabel practice={!bare} />
				</div>
			)}
			</div>
			</div>
		</div>
		<ConfigKeys panel={panel} isLocked={props.isLocked} onKey={props.onKey} practice={practice} />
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
				const showUnit = id !== "repeat" && id !== "practice" && !(id === "loops" && v === 0);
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

// config-btns: root 座標 (196,396) 183×42, gap 4。LCD のすぐ下。矢印キーとの間は、7セグの単位（beats など）がはみ出すぶん空ける。meter だけ固定幅
const KEYS: { id: LcdPanel; w?: number }[] = [{ id: "note" }, { id: "meter", w: 66 }, { id: "sets" }];

/** practice の状態。off = 設定なし / ready = 設定済みで停止中 / on = 鳴っている */
type Practice = "off" | "ready" | "on";

/** prac キーの表示灯。ready は輪、on は赤く光る */
const PracticeLamp = ({ state }: { state: Practice }) => {
	const { segOffColor, pracLampColor } = useTune();
	return (
		<svg
			className={css({ position: "absolute", left: "50%", top: "6px", transform: "translateX(-50%)", overflow: "visible" })}
			style={state === "on" ? { filter: `drop-shadow(0 0 2px ${pracLampColor}) drop-shadow(0 0 5px ${pracLampColor})` } : undefined}
			width={14}
			height={5}
			role="img"
			aria-label={`practice ${state}`}
		>
			<rect
				x={0.5}
				y={0.5}
				width={13}
				height={4}
				rx={1}
				fill={state === "on" ? pracLampColor : state === "off" ? segOffColor : "none"}
				stroke={state === "ready" ? "currentColor" : "none"}
				strokeWidth={0.75}
			/>
		</svg>
	);
};

const LOCKED = "rgba(255,255,255,0.35)";

const ConfigKeys = ({
	panel,
	isLocked,
	onKey,
	practice,
}: {
	panel: LcdPanel | null;
	isLocked: (p: LcdPanel) => boolean;
	onKey: (p: LcdPanel) => void;
	practice: Practice;
}) => (
	<div className={css({ position: "absolute", left: "196px", top: "396px", w: "183px", h: "42px", display: "flex", gap: "4px" })}>
		{KEYS.map((k) => {
			const on = panel === k.id;
			// 開けないキーは暗くする（表示灯はそのまま）
			const locked = isLocked(k.id);
			return (
				<button
					key={k.id}
					type="button"
					disabled={locked}
					onClick={() => onKey(k.id)}
					className={cx(
						text,
						css({
							position: "relative",
							h: "full",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							border: "0.517px solid white",
							rounded: "6.207px",
							fontSize: "11px",
							letterSpacing: "1.1px",
							cursor: "pointer",
						}),
					)}
					style={{
						flex: k.w ? `0 0 ${k.w}px` : "1 0 0",
						background: on ? "white" : "black",
						color: on ? "black" : locked ? LOCKED : "white",
						borderColor: locked ? LOCKED : undefined,
						cursor: locked ? "default" : undefined,
					}}
				>
					{k.id === "sets" ? SETS_NAME : k.id}
					{k.id === "sets" && !(on && practice === "off") && <PracticeLamp state={practice} />}
				</button>
			);
		})}
	</div>
);
