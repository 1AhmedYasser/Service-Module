import { JsonPath } from 'types/import-review';

export interface JsonPreview {
  readonly lines: string[];
  readonly pathLines: ReadonlyMap<string, number>;
}

export const pathKey = (path: readonly string[]): string => JSON.stringify(path);

class JsonLineScanner {
  private index = 0;
  private line = 1;
  readonly pathLines = new Map<string, number>();

  constructor(private readonly text: string) {}

  scan(): void {
    this.skipWhitespace();
    this.value([]);
    this.skipWhitespace();
    if (this.index < this.text.length) throw new Error('Unexpected content after JSON value');
  }

  private record(path: string[]): void {
    const key = pathKey(path);
    if (!this.pathLines.has(key)) this.pathLines.set(key, this.line);
  }

  private skipWhitespace(): void {
    while (this.index < this.text.length) {
      const char = this.text[this.index];
      if (char === '\n') this.line += 1;
      else if (char !== ' ' && char !== '\t' && char !== '\r') return;
      this.index += 1;
    }
  }

  private expect(char: string): void {
    if (this.text[this.index] !== char) throw new Error(`Expected "${char}" at ${this.index}`);
    this.index += 1;
  }

  private value(path: string[]): void {
    this.record(path);
    const char = this.text[this.index];
    if (char === '{') this.object(path);
    else if (char === '[') this.array(path);
    else if (char === '"') this.string();
    else this.literal();
  }

  private object(path: string[]): void {
    this.expect('{');
    this.skipWhitespace();
    if (this.text[this.index] === '}') {
      this.index += 1;
      return;
    }
    for (;;) {
      this.skipWhitespace();
      const keyLine = this.line;
      const key = this.string();
      const childPath = [...path, key];
      if (!this.pathLines.has(pathKey(childPath))) this.pathLines.set(pathKey(childPath), keyLine);
      this.skipWhitespace();
      this.expect(':');
      this.skipWhitespace();
      this.value(childPath);
      this.skipWhitespace();
      if (this.text[this.index] === ',') {
        this.index += 1;
        continue;
      }
      this.expect('}');
      return;
    }
  }

  private array(path: string[]): void {
    this.expect('[');
    this.skipWhitespace();
    if (this.text[this.index] === ']') {
      this.index += 1;
      return;
    }
    for (let item = 0; ; item += 1) {
      this.skipWhitespace();
      this.value([...path, String(item)]);
      this.skipWhitespace();
      if (this.text[this.index] === ',') {
        this.index += 1;
        continue;
      }
      this.expect(']');
      return;
    }
  }

  private string(): string {
    const start = this.index;
    this.expect('"');
    while (this.index < this.text.length && this.text[this.index] !== '"') {
      this.index += this.text[this.index] === '\\' ? 2 : 1;
    }
    this.expect('"');
    return JSON.parse(this.text.slice(start, this.index)) as string;
  }

  private literal(): void {
    const rest = this.text.slice(this.index, this.index + 64);
    const keyword = ['true', 'false', 'null'].find((word) => rest.startsWith(word));
    const token = keyword ?? /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest)?.[0];
    if (!token) throw new Error(`Unexpected token at ${this.index}`);
    this.index += token.length;
  }
}

export const mapJsonPathsToLines = (text: string): Map<string, number> => {
  try {
    JSON.parse(text);
    const scanner = new JsonLineScanner(text);
    scanner.scan();
    return scanner.pathLines;
  } catch {
    return new Map();
  }
};

export const buildJsonPreview = (original: string): JsonPreview => {
  let text = original;
  if (!original.includes('\n')) {
    try {
      text = JSON.stringify(JSON.parse(original), null, 2);
    } catch {
      text = original;
    }
  }
  return { lines: text.split('\n'), pathLines: mapJsonPathsToLines(text) };
};

export const findPathLine = (preview: JsonPreview, path: JsonPath): number | null => {
  for (let length = path.length; length >= 0; length -= 1) {
    const line = preview.pathLines.get(pathKey(path.slice(0, length)));
    if (line != null) return line;
  }
  return null;
};
