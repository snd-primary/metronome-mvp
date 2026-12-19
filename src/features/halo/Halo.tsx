import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMetronome } from "../metronome/hooks/useMetronome";
import { PARAMS, nextLevel, type ParamId, type Settings } from "../metronome/model/params";
import { MAX_LOOP_BARS, formatClock, isBareSets } from "../metronome/model/sets";
import { SevenSeg } from "../../shared/ui/SevenSeg";
import { DotText } from "./DotText";
import { FACE, Face } from "./Face";
import { HoldToReset, NudgeButton, ParamPlate, Plate, SetsBars, Volume } from "./parts";
import { ACCENT, FONT, micro } from "./style";
import "./halo.css";

/**
 * halo: 文字盤ひとつで完結するメトロノーム。
 * - 1周 = 1小節。針が音の時計どおりに回るので、次の拍が来る前に見える
 * - ダイアルはひとつ。項目の板を押すと、ダイアル・± ・矢印キーがその項目を動かす（押していなければ BPM）
 * - 色は1色だけ（いま触れているもの・いま鳴っているもの）。階調は網点
 */

const FRAME_W = 402;
const FRAME_H = 874;
const PAD = 12;
const W = FRAME_W - PAD * 2;

// ← → で順に選ぶ項目
const FOCUS_ORDER: ParamId[] = ["beatsPerBar", "beatUnit", "subdivision", "voice", "playBars", "restBars", "loops", "bpmStep"];

const TEMPO_MARKS: [number, string][] = [
	[40, "grave"],
	[60, "largo"],
	[66, "larghetto"],
	[76, "adagio"],
	[108, "andante"],
	[120, "moderato"],
	[156, "allegro"],
	[176, "vivace"],
	[200, "presto"],
	[Infinity, "prestissimo"],
];
const tempoMark = (bpm: number) => TEMPO_MARKS.find(([max]) => bpm < max)![1];

/** ダイアルの目盛りに添える値。上（いまの値）から ±150° の範囲で、前後の値を並べる */
const dialScale = (id: ParamId, s: Settings) => {
	const p = PARAMS[id];
	const every = p.detentDeg === 3 ? 10 : p.detentDeg === 9 ? 5 : 1;
	const maxK = Math.floor(150 / p.detentDeg);
	const out: { key: string; deg: number; text: string }[] = [];
	for (const dir of [1, -1]) {
		let prev = p.get(s);
		for (let k = dir === 1 ? 0 : -1; Math.abs(k) <= maxK; k += dir) {
			const v = p.get(p.step(s, k));
			if (k !== 0 && v === prev) break; // 範囲の端
			prev = v;
			if (v % every === 0) out.push({ key: `${id}:${v}`, deg: -k * p.detentDeg, text: p.format(v) });
		}
	}
	return out;
};

/** 表示の旗（点いているものだけ明るい） */
const Flag = ({ text, on }: { text: string; on: boolean }) => (
	<DotText text={text} px={1.25} color={on ? ACCENT : "white"} opacity={on ? 1 : 0.16} />
);

