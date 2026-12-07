import { useId } from "react";

type Props = {
	d: string;
	strokeWidth?: number;
	stroke?: string;
	fill?: string;
	fillOpacity?: number;
};

/** Figmaの「内側の線」を再現するパス（線を図形の内側だけに切り抜く） */
export const InsetPath = ({
	d,
	strokeWidth = 1,
	stroke = "white",
	fill = "none",
	fillOpacity,
}: Props) => {
	const id = useId();
	return (
		<>
			<mask id={id} fill="white">
				<path d={d} />
			</mask>
			{fill !== "none" && <path d={d} fill={fill} fillOpacity={fillOpacity} />}
			<path
				d={d}
				fill="none"
				stroke={stroke}
				strokeWidth={strokeWidth}
				mask={`url(#${id})`}
			/>
		</>
	);
};
