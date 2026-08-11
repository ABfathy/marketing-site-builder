import "server-only";

export type DashboardAiEnvironment = {
  enabled: boolean;
  project?: string;
  location: string;
  model: string;
  timeoutMs: number;
};

const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_LOCATION = "global";
const DEFAULT_TIMEOUT_MS = 60_000;

function parseEnabled(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || normalized === "false") return false;
  if (normalized === "true") return true;
  throw new Error("Invalid DASHBOARD_AI_ENABLED: must be true or false");
}

function parseModel(value: string | undefined): string {
  const normalized = (value?.trim() || DEFAULT_MODEL).replace(/^models\//, "");
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(normalized)) {
    throw new Error("Invalid GEMINI_MODEL: must be a Gemini model identifier");
  }
  return normalized;
}

function parseProject(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  if (!normalized) return undefined;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(normalized)) {
    throw new Error("Invalid GOOGLE_CLOUD_PROJECT: must be a Google Cloud project ID");
  }
  return normalized;
}

function parseLocation(value: string | undefined): string {
  const normalized = value?.trim() || DEFAULT_LOCATION;
  if (!/^[a-z0-9-]{1,63}$/.test(normalized)) {
    throw new Error("Invalid GOOGLE_CLOUD_LOCATION: must be a Google Cloud region or global");
  }
  return normalized;
}

export function getDashboardAiEnvironment(
  source: Record<string, string | undefined> = process.env,
): DashboardAiEnvironment {
  return {
    enabled: parseEnabled(source.DASHBOARD_AI_ENABLED),
    project: parseProject(source.GOOGLE_CLOUD_PROJECT),
    location: parseLocation(source.GOOGLE_CLOUD_LOCATION),
    model: parseModel(source.GEMINI_MODEL),
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
}

export function isDashboardAiEnabled(source: Record<string, string | undefined> = process.env): boolean {
  try {
    return getDashboardAiEnvironment(source).enabled;
  } catch {
    return false;
  }
}
