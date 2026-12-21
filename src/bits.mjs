/**
 * src/bits.mjs — Zero-dependency deterministic PRNG and bit-manipulation primitives.
 */

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= (s << 13) >>> 0;
    s ^= (s >>> 17) >>> 0;
    s ^= (s << 5) >>> 0;
    return s >>> 0;
  };
}

export function pop32(x) {
  let v = x >>> 0;
  let c = 0;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

export function popBig(m) {
  let v = m;
  let c = 0;
  while (v > 0n) {
    v &= v - 1n;
    c++;
  }
  return c;
}

export function parityBig(m) {
  let v = m;
  let p = 0;
  while (v > 0n) {
    v &= v - 1n;
    p ^= 1;
  }
  return p;
}

export function bitIdxBig(pow2) {
  let idx = 0;
  let v = pow2;
  while (v > 1n) {
    if (v >= 0x100000000n) {
      v >>= 32n;
      idx += 32;
    } else {
      return idx + 31 - Math.clz32(Number(v));
    }
  }
  return idx;
}

export function maxBitIdxBig(mask) {
  let idx = 0;
  let v = mask;
  while (v >= 0x100000000n) {
    v >>= 32n;
    idx += 32;
  }
  return idx + 31 - Math.clz32(Number(v));
}
