import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { css } from "../../../../styled-system/css";
import type { LcdPanel } from "../../metronome/model/params";
import { axisOf } from "../gesture";
import { useLcd } from "../layout";
import { PAGES } from "../pages";

/** 設定の開閉（上下）とページの切り替え（左右）に必要なスワイプの長さ（LCD の座標の px） */
const SWIPE = { x: 90, y: 55 };
/** 速く払ったときは、これだけ動けばよい */
const FLICK = 24;
const FLICK_MS = 250;
/** 行き先がない向きには、この割合だけ動いて戻る */
const RESIST = 0.15;

type Axis = "x" | "y";
type Press = { x: number; y: number; at: number; axis: Axis | null };

type Props = {
	/** 開いているページ。null = 設定を開いていない */
	panel: LcdPanel | null;
	/** いまのモードのページ。設定を開くと、これが出る */
	mode: LcdPanel;
	isLocked: (panel: LcdPanel) => boolean;
	onOpen: (panel: LcdPanel) => void;
	onClose: () => void;
	/** 上半分: 拍のインジケーター */
	indicator: ReactNode;
	/** 下半分: ふだんの計器 */
	gauge: ReactNode;
	/** 下半分: 拍と音符の設定 */
	beat: ReactNode;
	/** LCD 全体: practice の設定 */
	practice: ReactNode;
};

const layer = css({ position: "absolute", inset: 0 });

/**
 * LCD の中身。下半分を下へスワイプすると、設定が上から降りてくる。上へスワイプすると戻る。
 * 拍と音符の設定は下半分だけが入れ替わり、practice の設定は LCD 全体が入れ替わる。
 * 設定を開いているあいだは、左右のスワイプでページを替える。短いタップは中のボタンにそのまま届く
 */
