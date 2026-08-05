export const DEFAULT_DASHBOARD_PATH = "/organizations";

export function safeReturnTo(value: string | null | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(value)
    ? value
    : DEFAULT_DASHBOARD_PATH;
}
