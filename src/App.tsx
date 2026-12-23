import { useEffect, useState } from "react";
import { css } from "../styled-system/css";
import { useMetronome } from "./features/metronome/hooks/useMetronome";
import { GLOW_FILTER_ID, glowStyle, useTune } from "./shared/tune/tune";
import { PARAMS, firstParam, type LcdPanel, type ParamId } from "./features/metronome/model/params";
import { isBareSets } from "./features/metronome/model/sets";
import { ArrowKeys } from "./features/device/components/ArrowKeys";
import { moveSelection, navRows, navWithoutPanel, type Dir } from "./features/device/nav";
import { MicroLabels } from "./features/device/components/MicroLabels";
import { Dial } from "./features/device/components/Dial";
import { Indicator } from "./features/device/components/Indicator";
import { Lcd } from "./features/device/components/Lcd";
import { BpmView } from "./features/device/components/BpmView";
import {
	PlayButton,
	TapTempoButton,
	VolumeSlider,
} from "./features/device/components/PhysicalButtons";

// Figmaのフレーム（402×874）をそのまま画面に収まるよう拡大縮小する
const FRAME_W = 402;
const FRAME_H = 874;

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

const App = () => {
	const m = useMetronome();
	const scale = useFitScale();
	const tune = useTune();
	const [panel, setPanel] = useState<LcdPanel | null>(null);
	const [selected, setSelected] = useState<ParamId | null>(null);

	// 何も選んでいないときはダイアル = BPM
	const active: ParamId = selected ?? "bpm";
	const param = PARAMS[active];
	// 値を選んでいるあいだは 7セグ・単位・ダイアルの指針を選択色にする
	const accent = selected ? tune.selectColor : tune.brushAccent ? tune.accentColor : "white";

	// 再生中は practice の設定を開けない。practice で鳴っている間は拍と音符の設定も開けない（一時停止すると開ける）
	const practicing = m.playing && !isBareSets(m.settings.sets);
	const isLocked = (p: LcdPanel) => (p === "sets" ? m.playing : practicing);
	const closePanel = () => {
		setPanel(null);
		setSelected(null);
	};
	const togglePlay = () => {
		// 再生を始めたら、開けなくなる設定画面は閉じて進み具合を見せる
		if (!m.playing && panel && (panel === "sets" || !isBareSets(m.settings.sets))) closePanel();
		void m.toggle();
	};

	const onKey = (p: LcdPanel) => {
		if (isLocked(p)) return;
		const opening = panel !== p;
		// current 以外の案では、キーを開いたらすぐ最初の項目をダイアルで変えられるようにする
		setSelected(opening && tune.lcdConcept !== "current" ? firstParam(p, m.settings) : null);
		setPanel(opening ? p : null);
	};
	// 拍と音符の設定には閉じるキーがないので、back で閉じる（もう一度長押ししても閉じる）
	const back = () => (panel === "beat" ? closePanel() : setSelected(null));
	const onSelect = (id: ParamId) => setSelected((cur) => (cur === id ? null : id));

	// 矢印キー（仮）: 選ぶ項目を動かす。キーが開いていなければ sets を開く（グリッドの案は開かずに動ける）
	const move = (dir: Dir) => {
		const concept = tune.lcdConcept;
		let p = panel;
		if (!p && !navWithoutPanel(concept)) {
			if (isLocked("sets")) return;
			p = "sets";
			setPanel(p);
		}
		const rows = navRows(concept, p, m.settings, concept === "score" && tune.editLcd !== "score");
		setSelected(moveSelection(rows, selected, dir, p ? firstParam(p, m.settings) : null));
	};

	// キーボード: space = 再生/停止、矢印 = ダイアル、Esc = back
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.code === "Space") {
				e.preventDefault();
				togglePlay();
				return;
			}
			// ◀ ▶ キーがあるときは ← → で選び、↑ ↓ で値を変える（none のときは矢印すべてが値）
			const lr = tune.arrowKeys === "lr";
			const nav: Record<string, Dir> = lr ? { ArrowLeft: "left", ArrowRight: "right" } : {};
			const up = lr ? ["ArrowUp", "]", "=", "+"] : ["ArrowUp", "ArrowRight", "]", "=", "+"];
			const down = lr ? ["ArrowDown", "[", "-"] : ["ArrowDown", "ArrowLeft", "[", "-"];
			if (nav[e.key]) {
				e.preventDefault();
				move(nav[e.key]);
			} else if (up.includes(e.key)) {
				e.preventDefault();
				m.turn(active, 1);
			} else if (down.includes(e.key)) {
				e.preventDefault();
				m.turn(active, -1);
			} else if (e.key === "Escape") {
				back();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	});

	const { pos } = m.playback;
	const sub = m.settings.subdivision;
	const flash = sub === 1 ? pos.tick % 2 === 0 : pos.tick % sub < Math.ceil(sub / 2);

	return (
		<div
			className={css({
				w: "100vw",
				h: "100dvh",
				bg: "black",
				display: "grid",
				placeItems: "center",
				overflow: "hidden",
				userSelect: "none",
				WebkitUserSelect: "none",
			})}
		>
			<div style={{ width: FRAME_W * scale, height: FRAME_H * scale }}>
				<div
					className={css({ position: "relative", bg: "black", p: "8px", transformOrigin: "top left" })}
					style={{ width: FRAME_W, height: FRAME_H, transform: `scale(${scale})` }}
				>
					{/* root: 386×858 */}
					{/* 発光: ぼかした像を元の絵に重ねる（暗い部品は光らない） */}
					<svg width={0} height={0} className={css({ position: "absolute" })} aria-hidden>
						<filter id={GLOW_FILTER_ID} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
							<feGaussianBlur stdDeviation={tune.glowSize} result="blur" />
							<feComponentTransfer in="blur" result="halo">
								<feFuncA type="linear" slope={tune.glowGain} />
							</feComponentTransfer>
							<feMerge>
								<feMergeNode in="halo" />
								<feMergeNode in="SourceGraphic" />
							</feMerge>
						</filter>
					</svg>
					<div
						className={css({ position: "relative", w: "386px", h: "858px", overflow: "hidden" })}
						style={glowStyle(tune, "all")}
					>
						<Dial detentDeg={param.detentDeg} onStep={(d) => m.turn(active, d)} color={accent} />
						<VolumeSlider value={m.volume} steps={m.volumeSteps} onChange={m.setVolume} />
						<PlayButton playing={m.playing} onPress={togglePlay} />
						<TapTempoButton onTap={m.tapTempo} />
						<ArrowKeys mode={tune.arrowKeys} onMove={move} onBack={back} disabled={!panel && isLocked("sets") && !navWithoutPanel(tune.lcdConcept)} />
						{tune.brushMicro && <MicroLabels settings={m.settings} volume={m.volume} />}
						<BpmView value={param.seg(param.get(m.settings))} unit={param.unit} color={accent} />
						<Lcd
							indicator={
								<Indicator
									bpm={m.settings.bpm}
									beatsPerBar={m.settings.beatsPerBar}
									subdivision={sub}
									levels={m.settings.beatLevels}
									view={m.settings.indicatorView}
									onBeatTap={m.cycleBeat}
									tick={m.playback.started ? pos.tick : -1}
									isRest={m.playback.isRest}
								/>
							}
							settings={m.settings}
							panel={panel}
							selected={selected}
							playing={m.playing}
							playback={m.playback}
							elapsed={m.elapsed}
							startBpm={m.startBpm}
							flash={flash}
							isLocked={isLocked}
							onKey={onKey}
							onSelect={onSelect}
							onTurn={m.turn}
							onReset={m.reset}
						/>
					</div>
				</div>
			</div>
		</div>
	);
};

export default App;
