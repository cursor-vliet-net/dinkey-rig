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

export const FACE_1 = sprite(24, 30, [
    [142, 99, 59],
    [135, 111, 86],
    [152, 110, 70],
    [115, 95, 78],
    [87, 72, 61],
    [154, 126, 96],
    [194, 167, 149],
    [225, 196, 177],
    [203, 187, 172],
    [177, 145, 126],
    [237, 217, 202],
    [248, 240, 232],
    [158, 140, 121],
    [154, 119, 84],
  ],
    '000000000112231000000000' +
    '000000011455422410000000' +
    '000000555555554223000000' +
    '000005555555555544200000' +
    '000055544224444555420000' +
    '000554678889988764542000' +
    '00454a788bbbbbbbb9255100' +
    '0055777988888b8bbc925100' +
    '045277799988bb8bbbbd4430' +
    '0456777998888bbbbbb9d230' +
    '054da77777777aa78bcc7630' +
    '154a77d452daa622a8ccbde3' +
    '152aa62245697616a7bcc7e3' +
    '152a6244556b8455da8cc7e3' +
    '352a645555abba42778cc733' +
    '354addd6da7bbb888bbcc973' +
    'e64d77799a79bc888bbccb7e' +
    '1e46a777ae26787a8bcccb86' +
    '3e26da763152aaaeabccc88a' +
    '066dddd2d624477de9cccbb0' +
    '0a66d6e266222a9dd7ccc8b0' +
    '0de2dd6655555445d9bcc660' +
    '003e6dd644442a7668bcbe00' +
    '00ee666daae227b9a8bcbe00' +
    '000ee266dad6a78998bcb000' +
    '0000e226daaa79899bbc0000' +
    '0000022242666d999bb00000' +
    '00000044455544d798000000' +
    '00000004444446d790000000' +
    '0000000004442d7000000000',
  );

export const FACE_2 = sprite(24, 34, [
    [212, 176, 165],
    [160, 123, 121],
    [113, 79, 72],
    [80, 66, 64],
    [143, 100, 87],
    [168, 110, 91],
    [199, 126, 101],
    [123, 98, 96],
    [183, 124, 105],
    [161, 101, 86],
    [206, 134, 106],
    [136, 84, 73],
  ],
    '000000000001234000000000' +
    '000000000234444440000000' +
    '000000013444444444000000' +
    '000000244444444444400000' +
    '000002444444444444430000' +
    '000014455444444443677000' +
    '0000846996344443abbbb000' +
    '000142b9bb9c34c6bbbbbb00' +
    '00023bb9bbb9556bbbbbbb00' +
    '00082999977797777bbbbbb0' +
    '0008999999777b777777bbb0' +
    '0012999997bbbb7bbbbbbbb0' +
    '00129999bbbbbbbbbbbbbb7b' +
    '0002229999977b776aa66bb7' +
    '00121225c3c5a96ac3c5a9bb' +
    '001212255c33566c33c66a69' +
    '00122888c34339bc443c5555' +
    '00248288444444444344cca6' +
    '0028822283c33354ccc56996' +
    '00222692a5cc391a5cca6777' +
    '001222695c563bbbc6aa6979' +
    '001222566668abbba566aaa9' +
    '001212585c38bbbb7acaa670' +
    '0002212aa6a6bbbbb66bbbb0' +
    '0002212996c22aa6a6c6bbb0' +
    '00022229ac6a333ccb7c6700' +
    '00018225c566633a9676c600' +
    '00008885c55a6aca6666c000' +
    '00002885c3c5cccccccca000' +
    '0000188834385cccacc30000' +
    '0000088833626aa679600000' +
    '0000003338a65555a6000000' +
    '0000000488566aa660000000' +
    '000000000885a6a000000000',
  );

export function faceSprite(id: BossId): FaceSprite {
  return id === 1 ? FACE_1 : FACE_2;
}
