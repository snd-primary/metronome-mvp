// LCD のガラス（film）と face の金属（metal）で共通の光源。同じ部屋の灯りが、両方に映る
uniform vec2 tilt;    // 傾き（rad）

// 部屋の灯り（xy = 向き、z = 強さ）。手に持つ角度のどこでも、どれかが近くにあるように散らしてある
#define LAMPS 5
vec3 lampAt(int i) {
	if (i == 0) return vec3(-0.16, -0.26, 1.0);
	if (i == 1) return vec3(1.05, -0.75, 0.7);
	if (i == 2) return vec3(-1.20, 0.55, 0.7);
	if (i == 3) return vec3(0.45, 1.25, 0.8);
	return vec3(-0.50, -1.60, 0.8);
}
// その画素が鏡なら見える方向。p は LCD の中心から、w は LCD の幅。端末を傾けると、その2倍動く
vec2 mirror(vec2 p, float w) { return p / w * 0.95 - vec2(tilt.x, 0.8 - tilt.y) * 2.0; }
