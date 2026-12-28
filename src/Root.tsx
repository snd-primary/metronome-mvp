import { Suspense, lazy, useSyncExternalStore } from "react";
import App from "./App.tsx";
import { Halo } from "./features/halo/Halo.tsx";

// #playground で開くと調整パネル付きの画面になる（本番のバンドルには含めない）
const Playground = lazy(() =>
	import("./playground/Playground").then((m) => ({ default: m.Playground })),
);

// URL の #playground を付け外ししただけでも、リロードなしで切り替える
const subscribeHash = (onChange: () => void) => {
	window.addEventListener("hashchange", onChange);
	return () => window.removeEventListener("hashchange", onChange);
};
const currentHash = () => window.location.hash;

// 既定は新しい画面（halo）。#classic でこれまでの画面、#playground で調整パネル付きのこれまでの画面
export const Root = () => {
	const hash = useSyncExternalStore(subscribeHash, currentHash);
	if (hash === "#playground") {
		return (
			<Suspense fallback={null}>
				<Playground />
			</Suspense>
		);
	}
	return hash === "#classic" ? <App /> : <Halo />;
};
