import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// #playground で開くと調整パネル付きの画面になる（本番のバンドルには含めない）
const Playground = lazy(() =>
	import("./playground/Playground").then((m) => ({ default: m.Playground })),
);
const isPlayground = window.location.hash === "#playground";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		{isPlayground ? (
			<Suspense fallback={null}>
				<Playground />
			</Suspense>
		) : (
			<App />
		)}
	</StrictMode>,
);
