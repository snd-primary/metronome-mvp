// SETS: 「N小節演奏してN小節Rest」を1ループとして繰り返す練習機能
// 画面での名前は practice（キーは prac）。コードと保存の名前は sets のまま
// 仕様: /mnt/project-files/knowledge/SETS機能 仕様メモ.md

export type SetsConfig = {
	enabled: boolean; // practice のスイッチ。オフでも下の値は残す
	playBars: number; // 演奏の小節数
	restBars: number; // Restの小節数（0 = なし）
	loops: number; // ループ回数（0 = 無限）
	bpmStep: number; // 1ループごとのBPM増減
	repeat: boolean; // 最後のループ後に頭へ戻るか
};

/** 画面に出す短い名前 */
export const SETS_NAME = "prac";

/** 1ループの上限（Rest込み）。一旦の値 */
export const MAX_LOOP_BARS = 16;

export const DEFAULT_SETS: SetsConfig = {
	enabled: false,
	playBars: 4,
	restBars: 0,
	loops: 0,
	bpmStep: 0,
	repeat: false,
};

export const BPM_MIN = 20;
export const BPM_MAX = 300;

export const clampBpm = (bpm: number) =>
	Math.min(BPM_MAX, Math.max(BPM_MIN, bpm));

/** 素の状態: practice のスイッチがオフ（値を設定しただけではオンにならない） */
export const isBareSets = (s: SetsConfig) => !s.enabled;

export const loopLength = (s: SetsConfig) => s.playBars + s.restBars;

/** ループごとのBPM（開始BPMから、ループ番号ぶんステップを積む） */
export const bpmForLoop = (startBpm: number, s: SetsConfig, loopIndex: number) =>
	clampBpm(startBpm + s.bpmStep * loopIndex);

/** 有限回数のときの総時間（秒）。最後のループのあとのRestは省く */
export const totalSeconds = (
	startBpm: number,
	s: SetsConfig,
	beatsPerBar: number,
): number | null => {
	if (s.loops === 0) return null;
	let sec = 0;
	for (let i = 0; i < s.loops; i++) {
		const bpm = bpmForLoop(startBpm, s, i);
		const secPerBar = (60 / bpm) * beatsPerBar;
		sec += s.playBars * secPerBar;
		const isLast = i === s.loops - 1;
		if (!isLast || s.repeat) {
			// Restの頭で次のBPMに切り替わる
			const restBpm = isLast ? bpm : bpmForLoop(startBpm, s, i + 1);
			sec += s.restBars * (60 / restBpm) * beatsPerBar;
		}
	}
	return sec;
};

export const formatClock = (sec: number) => {
	const s = Math.max(0, Math.floor(sec));
	const m = Math.floor(s / 60);
	return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
