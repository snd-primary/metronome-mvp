import type { DotShape, MatrixStyle } from "../../../shared/tune/tune";

type Props = {
	variant: MatrixStyle;
	shape: DotShape;
	width: number;
	height: number;
	subdivision: number;
	/** この拍の頭から数えた現在の tick。まだ来ていなければ負、過ぎていれば subdivision 以上 */
	local: number;
	accent: boolean;
	mute: boolean;
	/** Rest 中: 点を小さくして網点の階調にする */
	small: boolean;
	offColor: string;
	/** 強拍の頭のセルの色 */
	headColor: string;
};

/** 点の間隔の目安（px）。実際の間隔は拍の幅をちょうど埋めるように決める */
const PITCH = 3.5;
/** これより細かくなるなら、セルの間の空き列をやめる */
const MIN_PITCH = 1.8;

const layout = (width: number, n: number) => {
	// セルの間は1列空ける: 全体の列数 = n * k + (n - 1)
	const k = Math.max(1, Math.round((width / PITCH + 1) / n - 1));
	if (width / (n * k + n - 1) >= MIN_PITCH) return { k, gap: 1, pitch: width / (n * k + n - 1) };
	return { k: 1, gap: 0, pitch: width / n };
};

/** 点の集まりを1本の path にまとめる（点ごとに要素を作らない） */
const dotsPath = (points: [number, number][], r: number, shape: DotShape) =>
	points
		.map(([x, y]) =>
			shape === "square"
				? `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`
				: `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`,
		)
		.join("");

/**
 * matrix: 1拍 = 1枚のドットマトリクス。消灯の点が常に見えていて、鳴ったセルの点が点灯する。
 * - matrix: 鳴ったセルを全面点灯
 * - matrix-level: 点灯する高さで強さを表す（強拍 > 拍頭 > 分割）
 * - matrix-trail: いま鳴っているセルだけ明るく、過ぎたセルは暗く残る
 */
export const MatrixBeat = (p: Props) => {
	const { k, gap, pitch } = layout(p.width, p.subdivision);
	const rows = Math.floor(p.height / pitch);
	const top = (p.height - rows * pitch) / 2;
	const r = pitch * (p.shape === "square" ? 0.4 : 0.42);

	return (
		<svg width={p.width} height={p.height} viewBox={`0 0 ${p.width} ${p.height}`} aria-hidden>
			{Array.from({ length: p.subdivision }, (_, s) => {
				const head = s === 0;
				const points: [number, number][] = [];
				const bars: [number, number][] = [];
				const ratio = p.variant !== "matrix-level" ? 1 : head ? (p.accent ? 1 : 0.7) : 0.4;
				const barTop = rows - Math.round(rows * ratio);
				for (let row = 0; row < rows; row++)
					for (let c = 0; c < k; c++) {
						const col = s * (k + gap) + c;
						// 無音の拍は点を市松に間引く
						if (p.mute && (row + col) % 2) continue;
						const pt: [number, number] = [(col + 0.5) * pitch, top + (row + 0.5) * pitch];
						points.push(pt);
						if (row >= barTop) bars.push(pt);
					}
				const lit = s <= p.local;
				const past = p.variant === "matrix-trail" && s < p.local;
				const color = p.mute ? "#666" : head && p.accent ? p.headColor : "white";
				return (
					<g key={s}>
						<path d={dotsPath(points, r, p.shape)} fill={p.offColor} />
						{/* level は、これから鳴る高さも少し明るく見せておく */}
						{p.variant === "matrix-level" && !lit && (
							<path d={dotsPath(bars, r, p.shape)} fill="#555" />
						)}
						{lit && (
							<path d={dotsPath(bars, p.small ? r * 0.5 : r, p.shape)} fill={color} opacity={past ? 0.45 : 1} />
						)}
					</g>
				);
			})}
		</svg>
	);
};
