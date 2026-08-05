export type PathSegment = string | number;

export type PathMatch = {
  value: any;
  segments: PathSegment[];
  path: string;
};

export type PathMatchOptions = {
  includeMissingLeaf?: boolean;
};

function asRecord(value: any): Record<string, any> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function parsePath(path: string): string[] {
  return path.split('.').filter(Boolean);
}

function formatPath(segments: PathSegment[]): string {
  return segments.reduce<string>((result, segment, index) => {
    if (typeof segment === 'number') return `${result}[${segment}]`;
    return index === 0 ? segment : `${result}.${segment}`;
  }, '');
}

/** Resolve the metadata path language: field, nested.field, and items.*.field. */
export function getPathMatches(value: any, path: string, options: PathMatchOptions = {}): PathMatch[] {
  const segments = parsePath(path);
  if (!segments.length) return [];

  const matches: PathMatch[] = [];
  function visit(current: any, segmentIndex: number, concretePath: PathSegment[]) {
    if (segmentIndex === segments.length) {
      matches.push({ value: current, segments: concretePath, path: formatPath(concretePath) });
      return;
    }

    const segment = segments[segmentIndex];
    if (segment === '*') {
      if (!Array.isArray(current)) return;
      current.forEach((entry, index) => visit(entry, segmentIndex + 1, [...concretePath, index]));
      return;
    }

    const record = asRecord(current);
    if (!record) {
      if (options.includeMissingLeaf && segmentIndex === segments.length - 1) {
        const missingSegments = [...concretePath, segment];
        matches.push({ value: undefined, segments: missingSegments, path: formatPath(missingSegments) });
      }
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(record, segment)) {
      if (options.includeMissingLeaf && segmentIndex === segments.length - 1) {
        const missingSegments = [...concretePath, segment];
        matches.push({ value: undefined, segments: missingSegments, path: formatPath(missingSegments) });
      }
      return;
    }
    visit(record[segment], segmentIndex + 1, [...concretePath, segment]);
  }

  visit(value, 0, []);
  return matches;
}

export function setPathValue<T>(value: T, segments: PathSegment[], nextValue: any): T {
  if (!segments.length) return nextValue as T;

  const [segment, ...remaining] = segments;
  if (typeof segment === 'number') {
    if (!Array.isArray(value) || segment >= value.length) return value;
    const next = [...value];
    next[segment] = setPathValue(next[segment], remaining, nextValue);
    return next as T;
  }

  const record = asRecord(value);
  if (!record || !Object.prototype.hasOwnProperty.call(record, segment)) return value;
  return { ...record, [segment]: setPathValue(record[segment], remaining, nextValue) } as T;
}

export function mapPathValues<T>(
  value: T,
  path: string,
  mapper: (value: any, match: PathMatch) => any,
): T {
  let next: any = value;
  for (const match of getPathMatches(value, path)) {
    next = setPathValue(next, match.segments, mapper(match.value, match));
  }
  return next as T;
}
