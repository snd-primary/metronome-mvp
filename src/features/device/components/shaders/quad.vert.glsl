// 画面いっぱいの三角形。どの描画でも共通
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
