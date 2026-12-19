import { useEffect, useState, type CSSProperties } from "react";
import { useMetronome } from "../metronome/hooks/useMetronome";
import { PARAMS, type ParamId } from "../metronome/model/params";
import { MAX_LOOP_BARS, formatClock, isBareSets } from "../metronome/model/sets";
import { SevenSeg } from "../../shared/ui/SevenSeg";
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
		<span style={{ ...micro, fontSize: 8 }}>{value}</span>
	</div>
);

export const Halo = () => {
	const m = useMetronome();
	const scale = useFitScale();
	const [focus, setFocus] = useState<ParamId | null>(null);

	const s = m.settings;
	const active: ParamId = focus ?? "bpm";
	const param = PARAMS[active];
	const toggleFocus = (id: ParamId) => setFocus((cur) => (cur === id ? null : id));
	const step = (d: number) => m.turn(active, d);

	// キーボード: space = 再生/停止、↑↓ = 値（shift で 10 倍）、←→ = 項目、Esc = BPM に戻る、T = タップ
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			const big = e.shiftKey ? 10 : 1;
			if (e.code === "Space") {
				e.preventDefault();
				void m.toggle();
			} else if (e.key === "ArrowUp") {
				e.preventDefault();
				m.turn(active, big);
			} else if (e.key === "ArrowDown") {
				e.preventDefault();
				m.turn(active, -big);
			} else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
				e.preventDefault();
				const dir = e.key === "ArrowRight" ? 1 : -1;
				const i = focus ? FOCUS_ORDER.indexOf(focus) : -1;
				const n = FOCUS_ORDER.length;
				setFocus(i < 0 ? FOCUS_ORDER[dir > 0 ? 0 : n - 1] : (FOCUS_ORDER[i + dir] ?? null));
			} else if (e.key === "Escape") {
				setFocus(null);
			} else if (e.key === "t" || e.key === "T") {
				m.tapTempo();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	});

	const { pos, isRest, started } = m.playback;
	const armed = !isBareSets(s.sets);
	const inSets = armed && started;

	const caption = focus
		? "tap center to close"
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
					{/* 上: 小節・SETS の状態・経過時間。長押しで頭に戻す */}
					<HoldToReset onReset={m.reset} style={{ width: W, height: 30, flex: "none" }}>
						<div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: 30, paddingBottom: 6 }}>
							<div style={{ display: "flex", alignItems: "flex-end", gap: 6 }}>
								<span style={{ ...micro, opacity: 0.55 }}>bar</span>
								<SevenSeg value={String(started ? pos.bar + 1 : 0).padStart(3, "0")} scale={0.3} />
							</div>
							<span style={{ ...micro, opacity: started ? 0.55 : 0.3 }}>{started ? "hold to reset" : "metronome"}</span>
							<div style={{ display: "flex", alignItems: "flex-end", gap: 6 }}>
								<span style={{ ...micro, opacity: 0.55 }}>time</span>
								<SevenSeg value={formatClock(m.elapsed)} scale={0.3} />
							</div>
						</div>
						<span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 0.5, background: "rgba(255,255,255,0.35)" }} />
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
							detentDeg={param.detentDeg}
							onStep={step}
							onBeatTap={m.cycleBeat}
							onCenterTap={() => setFocus(null)}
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
					<Plate w={W} h={96} cut={[0, 12, 0, 12]} dim={false}>
						<div style={{ padding: "9px 10px", display: "flex", flexDirection: "column", gap: 8, color: "white" }}>
							<div style={{ display: "flex", justifyContent: "space-between", height: 8 }}>
								<span style={{ ...micro, opacity: 0.55 }}>sets — play / rest / loop</span>
								<span style={{ ...micro, color: armed ? ACCENT : "white", opacity: armed ? 1 : 0.45, marginRight: 8 }}>{setsStatus}</span>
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
								{plate("playBars", 63, 32)}
								{plate("restBars", 63, 32)}
								{plate("loops", 63, 32)}
								{plate("bpmStep", 63, 32, "step")}
								<ParamPlate
									w={86}
									h={32}
									label="repeat"
									value={s.sets.repeat ? "on" : "off"}
									focused={false}
									on={s.sets.repeat}
									onPress={() => m.turn("repeat", s.sets.repeat ? -1 : 1)}
								/>
							</div>
						</div>
					</Plate>

					{/* − / タップ / ＋ */}
					<div style={{ display: "flex", gap: 6, width: W }}>
						<NudgeButton w={62} h={54} sign={-1} onStep={step} />
						<Plate w={W - 62 * 2 - 12} h={54} cut={[0, 0, 0, 0]} onPress={m.tapTempo} label="tap tempo">
							<div style={{ height: "100%", display: "grid", placeItems: "center", fontFamily: FONT, fontSize: 11, letterSpacing: "0.1em" }}>
								tap tempo
							</div>
						</Plate>
						<NudgeButton w={62} h={54} sign={1} onStep={step} />
					</div>

					{/* 再生 */}
					<Plate
						w={W}
						h={128}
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
						<span style={{ ...micro, position: "absolute", right: 12, bottom: 9, opacity: 0.5 }}>space</span>
						<span style={{ ...micro, position: "absolute", left: 12, top: 9, opacity: 0.5 }}>
							{m.playing ? (isRest ? "rest" : "running") : started ? "paused" : "stopped"}
						</span>
					</Plate>

					<Volume w={W} h={28} value={m.volume} steps={m.volumeSteps} onChange={m.setVolume} />
				</div>
			</div>
		</div>
	);
};
