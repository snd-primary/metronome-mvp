import { useContext, useEffect, useRef, useState } from "react";
import { css } from "../../../../styled-system/css";
import { followTilt, type Tilt } from "../../../shared/tilt";
import { useTune } from "../../../shared/tune/tune";
import { LayoutContext, ROOT_W, useLcdFace } from "../layout";
import COMMON from "./shaders/common.glsl?raw";
import LIGHT from "./shaders/light.glsl?raw";
import METAL from "./shaders/metal.frag.glsl?raw";
import { compile, fillQuad } from "./shaders/program";

/** "#rrggbb" → 0〜1 の RGB */
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255 || 0) as [number, number, number];

/**
 * face の地。ヘアライン仕上げのアルミニウムで、スマホの傾き（PC ではマウス）に応じて反射が動く。
 * WebGL が使えないときは何も描かず、後ろの faceColor がそのまま見える
 */
export const FaceMetal = () => {
	// .glsl を保存したら描き直す。React Compiler はモジュールの値を変わらないものとして扱うので、ここだけ外す
	"use no memo";
	const frag = COMMON + LIGHT + METAL;
	const { scale, h } = useContext(LayoutContext);
	const lcd = useLcdFace();
	const { faceColor, faceHairline, faceGrainDeg, faceShine } = useTune();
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
		gl.uniform4f(metal.at("lcd"), lcd.left, lcd.top, lcd.w, lcd.h);
		gl.uniform3f(metal.at("color"), ...rgbOf(faceColor));
		gl.uniform1f(metal.at("hairline"), faceHairline);
		gl.uniform1f(metal.at("shine"), faceShine);
		gl.uniform1f(metal.at("grain"), (faceGrainDeg * Math.PI) / 180);
		const tilt = metal.at("tilt");
		const stop = followTilt(shown.current, (t) => {
			shown.current = t;
			gl.uniform2f(tilt, t.x, t.y);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		});
		return () => {
			stop();
			gl.deleteBuffer(quad);
			gl.deleteProgram(metal.program);
		};
	}, [scale, h, lcd.left, lcd.top, lcd.w, lcd.h, faceColor, faceHairline, faceGrainDeg, faceShine, frag, restored]);

	return (
		<canvas
			ref={ref}
			className={css({ position: "absolute", left: 0, top: 0, pointerEvents: "none" })}
			style={{ width: ROOT_W, height: h }}
			aria-hidden
		/>
	);
};
