export function parseBranchRows(output) {
  return output
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => {
      const [name = '', upstream = '', trackText = '', dateText = '', sha = '', headMark = ''] = line.split('\0');

      return {
        name,
        upstream: upstream || null,
        track: parseTrack(trackText),
        committedAt: parseGitDate(dateText),
        sha: sha || null,
        current: headMark.trim() === '*'
      };
    });
}

export function parseMergedBranchNames(output) {
  return new Set(
    output
      .split(/\r?\n/)
      .map((line) => line.replace(/^\*\s*/, '').trim())
      .filter(Boolean)
  );
}

export function parseTrack(trackText) {
  const text = trackText.trim();

  return {
    raw: text,
    upstreamGone: /\bgone\b/.test(text),
    ahead: readTrackCount(text, 'ahead'),
    behind: readTrackCount(text, 'behind')
  };
}

function parseGitDate(value) {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return null;
  }

  return new Date(timestamp);
}

function readTrackCount(text, label) {
  const match = new RegExp(`${label} (\\d+)`).exec(text);
  return match ? Number(match[1]) : 0;
}
