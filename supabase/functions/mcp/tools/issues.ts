// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { GITHUB_USERNAME } from "../constants.ts";
import { resolveRepo, repoName, findSimilarRepos } from "../repoResolver.ts";
import { formatIssue } from "../responseFormatter.ts";

/**
 * github_list_issues — List issues for a repository or across all repos.
 */
export async function listIssues(args: {
  repo?: string;
  state?: string;
  labels?: string[];
  limit?: number;
}): Promise<string> {
  const { state = "open", labels, limit = 20 } = args;

  if (args.repo) {
    // Issues for a specific repo
    const fullName = resolveRepo(args.repo);
    const [owner, repo] = fullName.split("/");

    const params: Record<string, string | number | boolean | undefined> = {
      state,
      per_page: limit,
      sort: "updated",
      direction: "desc",
    };

    if (labels && labels.length > 0) {
      params.labels = labels.join(",");
    }

    try {
      const issues = await githubRequest<any[]>(
        `/repos/${owner}/${repo}/issues`,
        { params },
      );

      // Filter out pull requests (GitHub API includes them in issues)
      const issuesOnly = issues.filter((i: any) => !i.pull_request);
      const name = repoName(fullName);

      if (issuesOnly.length === 0) {
        return `No ${state} issues found for '${name}'.`;
      }

      let output = `## ${state.charAt(0).toUpperCase() + state.slice(1)} issues for ${name} (${issuesOnly.length})\n\n`;
      output += issuesOnly.map(formatIssue).join("\n");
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
  } else {
    // Issues across all repos
    const params: Record<string, string | number | boolean | undefined> = {
      filter: "all",
      state,
      per_page: limit,
      sort: "updated",
      direction: "desc",
    };

    const issues = await githubRequest<any[]>(`/user/issues`, { params });
    const issuesOnly = issues.filter((i: any) => !i.pull_request);

    if (issuesOnly.length === 0) {
      return `No ${state} issues found across your repositories.`;
    }

    let output = `## ${state.charAt(0).toUpperCase() + state.slice(1)} issues across all repos (${issuesOnly.length})\n\n`;
    output += issuesOnly
      .map((issue: any) => {
        const repoFullName = issue.repository?.full_name || issue.repository_url?.split("/").slice(-2).join("/") || "unknown";
        return `**${repoFullName}** ${formatIssue(issue)}`;
      })
      .join("\n");
    return output;
  }
}

/**
 * github_create_issue — Create a new issue on a repository.
 */
export async function createIssue(args: {
  repo: string;
  title: string;
  body?: string;
  labels?: string[];
  assignees?: string[];
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  const requestBody: any = {
    title: args.title,
  };
  if (args.body) requestBody.body = args.body;
  if (args.labels && args.labels.length > 0) requestBody.labels = args.labels;
  if (args.assignees && args.assignees.length > 0) {
    requestBody.assignees = args.assignees;
  }

  try {
    const issue = await githubRequest<any>(
      `/repos/${owner}/${repo}/issues`,
      { method: "POST", body: requestBody },
    );

    const name = repoName(fullName);
    return `Issue created successfully in ${name}:\n\n#${issue.number}: ${issue.title}\nURL: ${issue.html_url}`;
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Repository '${args.repo}' not found. Cannot create issue.`;
    }
    if (error.status === 410) {
      return `Error: Issues are disabled for '${repoName(fullName)}'.`;
    }
    throw error;
  }
}

/**
 * github_update_issue — Update an existing issue.
 */
export async function updateIssue(args: {
  repo: string;
  issue_number: number;
  state?: string;
  title?: string;
  body?: string;
  labels?: string[];
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  const requestBody: any = {};
  if (args.state) requestBody.state = args.state;
  if (args.title) requestBody.title = args.title;
  if (args.body !== undefined) requestBody.body = args.body;
  if (args.labels) requestBody.labels = args.labels;

  try {
    const issue = await githubRequest<any>(
      `/repos/${owner}/${repo}/issues/${args.issue_number}`,
      { method: "PATCH", body: requestBody },
    );

    const name = repoName(fullName);
    return `Issue #${issue.number} updated in ${name}:\n\n${formatIssue(issue)}\nURL: ${issue.html_url}`;
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Issue #${args.issue_number} not found in '${repoName(fullName)}'.`;
    }
    throw error;
  }
}

/**
 * github_add_issue_comment — Add a comment to an issue.
 */
export async function addIssueComment(args: {
  repo: string;
  issue_number: number;
  body: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const comment = await githubRequest<any>(
      `/repos/${owner}/${repo}/issues/${args.issue_number}/comments`,
      { method: "POST", body: { body: args.body } },
    );

    const name = repoName(fullName);
    return `Comment added to issue #${args.issue_number} in ${name}.\nURL: ${comment.html_url}`;
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Issue #${args.issue_number} not found in '${repoName(fullName)}'.`;
    }
    throw error;
  }
}
