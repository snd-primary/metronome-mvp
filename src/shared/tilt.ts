/**
 * 端末の傾き。x = 左右、y = 前後（rad）。平らに置いて画面が真上を向くと (0, 0)、立てると y が増える。
 * 角度を出すセンサー（ジャイロ）がない端末では、加速度センサーの重力の向きから出す。
 * センサーがない環境（PC）では、マウスの位置で代用する。
 */
export type Tilt = { x: number; y: number };

/** 手に持ったときのふつうの角度。センサーの値が来るまではこれ */
const HELD: Tilt = { x: 0, y: 0.8 };
/** マウスを画面の端まで動かしたときの傾き（rad）。映り込みがマウスに付いてくる向きにする */
const MOUSE_RANGE = 0.35;
const RAD = Math.PI / 180;

/** 角度がこの時間（ms）届かなければ、加速度センサーに切り替える */
const NO_ANGLE = 1000;

// iOS と新しい Chrome にある許可の確認。タップの中からしか呼べない
type WithPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/** 傾きを聞く。戻り値で解除する。https（または localhost）で開いていないと、センサーの値は来ない */
export const watchTilt = (onTilt: (t: Tilt) => void) => {
	let sensed = false; // センサーのどれかが届いた
	let angled = false; // 角度が届いた
	let motionFrom = 0; // 加速度が届き始めた時刻

	/** up = 真上の向き。端末の座標で、長さ 1 */
	const tell = (up: { x: number; y: number; z: number }) => {
		sensed = true;
		onTilt({ x: Math.asin(Math.max(-1, Math.min(1, up.x))), y: Math.atan2(up.y, Math.hypot(up.x, up.z)) });
	};

	const onOrientation = (e: DeviceOrientationEvent) => {
		if (e.beta === null || e.gamma === null) return;
		angled = true;
		// 角度のままだと、立てたとき（beta = 90° 付近）に gamma が飛ぶ。真上の向きを端末の座標で出してから角度に戻す
		const b = e.beta * RAD;
		const g = e.gamma * RAD;
		tell({ x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) });
	};
	// iOS は符号が逆だが、角度が必ず届くのでここには来ない
	const onMotion = (e: DeviceMotionEvent) => {
		const a = e.accelerationIncludingGravity;
		if (angled || !a || a.x === null || a.y === null || a.z === null) return;
		motionFrom ||= e.timeStamp;
		const g = Math.hypot(a.x, a.y, a.z);
		if (e.timeStamp - motionFrom < NO_ANGLE || g < 1) return;
		tell({ x: a.x / g, y: a.y / g, z: a.z / g });
	};
	const onMouse = (e: PointerEvent) => {
		if (sensed || e.pointerType !== "mouse") return;
		onTilt({
			x: HELD.x + (e.clientX / window.innerWidth - 0.5) * 2 * MOUSE_RANGE,
			y: HELD.y - (e.clientY / window.innerHeight - 0.5) * 2 * MOUSE_RANGE,
		});
	};

	const unlisten = () => {
		window.removeEventListener("deviceorientation", onOrientation);
		window.removeEventListener("devicemotion", onMotion);
	};
	const listen = () => {
		unlisten();
		window.addEventListener("deviceorientation", onOrientation);
		window.addEventListener("devicemotion", onMotion);
	};
	const sensor = (typeof DeviceOrientationEvent === "undefined" ? {} : DeviceOrientationEvent) as WithPermission;
	let stopped = false;
	const ask = () => {
		window.removeEventListener("click", ask);
		if (sensed) return;
		sensor.requestPermission?.().then((r) => r === "granted" && !stopped && listen(), () => {});
	};
	// Chrome は requestPermission があっても、聞かずに値が届く。待たずに聞き始め、届かなければ最初のタップで許可を求める
	listen();
	if (sensor.requestPermission) window.addEventListener("click", ask);
	window.addEventListener("pointermove", onMouse);
	onTilt(HELD);

	return () => {
		stopped = true;
		window.removeEventListener("click", ask);
		unlisten();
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
