import { useTune } from "../tune/tune";
// 7セグ表示。形はFigmaの数字SVG（view-bpm）から寸法を取ったもの

const DIGIT_W = 28.49;
const DIGIT_H = 54.79;
const PITCH = 33.424;
/** ":" は桁より細い送り幅で、点を2つ打つ */
const COLON_ADV = 14;
const COLON_DOT = 4;

const h = (y: number) =>
	`M4.383 ${y}L7.537 ${y - 3.153}H20.961L24.109 ${y}L20.961 ${y + 3.148}H7.537Z`;
const v = (x: number, y0: number) =>
	`M${x} ${y0}L${x + 3.148} ${y0 + 3.153}V${y0 + 18.63}L${x} ${y0 + 21.78}L${x - 3.153} ${y0 + 18.63}V${y0 + 3.153}Z`;

const SEGMENTS = {
	a: h(3.153),
	b: v(25.344, 4.383),
	c: v(25.344, 28.632),
	d: h(51.645),
	e: v(3.153, 28.632),
	f: v(3.153, 4.383),
	g: h(27.397),
} as const;
type Seg = keyof typeof SEGMENTS;
const ALL: Seg[] = ["a", "b", "c", "d", "e", "f", "g"];

const GLYPHS: Record<string, string> = {
	"0": "abcdef",
	"1": "bc",
	"2": "abdeg",
	"3": "abcdg",
	"4": "bcfg",
	"5": "acdfg",
	"6": "acdefg",
	"7": "abc",
	"8": "abcdefg",
	"9": "abcdfg",
	"-": "g",
	" ": "",
	A: "abcefg",
	b: "cdefg",
	c: "deg",
	d: "bcdeg",
	E: "adefg",
	h: "cefg",
	L: "def",
	P: "abefg",
	t: "defg",
	u: "cde",
	o: "cdeg",
	n: "ceg",
	F: "aefg",
	I: "ef",
};

type Props = {
	value: string;
	/** 1 = 幅28.49 × 高さ54.79 / 桁 */
	scale?: number;
	onColor?: string;
	offColor?: string;
	className?: string;
};

export const SevenSeg = ({
	value,
	scale = 1,
	onColor = "white",
	offColor,
	className,
}: Props) => {
	const tune = useTune();
	const off = offColor ?? tune.segOffColor;
	const chars = [...value];
	// 各文字の左端。":" は細い送り幅
	const xs: number[] = [];
	let x = 0;
	for (const ch of chars) {
		xs.push(x);
		x += ch === ":" ? COLON_ADV : PITCH;
	}
	const last = chars.at(-1);
	const w = x - (last === ":" ? COLON_ADV : PITCH) + (last === ":" ? COLON_ADV : DIGIT_W);
	return (
		<svg
			className={className}
			width={w * scale}
			height={DIGIT_H * scale}
			viewBox={`0 0 ${w} ${DIGIT_H}`}
			role="img"
			aria-label={value.trim()}
		>
			{chars.map((ch, i) => {
				if (ch === ":") {
					const cx = xs[i] + (COLON_ADV - PITCH + DIGIT_W) / 2 - COLON_DOT / 2;
					return (
						<g key={i} fill={onColor}>
							<rect x={cx} y={DIGIT_H * 0.3 - COLON_DOT / 2} width={COLON_DOT} height={COLON_DOT} />
							<rect x={cx} y={DIGIT_H * 0.7 - COLON_DOT / 2} width={COLON_DOT} height={COLON_DOT} />
						</g>
					);
				}
				const lit = GLYPHS[ch] ?? "";
				return (
					<g key={i} transform={`translate(${xs[i]} 0)`}>
						{ALL.map((s) => (
							<path
								key={s}
								d={SEGMENTS[s]}
								fill={lit.includes(s) ? onColor : off}
							/>
						))}
					</g>
				);
			})}
		</svg>
	);
};
