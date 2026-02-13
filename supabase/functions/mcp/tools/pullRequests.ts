// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { resolveRepo, repoName, findSimilarRepos } from "../repoResolver.ts";
import { formatPullRequest } from "../responseFormatter.ts";

/**
 * github_list_pull_requests — List pull requests for a repository.
 */
export async function listPullRequests(args: {
  repo: string;
  state?: string;
  limit?: number;
}): Promise<string> {
  const { state = "open", limit = 10 } = args;
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const prs = await githubRequest<any[]>(
      `/repos/${owner}/${repo}/pulls`,
      {
        params: {
          state,
          per_page: limit,
          sort: "updated",
          direction: "desc",
        },
      },
    );

    const name = repoName(fullName);

    if (prs.length === 0) {
      return `No ${state} pull requests found for '${name}'.`;
    }

    let output = `## ${state.charAt(0).toUpperCase() + state.slice(1)} pull requests for ${name} (${prs.length})\n\n`;
    output += prs.map(formatPullRequest).join("\n");
    return output;
  } catch (error: any) {
    if (error.status === 404) {
      const similar = findSimilarRepos(args.repo);
      let msg = `Repository '${args.repo}' not found.`;
      if (similar.length > 0) msg += ` Did you mean: ${similar.join(", ")}?`;
      return `Error: ${msg}`;
    }
    throw error;
  }
}
