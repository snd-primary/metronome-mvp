import { useContext, useEffect, useRef } from "react";
import { css } from "../../../../styled-system/css";
import { watchTilt, type Tilt } from "../../../shared/tilt";
import { useTune, type WearKind } from "../../../shared/tune/tune";
import { LayoutContext, useLcd } from "../layout";

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const COMMON = `
precision highp float;
uniform vec2 size;    // LCD の大きさ（LCD の座標）
uniform float px;     // LCD の 1 が何ピクセルか

vec2 place() { return vec2(gl_FragCoord.x, size.y * px - gl_FragCoord.y) / px; }

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.61;
	for (int i = 0; i < 3; i++) {
		v += a * noise(p);
		p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
		a *= 0.36;
	}
	return v;
}
`;

// AR コートの傷み。傾きで変わらないので、つまみを動かしたときに1度だけテクスチャに描く。
// r = コートが剥げた面、g = 剥げぎわ（コートが薄く残っている）、b = 擦り傷、a = 擦り傷の向き（0〜1 = 0〜180度）
const WEAR_FRAG = `${COMMON}
uniform float wear;
uniform float seed;
uniform float peel;      // 面の剥がれの量
uniform float scratch;   // 擦り傷の量

float detail(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 6; i++) {
		v += a * noise(p);
		p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
		a *= 0.55;
	}
	return v / 1.08;
}
vec2 turn(vec2 p, float t) { return vec2(cos(t) * p.x + sin(t) * p.y, cos(t) * p.y - sin(t) * p.x); }
float rnd(float n) { return hash(vec2(n, seed * 3.17 + 1.0)); }

// 飛び散った小さな剥げ
float flecks(vec2 p, float cell, float density) {
	vec2 i = floor(p / cell);
	float best = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = i + vec2(x, y);
		float h = hash(c + 0.5);
		if (h > density) continue;
		float k = hash(c + 19.1);
		vec2 d = p - (c + 0.15 + 0.7 * vec2(hash(c + 3.3), hash(c + 7.7))) * cell;
		float r = cell * (0.07 + 0.30 * k * k * k) * smoothstep(0.0, 0.3, 1.0 - h / density);
		best = max(best, 1.0 - smoothstep(r - 0.35, r + 0.35, length(d * vec2(1.0, 0.6 + 0.4 * k))));
	}
	return best;
}

void main() {
	vec2 p = place();
	vec2 s = p + seed * vec2(37.7, 71.3);
	vec2 rough = vec2(noise(s / 5.0), noise(s / 5.0 + 31.0)) - 0.5;

	// 剥がれの中心。手がよく触れる所や、挟まれて擦れた所から広がる
	vec2 at = size * vec2(0.34 + 0.40 * rnd(1.0), 0.34 + 0.34 * rnd(2.0));
	float lean = -0.75 + 0.7 * rnd(3.0);
	vec2 q = turn(p - at, lean) / size.x;
	float near = exp(-dot(q * vec2(1.7, 3.8), q * vec2(1.7, 3.8)));
	vec2 at2 = at + size * vec2(-0.16 + 0.1 * rnd(4.0), 0.24);
	vec2 q2 = turn(p - at2, lean - 0.3) / size.x;
	near = max(near, 0.9 * exp(-dot(q2 * vec2(3.6, 5.2), q2 * vec2(3.6, 5.2))));

	// つながった面。網のようにつながり、中に島が残って、輪郭は細かくちぎれる
	float amount = wear * peel;
	float mass = detail(s / 34.0 + rough * 0.14);
	vec2 bend = s / 21.0 + (mass - 0.5) * 2.2;
	float web = 1.0 - abs(2.0 * noise(bend + 50.0) - 1.0);
	web = max(web, 0.92 - abs(2.0 * noise(bend.yx * 1.7 + 80.0) - 1.0));
	float level = near * 0.80 + (web - 0.62) * 0.55 + (mass - 0.5) * 1.15 - mix(1.45, 0.38, sqrt(amount));
	// 液だれと拭き跡。面の近くから、上下に細く伸びる
	vec2 run = turn(s, 0.16 + rough.x * 0.02);
	float drip = noise(vec2(run.x / 4.2, run.y / 58.0)) * 0.65 + noise(vec2(run.x / 2.1, run.y / 30.0)) * 0.35;
	level = max(level, near * 0.62 + (drip - 0.5) * 1.5 + (mass - 0.5) * 0.7 - mix(1.45, 0.66, sqrt(amount)));

	// 縁の傷み。枠ぎわから細かく欠ける
	vec2 e = min(p, size - p);
	float rim = min(e.x, e.y);
	float chew = detail(s / vec2(13.0, 9.0) + 40.0);
	float side = 0.55 + 0.45 * noise(s / 60.0 + 90.0);
	level = max(level, exp(-rim / 7.0) * 0.80 * side + (chew - 0.5) * 1.5 - mix(0.95, 0.22, sqrt(wear)));

	float bare = smoothstep(0.0, 0.035, level) * step(0.001, wear);
	float thin = smoothstep(-0.055, 0.0, level) * (1.0 - smoothstep(0.02, 0.07, level)) * step(0.001, wear);

	// 飛び散り。剥がれた面のまわりと縁に多い
	float many = wear * (0.10 + 1.15 * near * peel + 0.45 * exp(-rim / 30.0) + 0.25 * scratch * noise(s / 40.0 + 5.0));
	bare = max(bare, flecks(s + rough * 4.0, 9.0, many * (0.18 + 0.37 * peel)));
	bare = max(bare, flecks(s + rough * 2.0 + 300.0, 4.2, many * 0.40) * 0.9);
	bare = max(bare, flecks(s + rough * 7.0 + 700.0, 17.0, many * 0.8 * peel));

	// 擦り傷。多くは横向きで少し弧を描き、一部は1か所に集まって交差する
	float line = 0.0, angle = 0.0;
	vec2 knot = size * vec2(0.62 + 0.2 * rnd(5.0), 0.26 + 0.2 * rnd(6.0));
	float count = 220.0 * wear * scratch;
	for (int i = 0; i < 220; i++) {
		float n = float(i) * 7.0 + 20.0;
		if (float(i) >= count) break;
		bool tight = rnd(n) < 0.30;
		vec2 c = tight ? knot + (vec2(rnd(n + 1.0), rnd(n + 2.0)) - 0.5) * size * vec2(0.26, 0.42) : size * vec2(rnd(n + 1.0), rnd(n + 2.0));
		float t = tight ? 1.57 + (rnd(n + 3.0) - 0.5) * 2.6 : (rnd(n + 3.0) - 0.5) * 0.6 + (rnd(n + 4.0) < 0.14 ? 1.45 : 0.0);
		float k = rnd(n + 5.0);
		float len = tight ? 4.0 + 26.0 * k : 3.0 + 62.0 * k * k * k;
		vec2 d = turn(p - c, t);
		if (abs(d.x) > len || abs(d.y) > 30.0) continue;
		d.y -= (rnd(n + 6.0) - 0.5) * 0.010 * d.x * d.x * (tight ? 0.4 : 1.0);
		// 両端が細く、ところどころ途切れる
		float w = (0.16 + 0.42 * rnd(n + 1.5) * rnd(n + 1.7)) * sqrt(max(0.0, 1.0 - d.x * d.x / (len * len)));
		float skip = (0.30 + 0.70 * noise(vec2(d.x * 0.11 + n * 3.0, n))) * smoothstep(0.12, 0.30, noise(vec2(d.x * 0.23 + n * 5.0, n + 9.0)));
		float v = (1.0 - smoothstep(w, w + 0.42, abs(d.y + (noise(vec2(d.x * 0.3, n)) - 0.5) * 0.9))) * skip * (0.50 + 0.50 * rnd(n + 2.5));
		if (v > line) { line = v; angle = t; }
	}
	gl_FragColor = vec4(bare, thin, line, fract(angle / 3.14159 + 1.0));
}
`;

