import { useContext, useEffect, useRef } from "react";
import { css } from "../../../../styled-system/css";
import { watchTilt, type Tilt } from "../../../shared/tilt";
import { useTune } from "../../../shared/tune/tune";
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

// まだら。傾きで変わらないので、つまみを動かしたときに1度だけテクスチャに描く。
// r = 漏れる光の強さ、g = 斑の濃さ、b = 色の位相、a = 斑の番号
const WEAR_FRAG = `${COMMON}
#define PHASE 12.0
uniform float wear;
uniform float seed;

// 不規則に散らばる斑。cell = 並びの間隔、density = 出る割合、soft = 縁のにじみ。
// 戻り値は x = 濃さ、y = その斑の番号（0〜1）
vec2 spots(vec2 p, float cell, float density, float soft) {
	vec2 i = floor(p / cell);
	vec2 best = vec2(0.0);
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = i + vec2(x, y);
		float h = hash(c + 0.5);
		if (h > density) continue;
		float k = hash(c + 19.1);
		vec2 d = p - (c + 0.15 + 0.7 * vec2(hash(c + 3.3), hash(c + 7.7))) * cell;
		// 小さいものほど多い。少しつぶれた向きもばらばら
		float r = cell * (0.14 + 0.46 * k * k);
		// 出る割合は場所で変わる。境目では、切れずに小さくなって消えるようにする
		r *= smoothstep(0.0, 0.3, 1.0 - h / density);
		float t = hash(c + 11.9) * 3.14;
		d = mat2(cos(t), sin(t), -sin(t), cos(t)) * d;
		d.x *= 1.0 + 0.7 * hash(c + 23.7);
		float v = 1.0 - smoothstep(r - soft, r + soft, length(d));
		if (v > best.x) best = vec2(v, hash(c + 29.3));
	}
	return best;
}

void main() {
	vec2 p = place();
	// 輪郭を不揃いに崩してから、大きさの違う斑を重ねる
	vec2 s = seed * vec2(37.7, 71.3) + p;
	vec2 rough = vec2(noise(s / 11.0), noise(s / 11.0 + 31.0)) - 0.5;
	vec2 fine = vec2(noise(s / 3.2 + 7.0), noise(s / 3.2 + 53.0)) - 0.5;
	// 傷みの濃いところと薄いところ。糊のはがれは縁から進むので、縁ほど濃い
	vec2 e = min(p, size - p);
	float edge = exp(-min(e.x, e.y) / 34.0);
	float area = fbm(s / 95.0) + edge * 0.22;
	float dense = smoothstep(0.36, 0.80, area + (wear - 0.5) * 0.7);

	// 面: 数は少なく、やや大きい。粒: 細かいほど数が多く、面のまわりにも離れたところにも散る
	vec2 big = spots(s + rough * 22.0 + fine * 4.0, 64.0, dense * 0.75, 2.6);
	vec2 mid = spots(s + rough * 9.0 + fine * 3.0 + 400.0, 25.0, dense * 0.42, 1.5);
	vec2 chip = spots(s + fine * 3.4 + 800.0, 10.5, 0.08 * wear + dense * 0.50, 0.9);
	vec2 dust = spots(s + fine * 1.6 + 1200.0, 4.8, 0.08 * wear + dense * 0.40, 0.7);
	float spot = max(max(big.x, mid.x), max(chip.x * 0.95, dust.x * 0.8));
	// 色の元は、いちばん上に見えている斑のもの
	float id = big.x > 0.5 ? big.y : mid.x > 0.5 ? mid.y : chip.x > 0.3 ? chip.y : dust.y;

	// フィルムの浮きの厚みとみなし、場所で色がゆっくりずれる。斑ごとの差は少しだけ
	float thick = noise(s / 48.0 + 9.0);
	float phase = id * 1.5 + thick * 8.0;
	// 斑の下に、ごく薄いにじみ
	float halo = dense * 0.13;
	float m = halo + spot * (0.22 + 0.26 * noise(s / 17.0 + 60.0) + 0.50 * id);
	gl_FragColor = vec4(m, spot, phase / PHASE, id);
}
`;

