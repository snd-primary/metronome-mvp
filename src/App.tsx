import { useEffect, useState } from "react";
import { css } from "../styled-system/css";
import { useMetronome } from "./features/metronome/hooks/useMetronome";
import { useTune } from "./shared/tune/tune";
import { PANEL_ROWS, PARAMS, type LcdPanel, type ParamId } from "./features/metronome/model/params";
import { ArrowKeys } from "./features/device/components/ArrowKeys";
import { moveSelection, navRows, navWithoutPanel, type Dir } from "./features/device/nav";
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
	const accent = selected ? tune.selectColor : "white";

	const onKey = (p: LcdPanel) => {
		const opening = panel !== p;
		// current 以外の案では、キーを開いたらすぐ最初の項目をダイアルで変えられるようにする
		setSelected(opening && tune.lcdConcept !== "current" ? PANEL_ROWS[p][0] : null);
		setPanel(opening ? p : null);
	};
	const onSelect = (id: ParamId) => setSelected((cur) => (cur === id ? null : id));

	// 矢印キー（仮）: 選ぶ項目を動かす。キーが開いていなければ sets を開く（グリッドの案は開かずに動ける）
	const move = (dir: Dir) => {
		const concept = tune.lcdConcept;
		let p = panel;
		if (!p && !navWithoutPanel(concept)) {
			p = "sets";
			setPanel(p);
		}
		const rows = navRows(concept, p, m.settings);
		setSelected(moveSelection(rows, selected, dir, p ? PANEL_ROWS[p][0] : null));
	};

	// キーボード: space = 再生/停止、矢印 = ダイアル、Esc = 選択解除
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.code === "Space") {
				e.preventDefault();
				void m.toggle();
				return;
			}
			// 矢印キー（仮）があるときは ← → で選ぶ。4way では ↑ ↓ も選ぶ側になり、値は [ ] / - = で変える
			const mode = tune.arrowKeys;
			const nav: Record<string, Dir> =
				mode === "none"
					? {}
					: mode === "lr"
						? { ArrowLeft: "left", ArrowRight: "right" }
						: { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
			const up = mode === "4way" ? ["]", "=", "+"] : ["ArrowUp", "ArrowRight", "]", "=", "+"];
			const down = mode === "4way" ? ["[", "-"] : ["ArrowDown", "ArrowLeft", "[", "-"];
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
				setSelected(null);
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
					<div className={css({ position: "relative", w: "386px", h: "858px", overflow: "hidden" })}>
						<Dial detentDeg={param.detentDeg} onStep={(d) => m.turn(active, d)} color={accent} />
						<VolumeSlider value={m.volume} steps={m.volumeSteps} onChange={m.setVolume} />
						<PlayButton playing={m.playing} onPress={() => void m.toggle()} />
						<TapTempoButton onTap={m.tapTempo} />
						<ArrowKeys mode={tune.arrowKeys} onMove={move} onBack={() => setSelected(null)} />
						<Indicator
							beatsPerBar={m.settings.beatsPerBar}
							subdivision={sub}
							tick={m.playback.started ? pos.tick : -1}
							isRest={m.playback.isRest}
						/>
						<BpmView value={param.seg(param.get(m.settings))} unit={param.unit} color={accent} />
						<Lcd
							settings={m.settings}
							panel={panel}
							selected={selected}
							playback={m.playback}
							elapsed={m.elapsed}
							startBpm={m.startBpm}
							flash={flash}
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
