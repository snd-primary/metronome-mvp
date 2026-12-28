import { useContext, useMemo } from "react";
import { useTune } from "../../../../shared/tune/tune";
import { LayoutContext, ROOT_W } from "../../layout";

/** light.glsl に渡す光源の設定 */
export type Light = { w: number; h: number; x: number; y: number; power: number; spread: number; dist: number };

export const useLight = (): Light => {
	const { h } = useContext(LayoutContext);
	const { faceLight: power, faceLightSpread: spread, faceLightDist, faceLightX, faceLightY } = useTune();
	return useMemo(
		() => ({ w: ROOT_W, h, x: ROOT_W * faceLightX, y: h * faceLightY, power, spread, dist: Math.max(0.05, faceLightDist) }),
		[h, faceLightX, faceLightY, power, spread, faceLightDist],
	);
};

export const applyLight = (gl: WebGLRenderingContext, at: (name: string) => WebGLUniformLocation | null, l: Light) => {
	gl.uniform2f(at("room"), l.w, l.h);
	gl.uniform2f(at("light"), l.x, l.y);
	gl.uniform1f(at("power"), l.power);
	gl.uniform1f(at("spread"), l.spread);
	gl.uniform1f(at("dist"), l.dist);
};
