import { css, cx } from "../../../../../styled-system/css";
import { PARAMS, type ParamId } from "../../../metronome/model/params";
import { bpmForLoop } from "../../../metronome/model/sets";
import { restFill, useTune } from "../../../../shared/tune/tune";
import { useLcd } from "../../layout";
import { derive, signed } from "./derive";
import { ResetButton } from "./ResetButton";
import { TimeReadout } from "./TimeReadout";
import { ModeLabel } from "./ModeLabel";
import { Token } from "./Token";
import { area, mid, plain, text, tiny } from "./styles";
import type { LcdContentProps } from "./types";

/**
 * 案B Score: 練習全体の帯が主役。
 * 1ループを1ブロック（play と rest の比）で並べ、高さはそのループの BPM。
 * ∞ のときは先がフェードして消える。再生中は帯の上をプレイヘッドが進む。
 * 編集は帯の上で: play / rest をタップ、BPM の数字をタップで bpm step、回数をタップで loops
 */

const W = 358;
/** 帯の高さの上限 */
const STRIP_H = 84;
const GAP = 2;
/** ∞ のときに描くループの数 */
const INFINITE_SHOWN = 6;

export const Score = (props: LcdContentProps) => {
	const tune = useTune();
	const d = derive(props);
	const { s } = d;
	const { panel, selected, onSelect, settings, playback, elapsed, onReset } = props;
	const lcd = useLcd();
	const areaH = lcd.h - lcd.gaugeTop - 23;
	// ふだんは、ループごとの BPM を帯の中に書いて、その行のぶんも帯に使う
	const stripH = Math.min(STRIP_H, areaH - (panel ? 62 : 42));
	const editing = panel === "sets";
	const sel = (id: ParamId) => editing && selected === id;
	const pick = (id: ParamId) => editing && onSelect(id);

	// 帯の寸法
	const finite = s.loops > 0;
	const n = finite ? s.loops : INFINITE_SHOWN;
	const lastRest = finite && !s.repeat ? 0 : s.restBars;
	const totalBars = n * d.len - (s.restBars - lastRest);
	const unit = (W - GAP * (n - 1)) / totalBars;
	const bpms = Array.from({ length: n }, (_, i) => bpmForLoop(d.start, s, i));
	const lo = Math.min(...bpms);
	const hi = Math.max(...bpms);
	const heightOf = (bpm: number) => (hi === lo ? Math.min(56, stripH) : 30 + ((bpm - lo) / (hi - lo)) * (stripH - 34));
	const loopX = (i: number) => i * (d.len * unit + GAP);

	// プレイヘッド（ループ内の位置まで）
	const ticksPerBar = settings.beatsPerBar * settings.subdivision;
	const shownLoop = finite ? playback.pos.loop : playback.pos.loop % n;
	const head = d.running
		? loopX(shownLoop) + (playback.pos.barInLoop + playback.pos.tick / ticksPerBar) * unit
		: null;
	const labelEvery = d.len * unit >= 24 ? 1 : Math.ceil(24 / (d.len * unit));

	return (
		<div className={cx(area, text, css({ display: "flex", flexDir: "column", gap: "4px" }))} style={{ height: areaH }}>
			{/* header: 回数・repeat / 時間・合計 */}
			<div className={css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", h: "14px" })}>
				<div className={css({ display: "flex", gap: "10px", alignItems: "baseline" })}>
					{tune.modeLabel && !panel && <ModeLabel practice={!d.bare} />}
					<Token selected={sel("loops")} onClick={() => pick("loops")} className={mid}>
						× {finite ? s.loops : "∞"} loops
					</Token>
					{/* モード名を出すと幅が足りないので、ふだんの off は書かない */}
					{finite && (editing || s.repeat || !tune.modeLabel) && (
						<Token selected={sel("repeat")} dim={!s.repeat} onClick={() => pick("repeat")} className={tiny}>
							repeat {s.repeat ? "on" : "off"}
						</Token>
					)}
					{/* ふだんは LCD の下の帯（Specs）に出ている */}
					{panel && (
						<span className={tiny}>
							{settings.beatsPerBar} / {settings.beatUnit}
						</span>
					)}
				</div>
				<TimeReadout elapsed={elapsed} onReset={onReset}>
					{(clock) => (
						<span className={css({ display: "flex", gap: "4px", alignItems: "baseline" })}>
							<span className={mid}>{clock}</span>
							<span className={tiny}>/ {d.totalText}</span>
						</span>
					)}
				</TimeReadout>
			</div>

			{/* 帯 */}
			<div
				className={css({ position: "relative", w: "full", flexShrink: 0 })}
				style={{ height: stripH, opacity: panel && !editing ? 0.35 : 1 }}
			>
				{bpms.map((bpm, i) => {
					const h = heightOf(bpm);
					const fade = finite ? 1 : Math.max(0.12, 1 - i / INFINITE_SHOWN);
					const rest = i === n - 1 ? lastRest : s.restBars;
					return (
						<div
							key={i}
							className={css({ position: "absolute", bottom: 0, display: "flex" })}
							style={{ left: loopX(i), height: h, opacity: fade }}
						>
							<button
								type="button"
								onClick={() => pick("playBars")}
								className={cx(plain, css({ h: "full", rounded: "2px" }))}
								style={{
									width: s.playBars * unit,
									border: `${sel("playBars") ? 1 : 0.5}px solid ${sel("playBars") ? tune.selectColor : "white"}`,
									background: "rgba(255,255,255,0.12)",
									cursor: editing ? "pointer" : "default",
								}}
							/>
							{rest > 0 && (
								<button
									type="button"
									onClick={() => pick("restBars")}
									className={cx(plain, css({ h: "full", rounded: "2px", bg: "black" }))}
									style={{
										width: rest * unit,
										...restFill(tune.tone),
										border: `${sel("restBars") ? 1 : 0.5}px solid ${sel("restBars") ? tune.selectColor : "rgba(255,255,255,0.6)"}`,
										cursor: editing ? "pointer" : "default",
									}}
								/>
							)}
						</div>
					);
				})}
				{!finite && (
					<span className={cx(tiny, css({ position: "absolute", right: 0, top: 0 }))}>∞ →</span>
				)}
				{head !== null && (
					<>
						<div
							className={css({ position: "absolute", left: 0, top: 0, bottom: 0, bg: "rgba(255,255,255,0.18)", pointerEvents: "none" })}
							style={{ width: head }}
						/>
						<div
							className={css({ position: "absolute", top: "-3px", bottom: 0, w: "1.5px", pointerEvents: "none" })}
							style={{ left: head, background: tune.selectColor }}
						/>
					</>
				)}
			</div>

			{/* ループごとの BPM。タップで bpm step。BPM が変わらないときは、左下の7セグと同じなので出さない */}
			{(panel || s.bpmStep !== 0) && <button
				type="button"
				onClick={() => pick("bpmStep")}
				className={cx(plain, css({ position: "relative", h: "12px", w: "full", flexShrink: 0 }))}
				style={panel ? { cursor: editing ? "pointer" : "default" } : { marginTop: -17, left: 3, cursor: "default", pointerEvents: "none" }}
			>
				{bpms.map((bpm, i) =>
					i % labelEvery === 0 || i === n - 1 ? (
						<span
							key={i}
							className={cx(tiny, css({ position: "absolute", top: 0 }))}
							style={{
								left: loopX(i),
								color: sel("bpmStep") ? tune.selectColor : undefined,
								opacity: finite ? 1 : Math.max(0.2, 1 - i / INFINITE_SHOWN),
							}}
						>
							{bpm}
						</span>
					) : null,
				)}
			</button>}

			{/* 下の行: 編集中は項目と値、ふだんは位置 */}
			<div className={css({ display: "flex", gap: "12px", alignItems: "baseline", h: "16px", mt: "auto" })}>
				{panel ? (
					d.rows.map((id) => (
						<Token key={id} selected={selected === id} onClick={() => onSelect(id)} className={mid}>
							<span className={tiny}>{PARAMS[id].label} </span>
							{id === "bpmStep" ? signed(s.bpmStep) : PARAMS[id].format(PARAMS[id].get(settings))}
						</Token>
					))
				) : (
					<span className={tiny}>
						{d.running
							? `${finite ? `set ${d.loopNo} / ${s.loops}` : `loop ${d.loopNo}`} · bar ${d.barInLoop} / ${d.len}${playback.isRest ? " · rest" : ""}`
							: `${s.playBars}${s.restBars ? ` + ${s.restBars} rest` : ""} bars · ${d.start}${s.bpmStep ? ` → ${d.end ?? "∞"}` : ""} bpm`}
					</span>
				)}
				{!panel && <ResetButton p={props} className={css({ ml: "auto" })} />}
			</div>
		</div>
	);
};
