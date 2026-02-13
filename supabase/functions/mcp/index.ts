import { McpServer } from "@modelcontextprotocol/sdk/server/index.js";
import { z } from "zod";
import { Hono } from "hono";

// Tool implementations
import { listRepos, getRepo, getLanguages } from "./tools/repos.ts";
import { listCommits, getCommit, compareBranches } from "./tools/commits.ts";
import { getFile, getReadme, listDirectory } from "./tools/files.ts";
import {
  listIssues,
  createIssue,
  updateIssue,
  addIssueComment,
} from "./tools/issues.ts";
import { listPullRequests } from "./tools/pullRequests.ts";
import { activitySummary } from "./tools/activity.ts";
import { searchCode } from "./tools/search.ts";
import { getPagesStatus } from "./tools/pages.ts";
import { syncToNotion, notionWeeklyReport } from "./tools/notionTools.ts";

// ─── MCP Server Setup ────────────────────────────────────────────────────────

const server = new McpServer({
  name: "github-projects-mcp-server",
  version: "1.0.0",
});

// ─── Priority 1: Core Read Tools ─────────────────────────────────────────────

server.tool(
  "github_list_repos",
  "List all repositories with key metadata (name, description, language, visibility, updated date, open issues). Use this to see an overview of all projects.",
  {
    sort: z
      .enum(["updated", "pushed", "created", "name"])
      .default("updated")
      .describe("Sort order for repositories"),
    limit: z
      .number()
      .min(1)
      .max(100)
      .default(30)
      .describe("Maximum number of repos to return"),
    include_private: z
      .boolean()
      .default(true)
      .describe("Include private repositories"),
  },
  async (args) => {
    const result = await listRepos(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_get_repo",
  "Get detailed information about a specific repository including size, language breakdown, default branch, creation date, topics, license, and pages info.",
  {
    repo: z
      .string()
      .describe(
        "Repository name or alias, e.g. 'RomanceWriter' or 'VariantForge'",
      ),
  },
  async (args) => {
    const result = await getRepo(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_list_commits",
  "List recent commits for a repository. This is the most-used tool — answers 'what did I work on?' Supports date filtering and branch selection.",
  {
    repo: z.string().describe("Repository name or alias"),
    branch: z
      .string()
      .optional()
      .describe("Branch name, defaults to default branch"),
    since: z
      .string()
      .optional()
      .describe(
        "Only commits after this date. ISO date or relative like 'this week', 'last 7 days'",
      ),
    until: z
      .string()
      .optional()
      .describe(
        "Only commits before this date. ISO date or relative like 'today'",
      ),
    limit: z
      .number()
      .min(1)
      .max(100)
      .default(10)
      .describe("Maximum number of commits to return"),
  },
  async (args) => {
    const result = await listCommits(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_get_commit",
  "Get detailed info about a specific commit including files changed, additions/deletions stats, and diff summary.",
  {
    repo: z.string().describe("Repository name or alias"),
    sha: z.string().describe("Full or short SHA of the commit"),
  },
  async (args) => {
    const result = await getCommit(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_list_branches",
  "List all branches for a repository, showing which is default and which are protected.",
  {
    repo: z.string().describe("Repository name or alias"),
  },
  async (args) => {
    // Inline implementation since it's simple
    const { resolveRepo } = await import("./repoResolver.ts");
    const { githubRequest } = await import("./githubClient.ts");
    const { formatBranch } = await import("./responseFormatter.ts");

    const fullName = resolveRepo(args.repo);
    const [owner, repo] = fullName.split("/");

    try {
      const repoData = await githubRequest<any>(
        `/repos/${owner}/${repo}`,
      );
      const branches = await githubRequest<any[]>(
        `/repos/${owner}/${repo}/branches`,
        { params: { per_page: 100 } },
      );

      const defaultBranch = repoData.default_branch;
      let output = `## Branches for ${repo} (${branches.length})\n\n`;
      output += branches
        .map((b: any) => formatBranch(b, defaultBranch))
        .join("\n");
      return { content: [{ type: "text" as const, text: output }] };
    } catch (error: any) {
      if (error.status === 404) {
        const { findSimilarRepos, getAllRepoNames } = await import(
          "./repoResolver.ts"
        );
        const similar = findSimilarRepos(args.repo);
        let msg = `Repository '${args.repo}' not found.`;
        if (similar.length > 0)
          msg += ` Did you mean: ${similar.join(", ")}?`;
        msg += ` Available repos: ${getAllRepoNames().join(", ")}`;
        return {
          content: [{ type: "text" as const, text: `Error: ${msg}` }],
        };
      }
      throw error;
    }
  },
);

server.tool(
  "github_get_file",
  "Read the contents of a file from a repository. Returns decoded file content. For directories, returns a file listing instead.",
  {
    repo: z.string().describe("Repository name or alias"),
    path: z
      .string()
      .describe(
        "File path relative to repo root, e.g. 'src/App.tsx' or 'package.json'",
      ),
    branch: z
      .string()
      .optional()
      .describe("Branch name, defaults to default branch"),
  },
  async (args) => {
    const result = await getFile(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_get_readme",
  "Get the README content for a repository, decoded as text.",
  {
    repo: z.string().describe("Repository name or alias"),
  },
  async (args) => {
    const result = await getReadme(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_list_directory",
  "List files and folders in a directory within a repository. Shows file names, types (file/dir), and sizes.",
  {
    repo: z.string().describe("Repository name or alias"),
    path: z
      .string()
      .default("")
      .describe("Directory path, empty for root"),
    branch: z
      .string()
      .optional()
      .describe("Branch name, defaults to default branch"),
  },
  async (args) => {
    const result = await listDirectory(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

// ─── Priority 2: Issues & Pull Requests ──────────────────────────────────────

server.tool(
  "github_list_issues",
  "List issues for a specific repository or across all repos. Supports filtering by state and labels.",
  {
    repo: z
      .string()
      .optional()
      .describe("Specific repo name/alias, or omit for all repos"),
    state: z
      .enum(["open", "closed", "all"])
      .default("open")
      .describe("Issue state filter"),
    labels: z
      .array(z.string())
      .optional()
      .describe("Filter by labels"),
    limit: z
      .number()
      .min(1)
      .max(100)
      .default(20)
      .describe("Maximum number of issues to return"),
  },
  async (args) => {
    const result = await listIssues(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_create_issue",
  "Create a new issue on a repository. Returns the issue number and URL.",
  {
    repo: z.string().describe("Repository name or alias"),
    title: z.string().describe("Issue title"),
    body: z.string().optional().describe("Issue body/description"),
    labels: z
      .array(z.string())
      .optional()
      .describe("Labels to add to the issue"),
    assignees: z
      .array(z.string())
      .optional()
      .describe("GitHub usernames to assign"),
  },
  async (args) => {
    const result = await createIssue(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_update_issue",
  "Update an existing issue — change state, title, body, or labels.",
  {
    repo: z.string().describe("Repository name or alias"),
    issue_number: z.number().describe("Issue number to update"),
    state: z
      .enum(["open", "closed"])
      .optional()
      .describe("Set issue state"),
    title: z.string().optional().describe("New title"),
    body: z.string().optional().describe("New body"),
    labels: z
      .array(z.string())
      .optional()
      .describe("Replace labels"),
  },
  async (args) => {
    const result = await updateIssue(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_add_issue_comment",
  "Add a comment to an existing issue.",
  {
    repo: z.string().describe("Repository name or alias"),
    issue_number: z.number().describe("Issue number"),
    body: z.string().describe("Comment text"),
  },
  async (args) => {
    const result = await addIssueComment(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_list_pull_requests",
  "List pull requests for a repository, showing number, title, state, branches, and merge status.",
  {
    repo: z.string().describe("Repository name or alias"),
    state: z
      .enum(["open", "closed", "all"])
      .default("open")
      .describe("PR state filter"),
    limit: z
      .number()
      .min(1)
      .max(100)
      .default(10)
      .describe("Maximum number of PRs to return"),
  },
  async (args) => {
    const result = await listPullRequests(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

// ─── Priority 3: Activity & Analytics ────────────────────────────────────────

server.tool(
  "github_activity_summary",
  "Summarize recent development activity across ALL repositories. Answers 'what did I work on this week?' Shows commit counts, most active repos, and latest commits per repo.",
  {
    since: z
      .string()
      .optional()
      .describe(
        "Start date — ISO date or relative like 'this week', 'last 7 days'. Defaults to 7 days ago.",
      ),
    until: z
      .string()
      .optional()
      .describe("End date — ISO date or relative. Defaults to now."),
  },
  async (args) => {
    const result = await activitySummary(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_compare_branches",
  "Compare two branches to see what's changed — useful before merging. Shows ahead/behind counts, commits, and files changed.",
  {
    repo: z.string().describe("Repository name or alias"),
    base: z.string().describe("Base branch, e.g. 'main'"),
    head: z
      .string()
      .describe("Head branch to compare, e.g. 'feature-x'"),
  },
  async (args) => {
    const result = await compareBranches(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_get_languages",
  "Get the language breakdown for a repository, showing each language's percentage and size.",
  {
    repo: z.string().describe("Repository name or alias"),
  },
  async (args) => {
    const result = await getLanguages(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_search_code",
  "Search for code across your repositories. Supports filtering by repo and language. Note: uses the Search API which has a 30 requests/minute limit.",
  {
    query: z.string().describe("Search term"),
    repo: z
      .string()
      .optional()
      .describe("Limit to specific repo, or search all"),
    language: z
      .string()
      .optional()
      .describe("Filter by language, e.g. 'typescript'"),
  },
  async (args) => {
    const result = await searchCode(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_get_pages_status",
  "Check GitHub Pages deployment status for a repository — shows URL, build status, source branch, and HTTPS enforcement.",
  {
    repo: z.string().describe("Repository name or alias"),
  },
  async (args) => {
    const result = await getPagesStatus(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

// ─── Priority 4: Notion Sync (Optional) ─────────────────────────────────────

server.tool(
  "github_sync_to_notion",
  "Sync GitHub activity to the Notion Projects Hub. Updates 'Last Worked On' dates and latest commit notes. Optionally updates project status based on recent activity.",
  {
    repo: z
      .string()
      .optional()
      .describe("Sync specific repo, or omit to sync all active"),
    update_status: z
      .boolean()
      .default(false)
      .describe(
        "Also update project status based on recent activity",
      ),
  },
  async (args) => {
    const result = await syncToNotion(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

server.tool(
  "github_notion_weekly_report",
  "Generate a weekly development activity report and save it to Notion. Summarizes commits by repo for the specified week.",
  {
    week_of: z
      .string()
      .optional()
      .describe(
        "ISO date of the Monday to report on, defaults to current week",
      ),
  },
  async (args) => {
    const result = await notionWeeklyReport(args);
    return { content: [{ type: "text" as const, text: result }] };
  },
);

// ─── HTTP Transport via Hono ─────────────────────────────────────────────────

const app = new Hono();

// SSE transport for MCP clients
// We need to handle MCP over Streamable HTTP manually since the SDK
// expects stdio or SSE transport. We'll implement the Streamable HTTP
// transport according to the MCP spec.

import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";

// Store active transports by session
const transports = new Map<string, SSEServerTransport>();

// SSE endpoint for establishing MCP connection
app.get("/sse", async (c) => {
  const transport = new SSEServerTransport("/message", c.res);
  const sessionId = transport.sessionId;
  transports.set(sessionId, transport);

  c.res.headers.set("Content-Type", "text/event-stream");
  c.res.headers.set("Cache-Control", "no-cache");
  c.res.headers.set("Connection", "keep-alive");

  await server.connect(transport);

  // Clean up on close
  c.req.raw.signal.addEventListener("abort", () => {
    transports.delete(sessionId);
  });

  return c.res;
});

// Message endpoint for MCP client messages
app.post("/message", async (c) => {
  const sessionId = c.req.query("sessionId");
  if (!sessionId || !transports.has(sessionId)) {
    return c.json({ error: "Invalid or missing session" }, 400);
  }

  const transport = transports.get(sessionId)!;
  const body = await c.req.json();
  await transport.handlePostMessage(c.req.raw, c.res, body);
  return c.res;
});

// ─── REST API Routes for GPT Actions ────────────────────────────────────────

app.get("/api/repos", async (c) => {
  const sort = c.req.query("sort") || "updated";
  const limit = parseInt(c.req.query("limit") || "30");
  const includePrivate = c.req.query("include_private") !== "false";

  const result = await listRepos({
    sort,
    limit,
    include_private: includePrivate,
  });
  return c.json({ result });
});

app.get("/api/repos/:repo", async (c) => {
  const result = await getRepo({ repo: c.req.param("repo") });
  return c.json({ result });
});

app.get("/api/repos/:repo/commits", async (c) => {
  const result = await listCommits({
    repo: c.req.param("repo"),
    branch: c.req.query("branch"),
    since: c.req.query("since"),
    until: c.req.query("until"),
    limit: parseInt(c.req.query("limit") || "10"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/commits/:sha", async (c) => {
  const result = await getCommit({
    repo: c.req.param("repo"),
    sha: c.req.param("sha"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/branches", async (c) => {
  const { resolveRepo: resolve } = await import("./repoResolver.ts");
  const { githubRequest: request } = await import("./githubClient.ts");

  const fullName = resolve(c.req.param("repo"));
  const [owner, repo] = fullName.split("/");

  const repoData = await request<any>(`/repos/${owner}/${repo}`);
  const branches = await request<any[]>(
    `/repos/${owner}/${repo}/branches`,
    { params: { per_page: 100 } },
  );

  return c.json({
    default_branch: repoData.default_branch,
    branches: branches.map((b: any) => ({
      name: b.name,
      protected: b.protected,
      is_default: b.name === repoData.default_branch,
    })),
  });
});

app.get("/api/repos/:repo/files/*", async (c) => {
  const path = c.req.param("*") || c.req.path.split("/files/")[1] || "";
  const result = await getFile({
    repo: c.req.param("repo"),
    path,
    branch: c.req.query("branch"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/readme", async (c) => {
  const result = await getReadme({ repo: c.req.param("repo") });
  return c.json({ result });
});

app.get("/api/repos/:repo/tree/*", async (c) => {
  const path = c.req.param("*") || c.req.path.split("/tree/")[1] || "";
  const result = await listDirectory({
    repo: c.req.param("repo"),
    path,
    branch: c.req.query("branch"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/issues", async (c) => {
  const result = await listIssues({
    repo: c.req.param("repo"),
    state: c.req.query("state") || "open",
    limit: parseInt(c.req.query("limit") || "20"),
  });
  return c.json({ result });
});

app.post("/api/repos/:repo/issues", async (c) => {
  const body = await c.req.json();
  const result = await createIssue({
    repo: c.req.param("repo"),
    title: body.title,
    body: body.body,
    labels: body.labels,
    assignees: body.assignees,
  });
  return c.json({ result });
});

app.patch("/api/repos/:repo/issues/:number", async (c) => {
  const body = await c.req.json();
  const result = await updateIssue({
    repo: c.req.param("repo"),
    issue_number: parseInt(c.req.param("number")),
    state: body.state,
    title: body.title,
    body: body.body,
    labels: body.labels,
  });
  return c.json({ result });
});

app.post("/api/repos/:repo/issues/:number/comments", async (c) => {
  const body = await c.req.json();
  const result = await addIssueComment({
    repo: c.req.param("repo"),
    issue_number: parseInt(c.req.param("number")),
    body: body.body,
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/pulls", async (c) => {
  const result = await listPullRequests({
    repo: c.req.param("repo"),
    state: c.req.query("state") || "open",
    limit: parseInt(c.req.query("limit") || "10"),
  });
  return c.json({ result });
});

app.get("/api/activity", async (c) => {
  const result = await activitySummary({
    since: c.req.query("since"),
    until: c.req.query("until"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/compare/:base/:head", async (c) => {
  const result = await compareBranches({
    repo: c.req.param("repo"),
    base: c.req.param("base"),
    head: c.req.param("head"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/languages", async (c) => {
  const result = await getLanguages({ repo: c.req.param("repo") });
  return c.json({ result });
});

app.get("/api/search/code", async (c) => {
  const result = await searchCode({
    query: c.req.query("q") || "",
    repo: c.req.query("repo"),
    language: c.req.query("language"),
  });
  return c.json({ result });
});

app.get("/api/repos/:repo/pages", async (c) => {
  const result = await getPagesStatus({ repo: c.req.param("repo") });
  return c.json({ result });
});

app.post("/api/sync/notion", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const result = await syncToNotion({
    repo: body.repo,
    update_status: body.update_status,
  });
  return c.json({ result });
});

app.post("/api/sync/notion/weekly", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const result = await notionWeeklyReport({
    week_of: body.week_of,
  });
  return c.json({ result });
});

// Health check
app.get("/health", (c) => {
  return c.json({
    status: "ok",
    server: "github-projects-mcp-server",
    version: "1.0.0",
  });
});

// Root info
app.get("/", (c) => {
  return c.json({
    name: "github-projects-mcp-server",
    version: "1.0.0",
    description:
      "MCP server connecting AI assistants to a personal GitHub account",
    endpoints: {
      mcp_sse: "/sse",
      mcp_message: "/message",
      rest_api: "/api/*",
      health: "/health",
    },
  });
});

// ─── Export for Deno/Supabase Edge Functions ─────────────────────────────────

Deno.serve(app.fetch);
