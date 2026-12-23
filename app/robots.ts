import type { MetadataRoute } from "next";
import { connection } from "next/server";

import {
  PRIVATE_ROUTE_PREFIXES,
  PUBLIC_ROUTE_PREFIXES,
} from "@/lib/seo/route-registry";
import { absoluteUrl, getSiteOrigin } from "@/lib/seo/site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();

  return {
    host: getSiteOrigin(),
    rules: [
      {
        allow: [...PUBLIC_ROUTE_PREFIXES],
        disallow: [...PRIVATE_ROUTE_PREFIXES],
        userAgent: "*",
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
