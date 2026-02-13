// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { GITHUB_USERNAME } from "../constants.ts";
import { parseRelativeDate, defaultSinceDate, formatDateRange } from "../dateHelper.ts";
import { formatCommit } from "../responseFormatter.ts";

interface RepoActivity {
  name: string;
  commitCount: number;
  latestCommit: any | null;
  openIssues: number;
}

/**
 * github_activity_summary — Summarizes recent activity across ALL repos.
 */
export async function activitySummary(args: {
  since?: string;
  until?: string;
}): Promise<string> {
  const sinceDate = args.since
    ? parseRelativeDate(args.since)
    : defaultSinceDate();
  const untilDate = args.until
    ? parseRelativeDate(args.until)
    : new Date().toISOString();

  // Step 1: Get recently pushed repos
  const repos = await githubRequest<any[]>(
    `/users/${GITHUB_USERNAME}/repos`,
    {
      params: {
        sort: "pushed",
        per_page: 100,
        type: "all",
        direction: "desc",
      },
    },
  );

  // Step 2: For each repo, get commits in the date range
  const activities: RepoActivity[] = [];
  let totalCommits = 0;

  for (const repo of repos) {
    // Skip repos that haven't been pushed since our since date
    if (repo.pushed_at && new Date(repo.pushed_at) < new Date(sinceDate)) {
      continue;
    }

    try {
      const commits = await githubRequest<any[]>(
        `/repos/${GITHUB_USERNAME}/${repo.name}/commits`,
        {
          params: {
            since: sinceDate,
            until: untilDate,
            per_page: 100,
          },
        },
      );

      if (commits.length > 0) {
        activities.push({
          name: repo.name,
          commitCount: commits.length,
          latestCommit: commits[0],
          openIssues: repo.open_issues_count || 0,
        });
        totalCommits += commits.length;
      }
    } catch {
      // Skip repos that error (empty repos, etc.)
      continue;
    }
  }

  // Step 3: Format the results
  const dateRange = formatDateRange(sinceDate, untilDate);

  if (activities.length === 0) {
    return `## Activity Summary (${dateRange})\n\nNo activity found in this date range.`;
  }

  // Sort by commit count descending
  activities.sort((a, b) => b.commitCount - a.commitCount);

  let output = `## Activity Summary (${dateRange})\n\n`;
  output += `**Total commits:** ${totalCommits} across ${activities.length} repos\n`;
  output += `**Most active repo:** ${activities[0].name} (${activities[0].commitCount} commits)\n\n`;

  output += `### By Repository\n\n`;
  for (const activity of activities) {
    output += `**${activity.name}** — ${activity.commitCount} commit${activity.commitCount !== 1 ? "s" : ""}`;
    if (activity.openIssues > 0) {
      output += ` | ${activity.openIssues} open issues`;
    }
    output += `\n`;
    if (activity.latestCommit) {
      output += `  Latest: ${formatCommit(activity.latestCommit)}\n`;
    }
    output += `\n`;
  }

  return output;
}