// 1枚の層で、下の LCD を「光が漏れて色が抜けた」状態にする。
// 出力は乗算済みアルファ: 結果 = rgb + 下の絵 × (1 - a)。
// 黒い地には rgb の色が漏れて見え、白い文字は (1 - a) で弱まって色が付く
const FRAG = `${COMMON}
#define PHASE 12.0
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

// 鏡の面に映る灯り。にじまないので、向きが合ったときだけ強く光る
float mirror(vec2 dir) {
	float v = 0.0;
	for (int i = 0; i < LAMPS; i++) {
		vec3 l = lampAt(i);
		vec2 d = dir - l.xy;
		v += l.z * exp(-dot(d, d) / 0.030);
	}
	return min(v, 1.0);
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

	vec4 f = texture2D(film, gl_FragCoord.xy / (size * px));
	if (wear > 0.0) {
		// 見る角度でも色がずれる
		float phase = f.b * PHASE + (tilt.x * 1.6 + (tilt.y - 0.8) * 1.2) * 2.0;
		vec3 violet = vec3(0.27, 0.12, 0.50);
		vec3 blue = vec3(0.09, 0.19, 0.54);
		vec3 magenta = vec3(0.40, 0.13, 0.38);
		vec3 col = mix(violet, blue, 0.5 + 0.5 * sin(phase));
		col = mix(col, magenta, 0.35 * smoothstep(0.55, 1.0, sin(phase * 0.7 + 2.0)));
		rgb += col * f.r * (1.0 - mesh * 0.25 * cell);
		// 偏光板が死んだところでは、液晶が向きを変えても明るさに出ない。表示は模様の下に残らず、欠ける
		a = mix(a, 1.0, f.g * mix(0.24 + 0.28 * f.a, 0.70 + 0.22 * f.a, cell));
	}

	if (glare > 0.0) {
		// 液晶パネルの反射。つや消しの偏光板なので、灯りの形は映らず、中心が明るく裾の長い光だまりになる
		// 浮いたフィルムは面が傾いているので、斑の縁で光を拾う向きがずれる
		vec2 texel = 1.0 / (size * px);
		vec2 uv = gl_FragCoord.xy * texel;
		vec2 bump = vec2(
			texture2D(film, uv + vec2(texel.x * 1.5, 0.0)).r - texture2D(film, uv - vec2(texel.x * 1.5, 0.0)).r,
			texture2D(film, uv - vec2(0.0, texel.y * 1.5)).r - texture2D(film, uv + vec2(0.0, texel.y * 1.5)).r
		) * step(0.001, wear);
		// この画素が鏡なら見える方向。端末を傾けると、その2倍動く
		vec2 dir = (p - size * 0.5) / size.x * 0.95 - dtilt * 2.0 + bump * 0.09;

		vec2 lobe = vec2(0.0);
		for (int i = 0; i < LAMPS; i++) {
			vec3 l = lampAt(i);
			lobe += lamp(dir, l.xy, l.z);
		}

		// 偏光板のこすり目（ごくうっすらした縦の筋）と、つや消しの粒のきらめき。粒は傾けると入れ替わる
		float brush = noise(vec2(p.x * 1.9 + p.y * 0.10, p.y * 0.035)) - 0.5;
		vec2 g = floor(gl_FragCoord.xy);
		float grain = pow(0.5 + 0.5 * sin(6.283 * hash(g) + dot(dtilt, vec2(hash(g + 5.1), hash(g + 9.4)) - 0.5) * 90.0), 14.0);

		// 枠より一段低いパネルなので、枠の影が落ちる。影も傾きでずれる
		float shade = smoothstep(-1.0, 13.0, -panel(p - vec2(2.0, 5.0) - dtilt * 14.0));
		shade = mix(0.25, 1.0, shade);

		// 正面に近い反射は灰緑、斜めになるほど偏光で琥珀から紫へ寄る
		float skew = length(dir - lampAt(0).xy);
		vec3 tint = mix(vec3(0.68, 0.82, 0.76), vec3(0.78, 0.68, 0.60), smoothstep(0.10, 0.50, skew));
		tint = mix(tint, vec3(0.46, 0.44, 0.86), smoothstep(0.40, 0.95, skew));

		float haze = lobe.x * (1.0 + brush * 0.05);
		vec3 light = tint * (haze * 0.34 + 0.035) + vec3(0.95, 0.98, 1.0) * lobe.y * 0.15;
		light += vec3(0.9, 0.95, 1.0) * grain * haze * 0.13;
		// 斑の中は偏光板が死んでいて、光が吸われずに奥の反射板まで届いて返る。
		// つや消しも効かないので、広がらずに鏡のように光る。フィルムの浮き方で面の向きが斑ごとに違い、傾けると順にキラッと光る
		float dead = f.g * step(0.001, wear) * glint;
		vec2 facet = (vec2(hash(vec2(f.a * 255.0, 3.0)), hash(vec2(f.a * 255.0, 8.0))) - 0.5) * 1.5;
		// 面の中のゆるいうねり
		vec2 w1 = p * 0.085 + 1.3 * sin(p.yx * 0.061 + f.a * 20.0);
		vec2 wave = 0.11 * vec2(sin(w1.x + w1.y * 0.6), cos(w1.y * 1.2 - w1.x * 0.7));
		float flash = mirror(dir + facet + wave);
		// 浮いた膜の虹色。強く光るところほど白く飛ぶ
		vec3 sheen = 0.55 + 0.45 * cos(f.b * PHASE + f.a * 6.0 + skew * 5.0 + vec3(0.0, 1.7, 3.6));
		vec3 spark = mix(sheen * vec3(0.75, 0.75, 1.0), vec3(0.95, 0.97, 1.0), smoothstep(0.25, 0.9, flash));
		light += dead * (spark * flash * 1.05 + mix(tint, sheen, 0.5) * haze * 0.22);
		light *= shade;
		// 表のガラスの縁。灯りのある側だけ細く光る
		vec2 n = normalize(vec2(panel(p + vec2(0.5, 0.0)) - panel(p - vec2(0.5, 0.0)), panel(p + vec2(0.0, 0.5)) - panel(p - vec2(0.0, 0.5))) + 1e-4);
		float rim = smoothstep(3.2, 1.6, inside) * smoothstep(0.2, 1.0, inside);
		float facing = pow(max(0.0, dot(n, normalize(vec2(-0.35, -0.8) + dtilt * 2.5))), 3.0);
		light += vec3(0.85, 0.92, 1.0) * rim * (0.06 + 0.55 * facing);

		rgb += light * glare;
		// 光が当たると、表示のコントラストが落ちる
		float wash = (haze * shade * mix(0.32, 0.42, cell) + dead * flash * shade * 0.5) * glare;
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

type Look = { w: number; h: number; px: number; wear: number; seed: number; glare: number; glint: number; cell: number };

/** まだらをテクスチャに描いておき、傾きを渡すと1枚描く関数を返す。WebGL が使えなければ null */
const prepare = (canvas: HTMLCanvasElement, { w, h, px, wear, seed, glare, glint, cell }: Look) => {
	const gl = canvas.getContext("webgl", { antialias: false });
	const spots = gl && compile(gl, WEAR_FRAG);
	const film = gl && compile(gl, FRAG);
	if (!gl || !spots || !film) return null;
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
		gl.useProgram(spots.program);
		gl.uniform2f(spots.at("size"), w, h);
		gl.uniform1f(spots.at("px"), px);
		gl.uniform1f(spots.at("wear"), wear);
		gl.uniform1f(spots.at("seed"), seed);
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
			gl.deleteProgram(spots.program);
			gl.deleteProgram(film.program);
		},
	};
};

/**
 * LCD の上に重ねる、古くなった偏光フィルムとガラス。
 * lcdWear = フィルムの劣化（紫・青のまだらに抜ける）、lcdGlare = 光の映り込み（傾きで動く）
 * onTilt には、描くたびにならした傾きを渡す
 */
export const LcdFilm = ({ onTilt }: { onTilt?: (t: Tilt) => void }) => {
	const { w, h, path } = useLcd();
	const { scale } = useContext(LayoutContext);
	const { lcdWear: wear, lcdWearSeed: seed, lcdGlare: glare, lcdGlint: glint, lcdCell: cell } = useTune();
	const ref = useRef<HTMLCanvasElement>(null);
	/** いま描いている傾き。つまみを動かして描き直すときも引き継ぐ */
	const shown = useRef<Tilt | null>(null);

	useEffect(() => {
		const canvas = ref.current;
		const px = scale * Math.min(3, window.devicePixelRatio);
		const film = canvas && prepare(canvas, { w, h, px, wear, seed, glare, glint, cell });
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
	}, [w, h, scale, wear, seed, glare, glint, cell, onTilt]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", inset: 0, pointerEvents: "none" })}
			style={{ width: w, height: h, clipPath: `path("${path}")` }}
			aria-hidden
		/>
	);
};
