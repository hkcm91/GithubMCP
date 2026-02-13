// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { GITHUB_USERNAME } from "../constants.ts";
import { resolveRepo, repoName } from "../repoResolver.ts";

/**
 * github_search_code — Search for code across repositories.
 */
export async function searchCode(args: {
  query: string;
  repo?: string;
  language?: string;
}): Promise<string> {
  let q = args.query;

  if (args.repo) {
    const fullName = resolveRepo(args.repo);
    q += `+repo:${fullName}`;
  } else {
    q += `+user:${GITHUB_USERNAME}`;
  }

  if (args.language) {
    q += `+language:${args.language}`;
  }

  try {
    const results = await githubRequest<any>(`/search/code`, {
      params: { q, per_page: 20 },
    });

    if (results.total_count === 0) {
      let msg = `No code matches found for '${args.query}'`;
      if (args.repo) msg += ` in '${args.repo}'`;
      if (args.language) msg += ` (${args.language})`;
      msg += ".";
      return msg;
    }

    let output = `## Code search results for "${args.query}" (${results.total_count} total matches)\n\n`;

    for (const item of results.items) {
      const repo = item.repository?.full_name || "unknown";
      output += `**${repo}** — \`${item.path}\`\n`;
      if (item.text_matches && item.text_matches.length > 0) {
        for (const match of item.text_matches) {
          output += `  ${match.fragment?.substring(0, 200) || ""}\n`;
        }
      }
      output += `  ${item.html_url}\n\n`;
    }

    if (results.total_count > 20) {
      output += `_Showing 20 of ${results.total_count} results._\n`;
    }

    return output;
  } catch (error: any) {
    if (error.status === 403) {
      return `Error: Search API rate limit exceeded (30 requests/minute). Please wait and try again.`;
    }
    if (error.status === 422) {
      return `Error: Invalid search query '${args.query}'. Please refine your search.`;
    }
    throw error;
  }
}
