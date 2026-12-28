import { useLayoutEffect, useRef } from "react";
import type { DotShape } from "../../../../shared/tune/tune";
import { DOT, type Dot, type DotGrid } from "./paint";

/** 点の見た目。size は点の大きさ（1 = 消灯の点と同じ） */
const LOOKS: Record<Dot, { alpha: number; size: number }> = {
	[DOT.OFF]: { alpha: 1, size: 1 },
	[DOT.LINE]: { alpha: 0.45, size: 1 },
	[DOT.LIT]: { alpha: 1, size: 1 },
	[DOT.REST]: { alpha: 0.9, size: 0.62 },
	[DOT.DIM]: { alpha: 0.22, size: 1 },
	[DOT.ACCENT]: { alpha: 1, size: 1 },
};

/** 点1つ分のタイル（一辺 px）。これを敷き詰めて塗る */
const tile = (px: number, shape: DotShape, look: { alpha: number; size: number }, color: string) => {
	const c = document.createElement("canvas");
	c.width = c.height = px;
	const ctx = c.getContext("2d");
	if (!ctx) return c;
	ctx.globalAlpha = look.alpha;
	ctx.fillStyle = color;
	const r = px * 0.42 * look.size;
	ctx.beginPath();
	if (px <= 3) {
		// 解像度の低い画面では丸がにじんで隣とくっつくので、1px の隙間を残した四角にする
		const w = look.size < 1 ? px - 2 : px - 1;
		ctx.rect(0, 0, w, w);
	} else if (shape === "square") ctx.rect(px / 2 - r, px / 2 - r, r * 2, r * 2);
	else ctx.arc(px / 2, px / 2, r, 0, Math.PI * 2);
	ctx.fill();
	return c;
};

type Props = {
	grid: DotGrid;
	/** 点の間隔（画面の実ピクセル。整数） */
	dotPx: number;
	/** 点の間隔（LCD の座標の px） */
	pitch: number;
	shape: DotShape;
	accentColor: string;
	/** 消灯の点の色（濃さも含む） */
	offColor: string;
	/** 点の後ろの色。undefined = LCD の地のまま */
	background: string | undefined;
};

/** 全面に敷いた細かい点。消灯の点（offColor）を敷き、grid で点いている点をその上に重ねる */
export const DotField = ({ grid, dotPx, pitch, shape, accentColor, offColor, background }: Props) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;
		canvas.width = grid.cols * dotPx;
		canvas.height = grid.rows * dotPx;
		for (const v of Object.values(DOT)) {
			const pattern = ctx.createPattern(tile(dotPx, shape, LOOKS[v], v === DOT.ACCENT ? accentColor : v === DOT.OFF ? offColor : "white"), "repeat");
			if (!pattern) continue;
			ctx.fillStyle = pattern;
			ctx.beginPath();
			if (v === DOT.OFF) ctx.rect(0, 0, canvas.width, canvas.height);
			else
				grid.dots.forEach((dot, i) => {
					if (dot === v) ctx.rect((i % grid.cols) * dotPx, Math.floor(i / grid.cols) * dotPx, dotPx, dotPx);
				});
			ctx.fill();
		}
	}, [grid, dotPx, shape, accentColor, offColor]);
	return <canvas ref={ref} style={{ position: "absolute", inset: 0, width: grid.cols * pitch, height: grid.rows * pitch, background }} aria-hidden />;
};
