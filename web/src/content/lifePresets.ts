// Occupied cells from the original GameOfLife presets.
export const lifePresets: Record<string, [number, number[]]> = {"Beacon": [6, [7, 8, 13, 14, 21, 22, 27, 28]], "Blinker": [11, [23, 24, 25, 28, 29, 30, 40, 41, 42]], "Growth": [40, [618, 619, 620, 622, 658, 701, 702, 739, 740, 742, 778, 780, 782]], "Glider gun": [50, [330, 378, 380, 418, 419, 426, 427, 440, 441, 467, 471, 476, 477, 490, 491, 506, 507, 516, 522, 526, 527, 556, 557, 566, 570, 572, 573, 578, 580, 616, 622, 630, 667, 671, 718, 719]], "Acorn": [40, [736, 778, 815, 816, 819, 820, 821]], "R-pentomino": [40, [739, 740, 778, 779, 819]]};

// Keep the original six names and occupied cells intact. The original Blinker
// preset has three groups, so also include an isolated three-cell oscillator.
const pulsar: number[] = [];
for (const row of [2, 7, 9, 14]) {
  for (const column of [4, 5, 6, 10, 11, 12]) {
    pulsar.push(row * 17 + column, column * 17 + row);
  }
}

export const patterns: typeof lifePresets = {
  Glider: [12, [27, 40, 50, 51, 52]],
  Block: [8, [27, 28, 35, 36]],
  'Single blinker': [9, [39, 40, 41]],
  Pulsar: [17, pulsar],
  ...lifePresets,
};
