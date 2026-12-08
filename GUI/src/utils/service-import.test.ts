import { describe, expect, it, vi } from 'vitest';

import {
  ImportTooLargeError,
  MAX_IMPORT_SIZE_BYTES,
  prepareImportService,
  prepareImportSubmission,
  serviceNameFromFileName,
} from './service-import';

vi.mock('services/service-builder', () => ({
  buildAllServiceContents: vi.fn((_nodes: unknown[], _edges: unknown[], name: string) => {
    if (name === 'Broken_flow') throw new Error('Cannot build flow');
    return { name, content: { declaration: { name } }, subServices: [] };
  }),
}));

vi.mock('store/new-services.store', () => ({ default: { getState: () => ({}) } }));

const jsonFile = (content: string, name: string, size = content.length) => {
  const file = new File([content], name);
  Object.defineProperty(file, 'size', { value: size });
  Object.defineProperty(file, 'text', { value: vi.fn(() => Promise.resolve(content)) });
  return file;
};

const flowJson = JSON.stringify({ nodes: [{ id: 'start', type: 'start' }], edges: [] });

describe('serviceNameFromFileName', () => {
  it('replaces spaces and removes the extension and export timestamps', () => {
    expect(serviceNameFromFileName('Address check_2026_11_30_15_42_00.json')).toBe('Address_check');
  });
});

describe('prepareImportService', () => {
  it('keeps the original file and the built flow for a valid export', () => {
    const service = prepareImportService('Address check.json', flowJson);

    expect(service).toMatchObject({
      fileName: 'Address_check',
      originalJson: flowJson,
      content: { declaration: { name: 'Address_check' } },
      buildError: null,
    });
    expect(JSON.parse(service.flowData!)).toEqual(JSON.parse(flowJson));
  });

  it('still submits a file that is not JSON, so it gets a review record', () => {
    expect(prepareImportService('notes.json', 'not json')).toMatchObject({
      fileName: 'notes',
      originalJson: 'not json',
      flowData: null,
      content: null,
    });
    expect(prepareImportService('notes.json', 'not json').buildError).toBeTruthy();
  });

  it('still submits JSON that is not a service flow', () => {
    expect(prepareImportService('other.json', '{"title":"x"}')).toMatchObject({
      flowData: null,
      content: null,
      buildError: 'Invalid flow data structure',
    });
  });

  it('keeps the flow when it cannot be built, so an approval can still create the Draft', () => {
    const service = prepareImportService('Broken flow.json', flowJson);

    expect(service.content).toBeNull();
    expect(service.flowData).not.toBeNull();
    expect(service.buildError).toBe('Cannot build flow');
  });
});

describe('prepareImportSubmission', () => {
  it('rejects a submission over the import size limit before reading the files', async () => {
    const file = jsonFile('{}', 'large.json', MAX_IMPORT_SIZE_BYTES + 1);

    await expect(prepareImportSubmission([file])).rejects.toBeInstanceOf(ImportTooLargeError);
    expect(file.text).not.toHaveBeenCalled();
  });

  it('prepares every selected file as its own service', async () => {
    const files = [jsonFile(flowJson, 'First.json'), jsonFile('broken', 'Second.json')];

    const services = await prepareImportSubmission(files);

    expect(services.map((service) => service.fileName)).toEqual(['First', 'Second']);
  });
});
