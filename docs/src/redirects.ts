/**
 * Where the old site's pages live now, so links to their old paths still land
 * on them. The old paths are the ones in url-baseline.txt.
 */

/** The commands whose pages were generated into docs/generated before */
const movedCommands = [
  "init",
  "info",
  "create-labels",
  "label",
  "comment",
  "pr-check",
  "pr-status",
  "pr-body",
  "version",
  "changelog",
  "release",
  "shipit",
  "latest",
  "canary",
  "next",
];

/** The plugins whose READMEs were generated into docs/generated before */
const movedPlugins = [
  "all-contributors",
  "brew",
  "chrome",
  "cocoapods",
  "conventional-commits",
  "crates",
  "docker",
  "exec",
  "first-time-contributor",
  "gem",
  "gh-pages",
  "git-tag",
  "gradle",
  "jira",
  "magic-zero",
  "maven",
  "microsoft-teams",
  "npm",
  "omit-commits",
  "omit-release-notes",
  "pr-body-labels",
  "protected-branch",
  "released",
  "s3",
  "sbt",
  "slack",
  "twitter",
  "upload-assets",
  "version-file",
  "vscode",
];

/** The plugin authoring pages that lived under docs/plugins before */
const movedAuthoringPages = [
  "writing-plugins",
  "writing-publishing-plugins",
  "hook-api-docs",
  "init-hooks",
  "configuration-hooks",
  "log-parse-hooks",
  "changelog-hooks",
  "release-lifecycle-hooks",
];

/**
 * Astro's `redirects`, from each old path to its page. Astro adds the base to
 * where a redirect is from, but not to where it goes, so pass it in.
 */
export const redirects = (base: string): Record<string, string> =>
  Object.fromEntries([
    ...movedCommands.map((name) => [
      `/docs/generated/${name}`,
      `${base}/docs/commands/${name}`,
    ]),
    ...movedPlugins.map((name) => [
      `/docs/generated/${name}`,
      `${base}/plugins/${name}`,
    ]),
    ...movedAuthoringPages.map((name) => [
      `/docs/plugins/${name}`,
      `${base}/docs/authoring/${name}`,
    ]),
    // A page of just the default labels, which the autorc page shows
    [
      "/docs/generated/defaultLabelsRenderer",
      `${base}/docs/configuration/autorc#default-labels`,
    ],
  ]);
