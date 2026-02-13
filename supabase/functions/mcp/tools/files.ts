// deno-lint-ignore-file no-explicit-any
import { githubRequest } from "../githubClient.ts";
import { resolveRepo, repoName, findSimilarRepos } from "../repoResolver.ts";
import { formatDirectoryListing } from "../responseFormatter.ts";

/**
 * github_get_file — Read the contents of a file from a repository.
 */
export async function getFile(args: {
  repo: string;
  path: string;
  branch?: string;
}): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  const params: Record<string, string | number | boolean | undefined> = {};
  if (args.branch) params.ref = args.branch;

  try {
    const data = await githubRequest<any>(
      `/repos/${owner}/${repo}/contents/${args.path}`,
      { params },
    );

    // If it's a directory, return directory listing
    if (Array.isArray(data)) {
      return `## Directory: ${args.path} in ${repoName(fullName)}\n\n${formatDirectoryListing(data)}`;
    }

    // If it's a file, decode and return content
    if (data.type === "file") {
      const content = data.encoding === "base64"
        ? atob(data.content)
        : data.content;

      const name = repoName(fullName);
      let output = `## ${args.path} (${name})\n\n`;
      output += `**Size:** ${data.size > 1024 ? `${(data.size / 1024).toFixed(1)} KB` : `${data.size} B`}\n`;
      output += `**SHA:** ${data.sha.substring(0, 7)}\n\n`;
      output += "```\n";
      output += content;
      if (!content.endsWith("\n")) output += "\n";
      output += "```";
      return output;
    }

    return `Unsupported content type: ${data.type}`;
  } catch (error: any) {
    if (error.status === 404) {
      // Try to list the parent directory to suggest files
      const pathParts = args.path.split("/");
      const parentPath = pathParts.slice(0, -1).join("/") || "";

      try {
        const parentData = await githubRequest<any[]>(
          `/repos/${owner}/${repo}/contents/${parentPath}`,
          { params },
        );

        if (Array.isArray(parentData)) {
          const fileNames = parentData
            .filter((f: any) => f.type === "file")
            .map((f: any) => f.name);
          const dirNames = parentData
            .filter((f: any) => f.type === "dir")
            .map((f: any) => f.name + "/");

          return `Error: File '${args.path}' not found in '${repoName(fullName)}'. Contents of '${parentPath || "/"}': ${[...dirNames, ...fileNames].join(", ")}`;
        }
      } catch {
        // Parent directory also not found
      }

      const similar = findSimilarRepos(args.repo);
      let msg = `File '${args.path}' not found in '${repoName(fullName)}'.`;
      if (similar.length > 0 && similar[0] !== repoName(fullName)) {
        msg += ` Did you mean repo: ${similar.join(", ")}?`;
      }
      return `Error: ${msg}`;
    }
    throw error;
  }
}

/**
 * github_get_readme — Get the README content for a repository.
 */
export async function getReadme(args: { repo: string }): Promise<string> {
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  try {
    const data = await githubRequest<any>(
      `/repos/${owner}/${repo}/readme`,
    );

    const content = data.encoding === "base64"
      ? atob(data.content)
      : data.content;

    const name = repoName(fullName);
    return `## README for ${name}\n\n${content}`;
  } catch (error: any) {
    if (error.status === 404) {
      return `No README found for '${repoName(fullName)}'.`;
    }
    throw error;
  }
}

/**
 * github_list_directory — List files and folders in a directory.
 */
export async function listDirectory(args: {
  repo: string;
  path?: string;
  branch?: string;
}): Promise<string> {
  const { path = "", branch } = args;
  const fullName = resolveRepo(args.repo);
  const [owner, repo] = fullName.split("/");

  const params: Record<string, string | number | boolean | undefined> = {};
  if (branch) params.ref = branch;

  try {
    const data = await githubRequest<any[]>(
      `/repos/${owner}/${repo}/contents/${path}`,
      { params },
    );

    if (!Array.isArray(data)) {
      return `'${path}' is a file, not a directory. Use github_get_file to read its contents.`;
    }

    const name = repoName(fullName);
    const displayPath = path || "/";
    let output = `## ${displayPath} in ${name}`;
    if (branch) output += ` (${branch})`;
    output += `\n\n`;
    output += formatDirectoryListing(data);
    return output;
  } catch (error: any) {
    if (error.status === 404) {
      return `Error: Directory '${path || "/"}' not found in '${repoName(fullName)}'.`;
    }
    throw error;
  }
}
