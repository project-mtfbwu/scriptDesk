export type StoryConnection = { anchor: string; who: string; topic: string; benefit: string; desire: string };

export const STORY_CONNECTION_FIELDS = '"storyConnections":[{"anchor":"exact approved Brief phrase","who":"approved audience role","topic":"what the episode teaches","benefit":"what that audience could gain and how","desire":"the underlying human desire that makes the gain matter"}]';

export function storyConnections(rows: StoryConnection[] | undefined, accepts: (row: StoryConnection) => boolean): StoryConnection[] {
  return (Array.isArray(rows) ? rows : []).filter(row =>
    row && [row.anchor,row.who,row.topic,row.benefit,row.desire].every(value => typeof value === "string" && value.trim()) &&
    new Set([row.topic,row.benefit,row.desire].map(value => value.trim().toLowerCase())).size === 3 && accepts(row)
  ).slice(0,3);
}

export const storyConnectionText = (rows: StoryConnection[] = []) =>
  rows.map(({who,topic,benefit,desire}) => `- ${who}: ${topic} → possible benefit: ${benefit} → desire to understand: ${desire}`).join("\n");
