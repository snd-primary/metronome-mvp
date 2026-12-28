import { useEffect } from "react";
import { Leva, button, folder, useControls } from "leva";
import App from "../App";
import { BARE_LCDS, CUTOUTS, DOT_SHAPES, EDIT_LCDS, GLOW_MODES, INDICATOR_STYLES, PAD_STYLES, PRAC_LCDS, SETS_LCDS, TONE_MODES, TUNE, WEAR_KINDS, getTune, setTune, type Tune } from "../shared/tune/tune";
import { CHIP_STYLES } from "../features/device/components/chipStyles";
import { LCD_CONCEPTS } from "../features/device/components/lcd/types";

const WAVES: OscillatorType[] = ["triangle", "sine", "square", "sawtooth"];

const voice = (kind: "accent" | "beat" | "sub" | "rest") => ({
	[`${kind}Freq`]: { value: TUNE[`${kind}Freq`], min: 100, max: 4000, step: 10, label: "freq" },
	[`${kind}Gain`]: { value: TUNE[`${kind}Gain`], min: 0.01, max: 1, step: 0.01, label: "gain" },
	[`${kind}Decay`]: { value: TUNE[`${kind}Decay`], min: 0.005, max: 0.3, step: 0.005, label: "decay" },
});

/** 既定値から変えたものだけを TUNE に貼れる形で書き出す */
const diffSnippet = (t: Tune) =>
	(Object.keys(TUNE) as (keyof Tune)[])
		.filter((k) => t[k] !== TUNE[k])
		.map((k) => `\t${k}: ${JSON.stringify(t[k])},`)
		.join("\n");

/**
 * #playground で開く調整用ページ。
 * 本物のデバイス画面をそのまま動かしながら、右上のパネルで TUNE の値をライブで変える。
 */
