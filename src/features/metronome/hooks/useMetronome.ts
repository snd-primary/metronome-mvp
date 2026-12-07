import { useEffect, useRef, useState } from "react";
import {
	MetronomeEngine,
	ZERO_POSITION,
	type Position,
} from "../engine/MetronomeEngine";
import { PARAMS, type ParamId, type Settings } from "../model/params";
import { DEFAULT_SETS, clampBpm } from "../model/sets";

export type Playback = {
	pos: Position;
	isRest: boolean;
	started: boolean; // 頭から動いたか（プログレス表示の切り替え）
};

const INITIAL_SETTINGS: Settings = {
	bpm: 120,
	beatsPerBar: 4,
	subdivision: 4,
	sets: DEFAULT_SETS,
};

const VOLUME_STEPS = 8;
const INITIAL_VOLUME = 6;
const volumeToGain = (v: number) => (v / VOLUME_STEPS) ** 2;

export const useMetronome = () => {
	const [engine] = useState(() => {
		const e = new MetronomeEngine();
		e.setVolume(volumeToGain(INITIAL_VOLUME));
		return e;
	});
	const [settings, setSettings] = useState<Settings>(INITIAL_SETTINGS);
	const [volume, setVolumeState] = useState(INITIAL_VOLUME);
	const [playing, setPlaying] = useState(false);
	const [playback, setPlayback] = useState<Playback>({
		pos: ZERO_POSITION,
		isRest: false,
		started: false,
	});
	const [elapsed, setElapsed] = useState(0);
	const taps = useRef<number[]>([]);

	// 拍子・SETSはエンジンへそのまま反映
	useEffect(() => {
		engine.setMeter(settings.beatsPerBar, settings.subdivision);
	}, [engine, settings.beatsPerBar, settings.subdivision]);
	useEffect(() => {
		engine.setSets(settings.sets);
	}, [engine, settings.sets]);

	// 再生中は鳴り終わった tick を拾って描画する
	useEffect(() => {
		if (!playing) return;
		let raf = 0;
		const loop = () => {
			const events = engine.drain();
			for (const ev of events) {
				if (ev.end) {
					engine.stop();
					const bpm = engine.reset();
					setSettings((s) => ({ ...s, bpm }));
					setPlayback({ pos: ZERO_POSITION, isRest: false, started: false });
					setElapsed(0);
					setPlaying(false);
					return;
				}
				if (ev.bpmChanged !== undefined) {
					const bpm = ev.bpmChanged;
					setSettings((s) => ({ ...s, bpm }));
				}
			}
			const last = events.at(-1);
			if (last) setPlayback({ pos: last.pos, isRest: last.isRest, started: true });
			setElapsed(Math.floor(engine.elapsed()));
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	}, [engine, playing]);

	useEffect(() => () => engine.stop(), [engine]);

	const toggle = async () => {
		if (engine.playing) {
			engine.stop();
			setPlaying(false);
		} else {
			await engine.start();
			setPlaying(true);
		}
	};

	/** 経過時間の長押し: 時間と小節数を0に（SETS中は頭に戻る） */
	const reset = () => {
		const bpm = engine.reset();
		setSettings((s) => ({ ...s, bpm }));
		setPlayback({ pos: ZERO_POSITION, isRest: false, started: false });
		setElapsed(0);
	};

	/** ダイアルを delta カウント回した */
	const turn = (param: ParamId, delta: number) => {
		const next = PARAMS[param].step(settings, delta);
		if (next.bpm !== settings.bpm) engine.setBpm(next.bpm);
		setSettings(next);
	};

	const setVolume = (v: number) => {
		setVolumeState(v);
		engine.setVolume(volumeToGain(v));
	};

	const tapTempo = () => {
		const now = performance.now();
		const prev = taps.current.at(-1);
		if (prev !== undefined && now - prev > 2000) taps.current = [];
		taps.current = [...taps.current, now].slice(-5);
		const t = taps.current;
		if (t.length < 2) return;
		const avg = (t[t.length - 1] - t[0]) / (t.length - 1);
		const bpm = clampBpm(Math.round(60000 / avg));
		engine.setBpm(bpm);
		setSettings((s) => ({ ...s, bpm }));
	};

	return {
		settings,
		volume,
		volumeSteps: VOLUME_STEPS,
		playing,
		playback,
		elapsed,
		startBpm: engine.getStartBpm(),
		toggle,
		reset,
		turn,
		setVolume,
		tapTempo,
	};
};
