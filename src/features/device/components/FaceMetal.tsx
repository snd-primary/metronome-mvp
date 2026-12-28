import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { css } from "../../../../styled-system/css";
import { followTilt, type Tilt } from "../../../shared/tilt";
import { useTune } from "../../../shared/tune/tune";
import { edgeMap } from "../faceEdge";
import { LayoutContext, ROOT_W, useLcdFace } from "../layout";
import COMMON from "./shaders/common.glsl?raw";
import METAL from "./shaders/metal.frag.glsl?raw";
import { compile, fillQuad } from "./shaders/program";

/** "#rrggbb" → 0〜1 の RGB */
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255 || 0) as [number, number, number];

/**
 * face。ヘアライン仕上げのアルミニウムの板で、厚みがあり、縁は丸く落ちる。スマホの傾き（PC ではマウス）に応じて反射が動く。
 * 部品の上に重ね、LCD・ダイアル・ボタンの所は穴にして透かす。
 * WebGL が使えないときは何も描かず、後ろの faceColor がそのまま見える
 */
export const FaceMetal = () => {
	// .glsl を保存したら描き直す。React Compiler はモジュールの値を変わらないものとして扱うので、ここだけ外す
	"use no memo";
	const frag = COMMON + METAL;
	const { scale, h, controlsY } = useContext(LayoutContext);
	const lcd = useLcdFace();
	const { faceColor, faceHairline, faceGrainDeg, faceLight, faceLightSpread, faceLightDist, faceLightX, faceLightY, faceEdge, faceOuter, faceCorner } = useTune();
	// 傾きや色では変わらないので、形が変わったときだけ計算する
	const edge = useMemo(
		() => edgeMap(h, controlsY, { left: lcd.left, top: lcd.top, path: lcd.path }, faceEdge),
		[h, controlsY, lcd.left, lcd.top, lcd.path, faceEdge],
	);
	const ref = useRef<HTMLCanvasElement>(null);
	const shown = useRef<Tilt | null>(null);
	/** 裏に回っているあいだに WebGL を取り上げられたら、戻ったときに作り直す */
	const [restored, setRestored] = useState(0);

	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const onLost = (e: Event) => e.preventDefault();
		const onRestored = () => setRestored((n) => n + 1);
		canvas.addEventListener("webglcontextlost", onLost);
		canvas.addEventListener("webglcontextrestored", onRestored);
		return () => {
			canvas.removeEventListener("webglcontextlost", onLost);
			canvas.removeEventListener("webglcontextrestored", onRestored);
		};
	}, []);

	useEffect(() => {
		const canvas = ref.current;
		const gl = canvas?.getContext("webgl", { antialias: false, alpha: true });
		const metal = gl && compile(gl, frag);
		if (!canvas || !gl || !metal) return;
		const px = scale * Math.min(3, window.devicePixelRatio);
		canvas.width = Math.round(ROOT_W * px);
		canvas.height = Math.round(h * px);
		gl.viewport(0, 0, canvas.width, canvas.height);
		const quad = fillQuad(gl);
		gl.useProgram(metal.program);
		gl.uniform2f(metal.at("size"), ROOT_W, h);
		gl.uniform1f(metal.at("px"), px);
		gl.uniform3f(metal.at("color"), ...rgbOf(faceColor));
		gl.uniform1f(metal.at("hairline"), faceHairline);
		gl.uniform1f(metal.at("power"), faceLight);
		gl.uniform1f(metal.at("spread"), faceLightSpread);
		gl.uniform1f(metal.at("dist"), Math.max(0.05, faceLightDist));
		gl.uniform2f(metal.at("light"), ROOT_W * faceLightX, h * faceLightY);
		gl.uniform1f(metal.at("grain"), (faceGrainDeg * Math.PI) / 180);
		gl.uniform1f(metal.at("radius"), faceEdge);
		gl.uniform1f(metal.at("corner"), faceOuter ? faceCorner : -1);
		gl.uniform2f(metal.at("edgeSize"), edge.w / 2, edge.h / 2);
		const map = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, map);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, edge.w, edge.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, edge.data);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		const tilt = metal.at("tilt");
		const stop = followTilt(shown.current, (t) => {
			shown.current = t;
			gl.uniform2f(tilt, t.x, t.y);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		});
		return () => {
			stop();
			gl.deleteTexture(map);
			gl.deleteBuffer(quad);
			gl.deleteProgram(metal.program);
		};
	}, [scale, h, faceColor, faceHairline, faceGrainDeg, faceLight, faceLightSpread, faceLightDist, faceLightX, faceLightY, faceEdge, faceOuter, faceCorner, edge, frag, restored]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" })}
			style={{ width: ROOT_W, height: h }}
			aria-hidden
		/>
	);
};
