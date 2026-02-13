# GitHub Projects MCP Server

A custom MCP (Model Context Protocol) server that connects AI assistants (Claude, GPT) to a personal GitHub account. Exposes tools for reading repos, commits, issues, branches, deployments, and file contents — with optional Notion sync.

## Architecture

```
┌─────────────┐     ┌──────────────────────────┐     ┌──────────────┐
│   Claude     │────>│  github-projects-mcp     │────>│  GitHub API  │
│   (MCP)      │<────│  (Supabase Edge Function) │<────│  REST v3     │
└─────────────┘     └──────────────────────────┘     └──────────────┘
┌─────────────┐                │                      ┌──────────────┐
│   GPT        │───────────────┘                      │  Notion API  │
│   (Actions)  │  (REST API wrapper)                  │  (optional)  │
└─────────────┘                                       └──────────────┘
```

## Tech Stack

- **Runtime**: Deno (Supabase Edge Functions)
- **MCP SDK**: `@modelcontextprotocol/sdk`
- **HTTP Framework**: Hono
- **Schema Validation**: Zod
- **GitHub Client**: Raw fetch with GitHub REST API v3
- **Optional**: Notion API for project sync
- **Transport**: SSE (for MCP clients) + REST (for GPT Actions)

## Quick Start

### 1. Set Environment Variables

```bash
cp .env.example .env
# Edit .env with your tokens
```

Required:
- `GITHUB_TOKEN` — GitHub fine-grained PAT with repo read/write permissions
- `GITHUB_USERNAME` — Your GitHub username (default: `Hkcm91`)

Optional (for Notion sync):
- `NOTION_API_KEY` — Notion internal integration token
- `NOTION_PROJECTS_DB` — Notion database ID for Projects Hub

### 2. Local Development

```bash
supabase start
supabase functions serve --no-verify-jwt mcp
```

### 3. Deploy

```bash
supabase link --project-ref <your-project-ref>
supabase secrets set GITHUB_TOKEN=github_pat_xxx
supabase secrets set GITHUB_USERNAME=Hkcm91
supabase functions deploy --no-verify-jwt mcp
```

Your MCP server URL:
```
https://<your-project-ref>.supabase.co/functions/v1/mcp
```

## MCP Tools (20 total)

### Core Read Tools
| Tool | Description |
|------|-------------|
| `github_list_repos` | List all repositories with metadata |
| `github_get_repo` | Detailed info about a specific repo |
| `github_list_commits` | Recent commits (supports date filtering) |
| `github_get_commit` | Detailed commit info with diff |
| `github_list_branches` | All branches for a repo |
| `github_get_file` | Read file contents from a repo |
| `github_get_readme` | Get README content |
| `github_list_directory` | List files/folders in a directory |

### Issues & Pull Requests
| Tool | Description |
|------|-------------|
| `github_list_issues` | List issues (per-repo or all repos) |
| `github_create_issue` | Create a new issue |
| `github_update_issue` | Update an existing issue |
| `github_add_issue_comment` | Add a comment to an issue |
| `github_list_pull_requests` | List pull requests |

### Activity & Analytics
| Tool | Description |
|------|-------------|
| `github_activity_summary` | Activity across ALL repos ("what did I work on?") |
| `github_compare_branches` | Compare two branches |
| `github_get_languages` | Language breakdown for a repo |
| `github_search_code` | Search code across repos |
| `github_get_pages_status` | GitHub Pages deployment status |

### Notion Sync (Optional)
| Tool | Description |
|------|-------------|
| `github_sync_to_notion` | Sync activity to Notion Projects Hub |
| `github_notion_weekly_report` | Generate weekly report in Notion |

## Repo Alias Support

Use project aliases instead of exact repo names:

| Alias | Resolves To |
|-------|-------------|
| `VariantForge` | `ai-design-forge` |
| `UXDesigner` | `ai-design-forge` |
| `BookmarkNest` | `bookmark-nest` |
| `StickerNest` | `StickerNestV4` |

## Connecting to AI Clients

### Claude (MCP Native)

```json
{
  "mcpServers": {
    "github-projects": {
      "type": "url",
      "url": "https://<project-ref>.supabase.co/functions/v1/mcp/sse"
    }
  }
}
```

### GPT (Custom Actions)

Import the OpenAPI spec from `openapi/spec.yaml` as a Custom GPT Action.

## REST API Endpoints

All REST endpoints are available under `/api/` for GPT Actions compatibility:

```
GET    /api/repos
GET    /api/repos/:repo
GET    /api/repos/:repo/commits
GET    /api/repos/:repo/commits/:sha
GET    /api/repos/:repo/branches
GET    /api/repos/:repo/files/*path
GET    /api/repos/:repo/readme
GET    /api/repos/:repo/tree/*path
GET    /api/repos/:repo/issues
POST   /api/repos/:repo/issues
PATCH  /api/repos/:repo/issues/:number
POST   /api/repos/:repo/issues/:number/comments
GET    /api/repos/:repo/pulls
GET    /api/activity
GET    /api/repos/:repo/compare/:base/:head
GET    /api/repos/:repo/languages
GET    /api/search/code
GET    /api/repos/:repo/pages
POST   /api/sync/notion
POST   /api/sync/notion/weekly
```

## Testing

```bash
npx @modelcontextprotocol/inspector
```

## Project Structure

```
github-projects-mcp-server/
├── supabase/
│   ├── config.toml
│   └── functions/
│       └── mcp/
│           ├── index.ts              # MCP server entry + tool registration
│           ├── deno.json             # Dependencies
│           ├── constants.ts          # Repo definitions, aliases
│           ├── githubClient.ts       # GitHub API client with error handling
│           ├── repoResolver.ts       # Alias -> repo name resolution
│           ├── responseFormatter.ts  # Output formatting
│           ├── dateHelper.ts         # Relative date parsing
│           └── tools/
│               ├── repos.ts          # list_repos, get_repo, get_languages
│               ├── commits.ts        # list_commits, get_commit, compare
│               ├── files.ts          # get_file, get_readme, list_directory
│               ├── issues.ts         # list/create/update issues, comments
│               ├── pullRequests.ts   # list_pull_requests
│               ├── activity.ts       # activity_summary
│               ├── search.ts         # search_code
│               ├── pages.ts          # get_pages_status
│               └── notionTools.ts    # sync_to_notion, weekly_report
├── openapi/
│   └── spec.yaml                     # OpenAPI 3.0 spec for GPT Actions
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
