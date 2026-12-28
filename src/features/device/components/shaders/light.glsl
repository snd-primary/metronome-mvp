// face の金属（metal）と LCD のガラス（film）で共通の、1つの点光源。位置と長さは face の座標
uniform vec2 tilt;       // 傾き（rad）
uniform vec2 room;       // face の大きさ
uniform vec2 light;      // ふつうに持ったときの光の位置
uniform float power;     // 光の強さ
uniform float spread;    // 光の広がり。中心の 1/3 ほどの明るさになるまでの距離。光源の距離が 1 のときの値
uniform float dist;      // 光源の、面からの距離。1 = 基準、2 = 2倍遠い

// 光が当たる位置。傾けると動き、光源が遠いほど大きく動く。大きく傾けても、画面の外へは行ききらない
vec2 lightAt() {
	vec2 reach = room * vec2(0.6, 0.45);
	vec2 move = vec2(tilt.x, 0.8 - tilt.y) * 1600.0 * dist / (1.0 + dist) / reach;
	return light + reach * move / sqrt(1.0 + dot(move, move));
}
// 真下での明るさ。距離の2乗に反比例する
float beam() { return power / (dist * dist); }
// 場所による落ち方。真下が 1 で、離れるほどなだらかに落ちる。光源が遠いほど広い
float falloff(vec2 p) {
	vec2 away = (p - lightAt()) / (spread * dist);
	return pow(1.0 + dot(away, away), -1.5);
}
