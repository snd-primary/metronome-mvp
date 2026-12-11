import type { CSSProperties, ReactNode } from "react";
import { cx } from "../../../../../styled-system/css";
import { useTune } from "../../../../shared/tune/tune";
import { plain } from "./styles";

/** タップで選べる値。選択中は選択色 */
export const Token = ({
	selected,
	onClick,
	children,
	style,
	className,
	dim = false,
}: {
	selected: boolean;
	onClick: () => void;
	children: ReactNode;
	style?: CSSProperties;
	className?: string;
	dim?: boolean;
}) => {
	const tune = useTune();
	return (
		<button
			type="button"
			onClick={onClick}
			className={cx(plain, className)}
			style={{
				color: selected ? tune.selectColor : dim ? "rgba(255,255,255,0.45)" : "white",
				borderBottom: `1px solid ${selected ? tune.selectColor : "transparent"}`,
				...style,
			}}
		>
			{children}
		</button>
	);
};
