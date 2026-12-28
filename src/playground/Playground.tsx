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
 * つまみは、どの部品に効くかで分ける。分け方と並びは TUNE（tune.ts）とそろえる。
 */
export const Playground = () => {
	const values = useControls(() => ({
		// 金属のフレーム
		face: folder({
			faceColor: { value: TUNE.faceColor, label: "color" },
			faceMetal: { value: TUNE.faceMetal, label: "metal" },
			faceHairline: { value: TUNE.faceHairline, min: 0, max: 2, step: 0.05, label: "hairline" },
			faceGrainDeg: { value: TUNE.faceGrainDeg, min: 0, max: 180, step: 1, label: "grain deg" },
			faceEdge: { value: TUNE.faceEdge, min: 0, max: 4, step: 0.1, label: "edge" },
			faceOuter: { value: TUNE.faceOuter, label: "outer edge" },
			faceCorner: { value: TUNE.faceCorner, min: 0, max: 80, step: 1, label: "corner" },
		}),
		// face と LCD のガラスに当たる光
		light: folder({
			faceLight: { value: TUNE.faceLight, min: 0, max: 10, step: 0.05, label: "power" },
			faceLightSpread: { value: TUNE.faceLightSpread, min: 20, max: 600, step: 5, label: "spread" },
			faceLightDist: { value: TUNE.faceLightDist, min: 0.3, max: 4, step: 0.05, label: "distance" },
			faceLightX: { value: TUNE.faceLightX, min: -0.5, max: 1.5, step: 0.01, label: "x" },
			faceLightY: { value: TUNE.faceLightY, min: -0.5, max: 1.5, step: 0.01, label: "y" },
		}),
		lcd: folder(
			{
				screen: folder(
					{
						lcdConcept: { value: TUNE.lcdConcept, options: [...LCD_CONCEPTS], label: "concept" },
						bareLcd: { value: TUNE.bareLcd, options: [...BARE_LCDS], label: "metro" },
						setsLcd: { value: TUNE.setsLcd, options: [...SETS_LCDS], label: "practice" },
						editLcd: { value: TUNE.editLcd, options: [...EDIT_LCDS], label: "edit" },
						lcdEditBg: { value: TUNE.lcdEditBg, label: "edit bg" },
						setsChipStyle: { value: TUNE.setsChipStyle, options: [...CHIP_STYLES], label: "sets chip" },
						modeLabel: { value: TUNE.modeLabel, label: "mode name" },
						pracLcd: { value: TUNE.pracLcd, options: [...PRAC_LCDS], label: "prac bg" },
						pracTint: { value: TUNE.pracTint, label: "prac tint" },
						tallyColor: { value: TUNE.tallyColor, label: "tally" },
					},
					{ collapsed: true },
				),
				"7seg": folder(
					{
						segOffColor: { value: TUNE.segOffColor, label: "off" },
						segOffDimColor: { value: TUNE.segOffDimColor, label: "chip off" },
					},
					{ collapsed: true },
				),
				glass: folder(
					{
						lcdGlare: { value: TUNE.lcdGlare, min: 0, max: 2, step: 0.05, label: "glare" },
						lcdGlint: { value: TUNE.lcdGlint, min: 0, max: 2, step: 0.05, label: "glint" },
						lcdCell: { value: TUNE.lcdCell, min: 0, max: 1, step: 0.05, label: "cell" },
						lcdWear: { value: TUNE.lcdWear, min: 0, max: 1, step: 0.01, label: "wear" },
						lcdWearKind: { value: TUNE.lcdWearKind, options: [...WEAR_KINDS], label: "wear kind" },
						lcdWearSeed: { value: TUNE.lcdWearSeed, min: 1, max: 30, step: 1, label: "wear seed" },
					},
					{ collapsed: true },
				),
			},
			{ collapsed: true },
		),
		indicator: folder(
			{
				indicatorStyle: { value: TUNE.indicatorStyle, options: [...INDICATOR_STYLES], label: "style" },
				lcdCellH: { value: TUNE.lcdCellH, min: 60, max: 150, step: 1, label: "height" },
				tupletMark: { value: TUNE.tupletMark, label: "tuplet" },
				dots: folder(
					{
						dotField: { value: TUNE.dotField, label: "field" },
						dotPitch: { value: TUNE.dotPitch, min: 1.5, max: 5, step: 0.25, label: "pitch" },
						matrixDot: { value: TUNE.matrixDot, options: [...DOT_SHAPES], label: "shape" },
						dotOffColor: { value: TUNE.dotOffColor, label: "off" },
						dotBg: { value: TUNE.dotBg, label: "bg" },
					},
					{ collapsed: true },
				),
				donut: folder(
					{
						donutCorner: { value: TUNE.donutCorner, min: 0, max: 12, step: 0.5, label: "corner" },
						donutStagger: { value: TUNE.donutStagger, label: "stagger" },
						donutRowGap: { value: TUNE.donutRowGap, min: 2, max: 24, step: 1, label: "row gap" },
						donutFadeInMs: { value: TUNE.donutFadeInMs, min: 0, max: 400, step: 10, label: "fade in" },
						donutFadeOutMs: { value: TUNE.donutFadeOutMs, min: 0, max: 600, step: 10, label: "fade out" },
					},
					{ collapsed: true },
				),
				"rest state": folder(
					{
						restDim: { value: TUNE.restDim, min: 0, max: 1, step: 0.05, label: "dim" },
						restFadeMs: { value: TUNE.restFadeMs, min: 0, max: 600, step: 10, label: "fade ms" },
					},
					{ collapsed: true },
				),
			},
			{ collapsed: true },
		),
		"play button": folder(
			{
				playPad: { value: TUNE.playPad, options: [...PAD_STYLES], label: "pad" },
			},
			{ collapsed: true },
		),
		camera: folder(
			{
				cutout: { value: TUNE.cutout, options: [...CUTOUTS], label: "cutout" },
				topMargin: { value: TUNE.topMargin, min: 0, max: 80, step: 1, label: "top margin" },
			},
			{ collapsed: true },
		),
		// いくつもの部品にまたがるもの
		shared: folder(
			{
				selectColor: { value: TUNE.selectColor, label: "select" },
				tone: { value: TUNE.tone, options: [...TONE_MODES], label: "rest tone" },
				brushAccent: { value: TUNE.brushAccent, label: "accent on" },
				accentColor: { value: TUNE.accentColor, label: "accent" },
				brushMicro: { value: TUNE.brushMicro, label: "micro" },
				brushHalftone: { value: TUNE.brushHalftone, label: "halftone" },
				glow: folder(
					{
						glow: { value: TUNE.glow, options: [...GLOW_MODES], label: "mode" },
						glowSize: { value: TUNE.glowSize, min: 0.5, max: 8, step: 0.1, label: "size" },
						glowGain: { value: TUNE.glowGain, min: 0.2, max: 3, step: 0.05, label: "gain" },
					},
					{ collapsed: true },
				),
			},
			{ collapsed: true },
		),
		sound: folder(
			{
				wave: { value: TUNE.wave, options: WAVES },
				accent: folder(voice("accent"), { collapsed: true }),
				beat: folder(voice("beat"), { collapsed: true }),
				sub: folder(voice("sub"), { collapsed: true }),
				rest: folder(voice("rest"), { collapsed: true }),
			},
			{ collapsed: true },
		),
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
