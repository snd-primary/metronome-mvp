import { DIAL, DIAL_R, HOLE_R, holes, playButton, tapButton } from "./assets/shapes";
import type { Layout } from "./layout";

/** 1px（face の座標）を何分割して計算するか */
const RES = 2;
/** 縁からこの距離まで計算する。丸みの半径はこれより小さくする。シェーダーの REACH と同じ値 */
const REACH = 4;
/** スピーカーの穴は小さいので、丸みも小さくする */
const HOLE_EDGE = 0.42;

export type EdgeMap = { w: number; h: number; data: Uint8Array };

type Place = { x: number; y: number };

/** 折れ線の1本。a から e だけ進む。na, nb = 両端での面の向き、va, vb = 両端の角の向き（隣の線との真ん中） */
type Segment = { a: Place; e: Place; na: Place; nb: Place; va: Place; vb: Place };

/** 弧を折れ線にするときの、1本の長さ */
const ARC_STEP = 1;

/** 外形パス（M H V L A Z の絶対座標、弧は正円だけ）を折れ線にする */
const flatten = (d: string, at: Place) => {
	const pts: Place[] = [];
	let x = 0;
	let y = 0;
	const to = (nx: number, ny: number) => {
		if (!pts.length || Math.hypot(nx - x, ny - y) > 1e-3) pts.push({ x: nx + at.x, y: ny + at.y });
		x = nx;
		y = ny;
	};
	for (const [, cmd, args] of d.matchAll(/([MHVLA])([^MHVLAZ]*)/g)) {
		const v = (args.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
		if (cmd === "H") to(v[0], y);
		else if (cmd === "V") to(x, v[0]);
		else if (cmd !== "A") to(v[0], v[1]);
		else {
			const [r, , , large, sweep, bx, by] = v;
			const dx = bx - x;
			const dy = by - y;
			const chord = Math.hypot(dx, dy);
			// 中心は、弦の中点から弦と直角にずれた所
			const off = (Math.sqrt(Math.max(0, r * r - (chord * chord) / 4)) / chord) * (large === sweep ? -1 : 1);
			const cx = x + dx / 2 - dy * off;
			const cy = y + dy / 2 + dx * off;
			const from = Math.atan2(y - cy, x - cx);
			let turn = Math.atan2(by - cy, bx - cx) - from;
			if (sweep && turn < 0) turn += Math.PI * 2;
			if (!sweep && turn > 0) turn -= Math.PI * 2;
			const n = Math.ceil((Math.abs(turn) * r) / ARC_STEP);
			for (let i = 1; i < n; i++) to(cx + r * Math.cos(from + (turn * i) / n), cy + r * Math.sin(from + (turn * i) / n));
			to(bx, by);
		}
	}
	const first = pts[0];
	const last = pts[pts.length - 1];
	if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-3) pts.pop();
	return pts;
};

/** 外形パスを折れ線にして、線ごとに「穴から金属へ」の向きを両端に付ける */
const trace = (d: string, at: Place): Segment[] => {
	const pts = flatten(d, at);
	const n = pts.length;
	const next = (i: number) => pts[(i + 1) % n];
	const turn = pts.reduce((sum, p, i) => sum + p.x * next(i).y - next(i).x * p.y, 0) > 0 ? 1 : -1;
	const normals = pts.map((p, i) => {
		const q = next(i);
		const l = Math.hypot(q.x - p.x, q.y - p.y);
		return { x: ((q.y - p.y) / l) * turn, y: ((p.x - q.x) / l) * turn };
	});
	const middle = (p: Place, q: Place) => {
		const l = Math.hypot(p.x + q.x, p.y + q.y) || 1;
		return { x: (p.x + q.x) / l, y: (p.y + q.y) / l };
	};
	/** 隣の線となめらかにつなぐ。折れ線の継ぎ目が、縁の光に出ないようにする。本当の角（とがった所）はつながない */
	const isSmooth = (p: Place, q: Place) => p.x * q.x + p.y * q.y > 0.9;
	return pts.map((a, i) => {
		const own = normals[i];
		const before = normals[(i + n - 1) % n];
		const after = normals[(i + 1) % n];
		const va = middle(own, before);
		const vb = middle(own, after);
		const e = { x: next(i).x - a.x, y: next(i).y - a.y };
		return { a, e, na: isSmooth(own, before) ? va : own, nb: isSmooth(own, after) ? vb : own, va, vb };
	});
};

/**
 * face に開けた穴（LCD・ダイアル・ボタン・スピーカー）の縁の形。画素ごとに、縁からの距離と、丸みの向きを入れる。
 * R, G = 面の傾き（穴の側へ倒れる向き。長さ 1 = 真横を向く）、B = 縁からの距離（金属の側が正）。
 * 画面の外周は形が単純なので、シェーダーの中で計算する
 */
