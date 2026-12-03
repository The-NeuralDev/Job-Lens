const BLOCKED_DOMAINS = [
  "youtube.com",
  "youtu.be",
  "instagram.com",
  "tiktok.com",
  "facebook.com",
  "fb.com",
  "twitter.com",
  "x.com",
  "netflix.com",
  "spotify.com",
  "twitch.tv",
  "reddit.com",
  "pinterest.com",
  "wikipedia.org",
  "amazon.com",
  "amazon.in",
  "flipkart.com",
];

function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  // Block private IPv4 ranges
  const ipv4 = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

export function validateJobUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, reason: "Only http/https URLs are supported." };
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHost(host)) {
    return { valid: false, reason: "Local or private network URLs are not allowed." };
  }

  const matchedBlocked = BLOCKED_DOMAINS.find(
    (d) => host === d || host.endsWith(`.${d}`)
  );
  if (matchedBlocked) {
    return {
      valid: false,
      reason: `"${matchedBlocked}" is not a job posting website.`,
    };
  }

  // LinkedIn-specific non-job path guard (profiles, feeds, company homepages)
  if (host.includes("linkedin.com")) {
    const p = parsed.pathname.toLowerCase();
    if (
      p.startsWith("/in/") ||
      p.startsWith("/feed") ||
      p.startsWith("/pulse/") ||
      p.startsWith("/school/") ||
      (p.startsWith("/company/") && !p.includes("/jobs"))
    ) {
      return {
        valid: false,
        reason: "This LinkedIn link is a profile or feed page, not a job posting.",
      };
    }
  }

  // Reject bare root homepages with no path and no query params
  if ((parsed.pathname === "/" || parsed.pathname === "") && !parsed.search) {
    return {
      valid: false,
      reason: "Please paste a direct job posting link, not a website homepage.",
    };
  }

  return { valid: true };
}
