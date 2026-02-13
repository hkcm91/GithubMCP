// deno-lint-ignore-file no-explicit-any

/**
 * Format a commit for display.
 */
export function formatCommit(commit: any): string {
  const sha = commit.sha.substring(0, 7);
  const date = new Date(commit.commit.author.date).toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    },
  );
  const message = commit.commit.message.split("\n")[0]; // first line only
  const author = commit.commit.author.name;
  return `\`${sha}\` ${message} — ${author} (${date})`;
}

/**
 * Format a list of commits.
 */
export function formatCommitList(commits: any[]): string {
  if (commits.length === 0) return "No commits found.";
  return commits.map(formatCommit).join("\n");
}

/**
 * Format detailed commit info (for get_commit).
 */
export function formatCommitDetail(commit: any): string {
  const sha = commit.sha.substring(0, 7);
  const fullSha = commit.sha;
  const message = commit.commit.message;
  const author = commit.commit.author.name;
  const date = new Date(commit.commit.author.date).toISOString();
  const stats = commit.stats || { additions: 0, deletions: 0, total: 0 };

  let output = `## Commit ${sha}\n\n`;
  output += `**SHA:** ${fullSha}\n`;
  output += `**Author:** ${author}\n`;
  output += `**Date:** ${date}\n`;
  output += `**Message:** ${message}\n\n`;
  output += `**Stats:** +${stats.additions} / -${stats.deletions} (${stats.total} total changes)\n\n`;

  if (commit.files && commit.files.length > 0) {
    output += `**Files changed (${commit.files.length}):**\n`;
    for (const file of commit.files) {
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
}

/**
 * Format a repo object for display.
 */
export function formatRepo(repo: any): string {
  const vis = repo.private ? "private" : "public";
  const lang = repo.language || "unknown";
  const updated = new Date(repo.updated_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const pushed = repo.pushed_at
    ? new Date(repo.pushed_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "never";

  let output = `**${repo.name}** (${vis})\n`;
  output += `  ${repo.description || "No description"}\n`;
  output += `  Language: ${lang} | Updated: ${updated} | Pushed: ${pushed}`;
  if (repo.open_issues_count > 0) {
    output += ` | Open issues: ${repo.open_issues_count}`;
  }
  if (repo.has_pages) {
    output += ` | Pages: enabled`;
  }
  return output;
}

/**
 * Format repo detail (for get_repo).
 */
export function formatRepoDetail(repo: any): string {
  const vis = repo.private ? "private" : "public";

  let output = `# ${repo.full_name}\n\n`;
  output += `**Description:** ${repo.description || "None"}\n`;
  output += `**Visibility:** ${vis}\n`;
  output += `**Language:** ${repo.language || "Not specified"}\n`;
  output += `**Default branch:** ${repo.default_branch}\n`;
  output += `**Created:** ${new Date(repo.created_at).toISOString()}\n`;
  output += `**Updated:** ${new Date(repo.updated_at).toISOString()}\n`;
  output += `**Last push:** ${repo.pushed_at ? new Date(repo.pushed_at).toISOString() : "never"}\n`;
  output += `**Size:** ${repo.size} KB\n`;
  output += `**Open issues:** ${repo.open_issues_count}\n`;
  output += `**Stars:** ${repo.stargazers_count}\n`;
  output += `**Forks:** ${repo.forks_count}\n`;
  output += `**Has Pages:** ${repo.has_pages}\n`;

  if (repo.topics && repo.topics.length > 0) {
    output += `**Topics:** ${repo.topics.join(", ")}\n`;
  }
  if (repo.license) {
    output += `**License:** ${repo.license.spdx_id}\n`;
  }
  output += `\n**URL:** ${repo.html_url}\n`;
  if (repo.homepage) {
    output += `**Homepage:** ${repo.homepage}\n`;
  }

  return output;
}

/**
 * Format an issue for display.
 */
export function formatIssue(issue: any): string {
  const state = issue.state === "open" ? "OPEN" : "CLOSED";
  const labels =
    issue.labels && issue.labels.length > 0
      ? ` [${issue.labels.map((l: any) => l.name).join(", ")}]`
      : "";
  const created = new Date(issue.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `#${issue.number} [${state}] ${issue.title}${labels} (${created})`;
}

/**
 * Format a pull request for display.
 */
export function formatPullRequest(pr: any): string {
  const state = pr.merged_at
    ? "MERGED"
    : pr.state === "open"
      ? "OPEN"
      : "CLOSED";
  const created = new Date(pr.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `#${pr.number} [${state}] ${pr.title} (${pr.head.ref} → ${pr.base.ref}) (${created})`;
}

/**
 * Format a branch for display.
 */
export function formatBranch(
  branch: any,
  defaultBranch: string,
): string {
  const isDefault = branch.name === defaultBranch ? " (default)" : "";
  const isProtected = branch.protected ? " (protected)" : "";
  return `${branch.name}${isDefault}${isProtected}`;
}

/**
 * Format directory listing.
 */
export function formatDirectoryListing(items: any[]): string {
  if (items.length === 0) return "Empty directory.";

  const dirs = items
    .filter((i: any) => i.type === "dir")
    .sort((a: any, b: any) => a.name.localeCompare(b.name));
  const files = items
    .filter((i: any) => i.type === "file")
    .sort((a: any, b: any) => a.name.localeCompare(b.name));

  let output = "";
  for (const dir of dirs) {
    output += `📁 ${dir.name}/\n`;
  }
  for (const file of files) {
    const size = file.size
      ? ` (${file.size > 1024 ? `${(file.size / 1024).toFixed(1)} KB` : `${file.size} B`})`
      : "";
    output += `📄 ${file.name}${size}\n`;
  }
  return output;
}

/**
 * Format language breakdown.
 */
export function formatLanguages(
  languages: Record<string, number>,
): string {
  const total = Object.values(languages).reduce((a, b) => a + b, 0);
  if (total === 0) return "No language data available.";

  const sorted = Object.entries(languages).sort(([, a], [, b]) => b - a);
  return sorted
    .map(([lang, bytes]) => {
      const pct = ((bytes / total) * 100).toFixed(1);
      return `${lang}: ${pct}% (${(bytes / 1024).toFixed(1)} KB)`;
    })
    .join("\n");
}
