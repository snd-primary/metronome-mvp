// face の金属。ヘアライン仕上げのアルミニウム。下に重なるものはないので、不透明で塗る
// size、px、place、hash、noise は common.glsl、tilt、lampAt、mirror は light.glsl にある

uniform vec4 lcd;        // LCD の位置と大きさ（left, top, w, h）
uniform vec3 color;      // 地の色
uniform float hairline;  // ヘアラインの濃さ
uniform float shine;     // 反射の強さ
uniform float grain;     // ヘアラインの向き（rad）。0 = 横

void main() {
	vec2 p = place();
	// LCD に隠れて見えない所は計算しない
	vec2 hid = min(p - lcd.xy, lcd.xy + lcd.zw - vec2(0.0, 45.0) - p);
	if (min(hid.x, hid.y) > 20.0) { gl_FragColor = vec4(color, 1.0); return; }

	vec2 u = vec2(cos(grain), sin(grain));
	mat2 toGrain = mat2(u.x, -u.y, u.y, u.x);
	vec2 g = toGrain * p;   // x = 筋に沿う向き、y = 筋を横切る向き

	// 長さと太さの違う筋を重ねる。画素より細い筋は、ちらつくので描かない
	float fine = min(2.4, px * 0.8);
	float a = noise(vec2(g.x / 46.0, g.y * fine)) - 0.5;
	float b = noise(vec2(g.x / 17.0 + 40.0, g.y * fine * 0.61 + 9.0)) - 0.5;
	float c = noise(vec2(g.x / 120.0 + 80.0, g.y * 0.32 + 5.0)) - 0.5;
	float line = a * 0.5 + b * 0.32 + c * 0.18;

	// 筋の面は、筋を横切る向きにだけ粗い。だから灯りは、筋と直角に長く伸びた帯になる
	vec2 dir = toGrain * mirror(p - lcd.xy - lcd.zw * 0.5, lcd.z);
	dir += vec2(b * 0.10, a * 0.5) * hairline;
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
	// 筋は、光っている所ほどよく見える
	rgb *= 1.0 + line * hairline * (0.34 + 0.40 * band * shine);
	rgb += vec3(1.0, 0.99, 0.97) * core * shine * (0.17 + 0.30 * line * hairline);

	// 白飛びの手前で、なだらかに頭打ちにする
	rgb = mix(rgb, 1.0 - 0.18 * exp(-(rgb - 0.82) / 0.18), step(0.82, rgb));
	rgb += (hash(gl_FragCoord.xy + 3.7) - 0.5) / 255.0;
	gl_FragColor = vec4(rgb, 1.0);
}
