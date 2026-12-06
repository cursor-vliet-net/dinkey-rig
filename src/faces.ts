/** Embedded pixel-art boss faces (tiny oval-masked portraits). */

export type BossId = 1 | 2;

export interface FaceSprite {
  readonly w: number;
  readonly h: number;
  readonly canvas: HTMLCanvasElement;
}

function sprite(w: number, h: number, palette: readonly (readonly [number, number, number])[], packed: string): FaceSprite {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let i = 0; i < packed.length; i++) {
    const idx = parseInt(packed[i]!, 36);
    if (idx === 0) continue;
    const c = palette[idx - 1]!;
    const o = i * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { w, h, canvas };
}

export const FACE_1 = sprite(18, 22, [
    [28, 20, 18],
    [124, 64, 40],
    [212, 132, 88],
    [248, 200, 152],
  ],
    '000000011110000000' +
    '000001122221100000' +
    '000012211222210000' +
    '000121111112221000' +
    '001212222222222100' +
    '012134444444322210' +
    '011344444444442210' +
    '012344444444444210' +
    '122344444444444321' +
    '123343233333444431' +
    '123332224422344431' +
    '123322124422334431' +
    '123333234444444441' +
    '122344434444444441' +
    '012344322343444410' +
    '013333322243344410' +
    '013333222233344410' +
    '001333222232344100' +
    '000133332244341000' +
    '000013333344410000' +
    '000001133341100000' +
    '000000011110000000',
  );

export const FACE_2 = sprite(18, 22, [
    [28, 20, 18],
    [248, 200, 152],
    [212, 132, 88],
    [124, 64, 40],
  ],
    '000000011110000000' +
    '000001111111100000' +
    '000012341114310000' +
    '000122223442221000' +
    '001222222322222100' +
    '013222222222222210' +
    '012222222222222210' +
    '012222222222222210' +
    '122222333223333221' +
    '122223344323432221' +
    '123333444324444331' +
    '124233444444444331' +
    '123222333323333221' +
    '122222333323333221' +
    '012233333222333310' +
    '012223333222232210' +
    '012222232232332210' +
    '001222333443323100' +
    '000133333343321000' +
    '000013333333310000' +
    '000001143331100000' +
    '000000011110000000',
  );

export function faceSprite(id: BossId): FaceSprite {
  return id === 1 ? FACE_1 : FACE_2;
}
