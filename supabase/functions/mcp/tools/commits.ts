// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { resolveRepo, repoName, findSimilarRepos } from "../repoResolver.ts";
import { parseRelativeDate } from "../dateHelper.ts";
import { formatCommitList, formatCommitDetail } from "../responseFormatter.ts";

/**
 * github_list_commits — List recent commits for a repository.
 */
export async function listCommits(args: {
  repo: string;
  branch?: string;
  since?: string;
  until?: string;
  limit?: number;
}): Promise<string> {
  const { branch, since, until, limit = 10 } = args;
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  const params: Record<string, string | number | boolean | undefined> = {
    per_page: limit,
  };

  if (branch) params.sha = branch;
  if (since) params.since = parseRelativeDate(since);
  if (until) params.until = parseRelativeDate(until);

  try {
    const commits = await githubRequest<any[]>(
      `/repos/${owner}/${repo}/commits`,
      { params },
    );

    const name = repoName(fullName);
    if (commits.length === 0) {
      let msg = `No commits found for '${name}'`;
      if (since) msg += ` since ${since}`;
      if (until) msg += ` until ${until}`;
      msg += ".";
      return msg;
    }

    let output = `## Recent commits for ${name}`;
    if (branch) output += ` (${branch})`;
    output += `\n\n`;
    output += formatCommitList(commits);
    if (commits.length === limit) {
      output += `\n\n_Showing ${limit} commits. Use a larger limit or date range for more._`;
    }
    return output;
  } catch (error: any) {
    if (error.status === 404) {
      const similar = findSimilarRepos(args.repo);
      let msg = `Repository '${args.repo}' not found.`;
      if (similar.length > 0) msg += ` Did you mean: ${similar.join(", ")}?`;
      return `Error: ${msg}`;
    }
    if (error.status === 409) {
      return `Error: Repository '${repoName(fullName)}' is empty (no commits).`;
    }
    throw error;
  }
}

/**
 * github_get_commit — Get detailed info about a specific commit.
 */
export async function getCommit(args: {
  repo: string;
  sha: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const commit = await githubRequest<any>(
      `/repos/${owner}/${repo}/commits/${args.sha}`,
    );
    return formatCommitDetail(commit);
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Commit '${args.sha}' not found in '${repoName(fullName)}'.`;
    }
    if (error.status === 422) {
      return `Error: Invalid SHA '${args.sha}'. Please provide a valid commit SHA.`;
    }
    throw error;
  }
}

/**
 * github_compare_branches — Compare two branches.
 */
export async function compareBranches(args: {
  repo: string;
  base: string;
  head: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const comparison = await githubRequest<any>(
      `/repos/${owner}/${repo}/compare/${args.base}...${args.head}`,
    );

    const name = repoName(fullName);
    let output = `## Branch comparison for ${name}\n`;
    output += `**${args.base}** ← **${args.head}**\n\n`;
    output += `**Status:** ${comparison.status}\n`;
    output += `**Ahead by:** ${comparison.ahead_by} commits\n`;
    output += `**Behind by:** ${comparison.behind_by} commits\n`;
    output += `**Total commits:** ${comparison.total_commits}\n\n`;

    if (comparison.commits && comparison.commits.length > 0) {
      output += `### Commits\n`;
      output += formatCommitList(comparison.commits);
      output += `\n\n`;
    }

    if (comparison.files && comparison.files.length > 0) {
      output += `### Files changed (${comparison.files.length})\n`;
      for (const file of comparison.files) {
        const status =
          file.status === "added"
            ? "A"
            : file.status === "removed"
              ? "D"
              : file.status === "renamed"
                ? "R"
                : "M";
        output += `  ${status} ${file.filename} (+${file.additions} / -${file.deletions})\n`;
      }
    }

    return output;
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Could not compare branches. Make sure both '${args.base}' and '${args.head}' exist in '${repoName(fullName)}'.`;
    }
    throw error;
  }
}