export const edgeMap = ({ w: faceW, h: faceH, x: partsX, stretch, controlsY }: Layout, lcd: { left: number; top: number; path: string }, radius: number): EdgeMap => {
	const w = Math.ceil(faceW * RES);
	const h = Math.ceil(faceH * RES);
	const depth = new Float32Array(w * h).fill(NaN);
	const nx = new Float32Array(w * h);
	const ny = new Float32Array(w * h);

	/** 1画素に、縁からの距離 d と金属へ向かう向きを書く。いちばん近い縁が勝つ */
	const put = (i: number, d: number, x: number, y: number, r: number) => {
		if (Math.abs(d) >= REACH || Math.abs(d) >= Math.abs(depth[i])) return;
		const lean = r > 0 ? Math.min(1, Math.max(0, 1 - d / r)) : 0;
		depth[i] = d;
		nx[i] = -x * lean;
		ny[i] = -y * lean;
	};
	/** 範囲の近くの画素を順に見る */
	const near = (x0: number, y0: number, x1: number, y1: number, visit: (i: number, x: number, y: number) => void) => {
		const l = Math.max(0, Math.floor((x0 - REACH) * RES));
		const r = Math.min(w - 1, Math.ceil((x1 + REACH) * RES));
		const b = Math.min(h - 1, Math.ceil((y1 + REACH) * RES));
		for (let py = Math.max(0, Math.floor((y0 - REACH) * RES)); py <= b; py++)
			for (let px = l; px <= r; px++) visit(py * w + px, (px + 0.5) / RES, (py + 0.5) / RES);
	};

	const controls = { x: partsX, y: controlsY };
	const shapes: [string, Place][] = [
		[lcd.path, { x: lcd.left, y: lcd.top }],
		[playButton(stretch), controls],
		[tapButton(stretch), controls],
	];
	for (const [d, at] of shapes) {
		for (const { a, e, na, nb, va, vb } of trace(d, at)) {
			const ll = e.x * e.x + e.y * e.y;
			near(Math.min(a.x, a.x + e.x), Math.min(a.y, a.y + e.y), Math.max(a.x, a.x + e.x), Math.max(a.y, a.y + e.y), (i, x, y) => {
				const t = Math.min(1, Math.max(0, ((x - a.x) * e.x + (y - a.y) * e.y) / ll));
				const dx = x - a.x - e.x * t;
				const dy = y - a.y - e.y * t;
				const dist = Math.hypot(dx, dy);
				if (t > 0 && t < 1) {
					const mx = na.x + (nb.x - na.x) * t;
					const my = na.y + (nb.y - na.y) * t;
					const l = Math.hypot(mx, my);
					put(i, dx * mx + dy * my < 0 ? -dist : dist, mx / l, my / l, radius);
					return;
				}
				// 角がいちばん近い所。角を中心に、放射状に倒れる
				const v = t > 0 ? vb : va;
				const side = dx * v.x + dy * v.y < 0 ? -1 : 1;
				if (dist > 0.05) put(i, dist * side, (dx / dist) * side, (dy / dist) * side, radius);
				else put(i, dist * side, v.x, v.y, radius);
			});
		}
	}
	const circle = (cx: number, cy: number, r: number, edge: number) => {
		const visit = (i: number, x: number, y: number) => {
			const l = Math.hypot(x - cx, y - cy) || 1;
			put(i, l - r, (x - cx) / l, (y - cy) / l, edge);
		};
		near(cx - r, cy - r, cx + r, cy + r, visit);
	};
	circle(DIAL.x + partsX, DIAL.y + controlsY, DIAL_R, radius);
	for (const { x, y } of holes(stretch)) circle(x + partsX, y + controlsY, HOLE_R, radius * HOLE_EDGE);

	// 縁から遠い画素は、穴の中か金属かだけを、塗りつぶした絵から決める
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const g = canvas.getContext("2d", { willReadFrequently: true });
	if (g) {
		for (const [d, at] of shapes) {
			g.setTransform(RES, 0, 0, RES, at.x * RES, at.y * RES);
			g.fill(new Path2D(d));
		}
		g.setTransform(RES, 0, 0, RES, partsX * RES, controlsY * RES);
		g.beginPath();
		g.arc(DIAL.x, DIAL.y, DIAL_R, 0, Math.PI * 2);
		g.fill();
	}
	const inside = g?.getImageData(0, 0, w, h).data;

	const data = new Uint8Array(w * h * 4);
	for (let i = 0; i < depth.length; i++) {
		const d = Number.isNaN(depth[i]) ? (inside?.[i * 4 + 3] ? -REACH : REACH) : depth[i];
		data[i * 4] = Math.round(127.5 + nx[i] * 127);
		data[i * 4 + 1] = Math.round(127.5 + ny[i] * 127);
		data[i * 4 + 2] = Math.round(127.5 + (d / REACH) * 127);
		data[i * 4 + 3] = 255;
	}
	return { w, h, data };
};
