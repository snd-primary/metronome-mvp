import { useRef } from "react";
import { css, cx } from "../../../../styled-system/css";
import { InsetPath } from "../../../shared/ui/InsetPath";
import { useTune, type BareLcd } from "../../../shared/tune/tune";
import { LCD_BG } from "../assets/shapes";
import {
	PANEL_ROWS,
	PARAMS,
	type LcdPanel,
	type ParamId,
	type Settings,
} from "../../metronome/model/params";
import {
	MAX_LOOP_BARS,
	bpmForLoop,
	clampBpm,
	formatClock,
	isBareSets,
	loopLength,
	totalSeconds,
} from "../../metronome/model/sets";
import type { Playback } from "../../metronome/hooks/useMetronome";

type Props = {
	settings: Settings;
	panel: LcdPanel | null;
	selected: ParamId | null;
	playback: Playback;
	elapsed: number;
	startBpm: number;
	/** 現在のセルを拍に合わせて明滅させる */
	flash: boolean;
	onKey: (panel: LcdPanel) => void;
	onSelect: (id: ParamId) => void;
	onReset: () => void;
};

const text = css({ fontFamily: "michroma", whiteSpace: "nowrap", lineHeight: "normal" });
const small = css({ fontSize: "7px", letterSpacing: "0.7px", color: "rgba(255,255,255,0.55)" });
const mid = css({ fontSize: "10px", letterSpacing: "1px", color: "rgba(255,255,255,0.8)" });

