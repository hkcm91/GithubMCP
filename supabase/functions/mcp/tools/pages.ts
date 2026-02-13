// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { resolveRepo, repoName, findSimilarRepos } from "../repoResolver.ts";

/**
 * github_get_pages_status — Check GitHub Pages deployment status.
 */
export async function getPagesStatus(args: {
  repo: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");
  const name = repoName(fullName);

  try {
    const pages = await githubRequest<any>(
      `/repos/${owner}/${repo}/pages`,
    );

    let output = `## GitHub Pages for ${name}\n\n`;
    output += `**URL:** ${pages.html_url || "N/A"}\n`;
    output += `**Status:** ${pages.status || "unknown"}\n`;
    output += `**CNAME:** ${pages.cname || "none"}\n`;
    output += `**HTTPS enforced:** ${pages.https_enforced ? "yes" : "no"}\n`;

    if (pages.source) {
      output += `**Source branch:** ${pages.source.branch}\n`;
      output += `**Source path:** ${pages.source.path || "/"}\n`;
    }

    if (pages.build_type) {
      output += `**Build type:** ${pages.build_type}\n`;
    }

    return output;
  } catch (error: any) {
    if (error.status === 404) {
      const similar = findSimilarRepos(args.repo);
      // Could be that Pages isn't enabled, or repo not found
      let msg = `GitHub Pages is not enabled for '${name}', or the repository was not found.`;
      if (similar.length > 0 && similar[0] !== name) {
        msg += ` Did you mean: ${similar.join(", ")}?`;
      }
      return `Error: ${msg}`;
    }
    throw error;
  }
}
