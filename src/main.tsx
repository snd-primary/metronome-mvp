import { StrictMode, Suspense, lazy, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// #playground で開くと調整パネル付きの画面になる（本番のバンドルには含めない）
const Playground = lazy(() =>
	import("./playground/Playground").then((m) => ({ default: m.Playground })),
);

// URL の #playground を付け外ししただけでも、リロードなしで切り替える
const subscribeHash = (onChange: () => void) => {
	window.addEventListener("hashchange", onChange);
	return () => window.removeEventListener("hashchange", onChange);
};
const isPlaygroundHash = () => window.location.hash === "#playground";

const Root = () => {
	const isPlayground = useSyncExternalStore(subscribeHash, isPlaygroundHash);
	return isPlayground ? (
		<Suspense fallback={null}>
			<Playground />
		</Suspense>
	) : (
		<App />
	);
};

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<Root />
	</StrictMode>,
);
