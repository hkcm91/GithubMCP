const GITHUB_TOKEN = Deno.env.get("GITHUB_TOKEN");
const GITHUB_API = "https://api.github.com";

if (!GITHUB_TOKEN) {
  console.warn(
    "GITHUB_TOKEN not set. GitHub API calls will fail or be rate-limited.",
  );
}

const defaultHeaders: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "github-projects-mcp-server/1.0.0",
  ...(GITHUB_TOKEN ? { Authorization: `Bearer ${GITHUB_TOKEN}` } : {}),
};

export interface GitHubError {
  status: number;
  message: string;
  documentation_url?: string;
}

export class GitHubClientError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "GitHubClientError";
    this.status = status;
  }
}

/**
 * Make a request to the GitHub REST API with automatic error handling
 * and rate-limit awareness.
 */
export async function githubRequest<T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    params?: Record<string, string | number | boolean | undefined>;
  } = {},
): Promise<T> {
  const { method = "GET", body, params } = options;

  // Build URL with query params
  const url = new URL(`${GITHUB_API}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const fetchOptions: RequestInit = {
    method,
    headers: {
      ...defaultHeaders,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };

  const response = await fetch(url.toString(), fetchOptions);

  // Check rate limit
  const remaining = response.headers.get("X-RateLimit-Remaining");
  const resetTime = response.headers.get("X-RateLimit-Reset");

  if (remaining !== null && parseInt(remaining) <= 10) {
    const resetDate = resetTime
      ? new Date(parseInt(resetTime) * 1000).toISOString()
      : "unknown";
    console.warn(
      `GitHub API rate limit low: ${remaining} remaining. Resets at ${resetDate}`,
    );
  }

  if (response.status === 403 && remaining === "0") {
    const resetDate = resetTime
      ? new Date(parseInt(resetTime) * 1000).toISOString()
      : "unknown";
    const limit = response.headers.get("X-RateLimit-Limit") || "5000";
    throw new GitHubClientError(
      403,
      `Rate limit exceeded (${limit}/${limit} used). Resets at ${resetDate}. Try again later.`,
    );
  }

  if (response.status === 404) {
    throw new GitHubClientError(404, `Not found: ${path}`);
  }

  if (response.status === 422) {
    const errorBody = await response.json().catch(() => ({}));
    throw new GitHubClientError(
      422,
      `Validation failed: ${JSON.stringify(errorBody)}`,
    );
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new GitHubClientError(
      response.status,
      `GitHub API error (${response.status}): ${errorBody}`,
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

/**
 * Fetch all pages of a paginated GitHub API endpoint.
 */
export async function githubPaginatedRequest<T = unknown>(
  path: string,
  options: {
    params?: Record<string, string | number | boolean | undefined>;
    maxPages?: number;
  } = {},
): Promise<T[]> {
  const { params = {}, maxPages = 10 } = options;
  const results: T[] = [];
  let page = 1;

  while (page <= maxPages) {
    const url = new URL(`${GITHUB_API}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    url.searchParams.set("page", String(page));

    const response = await fetch(url.toString(), {
      headers: defaultHeaders,
    });

    if (!response.ok) {
      if (page === 1) {
        throw new GitHubClientError(
          response.status,
          `GitHub API error (${response.status}) on ${path}`,
        );
      }
      break;
    }

    const data = (await response.json()) as T[];
    if (!Array.isArray(data) || data.length === 0) break;

    results.push(...data);

    // Check if there are more pages via Link header
    const linkHeader = response.headers.get("Link");
    if (!linkHeader || !linkHeader.includes('rel="next"')) break;

    page++;
  }

  return results;
}