const useFitScale = () => {
	const calc = () => Math.min(window.innerWidth / FRAME_W, window.innerHeight / FRAME_H);
	const [scale, setScale] = useState(calc);
	useEffect(() => {
		const onResize = () => setScale(calc());
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	return scale;
};

const corner = (pos: CSSProperties): CSSProperties => ({
	position: "absolute",
	display: "flex",
	flexDirection: "column",
	gap: 4,
	color: "white",
	pointerEvents: "none",
	...pos,
});

const Corner = ({ label, value, pos, right = false }: { label: string; value: string; pos: CSSProperties; right?: boolean }) => (
	<div style={{ ...corner(pos), alignItems: right ? "flex-end" : "flex-start" }}>
		<span style={{ ...micro, opacity: 0.45 }}>{label}</span>
		<DotText text={value} px={1.25} />
	</div>
);

export const Halo = () => {
	const m = useMetronome();
	const scale = useFitScale();
	const [focus, setFocus] = useState<ParamId | null>(null);

	const s = m.settings;
	const active: ParamId = focus ?? "bpm";
	const param = PARAMS[active];
	const toggleFocus = (id: ParamId) => {
		m.engine.uiTick(1);
		navigator.vibrate?.(6);
		setFocus((cur) => (cur === id ? null : id));
	};

	// 最初に触れたときに音の準備を済ませる（再生を押してから鳴るまでを短くする）
	useEffect(() => {
		const prime = () => m.engine.prime();
		window.addEventListener("pointerdown", prime, { once: true, capture: true });
		window.addEventListener("keydown", prime, { once: true, capture: true });
		return () => {
			window.removeEventListener("pointerdown", prime, { capture: true });
			window.removeEventListener("keydown", prime, { capture: true });
		};
	}, [m.engine]);

	/** 値を動かす。手応え: 刻みごとに小さな音と振動、区切りのよい値は少し強く、端は鈍い音（音は止まっているときだけ） */
	const step = (d: number) => {
		const moved = m.turn(active, d);
		if (!moved) {
			m.engine.uiTick(2);
			navigator.vibrate?.([10, 30, 10]);
			return false;
		}
		if (active === "voice") {
			// 音色は、選んだ音そのものを聞かせる（設定がエンジンに届いてから）
			window.setTimeout(() => m.engine.audition("accent"), 40);
		} else {
			const v = param.get(param.step(s, d));
			const round = active === "bpm" ? v % 10 === 0 : active === "bpmStep" ? v % 5 === 0 : true;
			m.engine.uiTick(round ? 1 : 0);
			navigator.vibrate?.(round ? 7 : 3);
		}
		return true;
	};

	/** 拍の強弱を送る。変えた結果を音で聞かせる */
	const tapBeat = (beat: number) => {
		const next = nextLevel(s.beatLevels[beat] ?? "normal");
		m.cycleBeat(beat);
		if (next === "mute") m.engine.uiTick(2);
		else m.engine.audition(next === "accent" ? "accent" : "beat");
		navigator.vibrate?.(next === "accent" ? 12 : 6);
	};

	// タップテンポ: 叩いた数をランプで見せ、止まっているときは叩くたびに鳴らす
	const [taps, setTaps] = useState(0);
	const tapClock = useRef({ last: 0, timer: 0 });
	useEffect(() => () => window.clearTimeout(tapClock.current.timer), []);
	const tap = () => {
		const now = performance.now();
		const c = tapClock.current;
		const fresh = now - c.last > 2000;
		c.last = now;
		window.clearTimeout(c.timer);
		c.timer = window.setTimeout(() => setTaps(0), 2000);
		setTaps((n) => (fresh ? 1 : Math.min(5, n + 1)));
		m.tapTempo();
		m.engine.audition("beat");
		navigator.vibrate?.(8);
	};

	const setVolume = (v: number) => {
		m.setVolume(v);
		window.setTimeout(() => m.engine.audition("beat"), 30);
		navigator.vibrate?.(4);
	};

	// キーボード: space = 再生/停止、↑↓ = 値（shift で 10 倍）、←→ = 項目、Esc = BPM に戻る、T = タップ
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			const big = e.shiftKey ? 10 : 1;
			if (e.code === "Space") {
				e.preventDefault();
				if (!e.repeat) void m.toggle();
			} else if (e.key === "ArrowUp") {
				e.preventDefault();
				step(big);
			} else if (e.key === "ArrowDown") {
				e.preventDefault();
				step(-big);
			} else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
				e.preventDefault();
				const dir = e.key === "ArrowRight" ? 1 : -1;
				const i = focus ? FOCUS_ORDER.indexOf(focus) : -1;
				const n = FOCUS_ORDER.length;
				setFocus(i < 0 ? FOCUS_ORDER[dir > 0 ? 0 : n - 1] : (FOCUS_ORDER[i + dir] ?? null));
			} else if (e.key === "Escape") {
				setFocus(null);
			} else if (e.key === "t" || e.key === "T") {
				if (!e.repeat) tap();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	});

	const { pos, isRest, started } = m.playback;
	const armed = !isBareSets(s.sets);
	const inSets = armed && started;

	const caption = focus
		? "tap to close"
		: inSets
			? isRest
				? `rest ${pos.barInLoop - s.sets.playBars + 1} / ${s.sets.restBars}`
				: `play ${pos.barInLoop + 1} / ${s.sets.playBars}`
			: tempoMark(s.bpm);
	const setsStatus = !armed
		? "off"
		: started
			? `loop ${pos.loop + 1} / ${s.sets.loops === 0 ? "∞" : s.sets.loops}${s.sets.bpmStep ? `   start ${m.startBpm}` : ""}`
			: "ready";

	const plate = (id: ParamId, w: number, h: number, label = PARAMS[id].label) => (
		<ParamPlate
			w={w}
			h={h}
			label={label}
			value={PARAMS[id].format(PARAMS[id].get(s))}
			focused={focus === id}
			onPress={() => toggleFocus(id)}
		/>
	);

	return (
		<div className="halo">
			<div style={{ width: FRAME_W * scale, height: FRAME_H * scale }}>
				<div
					style={{
						width: FRAME_W,
						height: FRAME_H,
						transform: `scale(${scale})`,
						transformOrigin: "top left",
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						padding: `${PAD}px 0`,
						gap: 8,
					}}
				>
					{/* 上: 液晶の窓。小節・状態の旗・経過時間。長押しで頭に戻す */}
					<HoldToReset onReset={m.reset} style={{ width: W, height: 46, flex: "none" }}>
						<div style={{ display: "flex", justifyContent: "space-between", height: 11, padding: "0 2px" }}>
							<span style={{ ...micro, opacity: 0.55 }}>bar</span>
							<span style={{ ...micro, opacity: 0.55 }}>{started ? "hold to reset" : "rhythm unit / halo"}</span>
							<span style={{ ...micro, opacity: 0.55 }}>time</span>
						</div>
						<div
							style={{
								height: 35,
								border: "0.75px solid white",
								outline: "0.5px solid rgba(255,255,255,0.3)",
								outlineOffset: -3.5,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								padding: "0 10px",
							}}
						>
							<SevenSeg value={String(started ? pos.bar + 1 : 0).padStart(3, " ")} scale={0.32} />
							<div style={{ display: "flex", gap: 9 }}>
								<Flag text="run" on={m.playing && !isRest} />
								<Flag text="rest" on={m.playing && isRest} />
								<Flag text="sets" on={armed} />
								<Flag text="rpt" on={armed && s.sets.repeat} />
							</div>
							<SevenSeg value={formatClock(m.elapsed)} scale={0.32} />
						</div>
					</HoldToReset>

					{/* 文字盤 */}
					<div style={{ position: "relative", width: FACE, height: FACE, flex: "none" }}>
						<Face
							engine={m.engine}
							scale={scale}
							playing={m.playing}
							started={started}
							isRest={isRest}
							tick={pos.tick}
							beatsPerBar={s.beatsPerBar}
							subdivision={s.subdivision}
							levels={s.beatLevels}
							label={focus ? param.label : "tempo"}
							value={param.seg(param.get(s))}
							unit={param.unit}
							caption={caption}
							focused={focus !== null}
							rulerDeg={param.get(s) * param.detentDeg}
							marks={dialScale(active, s)}
							detentDeg={param.detentDeg}
							onStep={step}
							onBeatTap={tapBeat}
							onCenterTap={() => {
								if (focus) m.engine.uiTick(1);
								setFocus(null);
							}}
						/>
						<Corner label="meter" value={`${s.beatsPerBar} / ${s.beatUnit}`} pos={{ left: PAD, top: 6 }} />
						<Corner label="cells" value={`${s.beatsPerBar} × ${s.subdivision}`} pos={{ right: PAD, top: 6 }} right />
						<Corner label="tick" value={`${Math.round(60000 / s.bpm / s.subdivision)} ms`} pos={{ left: PAD, bottom: 6 }} />
						<Corner label="sound" value={s.voice} pos={{ right: PAD, bottom: 6 }} right />
					</div>

					{/* 拍子・分割・音色 */}
					<div style={{ display: "flex", gap: 6, width: W }}>
						{plate("beatsPerBar", 90, 54)}
						{plate("beatUnit", 90, 54)}
						{plate("subdivision", 90, 54, "division")}
						{plate("voice", 90, 54)}
					</div>

					{/* SETS */}
					<Plate w={W} h={108} cut={[0, 12, 0, 12]} dim={false}>
						<div style={{ padding: "9px 10px", display: "flex", flexDirection: "column", gap: 5, color: "white" }}>
							<div style={{ display: "flex", justifyContent: "space-between", height: 8 }}>
								<span style={{ ...micro, opacity: 0.55 }}>sets — play / rest / loop</span>
								<DotText text={setsStatus} px={1.2} color={armed ? ACCENT : "white"} opacity={armed ? 1 : 0.45} style={{ marginRight: 8, marginTop: -1 }} />
							</div>
							<SetsBars
								w={W - 20}
								slots={MAX_LOOP_BARS}
								playBars={s.sets.playBars}
								restBars={s.sets.restBars}
								armed={armed}
								current={inSets ? pos.barInLoop : -1}
								onPlay={() => toggleFocus("playBars")}
								onRest={() => toggleFocus("restBars")}
							/>
							<div style={{ display: "flex", gap: 5 }}>
								{plate("playBars", 63, 38)}
								{plate("restBars", 63, 38)}
								{plate("loops", 63, 38)}
								{plate("bpmStep", 63, 38, "step")}
								<ParamPlate
									w={86}
									h={38}
									label="repeat"
									value={s.sets.repeat ? "on" : "off"}
									focused={false}
									on={s.sets.repeat}
									onPress={() => {
										m.turn("repeat", s.sets.repeat ? -1 : 1);
										m.engine.uiTick(1);
										navigator.vibrate?.(6);
									}}
								/>
							</div>
						</div>
					</Plate>

					{/* − / タップ / ＋ */}
					<div style={{ display: "flex", gap: 6, width: W }}>
						<NudgeButton w={62} h={54} sign={-1} onStep={step} />
						<Plate w={W - 62 * 2 - 12} h={54} cut={[0, 0, 0, 0]} onPress={tap} label="tap tempo">
							<div style={{ height: "100%", display: "grid", placeItems: "center", fontFamily: FONT, fontSize: 11, letterSpacing: "0.1em" }}>
								tap tempo
							</div>
							{/* 叩いた数（直近 5 打で平均する） */}
							<div style={{ position: "absolute", left: 0, right: 0, bottom: 7, display: "flex", justifyContent: "center", gap: 4 }}>
								{Array.from({ length: 5 }, (_, i) => (
									<span key={i} style={{ width: 5, height: 3, background: i < taps ? ACCENT : "rgba(255,255,255,0.18)" }} />
								))}
							</div>
						</Plate>
						<NudgeButton w={62} h={54} sign={1} onStep={step} />
					</div>

					{/* 再生 */}
					<Plate
						w={W}
						h={100}
						cut={[0, 24, 0, 24]}
						state={m.playing ? "on" : "idle"}
						onPress={() => void m.toggle()}
						label={m.playing ? "pause" : "play"}
					>
						<div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
							<svg width={26} height={30} viewBox="0 0 26 30" fill="currentColor" aria-hidden>
								{m.playing ? <path d="M2 2h8v26H2zM16 2h8v26h-8z" /> : <path d="M3 2L25 15L3 28Z" />}
							</svg>
							<span style={{ fontFamily: FONT, fontSize: 17, letterSpacing: "0.12em", lineHeight: 1 }}>{m.playing ? "pause" : "play"}</span>
						</div>
						{/* 斜めの縞（つまみの滑り止め） */}
						<span
							style={{
								position: "absolute",
								left: 12,
								bottom: 30,
								top: 26,
								width: 12,
								backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 1.5px, transparent 1.5px 5px)",
								opacity: 0.8,
							}}
						/>
						<span
							style={{
								position: "absolute",
								right: 12,
								top: 30,
								bottom: 26,
								width: 12,
								backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 1.5px, transparent 1.5px 5px)",
								opacity: 0.8,
							}}
						/>
						<span style={{ ...micro, position: "absolute", right: 12, bottom: 9, opacity: 0.5 }}>space</span>
						<span style={{ ...micro, position: "absolute", left: 12, top: 9, opacity: 0.5 }}>
							{m.playing ? (isRest ? "rest" : "running") : started ? "paused" : "stopped"}
						</span>
					</Plate>

					<Volume w={W} h={28} value={m.volume} steps={m.volumeSteps} onChange={setVolume} />
				</div>
			</div>
		</div>
	);
};
