// face の金属。ヘアライン仕上げのアルミニウムの板。部品の上に重ねるので、穴の所は透かす（色は不透明度を掛けた値）
// size、px、place、hash、noise は common.glsl、tilt、lampAt、mirror は light.glsl にある

uniform vec4 lcd;        // LCD の位置と大きさ（left, top, w, h）
uniform vec3 color;      // 地の色
uniform float hairline;  // ヘアラインの濃さ
uniform float shine;     // 反射の強さ
uniform float grain;     // ヘアラインの向き（rad）。0 = 横

uniform sampler2D edge;  // 穴の縁の形（faceEdge.ts）
uniform vec2 edgeSize;   // ↑ が覆う範囲（面の座標）
uniform float radius;    // 縁の丸みの半径
uniform float corner;    // 画面の外周の角の半径。負 = 外周は丸めない
#define REACH 4.0        // edge に入っている距離の範囲（faceEdge.ts と同じ値）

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

	// 筋の面は、筋を横切る向きにだけ粗い。だから灯りは、筋と直角に長く伸びた帯になる
	vec2 dir = toGrain * mirror(p - lcd.xy - lcd.zw * 0.5, lcd.z);
	dir.x += b * 0.08 * hairline;
	float band = 0.0, core = 0.0;
	for (int i = 0; i < LAMPS; i++) {
		vec3 l = lampAt(i);
		vec2 d = dir - toGrain * l.xy;
		float far = exp(-d.y * d.y / 0.9);
		band += l.z * far * exp(-d.x * d.x / 0.16);
		core += l.z * far * exp(-d.x * d.x / 0.012);
	}

	// 灯りの当たらない所は地の色より沈み、帯の中は明るくなる
	float lit = mix(1.0, 0.70 + 0.42 * band, min(shine, 1.0)) + max(shine - 1.0, 0.0) * 0.3 * band;
	vec3 rgb = color * lit;
	// 筋は、灯りが映り込んだ所でだけ見える。ほかの所では、ほとんど無地
	float glint = smoothstep(0.35, 1.0, band) * min(shine, 1.0);
	rgb *= 1.0 + line * hairline * (0.02 + 0.23 * glint);
	rgb += vec3(1.0, 0.99, 0.97) * core * shine * (0.17 + 0.09 * line * hairline);

	// 白飛びの手前で、なだらかに頭打ちにする
	rgb = mix(rgb, 1.0 - 0.18 * exp(-(rgb - 0.82) / 0.18), step(0.82, rgb));
	return rgb;
}

// 丸く落ちる縁の色。n = 面の傾き（長さ 1 で真横を向く）。向きによって、部屋の違う所が映る
vec3 roundEdge(vec2 n, float lean) {
	vec2 q = 2.0 * sqrt(max(0.0, 1.0 - lean * lean)) * n - vec2(tilt.x, 0.8 - tilt.y) * 1.6;
	float sky = 1.0 - smoothstep(-0.9, 0.9, q.y + q.x * 0.35);   // 上は明るく、下は暗い
	vec2 l = q - vec2(-0.30, -0.62);
	vec3 rgb = color * (0.50 + 0.62 * sky) + vec3(1.0, 0.99, 0.97) * 0.55 * shine * exp(-dot(l, l) / 0.10);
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
