import fs from "node:fs";
import path from "node:path";

const cfg = JSON.parse(fs.readFileSync("profile/config.json", "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GITHUB_TOKEN set; skipping fetch (render will use sample data).");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "profile-cards"
  },
  body: JSON.stringify({ query, variables: { login: cfg.username } })
});

if (!res.ok) {
  console.error("GitHub GraphQL error:", res.status, await res.text());
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error("GraphQL errors:", JSON.stringify(json.errors));
  process.exit(1);
}

const u = json.data.user;
const cc = u.contributionsCollection;
const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);

const langMap = new Map();
let stars = 0;
for (const repo of u.repositories.nodes) {
  stars += repo.stargazerCount;
  for (const edge of repo.languages.edges) {
    const prev = langMap.get(edge.node.name) || { name: edge.node.name, color: edge.node.color || "#3572A5", size: 0 };
    prev.size += edge.size;
    langMap.set(edge.node.name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size).slice(0, 6);

// Compute streaks
let longest = 0, longestStart = "", longestEnd = "";
let run = 0, runStart = "";
for (const d of days) {
  if (d.contributionCount > 0) {
    if (run === 0) runStart = d.date;
    run++;
    if (run > longest) {
      longest = run;
      longestStart = runStart;
      longestEnd = d.date;
    }
  } else {
    run = 0;
  }
}

let current = 0, currentStart = "", currentEnd = "";
for (let i = days.length - 1; i >= 0; i--) {
  const d = days[i];
  if (d.contributionCount > 0) {
    if (current === 0) currentEnd = d.date;
    currentStart = d.date;
    current++;
  } else if (i < days.length - 1) {
    break;
  }
}

const out = {
  fetchedAt: new Date().toISOString(),
  isSample: false,
  stats: {
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    stars,
    repos: u.repositories.totalCount,
    followers: u.followers.totalCount
  },
  languages,
  calendar: {
    total: cc.contributionCalendar.totalContributions,
    weeks: cc.contributionCalendar.weeks,
    longest: { count: longest, start: longestStart, end: longestEnd },
    current: { count: current, start: currentStart, end: currentEnd }
  }
};

fs.mkdirSync(path.dirname("profile/data/github.json"), { recursive: true });
fs.writeFileSync("profile/data/github.json", JSON.stringify(out, null, 2));
console.log("Fetched real GitHub stats for", cfg.username, out.stats);
