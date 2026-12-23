import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

/** Pages meant to be found. The editor is not here: it asks not to be indexed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/` }];
}
