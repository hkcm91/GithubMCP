import { GITHUB_USERNAME, REPOS, REPO_ALIASES } from "./constants.ts";

/**
 * Normalize a string for comparison: lowercase and strip hyphens/underscores/spaces.
 */
function normalize(input: string): string {
  return input.toLowerCase().replace(/[-_\s]/g, "");
}

/**
 * Resolve a user-provided repo name or alias to the `owner/repo` format.
 *
 * Handles:
 * - Exact repo names: "RomanceWriter" → "Hkcm91/RomanceWriter"
 * - Aliases: "VariantForge" → "Hkcm91/ai-design-forge"
 * - Already-qualified names: "Hkcm91/RomanceWriter" → "Hkcm91/RomanceWriter"
 * - Fuzzy matching (normalized): "stickernestv4" → "Hkcm91/StickerNestV4"
 */
export function resolveRepo(input: string): string {
  // If already fully qualified
  if (input.includes("/")) {
    return input;
  }

  const normalized = normalize(input);

  // Check aliases first
  for (const [alias, repoName] of Object.entries(REPO_ALIASES)) {
    if (normalized === normalize(alias)) {
      return `${GITHUB_USERNAME}/${repoName}`;
    }
  }

  // Check exact repo names (normalized)
  for (const repo of Object.values(REPOS)) {
    if (normalized === normalize(repo.name)) {
      return repo.fullName;
    }
  }

  // Check any aliases defined on repo objects
  for (const repo of Object.values(REPOS)) {
    if (repo.aliases) {
      for (const alias of repo.aliases) {
        if (normalized === normalize(alias)) {
          return repo.fullName;
        }
      }
    }
  }

  // Fallback: assume it's a valid repo name
  return `${GITHUB_USERNAME}/${input}`;
}

/**
 * Extract just the repo name (without owner) from a resolved repo string.
 */
export function repoName(fullName: string): string {
  return fullName.includes("/") ? fullName.split("/")[1] : fullName;
}

/**
 * Get a list of all known repo names for suggestions in error messages.
 */
export function getAllRepoNames(): string[] {
  return Object.values(REPOS).map((r) => r.name);
}

/**
 * Find the closest matching repo name using simple substring matching.
 * Returns suggestions for "did you mean?" error messages.
 */
export function findSimilarRepos(input: string): string[] {
  const normalized = normalize(input);
  const allNames = getAllRepoNames();

  return allNames.filter((name) => {
    const normName = normalize(name);
    // Check if one contains the other
    return normName.includes(normalized) || normalized.includes(normName);
  });
}
