import type { BeatLevel } from "../../../metronome/model/params";
import type { IndicatorStyle } from "../../../../shared/tune/tune";

/** 点の状態。OFF 以外は、敷いてある消灯の点の上に重ねて描く（見た目は DotField.tsx） */
export const DOT = {
	OFF: 0,
	/** まだ鳴っていないセルの枠・仕切り */
	LINE: 1,
	/** 点灯 */
	LIT: 2,
	/** 点灯（Rest 中）。点を小さくして網点の階調にする */
	REST: 3,
	/** 無音の拍の塗り、過ぎたセルの残り */
	DIM: 4,
	/** アクセント色（brushAccent のとき） */
	ACCENT: 5,
} as const;
export type Dot = (typeof DOT)[keyof typeof DOT];

export type DotGrid = { cols: number; rows: number; dots: Uint8Array };

export const createGrid = (cols: number, rows: number): DotGrid => ({ cols, rows, dots: new Uint8Array(cols * rows) });

const put = (g: DotGrid, c: number, r: number, v: Dot) => {
	if (c >= 0 && c < g.cols && r >= 0 && r < g.rows) g.dots[r * g.cols + c] = v;
};
const rect = (g: DotGrid, c: number, r: number, w: number, h: number, v: Dot) => {
	for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) put(g, x, y, v);
};
/** 破線。2点ごとに点けたり消したりする */
const dash = (c: number, r: number) => (((c + r) % 4) + 4) % 4 < 2;
/** 1点の太さの枠 */
const frame = (g: DotGrid, c: number, r: number, w: number, h: number, v: Dot, dashed: boolean) => {
	for (let y = r; y < r + h; y++)
		for (let x = c; x < c + w; x++)
			if ((x === c || x === c + w - 1 || y === r || y === r + h - 1) && (!dashed || dash(x, y))) put(g, x, y, v);
};

/** 3×5 の数字 */
const GLYPHS: Record<string, string[]> = {
	0: ["111", "101", "101", "101", "111"],
	1: ["010", "110", "010", "010", "111"],
	2: ["111", "001", "111", "100", "111"],
	3: ["111", "001", "111", "001", "111"],
	4: ["101", "101", "111", "001", "001"],
	5: ["111", "100", "111", "001", "111"],
	6: ["111", "100", "111", "101", "111"],
	7: ["111", "001", "001", "001", "001"],
	8: ["111", "101", "111", "101", "111"],
	9: ["111", "101", "111", "001", "111"],
};
const text = (g: DotGrid, s: string, c: number, r: number, v: Dot) =>
	[...s].forEach((ch, i) =>
		GLYPHS[ch]?.forEach((row, y) => [...row].forEach((on, x) => on === "1" && put(g, c + i * 4 + x, r + y, v))),
	);

export type Beats = {
	beatsPerBar: number;
	subdivision: number;
	levels: BeatLevel[];
	/** 小節内の現在の tick。再生前は -1 */
	tick: number;
	isRest: boolean;
	/** 強拍の印と頭のセルにアクセント色を使う */
	colored: boolean;
};

/** b 番目の拍の、点の状態の選び方 */
const beatDots = (p: Beats, b: number) => {
	const level = p.levels[b] ?? "normal";
	const accent = level === "accent";
	const mute = level === "mute";
	const lit: Dot = mute ? DOT.DIM : p.isRest ? DOT.REST : DOT.LIT;
	const mark: Dot = p.colored ? DOT.ACCENT : DOT.LIT;
	return {
		accent,
		mute,
		mark,
		/** この拍の頭から数えた現在の tick */
		local: p.tick - b * p.subdivision,
		fill: (s: number): Dot => (s === 0 && accent && p.colored && !p.isRest ? DOT.ACCENT : lit),
	};
};

/** 2や4で割れない分割（3連・5連・6連）か */
const isTuplet = (n: number) => n > 1 && (n & (n - 1)) !== 0;

/** 長さ len を n 個に割る。gap 点ずつ空け、割り切れない分は1点ずつ散らす */
const split = (len: number, n: number, gap: number) => {
	const at = (i: number) => Math.round((i * (len + gap)) / n);
	return Array.from({ length: n }, (_, i) => ({ at: at(i), len: at(i + 1) - gap - at(i) }));
};
/** セルの間は1点空ける。入りきらないほど細かいときは詰める */
const cellsOf = (len: number, n: number) => split(len, n, len >= n * 2 - 1 ? 1 : 0);

export type BarOptions = {
	style: Exclude<IndicatorStyle, "donut">;
	/** セルの上端の行と高さ */
	top: number;
	h: number;
	tuplet: boolean;
	numbers: boolean;
};

/** 横に並べる拍の、左端の列と幅。拍の幅はそろえ、余りは左右に分ける */
export const barColumns = (cols: number, beats: number) => {
	const gap = beats > 8 ? 2 : 4;
	const w = Math.floor((cols - (beats - 1) * gap) / beats);
	const left = Math.floor((cols - w * beats - gap * (beats - 1)) / 2);
	return Array.from({ length: beats }, (_, b) => ({ at: left + b * (w + gap), w }));
};