// LCD の上に重ねる1枚の層。出力は乗算済みアルファ: 結果 = rgb + 下の絵 × (1 - a)。
// rgb は反射した光、a は表示を弱める量
const FRAG = `${COMMON}
uniform sampler2D film;
uniform vec2 tilt;    // 傾き（rad）
uniform float wear;
uniform float glare;
uniform float glint;
uniform float cell;     // 表示をパネルになじませる強さ
uniform float dots;     // 画素の間隔（ピクセル）

// 角の丸い四角までの距離（中は負）
float box(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// LCD の外形までの距離（lcdBg と同じ形: 角の丸み 48、右の辺は下へ行くほど 4.5 内側）
float panel(vec2 p) {
	float right = size.x - 4.5 * clamp((p.y - 48.0) / (size.y - 96.0), 0.0, 1.0);
	vec2 b = vec2(right, size.y) * 0.5;
	return box(p - b, b, 48.0);
}
// 部屋の灯り（xy = 向き、z = 強さ）。手に持つ角度のどこでも、どれかが近くにあるように散らしてある
#define LAMPS 5
vec3 lampAt(int i) {
	if (i == 0) return vec3(-0.16, -0.26, 1.0);
	if (i == 1) return vec3(1.05, -0.75, 0.7);
	if (i == 2) return vec3(-1.20, 0.55, 0.7);
	if (i == 3) return vec3(0.45, 1.25, 0.8);
	return vec3(-0.50, -1.60, 0.8);
}
// 灯り1つ分の反射。x = つや消しの面で広がった光だまり、y = 芯。こすり目と直角の向きに伸びる
vec2 lamp(vec2 dir, vec2 at, float power) {
	vec2 d = dir - at;
	d = mat2(0.94, -0.34, 0.34, 0.94) * d;
	d.x *= 0.62;
	float q = dot(d, d);
	float wide = 1.0 / (1.0 + q / 0.20);
	return power * vec2(wide * wide, exp(-q / 0.035));
}

void main() {
	vec2 p = place();
	vec3 rgb = vec3(0.0);
	float a = 0.0;

	float inside = -panel(p);
	// 外枠の線はパネルの外なので、触らない
	float body = smoothstep(1.2, 2.2, inside);
	vec2 dtilt = vec2(tilt.x, 0.8 - tilt.y);

	// 液晶そのもの。表示は光の窓なので真っ白にはならず、地も真っ黒にはならない。
	// 明るさは奥の光のムラと、見る角度で変わる（正面から外れるほど薄く、青く沈む）
	vec2 look = (p - size * 0.5) / size.x * 0.7 + dtilt * 1.3 + vec2(0.0, 0.10);
	float off = 1.0 - exp(-dot(look, look) * 1.6);
	float glow = noise(p / 130.0 + 3.0) * 0.6 + noise(p / 47.0 + 11.0) * 0.4;
	float dim = 0.10 + 0.18 * off + 0.12 * (0.5 - glow);
	vec3 ground = mix(vec3(0.062, 0.072, 0.070), vec3(0.050, 0.052, 0.098), off) * (0.65 + 0.7 * glow);
	// 画素のすき間。光っているところほど、はっきり見える
	vec2 gap = step(dots - 1.0, mod(floor(gl_FragCoord.xy), dots));
	float mesh = max(gap.x, gap.y);
	dim = mix(dim, 1.0, mesh * 0.27);
	ground *= 1.0 - mesh * 0.30;
	rgb += ground * cell * body;
	a = dim * cell * body;

	// AR コートの傷み。剥げても液晶は無事なので、表示は欠けない。違うのは光の返し方だけ
	vec4 f = texture2D(film, gl_FragCoord.xy / (size * px)) * step(0.001, wear);
	// 灯りがなくても、剥げたガラスは部屋の明るさを白っぽく返す
	rgb += body * glint * (vec3(0.105, 0.108, 0.118) * f.r + vec3(0.070, 0.058, 0.048) * f.g + vec3(0.170, 0.175, 0.195) * f.b);

	if (glare > 0.0) {
		// この画素が鏡なら見える方向。端末を傾けると、その2倍動く
		vec2 dir = (p - size * 0.5) / size.x * 0.95 - dtilt * 2.0;

		vec2 lobe = vec2(0.0);
		vec2 toward = vec2(1e-4);
		for (int i = 0; i < LAMPS; i++) {
			vec3 l = lampAt(i);
			vec2 v = lamp(dir, l.xy, l.z);
			lobe += v;
			toward += (l.xy - dir) * v.x;
		}

		// 枠より一段低いパネルなので、枠の影が落ちる。影も傾きでずれる
		float shade = smoothstep(-1.0, 13.0, -panel(p - vec2(2.0, 5.0) - dtilt * 14.0));
		shade = mix(0.25, 1.0, shade);

		// コートが残っているところ: 反射は弱く、青から紫に色づく。角度がつくと、わずかに赤へ寄る
		float skew = length(dir - lampAt(0).xy);
		vec3 coat = mix(vec3(0.22, 0.27, 0.48), vec3(0.31, 0.25, 0.47), smoothstep(0.10, 0.55, skew));
		coat = mix(coat, vec3(0.38, 0.22, 0.28), 0.6 * smoothstep(0.55, 1.10, skew));
		float haze = lobe.x;
		vec3 light = coat * (haze * 0.40 + 0.030 + lobe.y * 0.10);
		// 剥げたところ: 素のガラスなので、同じ光を色づけずに何倍も強く返す。
		// 強さは光の中心からの距離だけで決まる
		float dull = pow(min(haze, 1.0), 1.25);
		light = mix(light, vec3(0.70, 0.78, 0.82) * (dull * 0.50 * glint + 0.03), f.r);
		// 剥げぎわは、薄く残ったコートが黄みがかる
		light += vec3(0.62, 0.50, 0.32) * f.g * dull * 0.34 * glint;
		// 擦り傷: 光の中心を囲む向きの傷ほど、よく光る
		float t = f.a * 3.14159;
		float across = abs(dot(vec2(-sin(t), cos(t)), normalize(toward)));
		light += vec3(0.86, 0.92, 1.0) * f.b * dull * (0.34 + 0.66 * across * across) * glint;
		light *= shade;
		// 表のガラスの縁。灯りのある側だけ細く光る
		vec2 n = normalize(vec2(panel(p + vec2(0.5, 0.0)) - panel(p - vec2(0.5, 0.0)), panel(p + vec2(0.0, 0.5)) - panel(p - vec2(0.0, 0.5))) + 1e-4);
		float rim = smoothstep(3.2, 1.6, inside) * smoothstep(0.2, 1.0, inside);
		float facing = pow(max(0.0, dot(n, normalize(vec2(-0.35, -0.8) + dtilt * 2.5))), 3.0);
		light += vec3(0.85, 0.92, 1.0) * rim * (0.06 + 0.55 * facing);

		rgb += light * glare;
		// 光が当たると、表示のコントラストが落ちる
		float wash = (haze * mix(0.26, 0.34, cell) + f.r * dull * glint * 0.16) * shade * glare;
		a = mix(a, 1.0, clamp(wash, 0.0, 0.85));
	}

	// 暗い階調の縞を散らす
	rgb += (hash(gl_FragCoord.xy + 3.7) - 0.5) / 255.0;
	gl_FragColor = vec4(max(rgb, 0.0), a);
}
`;

