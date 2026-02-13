// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { GITHUB_USERNAME, NOTION_PROJECT_PAGES, NOTION_PROJECTS_DB } from "../constants.ts";
import { resolveRepo, repoName } from "../repoResolver.ts";
import { formatDateRange } from "../dateHelper.ts";
import { parseRelativeDate, defaultSinceDate } from "../dateHelper.ts";

const NOTION_API = "https://api.notion.com/v1";

function getNotionHeaders(): Record<string, string> {
  const token = Deno.env.get("NOTION_API_KEY");
  if (!token) {
    throw new Error("NOTION_API_KEY environment variable is not set.");
  }
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "Notion-Version": "2022-06-28",
  };
}

async function notionRequest<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { method = "GET", body } = options;

  const response = await fetch(`${NOTION_API}${path}`, {
    method,
    headers: getNotionHeaders(),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Notion API error (${response.status}): ${errorBody}`,
    );
  }

  return response.json() as Promise<T>;
}

/**
 * github_sync_to_notion — Sync GitHub activity to Notion Projects Hub.
 */
export async function syncToNotion(args: {
  repo?: string;
  update_status?: boolean;
}): Promise<string> {
  const notionKey = Deno.env.get("NOTION_API_KEY");
  if (!notionKey) {
    return "Error: NOTION_API_KEY is not configured. Set the NOTION_API_KEY environment variable to enable Notion sync.";
  }

  const { update_status = false } = args;
  const results: string[] = [];

  // Determine which repos to sync
  const reposToSync: string[] = [];
  if (args.repo) {
    const fullName = resolveRepo(args.repo);
    reposToSync.push(repoName(fullName));
  } else {
    // Sync all repos that have Notion pages
    reposToSync.push(...Object.keys(NOTION_PROJECT_PAGES));
  }

  for (const repo of reposToSync) {
    const pageId = NOTION_PROJECT_PAGES[repo];
    if (!pageId) {
      results.push(`Skipped '${repo}': no Notion page mapping found.`);
      continue;
    }

    try {
      // Get latest commit for this repo
      const commits = await githubRequest<any[]>(
        `/repos/${GITHUB_USERNAME}/${repo}/commits`,
        { params: { per_page: 1 } },
      );

      if (commits.length === 0) {
        results.push(`Skipped '${repo}': no commits found.`);
        continue;
      }

      const latestCommit = commits[0];
      const lastWorkedOn = latestCommit.commit.author.date.split("T")[0];
      const commitMsg = latestCommit.commit.message.split("\n")[0];

      // Update Notion page
      const updateBody: any = {
        properties: {
          "Last Worked On": {
            date: { start: lastWorkedOn },
          },
          Notes: {
            rich_text: [
              {
                text: {
                  content: `Latest: ${commitMsg} (${latestCommit.sha.substring(0, 7)})`,
                },
              },
            ],
          },
        },
      };

      // Optionally update status based on activity
      if (update_status) {
        const daysSinceLastCommit = Math.floor(
          (Date.now() - new Date(latestCommit.commit.author.date).getTime()) /
            (1000 * 60 * 60 * 24),
        );

        if (daysSinceLastCommit <= 3) {
          updateBody.properties.Status = {
            select: { name: "Active" },
          };
        } else if (daysSinceLastCommit <= 14) {
          updateBody.properties.Status = {
            select: { name: "In Progress" },
          };
        }
        // Don't auto-set "On Hold" — just leave unchanged if > 14 days
      }

      await notionRequest(`/pages/${pageId}`, {
        method: "PATCH",
        body: updateBody,
      });

      results.push(
        `Synced '${repo}': Last Worked On = ${lastWorkedOn}, Latest commit: ${commitMsg}`,
      );
    } catch (error: any) {
      results.push(`Error syncing '${repo}': ${error.message}`);
    }
  }

  let output = `## Notion Sync Results\n\n`;
  output += results.join("\n");
  return output;
}

/**
 * github_notion_weekly_report — Generate a weekly development activity report in Notion.
 */
export async function notionWeeklyReport(args: {
  week_of?: string;
}): Promise<string> {
  const notionKey = Deno.env.get("NOTION_API_KEY");
  if (!notionKey) {
    return "Error: NOTION_API_KEY is not configured. Set the NOTION_API_KEY environment variable to enable Notion sync.";
  }

  // Calculate week boundaries
  let monday: Date;
  if (args.week_of) {
    monday = new Date(args.week_of);
  } else {
    monday = new Date();
    const dayOfWeek = monday.getDay();
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    monday.setDate(monday.getDate() - diff);
  }
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const sinceDate = monday.toISOString();
  const untilDate = sunday.toISOString();

  const mondayStr = monday.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  const sundayStr = sunday.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Gather activity data
  const repos = await githubRequest<any[]>(
    `/users/${GITHUB_USERNAME}/repos`,
    { params: { sort: "pushed", per_page: 100, type: "all" } },
  );

  const repoActivities: { name: string; commits: any[]; issues: any[] }[] = [];
  let totalCommits = 0;
  let totalAdditions = 0;
  let totalDeletions = 0;

  for (const repo of repos) {
    if (
      repo.pushed_at &&
      new Date(repo.pushed_at) < new Date(sinceDate)
    ) {
      continue;
    }

    try {
      const commits = await githubRequest<any[]>(
        `/repos/${GITHUB_USERNAME}/${repo.name}/commits`,
        { params: { since: sinceDate, until: untilDate, per_page: 100 } },
      );

      if (commits.length > 0) {
        repoActivities.push({
          name: repo.name,
          commits,
          issues: [],
        });
        totalCommits += commits.length;
      }
    } catch {
      continue;
    }
  }

  // Build report body
  let body = `# Dev Weekly: ${mondayStr}–${sundayStr}\n\n`;
  body += `**Total commits:** ${totalCommits} across ${repoActivities.length} repos\n\n`;

  for (const activity of repoActivities) {
    body += `## ${activity.name} (${activity.commits.length} commits)\n\n`;
    for (const commit of activity.commits.slice(0, 10)) {
      const sha = commit.sha.substring(0, 7);
      const msg = commit.commit.message.split("\n")[0];
      const date = new Date(commit.commit.author.date).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric" },
      );
      body += `- \`${sha}\` ${msg} (${date})\n`;
    }
    if (activity.commits.length > 10) {
      body += `- _...and ${activity.commits.length - 10} more commits_\n`;
    }
    body += `\n`;
  }

  // Create Notion page in the Projects DB
  try {
    const page = await notionRequest<any>("/pages", {
      method: "POST",
      body: {
        parent: { database_id: NOTION_PROJECTS_DB },
        properties: {
          "Project Name": {
            title: [
              {
                text: {
                  content: `Dev Weekly: ${mondayStr}–${sundayStr}`,
                },
              },
            ],
          },
          Tags: {
            multi_select: [{ name: "Project Update" }],
          },
        },
        children: [
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [
                {
                  type: "text",
                  text: { content: body.substring(0, 2000) },
                },
              ],
            },
          },
        ],
      },
    });

    return `## Weekly Report Created\n\n**Title:** Dev Weekly: ${mondayStr}–${sundayStr}\n**Notion URL:** ${page.url || "Created successfully"}\n\n${body}`;
  } catch (error: any) {
    // If we can't create in Notion, still return the report content
    return `## Weekly Report (Notion sync failed: ${error.message})\n\n${body}`;
  }
}