export const Playground = () => {
	const values = useControls(() => ({
		sound: folder({
			wave: { value: TUNE.wave, options: WAVES },
			accent: folder(voice("accent"), { collapsed: true }),
			beat: folder(voice("beat"), { collapsed: true }),
			sub: folder(voice("sub"), { collapsed: true }),
			rest: folder(voice("rest"), { collapsed: true }),
		}),
		look: folder({
			lcdConcept: { value: TUNE.lcdConcept, options: [...LCD_CONCEPTS], label: "lcd concept" },
			bareLcd: { value: TUNE.bareLcd, options: [...BARE_LCDS], label: "bare lcd" },
			editLcd: { value: TUNE.editLcd, options: [...EDIT_LCDS], label: "edit lcd" },
			setsLcd: { value: TUNE.setsLcd, options: [...SETS_LCDS], label: "sets lcd" },
			pracLcd: { value: TUNE.pracLcd, options: [...PRAC_LCDS], label: "prac lcd" },
			pracTint: { value: TUNE.pracTint, label: "prac tint" },
			modeLabel: { value: TUNE.modeLabel, label: "mode label" },
			faceColor: { value: TUNE.faceColor, label: "face color" },
			faceMetal: { value: TUNE.faceMetal, label: "face metal" },
			faceHairline: { value: TUNE.faceHairline, min: 0, max: 2, step: 0.05, label: "face hairline" },
			faceGrainDeg: { value: TUNE.faceGrainDeg, min: 0, max: 180, step: 1, label: "face grain deg" },
			faceLight: { value: TUNE.faceLight, min: 0, max: 10, step: 0.05, label: "light power" },
			faceLightSpread: { value: TUNE.faceLightSpread, min: 20, max: 600, step: 5, label: "light spread" },
			faceLightDist: { value: TUNE.faceLightDist, min: 0.3, max: 4, step: 0.05, label: "light distance" },
			faceLightX: { value: TUNE.faceLightX, min: -0.5, max: 1.5, step: 0.01, label: "light x" },
			faceLightY: { value: TUNE.faceLightY, min: -0.5, max: 1.5, step: 0.01, label: "light y" },
			faceEdge: { value: TUNE.faceEdge, min: 0, max: 4, step: 0.1, label: "face edge" },
			faceOuter: { value: TUNE.faceOuter, label: "face outer edge" },
			faceCorner: { value: TUNE.faceCorner, min: 0, max: 80, step: 1, label: "face corner" },
			cutout: { value: TUNE.cutout, options: [...CUTOUTS], label: "camera cutout" },
			topMargin: { value: TUNE.topMargin, min: 0, max: 80, step: 1, label: "top margin" },
			lcdCellH: { value: TUNE.lcdCellH, min: 60, max: 150, step: 1, label: "lcd cell height" },
			indicatorStyle: { value: TUNE.indicatorStyle, options: [...INDICATOR_STYLES], label: "indicator" },
			dotField: { value: TUNE.dotField, label: "dot field" },
			dotPitch: { value: TUNE.dotPitch, min: 1.5, max: 5, step: 0.25, label: "dot pitch" },
			dotBg: { value: TUNE.dotBg, label: "dot bg" },
			dotOffColor: { value: TUNE.dotOffColor, label: "dot off" },
			matrixDot: { value: TUNE.matrixDot, options: [...DOT_SHAPES], label: "matrix dot" },
			tupletMark: { value: TUNE.tupletMark, label: "tuplet mark" },
			donutCorner: { value: TUNE.donutCorner, min: 0, max: 12, step: 0.5, label: "donut corner" },
			donutStagger: { value: TUNE.donutStagger, label: "donut stagger" },
			donutRowGap: { value: TUNE.donutRowGap, min: 2, max: 24, step: 1, label: "donut row gap" },
			donutFadeInMs: { value: TUNE.donutFadeInMs, min: 0, max: 400, step: 10, label: "donut fade in ms" },
			donutFadeOutMs: { value: TUNE.donutFadeOutMs, min: 0, max: 600, step: 10, label: "donut fade out ms" },
			glow: { value: TUNE.glow, options: [...GLOW_MODES], label: "glow" },
			glowSize: { value: TUNE.glowSize, min: 0.5, max: 8, step: 0.1, label: "glow size" },
			glowGain: { value: TUNE.glowGain, min: 0.2, max: 3, step: 0.05, label: "glow gain" },
			tone: { value: TUNE.tone, options: [...TONE_MODES], label: "rest tone" },
			brushMicro: { value: TUNE.brushMicro, label: "brush: micro" },
			brushHalftone: { value: TUNE.brushHalftone, label: "brush: halftone" },
			brushAccent: { value: TUNE.brushAccent, label: "brush: accent" },
			accentColor: { value: TUNE.accentColor, label: "accent color" },
			lcdWear: { value: TUNE.lcdWear, min: 0, max: 1, step: 0.01, label: "lcd wear" },
			lcdWearKind: { value: TUNE.lcdWearKind, options: [...WEAR_KINDS], label: "lcd wear kind" },
			lcdWearSeed: { value: TUNE.lcdWearSeed, min: 1, max: 30, step: 1, label: "lcd wear seed" },
			lcdGlare: { value: TUNE.lcdGlare, min: 0, max: 2, step: 0.05, label: "lcd glare" },
			lcdGlint: { value: TUNE.lcdGlint, min: 0, max: 2, step: 0.05, label: "lcd glint" },
			lcdCell: { value: TUNE.lcdCell, min: 0, max: 1, step: 0.05, label: "lcd cell" },
			playPad: { value: TUNE.playPad, options: [...PAD_STYLES], label: "play pad" },
			segOffColor: { value: TUNE.segOffColor, label: "7seg off" },
			segOffDimColor: { value: TUNE.segOffDimColor, label: "7seg off (chip)" },
			selectColor: { value: TUNE.selectColor, label: "select" },
			lcdEditBg: { value: TUNE.lcdEditBg, label: "lcd edit bg" },
			setsChipStyle: { value: TUNE.setsChipStyle, options: [...CHIP_STYLES], label: "sets chip" },
			restDim: { value: TUNE.restDim, min: 0, max: 1, step: 0.05, label: "rest dim" },
			restFadeMs: { value: TUNE.restFadeMs, min: 0, max: 600, step: 10, label: "rest fade ms" },
		}),
	}))[0] as unknown as Tune;

	useEffect(() => {
		setTune(values);
	}, [values]);

	useControls({
		"copy values": button(() => {
			const text = diffSnippet(getTune()) || "// 既定値から変更なし";
			console.log(text);
			void navigator.clipboard?.writeText(text);
		}),
	});

	return (
		<>
			<Leva titleBar={{ title: "tune" }} />
			<App />
		</>
	);
};
