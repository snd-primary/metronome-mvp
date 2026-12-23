import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { css } from "../../../../styled-system/css";
import { lcdGaugeTop, useTune } from "../../../shared/tune/tune";
import type { LcdPanel } from "../../metronome/model/params";
import { LCD, LCD_BG } from "../assets/shapes";
import { axisOf } from "../gesture";
import { PAGES } from "../pages";

/** 押し始めてから進み具合の線を出すまでの時間（ms）。ふつうのタップでは出さない */
const SHOW_AFTER = 200;
/** ページが変わるのに必要なスワイプの長さ（LCD の座標の px）。速く払ったときは短くてよい */
const SWIPE = 90;
const FLICK = 24;
const FLICK_MS = 250;

type Press = { x: number; y: number; at: number; axis: "x" | "y" | null };

type Props = {
	/** 開いているページ。null = 設定モードではない */
	panel: LcdPanel | null;
	isLocked: (panel: LcdPanel) => boolean;
	/** 長押し。設定モードを開閉する */
	onHold: () => void;
	onPage: (panel: LcdPanel) => void;
	/** 1ページめ。ふだんの表示も兼ねる */
	first: ReactNode;
	/** 2ページめ以降（設定モードのときだけ） */
	rest: ReactNode;
};

/**
 * LCD の中身。インジケーターの長押しで設定モードに入り、設定モードでは左右のスワイプでページを替える。
 * 設定モードを出るのは、LCD のどこかの長押し。短いタップは中のボタンにそのまま届く
 */
export const LcdPager = ({ panel, isLocked, onHold, onPage, first, rest }: Props) => {
	const tune = useTune();
	const press = useRef<Press | null>(null);
	/** 長押しやスワイプのあと、指を離したときのクリックを捨てる */
	const swallow = useRef(false);
	const [holding, setHolding] = useState(false);
	const [drag, setDrag] = useState<number | null>(null);
	/** ページを送る動きを付けるか。設定モードに入ったときは、そのページが最初からそこにある */
	const [slide, setSlide] = useState(false);

	const page = panel ? PAGES.indexOf(panel) : 0;
	const next = (dir: 1 | -1): LcdPanel | null => {
		const p = PAGES[page + dir];
		return p && !isLocked(p) ? p : null;
	};

	const fire = useEffectEvent(() => {
		setHolding(false);
		if (!panel && isLocked("beat")) return;
		swallow.current = true;
		press.current = null;
		setSlide(false);
		onHold();
	});
	useEffect(() => {
		if (!holding) return;
		const timer = window.setTimeout(() => fire(), tune.menuHoldMs);
		return () => window.clearTimeout(timer);
	}, [holding, tune.menuHoldMs]);

	/** 画面の px を LCD の座標に直す倍率 */
	const unit = (e: PointerEvent) => LCD.w / e.currentTarget.getBoundingClientRect().width;

	const end = (e: PointerEvent, commit: boolean) => {
		setHolding(false);
		setDrag(null);
		const p = press.current;
		press.current = null;
		if (!commit || p?.axis !== "x") return;
		const dx = (e.clientX - p.x) * unit(e);
		const enough = Math.abs(dx) > SWIPE || (Math.abs(dx) > FLICK && e.timeStamp - p.at < FLICK_MS);
		const to = enough ? next(dx < 0 ? 1 : -1) : null;
		if (to) onPage(to);
	};

	return (
		<div
			className={css({ position: "absolute", inset: 0, touchAction: "none" })}
			style={{ clipPath: `path("${LCD_BG}")`, WebkitTouchCallout: "none" }}
			onPointerDown={(e) => {
				if (!e.isPrimary || e.button !== 0) return;
				swallow.current = false;
				// ふだんは、長押しできるのはインジケーターの範囲だけ
				const y = (e.clientY - e.currentTarget.getBoundingClientRect().top) * unit(e);
				if (!panel && (y > lcdGaugeTop(tune) || isLocked("beat"))) return;
				press.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, axis: null };
				setHolding(true);
			}}
			onPointerMove={(e) => {
				const p = press.current;
				if (!p || !e.isPrimary) return;
				const dx = e.clientX - p.x;
				if (!p.axis) {
					p.axis = axisOf(dx, e.clientY - p.y);
					if (!p.axis) return;
					setHolding(false);
					if (p.axis === "x" && panel) {
						swallow.current = true;
						setSlide(true);
						e.currentTarget.setPointerCapture(e.pointerId);
					}
				}
				if (p.axis !== "x" || !panel) return;
				// 行き先がない向きには、少しだけ動いて戻る
				setDrag(dx * unit(e) * (next(dx < 0 ? 1 : -1) ? 1 : 0.2));
			}}
			onPointerUp={(e) => end(e, panel !== null)}
			onPointerCancel={(e) => end(e, false)}
			onPointerLeave={(e) => {
				if (!e.currentTarget.hasPointerCapture(e.pointerId)) end(e, false);
			}}
			onContextMenu={(e) => e.preventDefault()}
			onClickCapture={(e) => {
				// detail 0 はキーボードから
				if (swallow.current && e.detail !== 0) e.stopPropagation();
				swallow.current = false;
			}}
		>
			<div
				className={css({ position: "absolute", inset: 0 })}
				style={{
					transform: `translateX(${-page * LCD.w + (drag ?? 0)}px)`,
					transition: panel && slide && drag === null ? "transform 220ms ease-out" : undefined,
				}}
			>
				<div className={css({ position: "absolute", inset: 0 })} inert={page !== 0}>
					{first}
				</div>
				{panel && (
					<div className={css({ position: "absolute", inset: 0 })} style={{ left: LCD.w, right: -LCD.w, animation: "menu-open 180ms ease-out" }} inert={page !== 1}>
						{rest}
					</div>
				)}
			</div>

			{holding && (
				<div
					className={css({ position: "absolute", left: "22px", right: "22px", h: "2px", pointerEvents: "none", transformOrigin: "left" })}
					style={{
						top: panel === "sets" ? 130 : lcdGaugeTop(tune) - 6,
						background: tune.selectColor,
						animation: `hold-progress ${Math.max(0, tune.menuHoldMs - SHOW_AFTER)}ms linear ${SHOW_AFTER}ms both`,
					}}
				/>
			)}

			{/* いまのページ。開けないページは暗くする */}
			{panel && (
				<div className={css({ position: "absolute", left: 0, right: 0, bottom: "6px", display: "flex", justifyContent: "center", gap: "5px", pointerEvents: "none" })} aria-hidden>
					{PAGES.map((p) => (
						<span
							key={p}
							className={css({ w: "14px", h: "3px", rounded: "1px" })}
							style={{ background: p === panel ? "white" : `rgba(255,255,255,${isLocked(p) ? 0.12 : 0.35})` }}
						/>
					))}
				</div>
			)}
		</div>
	);
};
