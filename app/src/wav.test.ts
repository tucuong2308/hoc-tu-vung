import { it, expect } from 'vitest';
import { encodeWav, resampleLinear } from './wav';
it('WAV 16-bit mono: header 44 byte, kẹp biên độ', () => {
  const buf = encodeWav(new Float32Array([1, -1, 0, 2]), 16000);
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(...new Uint8Array(buf, o, 4));
  expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  expect([buf.byteLength, v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true)]).toEqual([52, 1, 16000, 16]);
  expect([0, 1, 2, 3].map((i) => v.getInt16(44 + 2 * i, true))).toEqual([32767, -32768, 0, 32767]);
});
it('resampleLinear 48 kHz → 16 kHz', () => {
  const out = resampleLinear(Float32Array.from({ length: 48 }, (_, i) => i), 48000, 16000);
  expect(out).toHaveLength(16);
  expect(out[1]).toBeCloseTo(3);
});
