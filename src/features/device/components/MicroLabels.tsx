import { css } from "../../../../styled-system/css";
import type { Settings } from "../../metronome/model/params";
import { isFullFrame, lcdShift, useTune } from "../../../shared/tune/tune";
import { BPM_MAX, BPM_MIN } from "../../metronome/model/sets";

const pad = (v: number, n = 2) => String(v).padStart(n, "0");

// 角の合わせマーク（+）
const cross = (x: number, y: number, r = 3) => `M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}`;

/**
 * 細部の密度の案（brushMicro）: 極小の文字と記号を、空いている場所に置く。
 * 飾りの文字にはせず、いまの設定から出る値だけを書く。
 */
export const MicroLabels = ({ settings, volume }: { settings: Settings; volume: number }) => {
	const { beatsPerBar, subdivision, bpm } = settings;
	const tune = useTune();
	const shift = lcdShift(tune);
	const ms = Math.round(60000 / bpm / subdivision);
	return (
		<svg
			className={css({ position: "absolute", inset: 0, pointerEvents: "none", fontFamily: "michroma" })}
			width={386}
			height={858}
			viewBox="0 0 386 858"
			fill="rgba(255,255,255,0.55)"
			fontSize={5.5}
			letterSpacing={0.7}
			aria-hidden
		>
			{/* 上の帯: 型番・設定の要約・目盛り */}
			<path d={`${cross(6, 10)}${cross(380, 10)}`} stroke="rgba(255,255,255,0.55)" strokeWidth={0.5} />
			<text x={18} y={12}>rhythm unit / type 01</text>
			<text x={18} y={22} fill="rgba(255,255,255,0.35)">
				range {pad(BPM_MIN, 3)} – {BPM_MAX} bpm
			</text>
			<text x={368} y={12} textAnchor="end">
				{pad(beatsPerBar)} × {pad(subdivision)} = {pad(beatsPerBar * subdivision)} ticks
			</text>
			<text x={368} y={22} textAnchor="end" fill="rgba(255,255,255,0.35)">
				tick {pad(ms, 4)} ms
			</text>
			<path
				d={Array.from({ length: 36 }, (_, i) => `M${18 + i * 10} 30V${i % 4 === 0 ? 36 : 33}`).join("")}
				stroke="rgba(255,255,255,0.4)"
				strokeWidth={0.5}
			/>

			{/* 部品の番号（切り欠きのない枠では置く場所がない） */}
			{!isFullFrame(tune, settings.indicatorView) && (
				<>
			<text x={372} y={176 + shift} textAnchor="end">01 indicator — 1 bar</text>
			<text x={372} y={186 + shift} textAnchor="end" fill="rgba(255,255,255,0.35)">
				cell = 1 / {subdivision} beat
			</text>
				</>
			)}
			<text x={372} y={805} textAnchor="end" fill="rgba(255,255,255,0.35)">
				02 level {pad(volume)}
			</text>
		</svg>
	);
};
