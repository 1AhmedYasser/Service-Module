import { describe, expect, it } from 'vitest';

import { buildJsonPreview, findPathLine, mapJsonPathsToLines, pathKey } from './json-preview';

const flow = {
  nodes: [
    { id: 'start', type: 'start' },
    {
      id: 'api',
      type: 'custom',
      data: {
        endpoint: { definitions: [{ methodType: 'GET', url: 'https://ekilex.ee/api/form/search/{formValue}' }] },
      },
    },
  ],
  edges: [],
};

describe('buildJsonPreview', () => {
  it('indents a single-line file so findings can point to a line', () => {
    const preview = buildJsonPreview(JSON.stringify(flow));

    expect(preview.lines.length).toBeGreaterThan(10);
    expect(preview.lines[0]).toBe('{');
    expect(preview.lines.join('\n')).toBe(JSON.stringify(flow, null, 2));
  });

  it('shows a multi-line file exactly as submitted', () => {
    const original = '{\n    "nodes": [],\n    "edges": []\n}';

    expect(buildJsonPreview(original).lines).toEqual(original.split('\n'));
  });

  it('shows text that is not JSON as is, without line mapping', () => {
    const preview = buildJsonPreview('not json at all');

    expect(preview.lines).toEqual(['not json at all']);
    expect(preview.pathLines.size).toBe(0);
  });
});

describe('mapJsonPathsToLines', () => {
  it('maps object keys and array items to the line where they start', () => {
    const lines = mapJsonPathsToLines(JSON.stringify(flow, null, 2));

    expect(lines.get(pathKey([]))).toBe(1);
    expect(lines.get(pathKey(['nodes']))).toBe(2);
    expect(lines.get(pathKey(['nodes', '0']))).toBe(3);
    expect(lines.get(pathKey(['nodes', '1', 'type']))).toBe(9);
    expect(lines.get(pathKey(['nodes', '1', 'data', 'endpoint', 'definitions', '0', 'url']))).toBe(15);
  });

  it('handles escaped quotes and literals', () => {
    const text = '{\n  "a": "say \\"hi\\"",\n  "b": [true, null, -1.5e3],\n  "c": false\n}';
    const lines = mapJsonPathsToLines(text);

    expect(lines.get(pathKey(['b', '2']))).toBe(3);
    expect(lines.get(pathKey(['c']))).toBe(4);
  });
});

describe('findPathLine', () => {
  it('falls back to the nearest parent with a line', () => {
    const preview = buildJsonPreview(JSON.stringify(flow));

    expect(findPathLine(preview, ['nodes', '1', 'missing', 'deeper'])).toBe(findPathLine(preview, ['nodes', '1']));
  });

  it('returns null when the file is not JSON', () => {
    expect(findPathLine(buildJsonPreview('{oops'), ['nodes'])).toBeNull();
  });
});
