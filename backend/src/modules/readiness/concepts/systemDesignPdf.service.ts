import type { SystemDesignConceptDefinition } from './concepts.types.js';
import {
  buildWatermarkContext,
  defaultTypstRenderer,
  escapeTypstContent,
  findConceptByDomain,
  findModuleConceptsByDomain,
  generateConceptModulePdf,
  generateConceptPdf,
  renderConceptModuleTypst,
  renderConceptTopicTypst,
  renderSvgToPngBuffer,
  type PdfShadowAsset,
  type PdfWatermarkContext,
  type TypstPdfRenderer,
} from './conceptPdf.service.js';

export {
  buildWatermarkContext,
  defaultTypstRenderer,
  escapeTypstContent,
  renderSvgToPngBuffer,
  type PdfShadowAsset,
  type PdfWatermarkContext,
  type TypstPdfRenderer,
};

export async function renderSystemDesignTopicTypst(
  concept: SystemDesignConceptDefinition,
  watermark: PdfWatermarkContext,
  assetNonce?: string
) {
  return renderConceptTopicTypst(concept, watermark, assetNonce);
}

export async function renderSystemDesignModuleTypst(
  concepts: SystemDesignConceptDefinition[],
  watermark: PdfWatermarkContext,
  assetNonce?: string
) {
  return renderConceptModuleTypst(concepts, watermark, assetNonce);
}

export function findSystemDesignConcept(conceptId: string): SystemDesignConceptDefinition {
  return findConceptByDomain('system-design', conceptId) as SystemDesignConceptDefinition;
}

export function findSystemDesignModuleConcepts(moduleId: string): SystemDesignConceptDefinition[] {
  return findModuleConceptsByDomain('system-design', moduleId) as SystemDesignConceptDefinition[];
}

export async function generateSystemDesignConceptPdf(
  conceptId: string,
  user: { userId: string; email: string },
  renderer: TypstPdfRenderer = defaultTypstRenderer
) {
  return generateConceptPdf('system-design', conceptId, user, renderer);
}

export async function generateSystemDesignModulePdf(
  moduleId: string,
  user: { userId: string; email: string },
  renderer: TypstPdfRenderer = defaultTypstRenderer
) {
  return generateConceptModulePdf('system-design', moduleId, user, renderer);
}
