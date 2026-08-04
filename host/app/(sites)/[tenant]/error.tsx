'use client'

import { useEffect } from "react";
import { SiteErrorState } from "@/components/site/site-error-state";

export default function TenantError({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <SiteErrorState reset={unstable_retry ?? reset} />;
}
