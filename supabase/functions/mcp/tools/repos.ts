// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { GITHUB_USERNAME } from "../constants.ts";
import { resolveRepo, repoName, getAllRepoNames, findSimilarRepos } from "../repoResolver.ts";
import { formatRepo, formatRepoDetail, formatLanguages } from "../responseFormatter.ts";

/**
 * github_list_repos — List all repositories with key metadata.
 */
export async function listRepos(args: {
  sort?: string;
  limit?: number;
  include_private?: boolean;
}): Promise<string> {
  const { sort = "updated", limit = 30, include_private = true } = args;

  const repos = await githubRequest<any[]>(
    `/users/${GITHUB_USERNAME}/repos`,
    {
      params: {
        sort,
        per_page: limit,
        type: include_private ? "all" : "public",
        direction: "desc",
      },
    },
  );

  if (repos.length === 0) {
    return "No repositories found.";
  }

  let output = `## Repositories (${repos.length})\n\n`;
  output += repos.map(formatRepo).join("\n\n");
  return output;
}

/**
 * github_get_repo — Get detailed information about a specific repository.
 */
export async function getRepo(args: { repo: string }): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const repoData = await githubRequest<any>(`/repos/${owner}/${repo}`);
    return formatRepoDetail(repoData);
  } catch (error: any) {
    if (error.status === 404) {
      const similar = findSimilarRepos(args.repo);
      const allRepos = getAllRepoNames();
      let msg = `Repository '${args.repo}' not found.`;
      if (similar.length > 0) {
        msg += ` Did you mean: ${similar.join(", ")}?`;
      }
      msg += ` Available repos: ${allRepos.join(", ")}`;
      return `Error: ${msg}`;
    }
    throw error;
  }
}

/**
 * github_get_languages — Get the language breakdown for a repository.
 */
export async function getLanguages(args: {
  repo: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const languages = await githubRequest<Record<string, number>>(
      `/repos/${owner}/${repo}/languages`,
    );

    const name = repoName(fullName);
    let output = `## Language breakdown for ${name}\n\n`;
    output += formatLanguages(languages);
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
