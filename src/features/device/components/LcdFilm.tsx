import { useContext, useEffect, useRef } from "react";
import { css } from "../../../../styled-system/css";
import { watchTilt, type Tilt } from "../../../shared/tilt";
import { useTune } from "../../../shared/tune/tune";
import { LayoutContext, useLcd } from "../layout";

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

// 1枚の層で、下の LCD を「光が漏れて色が抜けた」状態にする。
// 出力は乗算済みアルファ: 結果 = rgb + 下の絵 × (1 - a)。
// 黒い地には rgb の色が漏れて見え、白い文字は (1 - a) で弱まって色が付く
const FRAG = `
precision highp float;
uniform vec2 size;    // LCD の大きさ（LCD の座標）
uniform float px;     // LCD の 1 が何ピクセルか
uniform vec2 tilt;    // 傾き（rad）
uniform float wear;
uniform float glare;
uniform float seed;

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
// 角の丸い四角までの距離（中は負）
float box(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
	vec2 p = vec2(gl_FragCoord.x, size.y * px - gl_FragCoord.y) / px;
	vec3 rgb = vec3(0.0);
	float a = 0.0;

	if (wear > 0.0) {
		vec2 q = p / vec2(88.0, 74.0) + seed * 7.31;
		vec2 warp = vec2(noise(q * 0.9), noise(q * 0.9 + 5.2)) - 0.5;
		float n = fbm(q + warp * 1.4);
		// 糊のはがれは縁から進む
		vec2 e = min(p, size - p);
		float edge = exp(-min(e.x, e.y) / 38.0);
		float level = n + edge * 0.16 - mix(0.86, 0.34, wear);
		// はっきり抜けた斑と、そのまわりのにじみ
		float spot = smoothstep(0.0, 0.10, level);
		float halo = smoothstep(-0.24, 0.06, level);
		// 斑の中の濃淡。フィルムの浮きの厚みとみなし、見る角度で色がずれる
		float thick = noise(q * 1.5 + warp + 9.0);
		float phase = thick * 5.0 + level * 9.0 + (tilt.x * 1.6 + (tilt.y - 0.8) * 1.2) * 2.0;
		vec3 violet = vec3(0.27, 0.12, 0.50);
		vec3 blue = vec3(0.09, 0.19, 0.54);
		vec3 magenta = vec3(0.40, 0.13, 0.38);
		vec3 col = mix(violet, blue, 0.5 + 0.5 * sin(phase));
		col = mix(col, magenta, 0.35 * smoothstep(0.55, 1.0, sin(phase * 0.7 + 2.0)));
		// 斑の縁は少し濃い
		float rim = spot * (1.0 - smoothstep(0.03, 0.14, level));
		float m = halo * 0.22 + spot * (0.34 + 0.42 * thick) + rim * 0.12;
		rgb += col * m;
		a = clamp(halo * 0.12 + spot * 0.42, 0.0, 0.75);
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

const setup = (canvas: HTMLCanvasElement) => {
	const gl = canvas.getContext("webgl", { antialias: false });
	const program = gl?.createProgram();
	if (!gl || !program) return null;
	for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
		const shader = gl.createShader(type);
		if (!shader) return null;
		gl.shaderSource(shader, src);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		console.error("LcdFilm:", gl.getProgramInfoLog(program));
		return null;
	}
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.bindAttribLocation(program, 0, "a");
	gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
	return { gl, at: (name: string) => gl.getUniformLocation(program, name) };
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
		const ctx = canvas && setup(canvas);
		if (!ctx) return;
		const { gl, at } = ctx;
		const px = scale * Math.min(2, window.devicePixelRatio);
		canvas.width = Math.round(w * px);
		canvas.height = Math.round(h * px);
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(at("size"), w, h);
		gl.uniform1f(at("px"), px);
		gl.uniform1f(at("wear"), wear);
		gl.uniform1f(at("glare"), glare);
		gl.uniform1f(at("seed"), seed);
		const tilt = at("tilt");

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
			gl.uniform2f(tilt, next.x, next.y);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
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
