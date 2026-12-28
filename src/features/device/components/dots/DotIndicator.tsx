import { useMemo, type CSSProperties } from "react";
import { css } from "../../../../../styled-system/css";
import { useTune } from "../../../../shared/tune/tune";
import { donutLayout } from "../../donutLayout";
import { useLcd, useScale } from "../../layout";
import type { IndicatorProps } from "../Indicator";
import { DotField } from "./DotField";
import { barColumns, createGrid, paintBars, paintDonuts } from "./paint";

/** 点を敷く範囲（LCD の中身の座標）。x は左右の余白。下は計器の手前まで */
const AREA = { x: 12, y: 12, bottom: 6 };
/** 輪の左右のすき間 */
const DONUT_GAP = 5;

const beatButton = css({
	position: "absolute",
	p: 0,
	bg: "transparent",
	border: "none",
	cursor: "pointer",
	WebkitTapHighlightColor: "transparent",
});

/** インジケーターの領域全体に細かい点を敷き、どの見せ方もその点の点灯で描く */
export const DotIndicator = ({ beatsPerBar, subdivision, levels, view, onBeatTap, tick, isRest }: IndicatorProps) => {
	const tune = useTune();
	const lcd = useLcd();
	// 点の大きさがばらつかないよう、間隔を画面の実ピクセルの整数倍にそろえる
	const ratio = useScale() * window.devicePixelRatio;
	const dotPx = Math.max(3, Math.round(tune.dotPitch * ratio));
	const pitch = dotPx / ratio;
	const areaH = lcd.indicatorBottom - AREA.y - AREA.bottom;
	const areaW = lcd.w - AREA.x * 2;
	const cols = Math.floor(areaW / pitch);
	const rows = Math.floor(areaH / pitch);
	const style = view === "donut" ? "donut" : tune.indicatorStyle;

	const donuts = useMemo(
		() =>
			donutLayout(beatsPerBar, {
				w: cols,
				h: rows,
				gap: DONUT_GAP / pitch,
				rowGap: tune.donutRowGap / pitch,
				max: rows,
				stagger: tune.donutStagger,
			}),
		[beatsPerBar, cols, rows, pitch, tune.donutRowGap, tune.donutStagger],
	);

	const grid = useMemo(() => {
		const g = createGrid(cols, rows);
		const beats = { beatsPerBar, subdivision, levels, tick, isRest: isRest && tune.tone === "dots", colored: tune.brushAccent };
		if (style === "donut") paintDonuts(g, beats, { ...donuts, corner: tune.donutCorner });
		else {
			// 上に強拍の印、下に連符の括弧の分を空けて、残りをセルに使う
			const above = tune.brushMicro ? 13 : 6;
			const below = tune.tupletMark ? 9 : 2;
			paintBars(g, beats, { style, top: above, h: rows - above - below, tuplet: tune.tupletMark, numbers: tune.brushMicro });
		}
		return g;
	}, [cols, rows, beatsPerBar, subdivision, levels, tick, isRest, style, donuts, tune]);

	const boxes: CSSProperties[] =
		style === "donut"
			? donuts.centers.map((c) => ({
					left: (c.x - donuts.size / 2) * pitch,
					top: (c.y - donuts.size / 2) * pitch,
					width: donuts.size * pitch,
					height: donuts.size * pitch,
					// 段をずらすと四角い範囲どうしが重なるので、タップの範囲も円にする
					borderRadius: "50%",
				}))
			: barColumns(cols, beatsPerBar).map((c) => ({ left: c.at * pitch, top: 0, width: c.w * pitch, height: rows * pitch }));

	return (
		<div
			className={css({ position: "absolute" })}
			style={{
				left: AREA.x + (areaW - cols * pitch) / 2,
				top: AREA.y,
				width: cols * pitch,
				height: rows * pitch,
				opacity: isRest && tune.tone !== "dots" ? tune.restDim : 1,
				transition: `opacity ${tune.restFadeMs}ms`,
			}}
		>
			<DotField
				grid={grid}
				dotPx={dotPx}
				pitch={pitch}
				shape={tune.matrixDot}
				accentColor={tune.accentColor}
				offColor={tune.dotOffColor}
				background={tune.dotBg === "#000000" ? undefined : tune.dotBg}
			/>
			{boxes.map((box, b) => (
				<button
					key={b}
					type="button"
					aria-label={`beat ${b + 1}: ${levels[b] ?? "normal"}`}
					title="タップで 強 / 無音 / 普通 を切り替え"
					onClick={() => onBeatTap(b)}
					className={beatButton}
					style={box}
				/>
			))}
		</div>
	);
};
