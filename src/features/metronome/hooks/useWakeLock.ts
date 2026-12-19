import { useEffect } from "react";

/**
 * active のあいだ画面を消さない（Screen Wake Lock API）。
 * タブを離れるとブラウザが解除するので、戻ってきたら取り直す。未対応のブラウザでは何もしない。
 */
export const useWakeLock = (active: boolean) => {
	useEffect(() => {
		if (!active || !("wakeLock" in navigator)) return;
		let lock: WakeLockSentinel | null = null;
		let cancelled = false;
		const acquire = async () => {
			if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
			try {
				const l = await navigator.wakeLock.request("screen");
				if (cancelled) void l.release();
				else lock = l;
			} catch {
				/* 電池残量が少ないときなどは断られる */
			}
		};
		void acquire();
		document.addEventListener("visibilitychange", acquire);
		return () => {
			cancelled = true;
			document.removeEventListener("visibilitychange", acquire);
			void lock?.release();
		};
	}, [active]);
};
