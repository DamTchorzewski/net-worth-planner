/**
 * Small, fast, seedable random numbers for Monte Carlo (ADR 0002: floats, not decimals). Every path
 * gets its own stream derived from the run's seed and the path's index, so results do not depend on
 * how many workers share the paths.
 */

/** SplitMix32 step: spreads a seed into well-mixed 32-bit states. */
function splitmix32(x: number): number {
  x = (x + 0x9e3779b9) | 0;
  let z = x;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/** xoshiro128** generator: a uniform number in [0, 1). */
export type Uniform = () => number;

export function pathRandom(seed: number, path: number): Uniform {
  let s0 = splitmix32(seed ^ Math.imul(path + 1, 0x632be5ab));
  let s1 = splitmix32(s0);
  let s2 = splitmix32(s1);
  let s3 = splitmix32(s2);
  if ((s0 | s1 | s2 | s3) === 0) s0 = 1;
  return () => {
    const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;
    s2 ^= s0;
    s3 ^= s1;
    s1 ^= s2;
    s0 ^= s3;
    s2 ^= t;
    s3 = rotl(s3, 11);
    return result / 4294967296;
  };
}

function rotl(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

/** A standard normal draw (Box–Muller; the second value is kept for the next call). */
export function normalSource(u: Uniform): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let a = 0;
    while (a === 0) a = u();
    const b = u();
    const r = Math.sqrt(-2 * Math.log(a));
    spare = r * Math.sin(2 * Math.PI * b);
    return r * Math.cos(2 * Math.PI * b);
  };
}

/**
 * A Student-t draw with `df` degrees of freedom, scaled to unit variance, so a fat-tailed model has
 * the same volatility as the normal one and differs only in its tails.
 */
export function studentT(normal: () => number, df: number): number {
  let chi = 0;
  for (let i = 0; i < df; i++) {
    const z = normal();
    chi += z * z;
  }
  return (normal() / Math.sqrt(chi / df)) * Math.sqrt((df - 2) / df);
}

/** The lower-triangular L with L·Lᵀ = matrix; throws when the matrix is not positive definite. */
export function cholesky(matrix: readonly (readonly number[])[]): number[][] {
  const n = matrix.length;
  const l = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = matrix[i]![j]!;
      for (let k = 0; k < j; k++) sum -= l[i]![k]! * l[j]![k]!;
      if (i === j) {
        if (sum <= 0) throw new RangeError("The correlation matrix is not positive definite.");
        l[i]![j] = Math.sqrt(sum);
      } else {
        l[i]![j] = sum / l[j]![j]!;
      }
    }
  }
  return l;
}