/** 画面いっぱいに塗るプログラム。戻り値の use で切り替えて、uniform の場所を引く */
const compile = (gl: WebGLRenderingContext, frag: string) => {
	const program = gl.createProgram();
	for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
		const shader = gl.createShader(type);
		if (!shader) return null;
		gl.shaderSource(shader, src);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.bindAttribLocation(program, 0, "a");
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		console.error("LcdFilm:", gl.getProgramInfoLog(program));
		return null;
	}
	return { program, at: (name: string) => gl.getUniformLocation(program, name) };
};

type Look = {
	w: number;
	h: number;
	px: number;
	wear: number;
	seed: number;
	kind: WearKind;
	glare: number;
	glint: number;
	cell: number;
};

/** 傷み方ごとの、面の剥がれと擦り傷の割合 */
const WEAR_MIX: Record<WearKind, { peel: number; scratch: number }> = {
	peel: { peel: 1, scratch: 0.12 },
	scratch: { peel: 0.12, scratch: 1 },
	mix: { peel: 0.7, scratch: 0.7 },
};

/** コートの傷みをテクスチャに描いておき、傾きを渡すと1枚描く関数を返す。WebGL が使えなければ null */
const prepare = (canvas: HTMLCanvasElement, { w, h, px, wear, seed, glare, glint, cell, kind }: Look) => {
	const gl = canvas.getContext("webgl", { antialias: false });
	const worn = gl && compile(gl, WEAR_FRAG);
	const film = gl && compile(gl, FRAG);
	if (!gl || !worn || !film) return null;
	canvas.width = Math.round(w * px);
	canvas.height = Math.round(h * px);
	gl.viewport(0, 0, canvas.width, canvas.height);

	const quad = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, quad);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
	for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);

	if (wear > 0) {
		const target = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, target);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		gl.useProgram(worn.program);
		gl.uniform2f(worn.at("size"), w, h);
		gl.uniform1f(worn.at("px"), px);
		gl.uniform1f(worn.at("wear"), wear);
		gl.uniform1f(worn.at("seed"), seed);
		gl.uniform1f(worn.at("peel"), WEAR_MIX[kind].peel);
		gl.uniform1f(worn.at("scratch"), WEAR_MIX[kind].scratch);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.deleteFramebuffer(target);
	}

	gl.useProgram(film.program);
	gl.uniform2f(film.at("size"), w, h);
	gl.uniform1f(film.at("px"), px);
	gl.uniform1f(film.at("wear"), wear);
	gl.uniform1f(film.at("glare"), glare);
	gl.uniform1f(film.at("glint"), glint);
	gl.uniform1f(film.at("cell"), cell);
	gl.uniform1f(film.at("dots"), Math.max(3, Math.round(1.5 * px)));
	const tilt = film.at("tilt");
	return {
		draw: (t: Tilt) => {
			gl.uniform2f(tilt, t.x, t.y);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		dispose: () => {
			gl.deleteTexture(texture);
			gl.deleteBuffer(quad);
			gl.deleteProgram(worn.program);
			gl.deleteProgram(film.program);
		},
	};
};

