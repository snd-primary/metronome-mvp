/**
 * 端末の傾き。x = 左右、y = 前後（rad）。平らに置いて画面が真上を向くと (0, 0)、立てると y が増える。
 * センサーがない環境（PC）では、マウスの位置で代用する。
 */
export type Tilt = { x: number; y: number };

/** 手に持ったときのふつうの角度。センサーの値が来るまではこれ */
const HELD: Tilt = { x: 0, y: 0.8 };
/** マウスを画面の端まで動かしたときの傾き（rad）。映り込みがマウスに付いてくる向きにする */
const MOUSE_RANGE = 0.35;
const RAD = Math.PI / 180;

// iOS と新しい Chrome にある許可の確認。タップの中からしか呼べない
type WithPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/** 傾きを聞く。戻り値で解除する。https（または localhost）で開いていないと、センサーの値は来ない */
export const watchTilt = (onTilt: (t: Tilt) => void) => {
	let sensed = false;

	const onOrientation = (e: DeviceOrientationEvent) => {
		if (e.beta === null || e.gamma === null) return;
		sensed = true;
		// 角度のままだと、立てたとき（beta = 90° 付近）に gamma が飛ぶ。真上の向きを端末の座標で出してから角度に戻す
		const b = e.beta * RAD;
		const g = e.gamma * RAD;
		const up = { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
		onTilt({ x: Math.asin(Math.max(-1, Math.min(1, up.x))), y: Math.atan2(up.y, Math.hypot(up.x, up.z)) });
	};
	const onMouse = (e: PointerEvent) => {
		if (sensed || e.pointerType !== "mouse") return;
		onTilt({
			x: HELD.x + (e.clientX / window.innerWidth - 0.5) * 2 * MOUSE_RANGE,
			y: HELD.y - (e.clientY / window.innerHeight - 0.5) * 2 * MOUSE_RANGE,
		});
	};

	const listen = () => window.addEventListener("deviceorientation", onOrientation);
	const sensor = (typeof DeviceOrientationEvent === "undefined" ? {} : DeviceOrientationEvent) as WithPermission;
	const ask = () => {
		window.removeEventListener("click", ask);
		sensor.requestPermission?.().then((r) => r === "granted" && !stopped && listen(), () => {});
	};
	let stopped = false;
	if (sensor.requestPermission) window.addEventListener("click", ask);
	else listen();
	window.addEventListener("pointermove", onMouse);
	onTilt(HELD);

	return () => {
		stopped = true;
		window.removeEventListener("click", ask);
		window.removeEventListener("deviceorientation", onOrientation);
		window.removeEventListener("pointermove", onMouse);
	};
};

/**
 * 傾きを、センサーの細かい揺れをならして追いかけ、変わるたびに draw を呼ぶ。
 * 落ち着いたら止めて、電池を使わない。from = 描き直すときに引き継ぐ、直前の傾き
 */
export const followTilt = (from: Tilt | null, draw: (t: Tilt) => void) => {
	let shown = from;
	let target: Tilt = { x: 0, y: 0 };
	let raf = 0;
	const frame = () => {
		const s = shown ?? target;
		const dx = target.x - s.x;
		const dy = target.y - s.y;
		const settled = Math.abs(dx) + Math.abs(dy) < 0.001;
		shown = settled ? target : { x: s.x + dx * 0.18, y: s.y + dy * 0.18 };
		draw(shown);
		raf = settled ? 0 : requestAnimationFrame(frame);
	};
	const stop = watchTilt((t) => {
		// 止まっているあいだの、手の震えほどの動きでは描き直さない
		if (!raf && shown && Math.abs(t.x - target.x) + Math.abs(t.y - target.y) < 0.004) return;
		target = t;
		if (!raf) raf = requestAnimationFrame(frame);
	});
	return () => {
		stop();
		cancelAnimationFrame(raf);
	};
};
