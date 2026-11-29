export type Platform = "tiktok" | "youtube" | "facebook" | "instagram";
export const platformNames: Record<Platform, string> = {
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  facebook: "Facebook Reels",
  instagram: "Instagram Reels"
};

export function isPlatform(value: string): value is Platform {
  return ["tiktok", "youtube", "facebook", "instagram"].includes(value);
}

/**
 * Publishing adapters are deliberately isolated here.
 * OAuth and media upload are platform-specific and require app review,
 * account eligibility, scopes, and provider-specific media workflows.
 * Do not mark a job published until the provider confirms it.
 */
export async function publishToPlatform(_platform: Platform, _input: {
  videoUrl: string; title: string; caption: string; accessToken: string;
}) {
  throw new Error("PUBLISH_ADAPTER_NOT_CONFIGURED: Add and test this platform's official publishing workflow before enabling live publishing.");
}
