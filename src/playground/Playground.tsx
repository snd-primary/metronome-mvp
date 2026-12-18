import { useEffect } from "react";
import { Leva, button, folder, useControls } from "leva";
import App from "../App";
import { BARE_LCD_OPTIONS, TUNE, getTune, setTune, type Tune } from "../shared/tune/tune";

// ?bare=a#playground のように開くと、その案から始まる
const initialBare = () => {
	const q = new URLSearchParams(window.location.search).get("bare");
	return BARE_LCD_OPTIONS.find((o) => o === q) ?? TUNE.bareLcd;
};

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
		variants: folder({
			bareLcd: {
				value: initialBare(),
				options: {
					"now 現状": "now",
					"a 配置": "a",
					"b 主役": "b",
					"c 情報": "c",
					"d 骨格": "d",
				} satisfies Record<string, (typeof BARE_LCD_OPTIONS)[number]>,
				label: "bare lcd",
			},
		}),
		sound: folder({
			wave: { value: TUNE.wave, options: WAVES },
			accent: folder(voice("accent"), { collapsed: true }),
			beat: folder(voice("beat"), { collapsed: true }),
			sub: folder(voice("sub"), { collapsed: true }),
			rest: folder(voice("rest"), { collapsed: true }),
		}),
		look: folder({
			segOffColor: { value: TUNE.segOffColor, label: "7seg off" },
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
