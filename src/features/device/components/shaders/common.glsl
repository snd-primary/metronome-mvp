// wear.frag.glsl と film.frag.glsl の頭に、LcdFilm.tsx がつなげる共通部分
precision highp float;
uniform vec2 size;    // LCD の大きさ（LCD の座標）
uniform float px;     // LCD の 1 が何ピクセルか

vec2 place() { return vec2(gl_FragCoord.x, size.y * px - gl_FragCoord.y) / px; }

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
