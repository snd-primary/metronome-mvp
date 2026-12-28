import { useContext, useEffect, useRef } from "react";
import { css } from "../../../../styled-system/css";
import { followTilt, type Tilt } from "../../../shared/tilt";
import { useTune, type WearKind } from "../../../shared/tune/tune";
import { LayoutContext, useLcdFace } from "../layout";
import COMMON from "./shaders/common.glsl?raw";
import FILM from "./shaders/film.frag.glsl?raw";
import LIGHT from "./shaders/light.glsl?raw";
import { applyLight, useLight, type Light } from "./shaders/light";
import { compile, fillQuad } from "./shaders/program";
import WEAR from "./shaders/wear.frag.glsl?raw";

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
	light: Light;
	/** face の中での、LCD の左上 */
	left: number;
	top: number;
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
const prepare = (canvas: HTMLCanvasElement, { w, h, px, wear, seed, glare, glint, cell, kind, light, left, top, wearFrag, filmFrag }: Look) => {
	const gl = canvas.getContext("webgl", { antialias: false });
	const worn = gl && compile(gl, wearFrag);
	const film = gl && compile(gl, filmFrag);
	if (!gl || !worn || !film) return null;
	canvas.width = Math.round(w * px);
	canvas.height = Math.round(h * px);
	gl.viewport(0, 0, canvas.width, canvas.height);

	const quad = fillQuad(gl);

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
	gl.uniform2f(film.at("origin"), left, top);
	applyLight(gl, film.at, light);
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
 * lcdWear = コートの傷み（剥がれ・擦り傷）、lcdGlare = 光の反射（傾きで動く。光源は face の金属と同じ）
 * onTilt には、描くたびにならした傾きを渡す
 */
export const LcdFilm = ({ onTilt }: { onTilt?: (t: Tilt) => void }) => {
	// .glsl を保存したら描き直す。React Compiler はモジュールの値を変わらないものとして扱うので、ここだけ外す
	"use no memo";
	const wearFrag = COMMON + WEAR;
	const filmFrag = COMMON + LIGHT + FILM;
	const { left, top, w, h, path } = useLcdFace();
	const light = useLight();
	const { scale } = useContext(LayoutContext);
	const { lcdWear: wear, lcdWearSeed: seed, lcdWearKind: kind, lcdGlare: glare, lcdGlint: glint, lcdCell: cell } = useTune();
	const ref = useRef<HTMLCanvasElement>(null);
	/** いま描いている傾き。つまみを動かして描き直すときも引き継ぐ */
	const shown = useRef<Tilt | null>(null);

	useEffect(() => {
		const canvas = ref.current;
		const px = scale * Math.min(3, window.devicePixelRatio);
		const film = canvas && prepare(canvas, { w, h, px, wear, seed, kind, glare, glint, cell, light, left, top, wearFrag, filmFrag });
		if (!film) return;

		const stop = followTilt(shown.current, (t) => {
			shown.current = t;
			film.draw(t);
			onTilt?.(t);
		});
		return () => {
			stop();
			film.dispose();
		};
	}, [w, h, scale, wear, seed, kind, glare, glint, cell, light, left, top, wearFrag, filmFrag, onTilt]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", inset: 0, pointerEvents: "none" })}
			style={{ width: w, height: h, clipPath: `path("${path}")` }}
			aria-hidden
		/>
	);
};
