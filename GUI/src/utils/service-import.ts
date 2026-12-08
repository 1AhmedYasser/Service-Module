import { buildAllServiceContents } from 'services/service-builder';
import { ImportSubmissionService } from 'types/import-review';
import { isValidFlowData, parseFlowArtifact, serializeFlowArtifact } from 'utils/service-flow-artifact';

export const MAX_IMPORT_SIZE_BYTES = 5 * 1024 * 1024;

export class ImportTooLargeError extends Error {
  constructor() {
    super('Import size limit exceeded');
    this.name = 'ImportTooLargeError';
  }
}

export const isImportTooLarge = (files: readonly File[]): boolean =>
  files.reduce((total, file) => total + file.size, 0) > MAX_IMPORT_SIZE_BYTES;

export const serviceNameFromFileName = (fileName: string): string =>
  fileName
    .replaceAll(/\s+/g, '_')
    .replace(/\.[^/.]+$/, '')
    .replace(/(_\d{4}_\d{2}_\d{2}_\d{2}_\d{2}_\d{2})+$/, '');

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const prepareImportService = (fileName: string, originalJson: string): ImportSubmissionService => {
  const name = serviceNameFromFileName(fileName);
  const notBuilt = (flowData: string | null, buildError: string): ImportSubmissionService => ({
    fileName: name,
    originalJson,
    flowData,
    content: null,
    subServices: [],
    buildError,
  });

  let artifact: ReturnType<typeof parseFlowArtifact>;
  try {
    artifact = parseFlowArtifact(originalJson);
  } catch (error) {
    return notBuilt(null, errorMessage(error));
  }

  const { nodes, edges, settings } = artifact ?? {};
  if (!isValidFlowData({ nodes, edges })) {
    return notBuilt(null, 'Invalid flow data structure');
  }

  const flowData = serializeFlowArtifact(nodes, edges, settings);
  try {
    const result = buildAllServiceContents(
      nodes as Parameters<typeof buildAllServiceContents>[0],
      edges,
      name,
      settings?.description ?? '',
    );
    return {
      fileName: result.name,
      originalJson,
      flowData,
      content: result.content,
      subServices: result.subServices,
      buildError: null,
    };
  } catch (error) {
    return notBuilt(flowData, errorMessage(error));
  }
};

export const prepareImportSubmission = async (files: readonly File[]): Promise<ImportSubmissionService[]> => {
  if (isImportTooLarge(files)) throw new ImportTooLargeError();
  return Promise.all(files.map(async (file) => prepareImportService(file.name, await file.text())));
};