/** 拍を横に並べる見せ方（donut 以外のすべて） */
export const paintBars = (g: DotGrid, p: Beats, o: BarOptions) => {
	const n = p.subdivision;
	barColumns(g.cols, p.beatsPerBar).forEach(({ at: x, w }, b) => {
		const { accent, mute, mark, local, fill } = beatDots(p, b);
		const { top, h, style } = o;
		// 強拍の印: 拍の上に2点の太さの線
		if (accent) rect(g, x, top - 4, w, 2, mark);
		if (o.numbers) text(g, String(b + 1).padStart(2, "0"), x, top - 11, DOT.LINE);
		if (o.tuplet && isTuplet(n)) {
			// 連符の括弧と数字: 拍の下
			const line = mute ? DOT.DIM : DOT.LIT;
			const y = top + h + 1;
			rect(g, x, y, 1, 3, line);
			rect(g, x + w - 1, y, 1, 3, line);
			rect(g, x, y + 3, w, 1, line);
			const c = x + Math.floor((w - 3) / 2);
			rect(g, c - 1, y + 1, 5, 5, DOT.OFF);
			text(g, String(n), c, y + 1, line);
		}

		if (style === "segment") {
			// 1拍 = 1本の枠。中を分割数で区切って塗っていく
			frame(g, x, top, w, h, mute ? DOT.LINE : accent ? mark : DOT.LIT, mute);
			cellsOf(w - 2, n).forEach((cell, s) => {
				const cx = x + 1 + cell.at;
				if (s <= local) rect(g, cx, top + 1, cell.len, h - 2, fill(s));
				else if (s > 0) for (let r = top + 1; r < top + h - 1; r++) if (!mute || dash(0, r)) put(g, cx - 1, r, DOT.LINE);
			});
		} else if (style === "meter") {
			// セルを縦に積み、下から点灯する
			split(h, n, 2).forEach((cell, i) => {
				const s = n - 1 - i;
				if (s <= local) rect(g, x, top + cell.at, w, cell.len, fill(s));
				else frame(g, x, top + cell.at, w, cell.len, DOT.LINE, mute);
			});
		} else if (style === "ruler") {
			// 目盛りの位置が、拍の中の実際のタイミング。いま鳴った目盛りだけ太く最後まで伸びる
			for (let c = x; c < x + w; c++) if (!mute || dash(c, 0)) put(g, c, top + h - 1, DOT.LINE);
			for (let s = 0; s < n; s++) {
				const lit = s <= local;
				const now = s === local;
				const len = Math.round(h * (now ? 1 : lit ? 0.72 : s === 0 ? 0.38 : 0.22));
				rect(g, x + Math.round((w * s) / n), top + h - len, now ? 2 : 1, len, lit ? fill(s) : DOT.LINE);
			}
		} else if (style === "bars" || style === "fill") {
			// 独立したセルを並べる。bars は幅を抑えて散らし、fill は拍の幅いっぱいに伸ばす
			split(w, n, w >= n * 4 ? 2 : w >= n * 2 - 1 ? 1 : 0).forEach((cell, s) => {
				const cw = style === "bars" ? Math.min(7, cell.len) : cell.len;
				const cx = x + (n > 1 && style === "bars" ? Math.round((s * (w - cw)) / (n - 1)) : cell.at + ((cell.len - cw) >> 1));
				if (s <= local) rect(g, cx, top, cw, h, fill(s));
				else frame(g, cx, top, cw, h, DOT.LINE, mute);
			});
		} else {
			// matrix 系: 枠なし。level は高さで強さを表し、trail は過ぎたセルを暗く残す
			cellsOf(w, n).forEach((cell, s) => {
				const ratio = style !== "matrix-level" ? 1 : s > 0 ? 0.4 : accent ? 1 : 0.7;
				const ch = Math.round(h * ratio);
				const v = s > local ? DOT.DIM : style === "matrix-trail" && s < local ? DOT.LINE : fill(s);
				rect(g, x + cell.at, top + h - ch, cell.len, ch, v);
			});
		}
	});
};

/** 1拍 = 1つの輪。centers と size は点を単位にした位置と直径 */
export const paintDonuts = (g: DotGrid, p: Beats, o: { size: number; centers: { x: number; y: number }[]; corner: number }) => {
	// どの輪も同じ形になるよう、中心を点の上に置く
	const R = Math.floor((o.size - 1) / 2) + 0.5;
	const outer = R - 3;
	const inner = R * 0.38;
	const gap = Math.max(0.6, R * 0.04);
	const corner = (o.corner / 100) * R * 2;
	const n = p.subdivision;
	const step = (Math.PI * 2) / n;
	const reach = Math.ceil(R);
	const dashes = Math.max(8, Math.round((R * Math.PI) / 3));
	o.centers.forEach((center, b) => {
		const { accent, mute, mark, local, fill } = beatDots(p, b);
		const cx = Math.floor(center.x);
		const cy = Math.floor(center.y);
		for (let y = -reach; y <= reach; y++)
			for (let x = -reach; x <= reach; x++) {
				const d = Math.hypot(x, y);
				const a = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
				// 外周の輪。強拍は2点の太さ、無音の拍は角度で等分した破線
				if (d <= R && d > R - (accent ? 2 : 1)) {
					if (!mute || Math.floor((a / (Math.PI * 2)) * dashes * 2) % 2 === 0) put(g, cx + x, cy + y, mute ? DOT.LINE : accent ? mark : DOT.LIT);
					continue;
				}
				// セル: 12時から時計回り。縁までの距離で、枠と中身を分ける
				const s = Math.min(n - 1, Math.floor(a / step));
				const near = Math.min(a - s * step, (s + 1) * step - a);
				const side = n === 1 ? Infinity : (near < Math.PI / 2 ? d * Math.sin(near) : d) - gap;
				const radial = outer - d;
				const edge = Math.min(side, radial, d - inner);
				if (edge < 0) continue;
				// 角丸は外側の角だけ（内側の角も丸めると、点の粗さでは波打って見える）
				if (side < corner && radial < corner && Math.hypot(corner - side, corner - radial) > corner) continue;
				if (s <= local) put(g, cx + x, cy + y, fill(s));
				else if (edge < 1) put(g, cx + x, cy + y, mute ? DOT.DIM : DOT.LINE);
			}
	});
};
