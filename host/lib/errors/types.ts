export type RouteError = Error & { digest?: string };

export type RouteErrorProps = {
  error: RouteError;
  reset: () => void;
  unstable_retry?: () => void;
};