/**
 * LCD の上に重ねる、表のガラスと、その AR（反射防止）コート。
 * lcdWear = コートの傷み（剥がれ・擦り傷）、lcdGlare = 光の反射（傾きで動く）
 * onTilt には、描くたびにならした傾きを渡す
 */
export const LcdFilm = ({ onTilt }: { onTilt?: (t: Tilt) => void }) => {
	const { w, h, path } = useLcd();
	const { scale } = useContext(LayoutContext);
	const { lcdWear: wear, lcdWearSeed: seed, lcdWearKind: kind, lcdGlare: glare, lcdGlint: glint, lcdCell: cell } = useTune();
	const ref = useRef<HTMLCanvasElement>(null);
	/** いま描いている傾き。つまみを動かして描き直すときも引き継ぐ */
	const shown = useRef<Tilt | null>(null);

	useEffect(() => {
		const canvas = ref.current;
		const px = scale * Math.min(3, window.devicePixelRatio);
		const film = canvas && prepare(canvas, { w, h, px, wear, seed, kind, glare, glint, cell });
		if (!film) return;

		let target: Tilt = { x: 0, y: 0 };
		let raf = 0;
		// センサーの細かい揺れをならして追いかける。落ち着いたら止めて、電池を使わない
		const frame = () => {
			const s = shown.current ?? target;
			const dx = target.x - s.x;
			const dy = target.y - s.y;
			const settled = Math.abs(dx) + Math.abs(dy) < 0.001;
			const next = settled ? target : { x: s.x + dx * 0.18, y: s.y + dy * 0.18 };
			shown.current = next;
			film.draw(next);
			onTilt?.(next);
			raf = settled ? 0 : requestAnimationFrame(frame);
		};
		const stop = watchTilt((t) => {
			// 止まっているあいだの、手の震えほどの動きでは描き直さない
			if (!raf && shown.current && Math.abs(t.x - target.x) + Math.abs(t.y - target.y) < 0.004) return;
			target = t;
			if (!raf) raf = requestAnimationFrame(frame);
		});
		return () => {
			stop();
			cancelAnimationFrame(raf);
			film.dispose();
		};
	}, [w, h, scale, wear, seed, kind, glare, glint, cell, onTilt]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", inset: 0, pointerEvents: "none" })}
			style={{ width: w, height: h, clipPath: `path("${path}")` }}
			aria-hidden
		/>
	);
};
