'use client'

import { useEffect } from "react";
import { SiteErrorState } from "@/components/site/site-error-state";
import type { RouteErrorProps } from "@/lib/errors/types";

export default function TenantError({
  error,
  reset,
  unstable_retry,
}: RouteErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <SiteErrorState reset={unstable_retry ?? reset} />;
}
