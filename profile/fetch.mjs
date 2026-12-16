import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import config from './config.json' with { type: 'json' };

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch. Rendering will use clearly labelled sample data.');
  process.exit(0);
}

const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString();
const query = `query Profile($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login name avatarUrl url followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount nodes { name url description primaryLanguage { name color } stargazerCount isFork
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } }
        defaultBranchRef { target { ... on Commit { history(first: 5) { nodes { messageHeadline committedDate } } } } }
      }
    }
    starredRepositories { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount color } } }
    }
    pullRequests(states: [OPEN, CLOSED, MERGED]) { totalCount }
    issues(states: [OPEN, CLOSED]) { totalCount }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'jasirv-profile-cards' },
  body: JSON.stringify({ query, variables: { login: config.githubUsername, from: yearStart, to: new Date().toISOString() } })
});
if (!response.ok) throw new Error(`GitHub GraphQL request failed: ${response.status} ${response.statusText}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join('; '));
const user = payload.data?.user;
if (!user) throw new Error(`GitHub user ${config.githubUsername} was not found.`);

const repos = user.repositories.nodes;
const languageBytes = new Map();
for (const repo of repos) for (const edge of repo.languages.edges) {
  languageBytes.set(edge.node.name, (languageBytes.get(edge.node.name) || 0) + edge.size);
}
const totalBytes = [...languageBytes.values()].reduce((a, b) => a + b, 0) || 1;
const languages = [...languageBytes].map(([name, bytes]) => ({ name, bytes, percent: Math.round(bytes / totalBytes * 100) }))
  .sort((a, b) => b.bytes - a.bytes).slice(0, 6);
const weeks = user.contributionsCollection.contributionCalendar.weeks;
const contributions = weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, count: d.contributionCount }));
const commits = repos.flatMap(r => (r.defaultBranchRef?.target?.history?.nodes || []).map(c => ({ repository: r.name, message: c.messageHeadline, date: c.committedDate })))
  .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
const data = {
  fetchedAt: new Date().toISOString(),
  profile: { login: user.login, name: user.name, avatarUrl: user.avatarUrl, url: user.url, followers: user.followers.totalCount },
  stats: {
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    repositories: user.repositories.totalCount,
    followers: user.followers.totalCount,
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions
  },
  languages, contributions, commits,
  streak: calculateStreaks(contributions)
};
await mkdir(dirname(new URL('./data/github.json', import.meta.url).pathname), { recursive: true });
await writeFile(new URL('./data/github.json', import.meta.url), JSON.stringify(data, null, 2));
if (user.avatarUrl) {
  try {
    const avatar = await fetch(user.avatarUrl, { headers: { 'User-Agent': 'jasirv-profile-cards' } });
    if (avatar.ok) await writeFile(new URL('./data/avatar.jpg', import.meta.url), Buffer.from(await avatar.arrayBuffer()));
  } catch (error) { console.warn(`Could not download GitHub avatar: ${error.message}`); }
}
console.log(`Saved public GitHub data for @${user.login}.`);

function calculateStreaks(days) {
  let best = 0, run = 0, bestStart = '', bestEnd = '', runStart = '';
  for (const day of days) {
    if (day.count > 0) { if (!run) runStart = day.date; run++; if (run > best) { best = run; bestStart = runStart; bestEnd = day.date; } }
    else run = 0;
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current++;
    else if (i !== days.length - 1) break;
  }
  return { current, longest: best, longestStart: bestStart, longestEnd: bestEnd };
}
