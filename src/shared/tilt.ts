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

// iOS だけにある許可の確認。タップの中からしか呼べない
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
