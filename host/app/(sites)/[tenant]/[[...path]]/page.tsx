import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDeliveryPage } from "@/lib/cms/client";
import { SitePage } from "@/components/site/site-page";

type SiteRouteProps = {
  params: Promise<{ tenant: string; path?: string[] }>;
};

function routePath(path?: string[]) {
  return path?.length ? `/${path.join("/")}` : "/";
}

export async function generateMetadata({ params }: SiteRouteProps): Promise<Metadata> {
  const { tenant, path } = await params;
  const data = await getDeliveryPage(tenant, routePath(path));
  if (!data) return {};

  const seo = data.page.seo ?? data.site.defaultSeo;
  return {
    title: seo?.metaTitle ?? data.page.title,
    description: seo?.metaDescription ?? data.site.siteDescription ?? undefined,
    openGraph: {
      title: seo?.metaTitle ?? data.page.title,
      description: seo?.metaDescription ?? data.site.siteDescription ?? undefined,
      images: seo?.shareImage?.url ? [{ url: seo.shareImage.url }] : undefined,
    },
  };
}

export default async function TenantPage({ params }: SiteRouteProps) {
  const { tenant, path } = await params;
  const data = await getDeliveryPage(tenant, routePath(path));
  if (!data) notFound();
  return <SitePage data={data} />;
}
