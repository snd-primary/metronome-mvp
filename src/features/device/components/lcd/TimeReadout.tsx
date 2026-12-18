import { useRef, type ReactNode } from "react";
import { css, cx } from "../../../../../styled-system/css";
import { formatClock } from "../../../metronome/model/sets";
import { text } from "./styles";

/** 経過時間。長押しで時間と小節数を0に戻す。中身は children で差し替えられる */
export const TimeReadout = ({
	elapsed,
	onReset,
	children,
	className,
}: {
	elapsed: number;
	onReset: () => void;
	children?: (clock: string) => ReactNode;
	className?: string;
}) => {
	const timer = useRef<number | null>(null);
	const cancel = () => {
		if (timer.current !== null) window.clearTimeout(timer.current);
		timer.current = null;
	};
	const clock = formatClock(elapsed);
	return (
		<div
			className={cx(text, css({ cursor: "pointer", userSelect: "none", touchAction: "none" }), className)}
			title="長押しでリセット"
			onPointerDown={() => {
				cancel();
				timer.current = window.setTimeout(() => {
					timer.current = null;
					onReset();
				}, 600);
			}}
			onPointerUp={cancel}
			onPointerLeave={cancel}
			onPointerCancel={cancel}
		>
			{children ? children(clock) : clock}
		</div>
	);
};
