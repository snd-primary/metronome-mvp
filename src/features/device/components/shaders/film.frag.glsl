// LCD の上に重ねる1枚の層。出力は乗算済みアルファ: 結果 = rgb + 下の絵 × (1 - a)。
// rgb は反射した光、a は表示を弱める量
// size、px、place、hash、noise は common.glsl にある

uniform sampler2D film;
uniform vec2 tilt;    // 傾き（rad）
uniform float wear;
uniform float glare;
uniform float glint;
uniform float cell;     // 表示をパネルになじませる強さ
uniform float dots;     // 画素の間隔（ピクセル）

// 角の丸い四角までの距離（中は負）
float box(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// LCD の外形までの距離（lcdBg と同じ形: 角の丸み 48、右の辺は下へ行くほど 4.5 内側）
float panel(vec2 p) {
	float right = size.x - 4.5 * clamp((p.y - 48.0) / (size.y - 96.0), 0.0, 1.0);
	vec2 b = vec2(right, size.y) * 0.5;
	return box(p - b, b, 48.0);
}
// 部屋の灯り（xy = 向き、z = 強さ）。手に持つ角度のどこでも、どれかが近くにあるように散らしてある
#define LAMPS 5
vec3 lampAt(int i) {
	if (i == 0) return vec3(-0.16, -0.26, 1.0);
	if (i == 1) return vec3(1.05, -0.75, 0.7);
	if (i == 2) return vec3(-1.20, 0.55, 0.7);
	if (i == 3) return vec3(0.45, 1.25, 0.8);
	return vec3(-0.50, -1.60, 0.8);
}
// 灯り1つ分の反射。x = つや消しの面で広がった光だまり、y = 芯。こすり目と直角の向きに伸びる
vec2 lamp(vec2 dir, vec2 at, float power) {
	vec2 d = dir - at;
	d = mat2(0.94, -0.34, 0.34, 0.94) * d;
	d.x *= 0.62;
	float q = dot(d, d);
	float wide = 1.0 / (1.0 + q / 0.20);
	return power * vec2(wide * wide, exp(-q / 0.035));
}

void main() {
	vec2 p = place();
	vec3 rgb = vec3(0.0);
	float a = 0.0;

	float inside = -panel(p);
	// 外枠の線はパネルの外なので、触らない
	float body = smoothstep(1.2, 2.2, inside);
	vec2 dtilt = vec2(tilt.x, 0.8 - tilt.y);

	// 液晶そのもの。表示は光の窓なので真っ白にはならず、地も真っ黒にはならない。
	// 明るさは奥の光のムラと、見る角度で変わる（正面から外れるほど薄く、青く沈む）
	vec2 look = (p - size * 0.5) / size.x * 0.7 + dtilt * 1.3 + vec2(0.0, 0.10);
	float off = 1.0 - exp(-dot(look, look) * 1.6);
	float glow = noise(p / 130.0 + 3.0) * 0.6 + noise(p / 47.0 + 11.0) * 0.4;
	float dim = 0.10 + 0.18 * off + 0.12 * (0.5 - glow);
	vec3 ground = mix(vec3(0.062, 0.072, 0.070), vec3(0.050, 0.052, 0.098), off) * (0.65 + 0.7 * glow);
	// 画素のすき間。光っているところほど、はっきり見える
	vec2 gap = step(dots - 1.0, mod(floor(gl_FragCoord.xy), dots));
	float mesh = max(gap.x, gap.y);
	dim = mix(dim, 1.0, mesh * 0.27);
	ground *= 1.0 - mesh * 0.30;
	rgb += ground * cell * body;
	a = dim * cell * body;

	// AR コートの傷み。剥げても液晶は無事なので、表示は欠けない。違うのは光の返し方だけ
	vec4 f = texture2D(film, gl_FragCoord.xy / (size * px)) * step(0.001, wear);
	// 灯りがなくても、剥げたガラスは部屋の明るさを白っぽく返す
	rgb += body * glint * (vec3(0.105, 0.108, 0.118) * f.r + vec3(0.070, 0.058, 0.048) * f.g + vec3(0.170, 0.175, 0.195) * f.b);

	if (glare > 0.0) {
		// この画素が鏡なら見える方向。端末を傾けると、その2倍動く
		vec2 dir = (p - size * 0.5) / size.x * 0.95 - dtilt * 2.0;

		vec2 lobe = vec2(0.0);
		vec2 toward = vec2(1e-4);
		for (int i = 0; i < LAMPS; i++) {
			vec3 l = lampAt(i);
			vec2 v = lamp(dir, l.xy, l.z);
			lobe += v;
			toward += (l.xy - dir) * v.x;
		}

		// 枠より一段低いパネルなので、枠の影が落ちる。影も傾きでずれる
		float shade = smoothstep(-1.0, 13.0, -panel(p - vec2(2.0, 5.0) - dtilt * 14.0));
		shade = mix(0.25, 1.0, shade);

		// コートが残っているところ: 反射は弱く、青から紫に色づく。角度がつくと、わずかに赤へ寄る
		float skew = length(dir - lampAt(0).xy);
		vec3 coat = mix(vec3(0.22, 0.27, 0.48), vec3(0.31, 0.25, 0.47), smoothstep(0.10, 0.55, skew));
		coat = mix(coat, vec3(0.38, 0.22, 0.28), 0.6 * smoothstep(0.55, 1.10, skew));
		float haze = lobe.x;
		vec3 light = coat * (haze * 0.40 + 0.030 + lobe.y * 0.10);
		// 剥げたところ: 素のガラスなので、同じ光を色づけずに何倍も強く返す。
		// 強さは光の中心からの距離だけで決まる
		float dull = pow(min(haze, 1.0), 1.25);
		light = mix(light, vec3(0.70, 0.78, 0.82) * (dull * 0.50 * glint + 0.03), f.r);
		// 剥げぎわは、薄く残ったコートが黄みがかる
		light += vec3(0.62, 0.50, 0.32) * f.g * dull * 0.34 * glint;
		// 擦り傷: 光の中心を囲む向きの傷ほど、よく光る
		float t = f.a * 3.14159;
		float across = abs(dot(vec2(-sin(t), cos(t)), normalize(toward)));
		light += vec3(0.86, 0.92, 1.0) * f.b * dull * (0.34 + 0.66 * across * across) * glint;
		light *= shade;
		// 表のガラスの縁。灯りのある側だけ細く光る
		vec2 n = normalize(vec2(panel(p + vec2(0.5, 0.0)) - panel(p - vec2(0.5, 0.0)), panel(p + vec2(0.0, 0.5)) - panel(p - vec2(0.0, 0.5))) + 1e-4);
		float rim = smoothstep(3.2, 1.6, inside) * smoothstep(0.2, 1.0, inside);
		float facing = pow(max(0.0, dot(n, normalize(vec2(-0.35, -0.8) + dtilt * 2.5))), 3.0);
		light += vec3(0.85, 0.92, 1.0) * rim * (0.06 + 0.55 * facing);

		rgb += light * glare;
		// 光が当たると、表示のコントラストが落ちる
		float wash = (haze * mix(0.26, 0.34, cell) + f.r * dull * glint * 0.16) * shade * glare;
		a = mix(a, 1.0, clamp(wash, 0.0, 0.85));
	}

	// 暗い階調の縞を散らす
	rgb += (hash(gl_FragCoord.xy + 3.7) - 0.5) / 255.0;
	gl_FragColor = vec4(max(rgb, 0.0), a);
}
