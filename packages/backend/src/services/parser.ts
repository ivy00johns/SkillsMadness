import matter from 'gray-matter';
import type { ParsedSkill } from '../types/index.js';

/**
 * Parse a SKILL.md file content and extract frontmatter data.
 */
export function parseSkillMd(content: string, filePath: string): ParsedSkill {
  const { data: fm } = matter(content);

  const name = fm.name || fm.title || extractNameFromPath(filePath);
  const version = fm.version || null;
  const description = fm.description || '';

  // Parse relationship fields
  const composes_with = toStringArray(fm.composes_with || fm.composable_with || []);
  const spawned_by = toStringArray(fm.spawned_by || []);

  // Parse ownership fields
  const owns = fm.owns || {};
  const owns_directories = toStringArray(
    typeof owns === 'object' && !Array.isArray(owns)
      ? (owns.directories || owns.dirs || [])
      : []
  );
  const owns_patterns = toStringArray(
    typeof owns === 'object' && !Array.isArray(owns)
      ? (owns.patterns || owns.files || [])
      : []
  );
  const shared_read = toStringArray(
    typeof owns === 'object' && !Array.isArray(owns)
      ? (owns.shared_read || [])
      : []
  );
  const allowed_tools = toStringArray(fm.allowed_tools || fm.tools || []);

  // Infer source format
  const source_format = inferSourceFormat(fm);

  return {
    name,
    version,
    description,
    composes_with,
    spawned_by,
    owns_directories,
    owns_patterns,
    shared_read,
    allowed_tools,
    source_format,
    rawContent: content,
  };
}

/**
 * Infer the source format from frontmatter fields.
 * - Has version AND (owns OR allowed_tools) -> 'claude'
 * - Has disable-model-invocation -> 'cursor'
 * - Otherwise -> 'unknown'
 */
function inferSourceFormat(fm: Record<string, unknown>): 'claude' | 'cursor' | 'unknown' {
  if (fm['disable-model-invocation'] !== undefined) {
    return 'cursor';
  }
  if (fm.version && (fm.owns || fm.allowed_tools || fm.tools)) {
    return 'claude';
  }
  return 'unknown';
}

/**
 * Extract a skill name from the file path (directory name containing SKILL.md).
 */
function extractNameFromPath(filePath: string): string {
  const parts = filePath.split('/');
  // Get parent directory name
  return parts.length >= 2 ? parts[parts.length - 2] : 'unknown';
}

/**
 * Ensure a value is a string array.
 */
function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map(String).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val ? [val] : [];
  }
  return [];
}
