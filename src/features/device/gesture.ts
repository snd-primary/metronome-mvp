/** 指がこれより動いたら、タップや長押しではなくなぞっているとみなす（px） */
const SLOP = 8;

/**
 * なぞっている向き。まだ動いていなければ null。
 * LCD のスワイプ（x）と縦メーター（y）が同じ指を取り合わないよう、どちらもこれで決める
 */
export const axisOf = (dx: number, dy: number): "x" | "y" | null =>
	Math.hypot(dx, dy) < SLOP ? null : Math.abs(dx) > Math.abs(dy) ? "x" : "y";
