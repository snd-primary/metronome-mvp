/**
 * チップの見せ方の候補（playground の look > sets chip で切り替える）。
 * それぞれ1つの軸だけを変える。
 * - figma: Figma どおり（黒い箱＋3桁の7セグ、ラベルは白12px）
 * - noGhost: 消灯セグメントを消す（「88」の影をなくす）
 * - hierarchy: ラベルを小さく薄く、値を大きく、間を詰める
 * - noBox: 黒い箱をなくし、LCD の地にそのまま置く
 * - text: 値を7セグではなく文字（Michroma）で出す
 */
export const CHIP_STYLES = ["figma", "noGhost", "hierarchy", "noBox", "text"] as const;
export type ChipStyle = (typeof CHIP_STYLES)[number];
