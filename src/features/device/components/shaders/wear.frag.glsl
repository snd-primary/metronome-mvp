// AR コートの傷み。傾きで変わらないので、つまみを動かしたときに1度だけテクスチャに描く。
// r = コートが剥げた面、g = 剥げぎわ（コートが薄く残っている）、b = 擦り傷、a = 擦り傷の向き（0〜1 = 0〜180度）
// size、px、place、hash、noise は common.glsl にある

uniform float wear;
uniform float seed;
uniform float peel;      // 面の剥がれの量
uniform float scratch;   // 擦り傷の量

float detail(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 6; i++) {
		v += a * noise(p);
		p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
		a *= 0.55;
	}
	return v / 1.08;
}
vec2 turn(vec2 p, float t) { return vec2(cos(t) * p.x + sin(t) * p.y, cos(t) * p.y - sin(t) * p.x); }
float rnd(float n) { return hash(vec2(n, seed * 3.17 + 1.0)); }

// 飛び散った小さな剥げ
float flecks(vec2 p, float cell, float density) {
	vec2 i = floor(p / cell);
	float best = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = i + vec2(x, y);
		float h = hash(c + 0.5);
		if (h > density) continue;
		float k = hash(c + 19.1);
		vec2 d = p - (c + 0.15 + 0.7 * vec2(hash(c + 3.3), hash(c + 7.7))) * cell;
		float r = cell * (0.07 + 0.30 * k * k * k) * smoothstep(0.0, 0.3, 1.0 - h / density);
		best = max(best, 1.0 - smoothstep(r - 0.35, r + 0.35, length(d * vec2(1.0, 0.6 + 0.4 * k))));
	}
	return best;
}

void main() {
	vec2 p = place();
	vec2 s = p + seed * vec2(37.7, 71.3);
	vec2 rough = vec2(noise(s / 5.0), noise(s / 5.0 + 31.0)) - 0.5;

	// 剥がれの中心。手がよく触れる所や、挟まれて擦れた所から広がる
	vec2 at = size * vec2(0.34 + 0.40 * rnd(1.0), 0.34 + 0.34 * rnd(2.0));
	float lean = -0.75 + 0.7 * rnd(3.0);
	vec2 q = turn(p - at, lean) / size.x;
	float near = exp(-dot(q * vec2(1.7, 3.8), q * vec2(1.7, 3.8)));
	vec2 at2 = at + size * vec2(-0.16 + 0.1 * rnd(4.0), 0.24);
	vec2 q2 = turn(p - at2, lean - 0.3) / size.x;
	near = max(near, 0.9 * exp(-dot(q2 * vec2(3.6, 5.2), q2 * vec2(3.6, 5.2))));

	// つながった面。網のようにつながり、中に島が残って、輪郭は細かくちぎれる
	float amount = wear * peel;
	float mass = detail(s / 34.0 + rough * 0.14);
	vec2 bend = s / 21.0 + (mass - 0.5) * 2.2;
	float web = 1.0 - abs(2.0 * noise(bend + 50.0) - 1.0);
	web = max(web, 0.92 - abs(2.0 * noise(bend.yx * 1.7 + 80.0) - 1.0));
	float level = near * 0.80 + (web - 0.62) * 0.55 + (mass - 0.5) * 1.15 - mix(1.45, 0.38, sqrt(amount));
	// 液だれと拭き跡。面の近くから、上下に細く伸びる
	vec2 run = turn(s, 0.16 + rough.x * 0.02);
	float drip = noise(vec2(run.x / 4.2, run.y / 58.0)) * 0.65 + noise(vec2(run.x / 2.1, run.y / 30.0)) * 0.35;
	level = max(level, near * 0.62 + (drip - 0.5) * 1.5 + (mass - 0.5) * 0.7 - mix(1.45, 0.66, sqrt(amount)));

	// 縁の傷み。枠ぎわから細かく欠ける
	vec2 e = min(p, size - p);
	float rim = min(e.x, e.y);
	float chew = detail(s / vec2(13.0, 9.0) + 40.0);
	float side = 0.55 + 0.45 * noise(s / 60.0 + 90.0);
	level = max(level, exp(-rim / 7.0) * 0.80 * side + (chew - 0.5) * 1.5 - mix(0.95, 0.22, sqrt(wear)));

	float bare = smoothstep(0.0, 0.035, level) * step(0.001, wear);
	float thin = smoothstep(-0.055, 0.0, level) * (1.0 - smoothstep(0.02, 0.07, level)) * step(0.001, wear);

	// 飛び散り。剥がれた面のまわりと縁に多い
	float many = wear * (0.10 + 1.15 * near * peel + 0.45 * exp(-rim / 30.0) + 0.25 * scratch * noise(s / 40.0 + 5.0));
	bare = max(bare, flecks(s + rough * 4.0, 9.0, many * (0.18 + 0.37 * peel)));
	bare = max(bare, flecks(s + rough * 2.0 + 300.0, 4.2, many * 0.40) * 0.9);
	bare = max(bare, flecks(s + rough * 7.0 + 700.0, 17.0, many * 0.8 * peel));

	// 擦り傷。多くは横向きで少し弧を描き、一部は1か所に集まって交差する
	float line = 0.0, angle = 0.0;
	vec2 knot = size * vec2(0.62 + 0.2 * rnd(5.0), 0.26 + 0.2 * rnd(6.0));
	float count = 220.0 * wear * scratch;
	for (int i = 0; i < 220; i++) {
		float n = float(i) * 7.0 + 20.0;
		if (float(i) >= count) break;
		bool tight = rnd(n) < 0.30;
		vec2 c = tight ? knot + (vec2(rnd(n + 1.0), rnd(n + 2.0)) - 0.5) * size * vec2(0.26, 0.42) : size * vec2(rnd(n + 1.0), rnd(n + 2.0));
		float t = tight ? 1.57 + (rnd(n + 3.0) - 0.5) * 2.6 : (rnd(n + 3.0) - 0.5) * 0.6 + (rnd(n + 4.0) < 0.14 ? 1.45 : 0.0);
		float k = rnd(n + 5.0);
		float len = tight ? 4.0 + 26.0 * k : 3.0 + 62.0 * k * k * k;
		vec2 d = turn(p - c, t);
		if (abs(d.x) > len || abs(d.y) > 30.0) continue;
		d.y -= (rnd(n + 6.0) - 0.5) * 0.010 * d.x * d.x * (tight ? 0.4 : 1.0);
		// 両端が細く、ところどころ途切れる
		float w = (0.16 + 0.42 * rnd(n + 1.5) * rnd(n + 1.7)) * sqrt(max(0.0, 1.0 - d.x * d.x / (len * len)));
		float skip = (0.30 + 0.70 * noise(vec2(d.x * 0.11 + n * 3.0, n))) * smoothstep(0.12, 0.30, noise(vec2(d.x * 0.23 + n * 5.0, n + 9.0)));
		float v = (1.0 - smoothstep(w, w + 0.42, abs(d.y + (noise(vec2(d.x * 0.3, n)) - 0.5) * 0.9))) * skip * (0.50 + 0.50 * rnd(n + 2.5));
		if (v > line) { line = v; angle = t; }
	}
	gl_FragColor = vec4(bare, thin, line, fract(angle / 3.14159 + 1.0));
}
