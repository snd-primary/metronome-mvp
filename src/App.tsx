import { useEffect, useState } from "react";
import { css } from "../styled-system/css";
import { useMetronome } from "./features/metronome/hooks/useMetronome";
import { GLOW_FILTER_ID, glowStyle, useTune } from "./shared/tune/tune";
import { PARAMS, firstParam, type LcdPanel, type ParamId } from "./features/metronome/model/params";
import { isBareSets } from "./features/metronome/model/sets";
import { moveSelection, navRows, navWithoutPanel, type Dir } from "./features/device/nav";
import { Dial } from "./features/device/components/Dial";
import { Indicator } from "./features/device/components/Indicator";
import { Lcd } from "./features/device/components/Lcd";
import { PAGES } from "./features/device/pages";
import { LayoutContext, FACE_H, ROOT_W, layoutOf, type Viewport } from "./features/device/layout";
import { BpmView } from "./features/device/components/BpmView";
import { BarCounter } from "./features/device/components/BarCounter";
import { FaceMetal } from "./features/device/components/FaceMetal";
import { LcdVolume } from "./features/device/components/LcdVolume";
import { CameraCutout } from "./features/device/components/CameraCutout";
import { PlayButton, TapTempoButton } from "./features/device/components/PhysicalButtons";
import { SpeakerHoles } from "./features/device/components/SpeakerHoles";
import { Specs } from "./features/device/components/Specs";

const readViewport = (): Viewport => ({
	w: window.innerWidth,
	h: window.innerHeight,
	safeTop: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-top")) || 0,
});

const useViewport = () => {
	const [viewport, setViewport] = useState(readViewport);
	useEffect(() => {
		const onResize = () => setViewport(readViewport());
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	return viewport;
};

const App = () => {
	const m = useMetronome();
	const tune = useTune();
	const layout = layoutOf(useViewport(), tune.topMargin);
	const { scale } = layout;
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

	const openPanel = (p: LcdPanel) => {
		if (isLocked(p)) return;
		// current 以外の案では、開いたらすぐ最初の項目をダイアルで変えられるようにする
		setSelected(tune.lcdConcept !== "current" ? firstParam(p) : null);
		setPanel(p);
		// ページがそのままモードになる: practice のページに来たらオン、拍と音符のページに戻ったらオフ
		m.setPractice(p === "sets");
	};
	const onSelect = (id: ParamId) => setSelected((cur) => (cur === id ? null : id));

	// ← →: 選ぶ項目を動かす。端まで行ったら隣のページへ（グリッドの案は、設定モードでなくても動ける）
	const move = (dir: Dir) => {
		const concept = tune.lcdConcept;
		if (!panel && !navWithoutPanel(concept)) return;
		const rows = navRows(concept, panel, m.settings, concept === "score" && tune.editLcd !== "score");
		const to = moveSelection(rows, selected, dir, panel ? firstParam(panel) : null);
		if (panel && to === selected) {
			const next = PAGES[PAGES.indexOf(panel) + (dir === "right" ? 1 : -1)];
			if (next) openPanel(next);
			return;
		}
		setSelected(to);
	};

	// キーボード: space = 再生/停止、← → = 項目を選ぶ、↑ ↓ = ダイアル、Esc = 設定を閉じる
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.code === "Space") {
				e.preventDefault();
				togglePlay();
				return;
			}
			const nav: Record<string, Dir> = { ArrowLeft: "left", ArrowRight: "right" };
			const up = ["ArrowUp", "]", "=", "+"];
			const down = ["ArrowDown", "[", "-"];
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
				closePanel();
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
			<div style={{ width: layout.w * scale, height: layout.h * scale }}>
				<div
					className={css({ position: "relative", overflow: "hidden", transformOrigin: "top left" })}
					style={{ width: layout.w, height: layout.h, background: tune.faceColor, transform: `scale(${scale})` }}
				>
					{/* root: 画面いっぱいの face。大きさは画面の縦横比で変わる（layout.ts） */}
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
						className={css({ position: "absolute", inset: 0, overflow: "hidden" })}
						style={glowStyle(tune, "all")}
					>
						<div className={css({ position: "absolute" })} style={{ left: layout.x, top: layout.controlsY, width: ROOT_W + layout.stretch, height: FACE_H }}>
							<Dial detentDeg={param.detentDeg} onStep={(d) => m.turn(active, d)} color={accent} />
							<PlayButton stretch={layout.stretch} playing={m.playing} onPress={togglePlay} />
							<TapTempoButton stretch={layout.stretch} onTap={m.tapTempo} />
							<SpeakerHoles stretch={layout.stretch} />
						</div>
						<LayoutContext value={layout}>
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
								foot={
									<>
										<BpmView
											value={param.seg(param.get(m.settings))}
											unit={param.unit}
											note={active === "bpm" || active === "beatUnit" ? m.settings.beatUnit : undefined}
											color={accent}
										/>
										{/* 設定中は同じ値が上に出ていて、単位の文字も長くなるので出さない */}
										{!panel && <Specs settings={m.settings} />}
										<BarCounter playback={m.playback} playing={m.playing} />
										<LcdVolume value={m.volume} steps={m.volumeSteps} onChange={m.setVolume} />
									</>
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
								onOpen={openPanel}
								onClose={closePanel}
								onSelect={onSelect}
								onTurn={m.turn}
								onReset={m.reset}
							/>
						</LayoutContext>
					</div>
					{/* 金属は部品の上に重ねる。穴の所は透けていて、縁の丸みと影が部品にかかる */}
					{tune.faceMetal && (
						<LayoutContext value={layout}>
							<FaceMetal />
						</LayoutContext>
					)}
					<CameraCutout kind={tune.cutout} scale={scale} />
				</div>
			</div>
		</div>
	);
};

export default App;
