import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { css } from "../../../../styled-system/css";
import { lcdGaugeTop, useTune } from "../../../shared/tune/tune";

/** 押し始めてから進み具合の線を出すまでの時間（ms）。ふつうのタップでは出さない */
const SHOW_AFTER = 200;
/** これより指が動いたら長押しをやめる（px） */
const SLOP = 12;

/**
 * インジケーターの範囲（LCD の上端から計器の手前まで）。どこを長押ししても onHold を呼ぶ。
 * 短いタップは、中の拍のボタンにそのまま届く
 */
export const HoldArea = ({ disabled, onHold, children }: { disabled: boolean; onHold: () => void; children: ReactNode }) => {
	const tune = useTune();
	const [holding, setHolding] = useState(false);
	const start = useRef({ x: 0, y: 0 });
	const fired = useRef(false);

	const fire = useEffectEvent(() => {
		setHolding(false);
		if (disabled) return;
		fired.current = true;
		onHold();
	});
	useEffect(() => {
		if (!holding) return;
		const timer = window.setTimeout(() => fire(), tune.menuHoldMs);
		return () => window.clearTimeout(timer);
	}, [holding, tune.menuHoldMs]);

	const cancel = () => setHolding(false);
	return (
		<div
			className={css({ position: "absolute", left: 0, right: 0, top: 0, touchAction: "none" })}
			style={{ height: lcdGaugeTop(tune), WebkitTouchCallout: "none" }}
			title="長押しで拍と音符の設定"
			onPointerDown={(e) => {
				fired.current = false;
				if (disabled || !e.isPrimary || e.button !== 0) return;
				start.current = { x: e.clientX, y: e.clientY };
				setHolding(true);
			}}
			onPointerMove={(e) => {
				if (holding && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > SLOP) cancel();
			}}
			onPointerUp={cancel}
			onPointerLeave={cancel}
			onPointerCancel={cancel}
			onContextMenu={(e) => e.preventDefault()}
			onClickCapture={(e) => {
				// 長押しで開いたあとに指を離しても、拍の強弱は変えない（detail 0 はキーボードから）
				if (fired.current && e.detail !== 0) e.stopPropagation();
				fired.current = false;
			}}
		>
			{children}
			{holding && (
				<div
					className={css({ position: "absolute", left: "22px", right: "22px", bottom: "4px", h: "2px", pointerEvents: "none", transformOrigin: "left" })}
					style={{
						background: tune.selectColor,
						animation: `hold-progress ${Math.max(0, tune.menuHoldMs - SHOW_AFTER)}ms linear ${SHOW_AFTER}ms both`,
					}}
				/>
			)}
		</div>
	);
};
