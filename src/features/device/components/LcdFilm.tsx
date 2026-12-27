import { useContext, useEffect, useRef } from "react";
import { css } from "../../../../styled-system/css";
import { watchTilt, type Tilt } from "../../../shared/tilt";
import { useTune, type WearKind } from "../../../shared/tune/tune";
import { LayoutContext, useLcdFace } from "../layout";
import COMMON from "./shaders/common.glsl?raw";
import FILM from "./shaders/film.frag.glsl?raw";
import VERT from "./shaders/quad.vert.glsl?raw";
import WEAR from "./shaders/wear.frag.glsl?raw";

/** 画面いっぱいに塗るプログラム。戻り値の program で切り替えて、at で uniform の場所を引く */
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
	wearFrag: string;
	filmFrag: string;
};

/** 傷み方ごとの、面の剥がれと擦り傷の割合 */
const WEAR_MIX: Record<WearKind, { peel: number; scratch: number }> = {
	peel: { peel: 1, scratch: 0.12 },
	scratch: { peel: 0.12, scratch: 1 },
	mix: { peel: 0.7, scratch: 0.7 },
};

/** コートの傷みをテクスチャに描いておき、傾きを渡すと1枚描く関数を返す。WebGL が使えなければ null */
const prepare = (canvas: HTMLCanvasElement, { w, h, px, wear, seed, glare, glint, cell, kind, wearFrag, filmFrag }: Look) => {
	const gl = canvas.getContext("webgl", { antialias: false });
	const worn = gl && compile(gl, wearFrag);
	const film = gl && compile(gl, filmFrag);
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
	// .glsl を保存したら描き直す。React Compiler はモジュールの値を変わらないものとして扱うので、ここだけ外す
	"use no memo";
	const wearFrag = COMMON + WEAR;
	const filmFrag = COMMON + FILM;
	const { w, h, path } = useLcdFace();
	const { scale } = useContext(LayoutContext);
	const { lcdWear: wear, lcdWearSeed: seed, lcdWearKind: kind, lcdGlare: glare, lcdGlint: glint, lcdCell: cell } = useTune();
	const ref = useRef<HTMLCanvasElement>(null);
	/** いま描いている傾き。つまみを動かして描き直すときも引き継ぐ */
	const shown = useRef<Tilt | null>(null);

	useEffect(() => {
		const canvas = ref.current;
		const px = scale * Math.min(3, window.devicePixelRatio);
		const film = canvas && prepare(canvas, { w, h, px, wear, seed, kind, glare, glint, cell, wearFrag, filmFrag });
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
	}, [w, h, scale, wear, seed, kind, glare, glint, cell, wearFrag, filmFrag, onTilt]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", inset: 0, pointerEvents: "none" })}
			style={{ width: w, height: h, clipPath: `path("${path}")` }}
			aria-hidden
		/>
	);
};