// control-lcd: (0,225.5) 386×213.5
export const Lcd = (props: Props) => {
	const { settings, panel, playback, elapsed, flash } = props;
	const sets = settings.sets;
	const bare = isBareSets(sets);
	const showLoop = panel === "sets" || (!bare && panel === null);
	const bareLcd = useTune().bareLcd;
	const bigTime = panel === null && bare;
	// 素の状態の比較案（now = 現状のまま下で描く）
	const variant: BareLcd | null = bigTime && bareLcd !== "now" ? bareLcd : null;
	const barNo = playback.started ? playback.pos.bar + 1 : 0;

	let center = "";
	if (panel === "sets") center = `${loopLength(sets)} / ${MAX_LOOP_BARS} bars`;
	else if (!bare && playback.started) {
		center =
			sets.loops > 0
				? `set ${playback.pos.loop + 1} / ${sets.loops}`
				: `loop ${playback.pos.loop + 1}`;
	}

	return (
		<div
			className={css({ position: "absolute", left: 0, top: "225.5px", w: "386px", h: "213.5px" })}
		>
			<svg className={css({ position: "absolute", inset: 0 })} width={386} height={214} viewBox="0 0 386 214">
				<path d={LCD_BG} fill="black" />
				<InsetPath d={LCD_BG} />
			</svg>

			{variant && <BareView {...props} variant={variant} />}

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
				style={variant ? { display: "none" } : undefined}
			>
				{/* header: bar / 中央の読み出し / time */}
				<div className={cx(text, css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", h: "14px" }))}>
					<div className={css({ display: "flex", gap: "4px", alignItems: "baseline" })}>
						<span className={small}>bar</span>
						<span className={mid}>{barNo}</span>
					</div>
					<span className={small}>{center}</span>
					{bigTime ? (
						<span />
					) : (
						<TimeReadout elapsed={elapsed} onReset={props.onReset} />
					)}
				</div>

				{bigTime && (
					<div className={css({ display: "flex", justifyContent: "flex-end", pt: "18px", pr: "4px" })}>
						<TimeReadout elapsed={elapsed} onReset={props.onReset} big />
					</div>
				)}

				{showLoop && <LoopTimeline {...props} />}
				{panel && <Rows {...props} panel={panel} />}
			</div>

			<SetsResult {...props} flash={flash} />
			<ConfigKeys panel={panel} onKey={props.onKey} />
		</div>
	);
};

// 経過時間。長押しで時間と小節数を0に戻す
const TimeReadout = ({
	elapsed,
	onReset,
	big = false,
	valueClass,
	label = true,
}: {
	elapsed: number;
	onReset: () => void;
	big?: boolean;
	valueClass?: string;
	label?: boolean;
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
			{label && <span className={small}>time</span>}
			<span
				className={valueClass ?? (big ? css({ fontSize: "34px", letterSpacing: "2px", color: "white" }) : mid)}
			>
				{formatClock(elapsed)}
			</span>
		</div>
	);
};

// ---- 素の状態（SETSなし）の比較案 ----
// 共通: 左上 x14 / 上 y11 / 幅358。本文に使えるのはLCDの左下の切り欠き（y≒150）まで

const huge = css({ fontSize: "40px", letterSpacing: "2px", color: "white", lineHeight: "1" });
const big = css({ fontSize: "34px", letterSpacing: "2px", color: "white", lineHeight: "1" });

/** 4小節ひとまとまりで見せる（素の状態の既定 play=4） */
const PHRASE = 4;

const BarReadout = ({ value }: { value: number }) => (
	<div className={css({ display: "flex", gap: "4px", alignItems: "baseline" })}>
		<span className={small}>bar</span>
		<span className={mid}>{value}</span>
	</div>
);

const BareView = ({
	settings,
	playback,
	elapsed,
	flash,
	onReset,
	variant,
}: Props & { variant: Exclude<BareLcd, "now"> }) => {
	const started = playback.started;
	const barNo = started ? playback.pos.bar + 1 : 0;
	const frame = css({ position: "absolute", left: "14px", top: "11px", w: "358px", h: "136px" });
	const header = cx(
		text,
		css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", h: "14px" }),
	);

	// a 配置: 主役（時間）は変えず、LCDの真ん中に置いて小節をその下に添える
	if (variant === "a") {
		return (
			<div className={cx(frame, text, css({ display: "flex", flexDir: "column", alignItems: "center", justifyContent: "center", gap: "10px" }))}>
				<TimeReadout elapsed={elapsed} onReset={onReset} valueClass={huge} label={false} />
				<div className={css({ display: "flex", gap: "14px", alignItems: "baseline" })}>
					<span className={small}>time</span>
					<span className={css({ w: "0.5px", h: "8px", bg: "rgba(255,255,255,0.3)" })} />
					<BarReadout value={barNo} />
				</div>
			</div>
		);
	}

	// b 主役: 小節数を大きく、時間はSETS中と同じ右上の小さい表示に
	if (variant === "b") {
		return (
			<div className={cx(frame, css({ display: "flex", flexDir: "column" }))}>
				<div className={header}>
					<span />
					<TimeReadout elapsed={elapsed} onReset={onReset} />
				</div>
				<div className={cx(text, css({ display: "flex", alignItems: "baseline", gap: "8px", pt: "22px", pl: "4px" }))}>
					<span className={small}>bar</span>
					<span className={css({ fontSize: "52px", letterSpacing: "2px", color: "white", lineHeight: "1" })}>
						{barNo}
					</span>
				</div>
			</div>
		);
	}

	// c 情報: 現状の配置のまま、空いている左側に「いま何で鳴っているか」を出す
	if (variant === "c") {
		const lines: [string, string][] = [
			["meter", `${settings.beatsPerBar} / 4`],
			["note", `${settings.subdivision} / beat`],
			["sets", "off"],
		];
		return (
			<div className={frame}>
				<div className={header}>
					<BarReadout value={barNo} />
					<span />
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
	}

	// d 骨格: SETS中と同じ並び（ヘッダー＋セル列）。セルは4小節ひとまとまりで回る
	const cur = started ? playback.pos.bar % PHRASE : -1;
	return (
		<div className={cx(frame, css({ display: "flex", flexDir: "column", gap: "5px" }))}>
			<div className={cx(header)}>
				<BarReadout value={barNo} />
				<span className={small}>free</span>
				<TimeReadout elapsed={elapsed} onReset={onReset} />
			</div>
			<div className={css({ display: "flex", gap: "2px", w: "full" })}>
				{Array.from({ length: PHRASE }, (_, i) => {
					const on = i < cur || (i === cur && flash);
					return (
						<div
							key={i}
							className={css({ flex: "1 1 0", h: "14px", rounded: "2px", border: "0.5px solid white" })}
							style={{ background: on ? "white" : "transparent" }}
						/>
					);
				})}
			</div>
		</div>
	);
};

const hatch = (alpha: number) =>
	`repeating-linear-gradient(135deg, rgba(255,255,255,${alpha}) 0 0.8px, transparent 0.8px 2.8px)`;

// 1ループ分のタイムラインと、セッション全体の細いバー
const LoopTimeline = ({ settings, panel, playback, flash }: Props) => {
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
							style={{ backgroundImage: hatch(on ? 0.75 : 0.25) }}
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

// キーの上の小さな読み出し: 編集中は合計時間とBPM範囲、再生中は次のBPM
const SetsResult = ({ settings, panel, playback, startBpm }: Props) => {
	const s = settings.sets;
	const start = playback.started ? startBpm : settings.bpm;
	const items: { text: string; strong?: boolean }[] = [];

	if (panel === "sets") {
		const total = totalSeconds(start, s, settings.beatsPerBar);
		if (total !== null) items.push({ text: `total ${formatClock(total)}` });
		if (s.bpmStep !== 0) {
			const last = s.loops > 0 ? bpmForLoop(start, s, s.loops - 1) : null;
			items.push({ text: last === null ? `bpm ${start} → ∞` : `bpm ${start} → ${last}` });
		}
	} else if (panel === null && s.bpmStep !== 0 && playback.started) {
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

const KEYS: { id: LcdPanel; left: number; w: number; radius: string }[] = [
	{ id: "note", left: 0, w: 50, radius: "6px 6px 6px 15px" },
	{ id: "meter", left: 56, w: 60, radius: "6px" },
	{ id: "sets", left: 122, w: 50, radius: "6px 6px 14px 6px" },
];

const ConfigKeys = ({
	panel,
	onKey,
}: {
	panel: LcdPanel | null;
	onKey: (p: LcdPanel) => void;
}) => (
	<div className={css({ position: "absolute", left: "200px", top: "173.5px", w: "172px", h: "29px" })}>
		{KEYS.map((k) => {
			const on = panel === k.id;
			return (
				<button
					key={k.id}
					type="button"
					onClick={() => onKey(k.id)}
					className={cx(
						text,
						css({
							position: "absolute",
							top: 0,
							h: "29px",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							border: "0.5px solid white",
							fontSize: "10px",
							letterSpacing: "1px",
							cursor: "pointer",
						}),
					)}
					style={{
						left: k.left,
						width: k.w,
						borderRadius: k.radius,
						background: on ? "white" : "black",
						color: on ? "black" : "white",
					}}
				>
					{k.id}
				</button>
			);
		})}
	</div>
);