export const LcdPager = ({ panel, mode, isLocked, onOpen, onClose, indicator, gauge, beat, practice }: Props) => {
	const lcd = useLcd();
	const press = useRef<Press | null>(null);
	/** スワイプのあと、指を離したときのクリックを捨てる */
	const swallow = useRef(false);
	/** 最後に動かした向き。隠れているページは、この向きの画面外に控える */
	const [axis, setAxis] = useState<Axis>("y");
	/** 指に付いて動いている量（null = 触っていない） */
	const [drag, setDrag] = useState<number | null>(null);

	const lower = lcd.h - lcd.gaugeTop;
	/** 上下に入れ替わるページの移動量。カメラのために空けた上の余白も抜けるところまで動かす */
	const full = lcd.h + lcd.top;

	/** その向きに動かしたときにすること。行き先がなければ null */
	const target = (a: Axis, d: number): (() => void) | null => {
		if (a === "y") {
			if (panel) return d < 0 ? onClose : null;
			return d > 0 && !isLocked(mode) ? () => onOpen(mode) : null;
		}
		const next = panel && PAGES[PAGES.indexOf(panel) + (d < 0 ? 1 : -1)];
		return next && !isLocked(next) ? () => onOpen(next) : null;
	};
	/** 指の動きを、画面が動く量に直す */
	const travel = (a: Axis, d: number) => {
		if (!target(a, d)) return d * RESIST;
		const max = a === "x" ? lcd.w : (panel ?? mode) === "beat" ? lower : full;
		return Math.max(-max, Math.min(max, d));
	};

	/** 画面の px を LCD の座標に直す倍率 */
	const unit = (e: PointerEvent) => lcd.w / e.currentTarget.getBoundingClientRect().width;
	const moved = (e: PointerEvent, p: Press) => (p.axis === "x" ? e.clientX - p.x : e.clientY - p.y) * unit(e);

	const end = (e: PointerEvent, commit: boolean) => {
		const p = press.current;
		press.current = null;
		setDrag(null);
		if (!commit || !p?.axis) return;
		const d = moved(e, p);
		const enough = Math.abs(d) > SWIPE[p.axis] || (Math.abs(d) > FLICK && e.timeStamp - p.at < FLICK_MS);
		if (enough) target(p.axis, d)?.();
	};

	// 隠れているページは、動かしている向きの画面外（上下なら上、左右なら横）に置く。
	// 別の向きに置くと、開閉のときに待機場所どうしのあいだを斜めに横切って見えてしまう。
	// それぞれの層の位置。main = 上半分と下半分、stack = 下半分の中（設定の下に計器がつながっている）
	const d = drag ?? 0;
	const dx = axis === "x" ? d : 0;
	const dy = axis === "y" ? d : 0;
	let main = [0, 0];
	let stack = 0;
	let prac = [0, -full];
	if (panel === "beat") {
		main = [dx, 0];
		stack = lower + dy;
		if (axis === "x") prac = [lcd.w + dx, 0];
	} else if (panel === "sets") {
		// 上へ払うと、下からふだんの表示が出てくる。右へ払うと、左から拍と音符のページが出てくる
		main = axis === "y" ? [0, full + dy] : [dx - lcd.w, 0];
		stack = axis === "y" ? 0 : lower;
		prac = [dx, dy];
	} else if (mode === "beat") {
		stack = dy;
	} else {
		main = [0, dy];
		prac = [0, dy - full];
	}
	// 左右に動かしたあと、スワイプせずに閉じた（Esc）ときは、向きが合わないので動かさずに切り替える
	const glide = drag === null && !(panel === null && axis === "x");
	const place = (x: number, y: number): CSSProperties => ({
		transform: `translate(${x}px, ${y}px)`,
		transition: glide ? "transform 220ms ease-out" : undefined,
	});

	return (
		<div
			className={css({ position: "absolute", inset: 0, touchAction: "none" })}
			// 上の余白には、入れ替わる途中のページがはみ出してよい
			style={{ clipPath: `inset(${-lcd.top}px 0 0)`, WebkitTouchCallout: "none" }}
			onPointerDown={(e) => {
				if (!e.isPrimary || e.button !== 0) return;
				swallow.current = false;
				// 設定を開くスワイプは、下半分から始めたときだけ
				const y = (e.clientY - e.currentTarget.getBoundingClientRect().top) * unit(e);
				if (!panel && y < lcd.gaugeTop) return;
				press.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, axis: null };
			}}
			onPointerMove={(e) => {
				const p = press.current;
				if (!p || !e.isPrimary) return;
				if (!p.axis) {
					const a = axisOf(e.clientX - p.x, e.clientY - p.y);
					if (!a) return;
					// 設定を開いていないときは、左右には動かない
					if (a === "x" && !panel) {
						press.current = null;
						return;
					}
					p.axis = a;
					swallow.current = true;
					setAxis(a);
					e.currentTarget.setPointerCapture(e.pointerId);
				}
				setDrag(travel(p.axis, moved(e, p)));
			}}
			onPointerUp={(e) => end(e, true)}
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
			<div className={layer} style={place(main[0], main[1])}>
				<div className={layer} inert={panel === "sets"}>
					{indicator}
				</div>
				<div className={css({ position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" })} style={{ top: lcd.gaugeTop }}>
					<div className={layer} style={place(0, stack)}>
						<div className={layer} style={{ top: -lower, bottom: lower }} inert={panel !== "beat"}>
							{beat}
						</div>
						<div className={layer} inert={panel !== null}>
							{gauge}
							{/* 下へ引けることの印 */}
							{!isLocked(mode) && (
								<div
									className={css({ position: "absolute", left: "50%", top: "2px", w: "28px", h: "2px", ml: "-14px", rounded: "1px", bg: "rgba(255,255,255,0.35)", pointerEvents: "none" })}
								/>
							)}
						</div>
					</div>
				</div>
			</div>
			<div className={layer} style={place(prac[0], prac[1])} inert={panel !== "sets"}>
				{practice}
			</div>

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
