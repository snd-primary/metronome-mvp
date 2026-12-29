/** 旗1本。棒の上端から右下へ垂れる */
const flag = (y: number) => `M10 ${y}C10.4 ${y + 4.4} 16.6 ${y + 5.4} 14.4 ${y + 12}C14.6 ${y + 8} 12 ${y + 6.6} 10 ${y + 6.2}Z`;

/** 音符。unit は拍子の分母（2 = 2分、4 = 4分、8 = 8分、16 = 16分）。幅は旗の有無で変えない */
export const NoteGlyph = ({ unit, height }: { unit: number; height: number }) => {
	const flags = unit >= 16 ? [1, 6] : unit >= 8 ? [1] : [];
	const hollow = unit <= 2;
	return (
		<svg width={(height * 17) / 27} height={height} viewBox="0 0 17 27" role="img" aria-label={`1拍 = ${unit}分音符`}>
			<ellipse
				cx={5.4}
				cy={22.4}
				rx={hollow ? 4.1 : 4.9}
				ry={hollow ? 2.6 : 3.5}
				transform="rotate(-22 5.4 22.4)"
				fill={hollow ? "none" : "currentColor"}
				stroke="currentColor"
				strokeWidth={hollow ? 1.7 : 0}
			/>
			<path d="M9.2 1V21.2" stroke="currentColor" strokeWidth={1.6} />
			{flags.map((y) => (
				<path key={y} d={flag(y)} fill="currentColor" />
			))}
		</svg>
	);
};
