/**
 * Parse relative date descriptions into ISO date strings.
 * Used for activity queries like "this week", "last 7 days", etc.
 */
export function parseRelativeDate(input: string): string {
  const now = new Date();
  const normalized = input.trim().toLowerCase();

  // If it's already an ISO string, pass through
  if (/^\d{4}-\d{2}-\d{2}/.test(normalized)) {
    return new Date(input).toISOString();
  }

  switch (normalized) {
    case "today": {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
    case "yesterday": {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
    case "this week": {
      const d = new Date(now);
      const dayOfWeek = d.getDay();
      const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = start of week
      d.setDate(d.getDate() - diff);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
    case "last week": {
      const d = new Date(now);
      const dayOfWeek = d.getDay();
      const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      d.setDate(d.getDate() - diff - 7);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
    case "this month": {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      return d.toISOString();
    }
    case "last month": {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return d.toISOString();
    }
    default: {
      // Match "last N days" or "N days ago"
      const daysMatch = normalized.match(
        /(?:last\s+)?(\d+)\s+days?\s*(?:ago)?/,
      );
      if (daysMatch) {
        const days = parseInt(daysMatch[1]);
        const d = new Date(now);
        d.setDate(d.getDate() - days);
        d.setHours(0, 0, 0, 0);
        return d.toISOString();
      }

      // Match "last N weeks"
      const weeksMatch = normalized.match(/last\s+(\d+)\s+weeks?/);
      if (weeksMatch) {
        const weeks = parseInt(weeksMatch[1]);
        const d = new Date(now);
        d.setDate(d.getDate() - weeks * 7);
        d.setHours(0, 0, 0, 0);
        return d.toISOString();
      }

      // Fallback: try to parse as a date string
      const parsed = new Date(input);
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString();
      }

      // Default to 7 days ago
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      d.setHours(0, 0, 0, 0);
      return d.toISOString();
    }
  }
}

/**
 * Get a default "since" date (7 days ago) as ISO string.
 */
export function defaultSinceDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/**
 * Format a date range for display.
 */
export function formatDateRange(since: string, until: string): string {
  const s = new Date(since).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const u = new Date(until).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${s} – ${u}`;
}
