import type { DashboardMediaAsset } from "@/lib/dashboard/client";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { CmsImage } from "@/lib/cms/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";

export type SectionFieldsProps = {
  section: EditableSection;
  selectedRegion: EditorRegionId | null;
  onChange: (field: string, value: unknown) => void;
  onItemChange: (
    field: string,
    index: number,
    itemField: string,
    value: unknown,
  ) => void;
  onItemAdd: (field: string, value: Record<string, unknown>) => void;
  onItemRemove: (field: string, index: number) => void;
  mediaAssets: DashboardMediaAsset[];
  onMediaUpload: (file: File) => Promise<CmsImage | null>;
  onMediaRefresh: () => Promise<void>;
};
