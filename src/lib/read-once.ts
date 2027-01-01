// Remembers what was read from a picture, so that a screen that doesn't change costs nothing to read again
export class ReadOnce<T> {
  private readonly _size: number;
  // Least recently seen first
  private _known = new Map<string, T>();

  constructor(size: number) {
    this._size = size;
  }

  // The settings are whatever else changes the result
  public async get(settings: string, pixels: Uint8ClampedArray, read: () => Promise<T>): Promise<T> {
    const key = `${settings} ${pixels.length} ${hash(pixels)}`;
    const result = this._known.has(key) ? this._known.get(key) : await read();

    this._known.delete(key);
    this._known.set(key, result);

    if (this._known.size > this._size) {
      this._known.delete(this._known.keys().next().value);
    }

    return result;
  }
}

// 64 bits, so that two pictures never share one in practice
function hash(pixels: Uint8ClampedArray): string {
  const values = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4);
  let a = 0x811c9dc5;
  let b = 0x41c6ce57;

  for (let i = 0; i < values.length; i++) {
    a = Math.imul(a ^ values[i], 0x01000193);
    a ^= a >>> 15;
    b = Math.imul(b ^ values[i], 0x5bd1e995);
    b ^= b >>> 13;
  }

  return `${a} ${b}`;
}
