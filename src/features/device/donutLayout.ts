/** ドーナツの並べ方。n 個の輪の大きさと位置を、範囲いっぱいまで大きくなるように決める */

type Options = {
	/** 並べてよい範囲（px） */
	w: number;
	h: number;
	/** 左右のすき間の最小値 */
	gap: number;
	/** 上下の段のすき間 */
	rowGap: number;
	/** 1段のときの直径の上限 */
	max: number;
	/** 2段のとき、下の段を左右にずらして上の段のすき間に入れる */
	stagger: boolean;
};

export type DonutLayout = { size: number; centers: { x: number; y: number }[] };

/** 1段で見せるのは4個まで。5個以上は2段に折り返す（奇数のときは上の段を1つ多く: 5 = 上3・下2） */
const MAX_SINGLE_ROW = 4;

export const donutLayout = (n: number, o: Options): DonutLayout => {
	const rows = n > MAX_SINGLE_ROW ? 2 : 1;
	const cols = Math.ceil(n / rows);
	const grid = gridLayout(n, rows, cols, o);
	if (rows === 1 || !o.stagger) return grid;
	// 横幅に余裕がない並び（12個）では、ずらすとかえって小さくなるのでずらさない
	const staggered = staggerLayout(n, cols, o);
	return staggered.size >= grid.size - 0.01 ? staggered : grid;
};

/** 上下をそろえて、列を等間隔に並べる */
const gridLayout = (n: number, rows: number, cols: number, o: Options): DonutLayout => {
	const colW = (o.w - (cols - 1) * o.gap) / cols;
	const size = Math.min(rows > 1 ? (o.h - o.rowGap) / 2 : Math.min(o.h, o.max), colW);
	const dy = rows > 1 ? size + o.rowGap : 0;
	return {
		size,
		centers: Array.from({ length: n }, (_, i) => ({
			x: colW / 2 + (i % cols) * (colW + o.gap),
			y: o.h / 2 + (i < cols ? -dy / 2 : dy / 2),
		})),
	};
};

/** 下の段を半個ぶん右にずらす。上下の段は斜めに隣り合うので、縦に詰めたぶん大きくできる */
const staggerLayout = (n: number, cols: number, o: Options): DonutLayout => {
	// 上下が同じ数のときは、ずらしたぶん横幅を余計に使う（奇数のときは上の段の間に収まる）
	const spans = cols - 1 + (n % 2 === 0 ? 0.5 : 0);
	const pitch = (d: number) => (o.w - d) / spans;
	const fits = (d: number) =>
		pitch(d) >= d + o.gap && Math.hypot(pitch(d) / 2, o.h - d) >= d + o.rowGap;
	// 入る最大の直径を二分探索で求める
	let size = 0;
	let hi = o.h;
	for (let i = 0; i < 24; i++) {
		const mid = (size + hi) / 2;
		if (fits(mid)) size = mid;
		else hi = mid;
	}
	const p = pitch(size);
	// 縦に余裕があれば、斜めのすき間が rowGap になるところまで段を寄せる
	const dy = Math.sqrt(Math.max(0, (size + o.rowGap) ** 2 - (p / 2) ** 2));
	return {
		size,
		centers: Array.from({ length: n }, (_, i) =>
			i < cols
				? { x: size / 2 + i * p, y: (o.h - dy) / 2 }
				: { x: size / 2 + (i - cols + 0.5) * p, y: (o.h + dy) / 2 },
		),
	};
};
