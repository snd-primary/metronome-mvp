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
// r = 漏れる光の強さ、g = 下の絵を弱める量、b = 色の位相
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
	float fade = clamp(halo * 0.5 + spot * (0.24 + 0.28 * id), 0.0, 0.75);
	gl_FragColor = vec4(m, fade, phase / PHASE, 1.0);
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

// 角の丸い四角までの距離（中は負）
float box(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
	vec2 p = place();
	vec3 rgb = vec3(0.0);
	float a = 0.0;

	if (wear > 0.0) {
		vec4 f = texture2D(film, gl_FragCoord.xy / (size * px));
		// 見る角度でも色がずれる
		float phase = f.b * PHASE + (tilt.x * 1.6 + (tilt.y - 0.8) * 1.2) * 2.0;
		vec3 violet = vec3(0.27, 0.12, 0.50);
		vec3 blue = vec3(0.09, 0.19, 0.54);
		vec3 magenta = vec3(0.40, 0.13, 0.38);
		vec3 col = mix(violet, blue, 0.5 + 0.5 * sin(phase));
		col = mix(col, magenta, 0.35 * smoothstep(0.55, 1.0, sin(phase * 0.7 + 2.0)));
		rgb += col * f.r;
		a = f.g;
	}

	if (glare > 0.0) {
		// 映り込み: 鏡なので、端末を傾けた角度の2倍だけ動く。まわりに窓が等間隔に並んでいるとみなす
		vec2 r = (p - size * 0.5) / size.x * 0.9 + vec2(-tilt.x, tilt.y - 0.8) * 2.0;
		r.x += r.y * 0.45;
		vec2 cell = vec2(1.45, 1.3);
		vec2 w = mod(r + vec2(0.28, 0.22) + cell * 0.5, cell) - cell * 0.5;
		// 窓は桟で2枚に分かれている。表面のつや消しで輪郭はにじむ
		float pane = min(box(w - vec2(-0.17, 0.0), vec2(0.15, 0.27), 0.03), box(w - vec2(0.17, 0.0), vec2(0.15, 0.27), 0.03));
		float win = 1.0 - smoothstep(-0.03, 0.035, pane);
		float bloom = exp(-max(box(w, vec2(0.32, 0.27), 0.05), 0.0) * 5.0);
		float grain = 0.9 + 0.2 * hash(floor(gl_FragCoord.xy));
		vec3 light = vec3(0.80, 0.90, 1.0) * (win * (0.12 + 0.10 * (0.5 - w.y)) + bloom * 0.07 + 0.012) * grain;
		rgb += light * glare;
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

type Look = { w: number; h: number; px: number; wear: number; seed: number; glare: number };

/** まだらをテクスチャに描いておき、傾きを渡すと1枚描く関数を返す。WebGL が使えなければ null */
const prepare = (canvas: HTMLCanvasElement, { w, h, px, wear, seed, glare }: Look) => {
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
 */
export const LcdFilm = () => {
	const { w, h, path } = useLcd();
	const { scale } = useContext(LayoutContext);
	const { lcdWear: wear, lcdWearSeed: seed, lcdGlare: glare } = useTune();
	const ref = useRef<HTMLCanvasElement>(null);
	/** いま描いている傾き。つまみを動かして描き直すときも引き継ぐ */
	const shown = useRef<Tilt | null>(null);

	useEffect(() => {
		const canvas = ref.current;
		const px = scale * Math.min(2, window.devicePixelRatio);
		const film = canvas && prepare(canvas, { w, h, px, wear, seed, glare });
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
	}, [w, h, scale, wear, seed, glare]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", inset: 0, pointerEvents: "none" })}
			style={{ width: w, height: h, clipPath: `path("${path}")` }}
			aria-hidden
		/>
	);
};
