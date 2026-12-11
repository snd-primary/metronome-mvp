import { useState } from "react";
import { css } from "../../../../styled-system/css";
import type { ArrowMode, Dir } from "../nav";

// 仮置き: LCD の右下（config キーの下）と play/pause の間の隙間。root 座標
const POS = { left: 196, top: 461, w: 183, h: 34 };
const GAP = 4;

type Key = { id: Dir | "back"; label: string };

const KEYS: Record<Exclude<ArrowMode, "none">, Key[]> = {
	lr: [
		{ id: "back", label: "back" },
		{ id: "left", label: "◀" },
		{ id: "right", label: "▶" },
	],
	"4way": [
		{ id: "back", label: "back" },
		{ id: "left", label: "◀" },
		{ id: "up", label: "▲" },
		{ id: "down", label: "▼" },
		{ id: "right", label: "▶" },
	],
};

/** LCD 操作用の物理キー（仮）。形は note / meter / sets キーに合わせる */
export const ArrowKeys = ({
	mode,
	onMove,
	onBack,
}: {
	mode: ArrowMode;
	onMove: (dir: Dir) => void;
	onBack: () => void;
}) => {
	const [down, setDown] = useState<string | null>(null);
	if (mode === "none") return null;
	return (
		<div
			className={css({ position: "absolute", display: "flex" })}
			style={{ left: POS.left, top: POS.top, width: POS.w, height: POS.h, gap: GAP }}
		>
			{KEYS[mode].map((k) => (
				<button
					key={k.id}
					type="button"
					onPointerDown={() => setDown(k.id)}
					onPointerUp={() => setDown(null)}
					onPointerLeave={() => setDown(null)}
					onClick={() => (k.id === "back" ? onBack() : onMove(k.id))}
					className={css({
						h: "full",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						border: "0.517px solid white",
						rounded: "6.207px",
						fontFamily: "michroma",
						cursor: "pointer",
					})}
					style={{
						flex: k.id === "back" ? "1.3 0 0" : "1 0 0",
						fontSize: k.id === "back" ? 9 : 11,
						letterSpacing: k.id === "back" ? 0.9 : 0,
						background: down === k.id ? "white" : "black",
						color: down === k.id ? "black" : "white",
					}}
				>
					{k.label}
				</button>
			))}
		</div>
	);
};
