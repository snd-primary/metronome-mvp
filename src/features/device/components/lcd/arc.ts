/** LCD の弧（車のメーター）。通常表示の BPM と、設定画面の目盛りで使う */

type Curve = readonly [number, number][];

/** 弧の太さ。右へ行くほど太くする（f = 長さの割合） */
export const arcWidth = (f: number) => 7 + 9 * f;

/** 3次ベジェの4点から弧をつくる。位置はすべて長さの割合（0〜1）で指す */
const makeArc = (c: Curve) => {
	/** 弧の上の点と法線（t = ベジェの 0〜1） */
	const pointAt = (t: number) => {
		const u = 1 - t;
		const at = (i: 0 | 1) => u ** 3 * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t ** 3 * c[3][i];
		const d = (i: 0 | 1) =>
			3 * u * u * (c[1][i] - c[0][i]) + 6 * u * t * (c[2][i] - c[1][i]) + 3 * t * t * (c[3][i] - c[2][i]);
		const len = Math.hypot(d(0), d(1));
		return { x: at(0), y: at(1), nx: -d(1) / len, ny: d(0) / len };
	};
	// 弧を等間隔に進むための対応表（長さの割合 → t）
	const n = 400;
	const acc = [0];
	for (let i = 1; i <= n; i++) {
		const a = pointAt((i - 1) / n);
		const b = pointAt(i / n);
		acc.push(acc[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
	}
	const point = (f: number) => {
		const target = Math.min(1, Math.max(0, f)) * acc[n];
		const i = acc.findIndex((v) => v >= target);
		return pointAt(i <= 0 ? 0 : (i - 1 + (target - acc[i - 1]) / (acc[i] - acc[i - 1])) / n);
	};
	/** from〜to の1セグメントのパス（両端に細いすき間）。below = 弧の線から下へも伸ばす長さ */
	const cell = (from: number, to: number, below = 0) => {
		const a = point(from + 0.0012);
		const b = point(to - 0.0036);
		const w = arcWidth(from);
		const p = (q: typeof a, k: number) => `${(q.x - q.nx * k).toFixed(2)} ${(q.y - q.ny * k).toFixed(2)}`;
		return `M${p(a, -below)}L${p(b, -below)}L${p(b, w)}L${p(a, w)}Z`;
	};
	return { point, cell };
};
export type Arc = ReturnType<typeof makeArc>;

export const ARC = makeArc([
	[24, 112],
	[74, 50],
	[176, 26],
	[370, 26],
]);
/** 小窓を置くために少し下げた弧 */
export const ARC_LOW = makeArc([
	[24, 116],
	[92, 62],
	[180, 30],
	[370, 30],
]);
