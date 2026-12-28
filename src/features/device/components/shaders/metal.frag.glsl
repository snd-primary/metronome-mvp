// face の金属。ヘアライン仕上げのアルミニウムの板。部品の上に重ねるので、穴の所は透かす（色は不透明度を掛けた値）
// size、px、place、hash、noise は common.glsl にある

uniform vec2 tilt;       // 傾き（rad）
uniform vec3 color;      // 地の色
uniform float hairline;  // ヘアラインの濃さ
uniform float power;     // 光の強さ
uniform float spread;    // 光の広がり。中心の 1/3 ほどの明るさになるまでの距離（面の座標）。光源の距離が 1 のときの値
uniform float dist;      // 光源の、面からの距離。1 = 基準、2 = 2倍遠い
uniform vec2 light;      // ふつうに持ったときの光の位置（面の座標）
uniform float grain;     // ヘアラインの向き（rad）。0 = 横

uniform sampler2D edge;  // 穴の縁の形（faceEdge.ts）
uniform vec2 edgeSize;   // ↑ が覆う範囲（面の座標）
uniform float radius;    // 縁の丸みの半径
uniform float corner;    // 画面の外周の角の半径。負 = 外周は丸めない
#define REACH 4.0        // edge に入っている距離の範囲（faceEdge.ts と同じ値）

// 光が当たる位置。傾けると動き、光源が遠いほど大きく動く。大きく傾けても、画面の外へは行ききらない
vec2 lightAt() {
	vec2 reach = size * vec2(0.6, 0.45);
	vec2 move = vec2(tilt.x, 0.8 - tilt.y) * 1600.0 * dist / (1.0 + dist) / reach;
	return light + reach * move / sqrt(1.0 + dot(move, move));
}

// 平らな面の色
vec3 flatFace(vec2 p) {
	vec2 u = vec2(cos(grain), sin(grain));
	mat2 toGrain = mat2(u.x, -u.y, u.y, u.x);
	vec2 g = toGrain * p;   // x = 筋に沿う向き、y = 筋を横切る向き

	// まっすぐで細い筋。明るさは筋を横切る位置だけで決める。筋に沿って変えると、斜めの線に見える。画素より細い筋は、ちらつくので描かない
	float fine = min(2.4, px * 0.8);
	float a = noise(vec2(0.0, g.y * fine)) - 0.5;
	float b = noise(vec2(40.0, g.y * fine * 0.61 + 9.0)) - 0.5;
	float line = a * 0.6 + b * 0.4;

	// 1つの点光源。真下がいちばん明るく、離れるほどなだらかに落ちる
	// 光源が遠いほど、広く、弱くなる（明るさは距離の2乗に反比例）
	float beam = power / (dist * dist);
	vec2 away = (p - lightAt()) / (spread * dist);
	float near = pow(1.0 + dot(away, away), -1.5);
	float core = near * near * near;

	// 光の届かない所は、地の色より少し沈む
	vec3 rgb = color * (0.72 + 1.1 * beam * near);
	rgb += vec3(1.0, 0.99, 0.97) * beam * (0.05 * near + 0.12 * core);
	// 筋は、光の当たる所でだけ見える。ほかの所では、ほとんど無地
	rgb *= 1.0 + line * hairline * (0.02 + 0.30 * near * min(beam, 1.0));

	// 白飛びの手前で、なだらかに頭打ちにする
	rgb = mix(rgb, 1.0 - 0.18 * exp(-(rgb - 0.82) / 0.18), step(0.82, rgb));
	return rgb;
}

// 丸く落ちる縁の色。n = 面の傾き（長さ 1 で真横を向く）。向きによって、部屋の違う所が映る
vec3 roundEdge(vec2 n, float lean) {
	vec2 q = 2.0 * sqrt(max(0.0, 1.0 - lean * lean)) * n - vec2(tilt.x, 0.8 - tilt.y) * 1.6;
	float sky = 1.0 - smoothstep(-0.9, 0.9, q.y + q.x * 0.35);   // 上は明るく、下は暗い
	vec2 l = q - vec2(-0.30, -0.62);
	float beam = power / max(1.0, dist * dist);   // 光源が遠いと弱まる。近づけても、面のようには強めない
	vec3 rgb = color * (0.50 + 0.62 * sky) + vec3(1.0, 0.99, 0.97) * 0.55 * beam * exp(-dot(l, l) / 0.10);
	return min(rgb, 1.0) * mix(1.0, 0.35, lean * lean * lean * lean);   // 落ちきった所は、光が届かない
}

void main() {
	vec2 p = place();
	vec3 e = (texture2D(edge, p / edgeSize).rgb * 255.0 - 127.5) / 127.0;
	vec2 n = e.xy;
	float d = e.z * REACH;   // 穴の縁からの距離。金属の側が正
	float lean = min(length(n), 1.0);

	// 画面の外周。角の丸い四角の外は、何もない
	float on = 1.0;
	if (corner >= 0.0) {
		vec2 c = p - size * 0.5;
		vec2 k = abs(c) - size * 0.5 + corner;
		float o = corner - length(max(k, 0.0)) - min(max(k.x, k.y), 0.0);
		on = clamp(o * px + 0.5, 0.0, 1.0);
		float s = radius > 0.0 ? clamp(1.0 - o / radius, 0.0, 1.0) : 0.0;
		if (s > lean) {
			vec2 out_ = min(k.x, k.y) > 0.0 ? normalize(k) : (k.x > k.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
			n = out_ * sign(c) * s;
			lean = s;
		}
	}

	float metal = clamp(d * px + 0.5, 0.0, 1.0);
	vec3 rgb = vec3(0.0);
	if (metal > 0.0) {
		rgb = flatFace(p);
		if (lean > 0.01) rgb = mix(rgb, roundEdge(n, lean), smoothstep(0.0, 0.45, lean));
		rgb += (hash(gl_FragCoord.xy + 3.7) - 0.5) / 255.0;
	}
	// 板の厚みのぶんの影が、奥にある部品にかかる
	float shade = 0.55 * exp(min(d, 0.0) / 1.6) * smoothstep(-REACH, -REACH * 0.6, d);
	float a = metal + (1.0 - metal) * shade;
	gl_FragColor = vec4(rgb * metal * on, mix(1.0, a, on));
}
