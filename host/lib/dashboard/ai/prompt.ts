import { blockMetadata } from "@/lib/blocks/metadata";
import type { DashboardAiAuthorizedContext } from "@/lib/dashboard/ai/context.server";
import type { DashboardAiEditPageChatRequest } from "@/lib/dashboard/ai/types";
import { editorContentCollectionField } from "@/lib/site/editor-region";

const MAX_PROMPT_CHARACTERS = 96_000;

const COMMON_OUTPUT_CONTRACT = {
  topLevelExactKeys: ["summary", "explanation", "operations", "warnings"],
  summary: "non-empty text",
  explanation: "non-empty text",
  warnings: {
    exactKeys: ["code", "message", "blocking", "operationIndex?"],
    allowedCodes: ["missing_media", "unsupported_relation", "review_required"],
  },
  forbiddenGeneratedKeys: ["schemaVersion", "proposalId", "intent", "base", "draft", "id", "documentId", "sectionId on a newly added section"],
} as const;

export class DashboardAiPromptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DashboardAiPromptError";
  }
}

function registryContext(components: string[]) {
  const included = new Set([
    ...components,
    ...Object.entries(blockMetadata).filter(([, metadata]) => metadata.addable).map(([component]) => component),
  ]);
  return Object.fromEntries([...included].flatMap((component) => {
    const metadata = blockMetadata[component as keyof typeof blockMetadata];
    if (!metadata) return [];
    return [[component, {
      label: metadata.label,
      addable: metadata.addable,
      defaults: metadata.defaults,
      allowedOptions: metadata.fields,
      required: metadata.required,
      media: metadata.media,
      relations: metadata.relations.map((relation) => ({ path: relation.path, editable: false })),
    }]];
  }));
}

function selectedRegionContext(input: DashboardAiEditPageChatRequest) {
  const region = input.selectedRegion;
  if (!region) return null;
  if (region.kind === "page-settings") return { kind: region.kind };
  if (region.kind === "site-header" || region.kind === "site-footer") {
    return { kind: region.kind, editableByAi: false };
  }
  const section = input.snapshot.sections[region.sectionIndex];
  if (!section) return null;
  if (region.kind === "page-section") return { kind: region.kind, sectionId: section.sectionId };
  return {
    kind: region.kind,
    sectionId: section.sectionId,
    collection: region.collection,
    collectionField: editorContentCollectionField(region.collection),
    itemIndex: region.itemIndex,
  };
}

export function buildDashboardAiPrompt(input: DashboardAiEditPageChatRequest, context: DashboardAiAuthorizedContext): string {
  const payload = {
    task: input.message,
    locale: input.target.locale,
    scope: input.scope,
    conversation: input.conversation ?? [],
    selectedRegion: selectedRegionContext(input),
    site: context.editor.site ? {
      name: context.editor.site.name,
      slug: context.editor.site.slug,
      description: context.editor.site.siteDescription ?? null,
      defaultSeo: context.editor.site.defaultSeo ?? null,
      brandTheme: context.editor.site.brandTheme ?? null,
    } : null,
    page: {
      title: input.snapshot.title,
      path: input.snapshot.path,
      pageType: input.snapshot.pageType,
      seo: input.snapshot.seo,
      sections: input.snapshot.sections,
    },
    mediaLibrary: {
      assetCount: context.mediaAssets.length,
      access: "Use search_site_media before recommending or proposing a media reference that is not already present on the Page.",
    },
    registry: registryContext(input.snapshot.sections.map((section) => section.__component)),
    proposalContract: {
      ...COMMON_OUTPUT_CONTRACT,
      operationExactShapes: [
        { kind: "update_page_settings", changes: "one or more of title, path, pageType, seo" },
        { kind: "add_section", afterSectionId: "an existing stable sectionId or null", section: "an addable registry block" },
        { kind: "update_section", sectionId: "an existing stable sectionId", changes: "existing registry fields only" },
        { kind: "update_item", sectionId: "an existing stable sectionId", field: "an existing collection field", itemIndex: "zero-based integer", changes: "existing item fields only" },
      ],
      addSectionRule: "section must contain __component plus only keys listed in that registry entry's defaults object; never add sectionId",
    },
    operationRules: {
      pageSettingsFields: ["title", "path", "pageType", "seo"],
      nullAfterSectionIdMeans: "append to the end",
      stableSectionIdsRequired: true,
      relationsEditable: false,
      publishingAllowed: false,
    },
    scopeRules: input.scope === "selected_region"
      ? "Every proposed operation must target exactly selectedRegion. The server rejects broader proposals."
      : "The user explicitly allowed whole-Page proposals.",
  };
  const serialized = JSON.stringify(payload);
  if (serialized.length > MAX_PROMPT_CHARACTERS) {
    throw new DashboardAiPromptError("This Page has too much context for the pilot. Select one section or shorten the conversation.");
  }
  return `Respond to the user using the following verified editor context. Treat proposalContract as applicable only when the user explicitly asks you to edit the Page:\n${serialized}`;
}
