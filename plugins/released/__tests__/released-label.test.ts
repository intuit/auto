import Auto from "@auto-it/core";
import makeCommitFromMsg from "@auto-it/core/dist/__tests__/make-commit-from-msg";
import Git from "@auto-it/core/dist/git";
import LogParse from "@auto-it/core/dist/log-parse";
import { defaultLabels } from "@auto-it/core/dist/semver";
import { dummyLog } from "@auto-it/core/dist/utils/logger";
import {
  makeHooks,
  makeLogParseHooks,
} from "@auto-it/core/dist/utils/make-hooks";
import botList from "@auto-it/bot-list";
import { RestEndpointMethodTypes } from '@octokit/rest';

import ReleasedLabelPlugin from "../src";

const git = new Git({ owner: "1", repo: "2", baseBranch: "main" });
const log = new LogParse();

const comment = jest.fn();
const addLabelToPr = jest.fn();
git.addLabelToPr = addLabelToPr;

const getPr = jest.fn();
git.getPullRequest = getPr;
getPr.mockReturnValue({ data: { body: "", head: { ref: "test" } } });

const commits = jest.fn();
git.getCommitsForPR = commits;
commits.mockReturnValue([]);

const getLabels = jest.fn();
git.getLabels = getLabels;
getLabels.mockReturnValue([]);

const lockIssue = jest.fn();
git.lockIssue = lockIssue;
lockIssue.mockReturnValue([]);

const mockResponse = [
  {
    data: {
      html_url: "https://git.hub/some/project/releases/v1.0.0",
      name: "v1.0.0",
    },
  },
];

describe("release label plugin", () => {
  beforeEach(() => {
    comment.mockClear();
    addLabelToPr.mockClear();
    commits.mockClear();
    lockIssue.mockClear();
  });

  test("should init label", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply({ hooks: autoHooks } as Auto);

    expect(
      await autoHooks.modifyConfig.promise({ labels: [] } as any)
    ).toStrictEqual({
      labels: [
        {
          description: "This issue/pull request has been released.",
          name: "released",
          releaseType: "none",
        },
        {
          description: "This change is available in a prerelease.",
          name: "prerelease",
          releaseType: "none",
        },
      ],
    });
  });

  test("should not omit released PRs", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    const logParseHooks = makeLogParseHooks();

    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);
    autoHooks.onCreateLogParse.call({ hooks: logParseHooks } as LogParse);

    const included = makeCommitFromMsg("normal commit with no bump");
    expect(await logParseHooks.omitCommit.promise(included)).not.toBe(true);

    const omitted = makeCommitFromMsg("normal commit with no bump", {
      labels: ["released"],
    });
    expect(await logParseHooks.omitCommit.promise(omitted)).not.toBe(true);
  });

  test("should do nothing without PRs", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump");
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [commit],
      releaseNotes: "",
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should do nothing without new version", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump");
    await autoHooks.afterRelease.promise({
      lastRelease: "0.1.0",
      commits: [commit],
      releaseNotes: "",
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should do nothing with PR that doesn't exist", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    getPr.mockRejectedValueOnce(new Error("PR dont exist"));
    const commit = makeCommitFromMsg("normal commit with no bump (#123)");
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should do nothing without commits", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [],
      releaseNotes: "",
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should do nothing with skip release label", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      config: { labels: defaultLabels },
      hooks: autoHooks,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump (#123)", {
      labels: ["skip-release"],
    });
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should comment and label PRs", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump (#123)");
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          ":rocket: PR was released in [`v1.0.0`](https://git.hub/some/project/releases/v1.0.0) :rocket:",
      })
    );
  });

  test("should do nothing for bots", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump");
    commit.authors[0].username = botList[0];
    const commit2 = makeCommitFromMsg("normal commit with no bump");
    commit.authors[0].type = "Bot";

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit, commit2]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should include bot PRs if configured to do so", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ includeBotPrs: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump");
    commit.authors[0].username = botList[0];
    const commit2 = makeCommitFromMsg("normal commit with no bump");
    commit.authors[0].type = "Bot";

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit, commit2]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).not.toHaveBeenCalled();
  });

  test("should work with a null PR body", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    getPr.mockReturnValueOnce({ data: { body: null, head: { ref: "next" } } });
    const commit = makeCommitFromMsg("normal commit with no bump (#123)");
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          ":rocket: PR was released in [`v1.0.0`](https://git.hub/some/project/releases/v1.0.0) :rocket:",
      })
    );
  });

  test("should only comment, label, and lock a rebase merged PR once", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockPrs: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [
        makeCommitFromMsg("first", { hash: "1", pullRequest: { number: 123 } }),
        makeCommitFromMsg("second", {
          hash: "2",
          pullRequest: { number: 123 },
        }),
        makeCommitFromMsg("third", { hash: "3", pullRequest: { number: 123 } }),
      ],
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledTimes(1);
    expect(comment).toHaveBeenCalledWith({
      message:
        ":rocket: PR was released in [`v1.0.0`](https://git.hub/some/project/releases/v1.0.0) :rocket:",
      pr: 123,
      context: "released",
    });
    expect(addLabelToPr).toHaveBeenCalledTimes(1);
    expect(addLabelToPr).toHaveBeenCalledWith(123, "released");
    expect(lockIssue).toHaveBeenCalledTimes(1);
    expect(lockIssue).toHaveBeenCalledWith(123);
  });

  test("should still comment on each different PR", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [
        makeCommitFromMsg("first", { hash: "1", pullRequest: { number: 123 } }),
        makeCommitFromMsg("second", {
          hash: "2",
          pullRequest: { number: 124 },
        }),
        makeCommitFromMsg("third", { hash: "3", pullRequest: { number: 123 } }),
        makeCommitFromMsg("no pr closes #99", { hash: "4" }),
        makeCommitFromMsg("no pr closes #98", { hash: "5" }),
      ],
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledTimes(4);
    expect(addLabelToPr).toHaveBeenCalledTimes(4);
    [98, 99, 123, 124].forEach((pr) => {
      expect(comment).toHaveBeenCalledWith(expect.objectContaining({ pr }));
      expect(addLabelToPr).toHaveBeenCalledWith(pr, "released");
    });
  });

  test("should only comment on an issue closed in several places once", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    getPr.mockReturnValueOnce({
      data: { body: "Closes #100", head: { ref: "test" } },
    });
    commits.mockReturnValueOnce([
      { commit: { message: "first fixes #100" } },
      { commit: { message: "second closes #101" } },
    ]);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [
        makeCommitFromMsg("first fixes #100", {
          hash: "1",
          pullRequest: { number: 123 },
        }),
        makeCommitFromMsg("second closes #101", {
          hash: "2",
          pullRequest: { number: 123 },
        }),
      ],
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledTimes(3);
    expect(comment).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ pr: 123 })
    );
    expect(comment).toHaveBeenCalledWith(expect.objectContaining({ pr: 100 }));
    expect(comment).toHaveBeenCalledWith(expect.objectContaining({ pr: 101 }));
  });

  test("should comment on a rebase merged PR that starts with a bot commit", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [
        makeCommitFromMsg("bump dependency", {
          hash: "1",
          username: botList[0],
          pullRequest: { number: 123 },
        }),
        makeCommitFromMsg("fix build", {
          hash: "2",
          pullRequest: { number: 123 },
        }),
      ],
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledTimes(1);
    expect(comment).toHaveBeenCalledWith(expect.objectContaining({ pr: 123 }));
  });

  test("should only comment once on an issue closed by several PRs", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockIssues: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: [
        makeCommitFromMsg("first closes #100", {
          hash: "1",
          pullRequest: { number: 123 },
        }),
        makeCommitFromMsg("second fixes #100", {
          hash: "2",
          pullRequest: { number: 124 },
        }),
      ],
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledTimes(3);
    [123, 124, 100].forEach((pr) => {
      expect(comment).toHaveBeenCalledWith(expect.objectContaining({ pr }));
    });
    expect(lockIssue).toHaveBeenCalledTimes(1);
    expect(lockIssue).toHaveBeenCalledWith(100);
  });

  test("should comment and label PRs with custom message", async () => {
    const releasedLabel = new ReleasedLabelPlugin({
      message:
        ":rocket: %TYPE is fixed. %TYPE was released in [%VERSION](https://github.com/intuit/auto/releases/tag/%VERSION) :rocket:",
    });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg("normal commit with no bump (#123)");
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          ":rocket: PR is fixed. PR was released in [v1.0.0](https://github.com/intuit/auto/releases/tag/v1.0.0) :rocket:",
      })
    );
  });

  test("should do nothing when label is already present", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();

    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    getLabels.mockReturnValueOnce(["released"]);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([
        makeCommitFromMsg("normal commit with no bump (#123)"),
      ]),
      releaseNotes: "",
    });

    expect(addLabelToPr).not.toHaveBeenCalled();
  });

  test("should do nothing on pre-release branches", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();

    releasedLabel.apply(({
      config: { prereleaseBranches: ["next"], labels: [] },
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    getPr.mockReturnValueOnce({ data: { body: "", head: { ref: "next" } } });
    getLabels.mockReturnValueOnce(["released"]);

    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([
        makeCommitFromMsg("normal commit with no bump (#123)"),
      ]),
      releaseNotes: "",
    });

    expect(addLabelToPr).not.toHaveBeenCalled();
  });

  test("should not add released label for canary releases", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();

    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    await autoHooks.afterRelease.promise({
      lastRelease: "0.1.0",
      newVersion: "1.0.0-canary",
      commits: await log.normalizeCommits([
        makeCommitFromMsg("normal commit with no bump (#123)"),
      ]),
      releaseNotes: "",
    });

    expect(addLabelToPr).not.toHaveBeenCalled();
  });

  test("should comment and lined Issues", async () => {
    const releasedLabel = new ReleasedLabelPlugin();
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    commits.mockReturnValueOnce(
      Promise.resolve([{ commit: { message: "fixes #420" } }])
    );

    const commit = makeCommitFromMsg(
      "normal commit with no bump closes (#123)"
    );
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      // @ts-ignore
      response: mockResponse,
    });

    expect(comment).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        message:
          ":rocket: Issue was released in [`v1.0.0`](https://git.hub/some/project/releases/v1.0.0) :rocket:",
        pr: 420,
        context: "released",
      })
    );
  });

  test("should lock Issues", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockIssues: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg(
      "normal commit with no bump (#123) closes #100"
    );
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
    });

    expect(lockIssue).toHaveBeenCalled();
  });

  test("should not lock Issues for canaries", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockIssues: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg(
      "normal commit with no bump (#123) closes #100"
    );
    await autoHooks.afterRelease.promise({
      lastRelease: "0.1.0",
      newVersion: "1.0.0-canary",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      response: [{ data: { prerelease: true } } as RestEndpointMethodTypes["repos"]["createRelease"]["response"]],
    });

    expect(lockIssue).not.toHaveBeenCalled();
  });

  test("should lock Prs", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockPrs: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg(
        "normal commit with no bump (#123) closes #100",
        { pullRequest: { number: 123 } },
    );
    await autoHooks.afterRelease.promise({
      newVersion: "1.0.0",
      lastRelease: "0.1.0",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
    });

    expect(lockIssue).toHaveBeenCalledWith(123);
  });

  test("should not lock Prs for canaries", async () => {
    const releasedLabel = new ReleasedLabelPlugin({ lockPrs: true });
    const autoHooks = makeHooks();
    releasedLabel.apply(({
      hooks: autoHooks,
      labels: defaultLabels,
      logger: dummyLog(),
      options: {},
      comment,
      git,
    } as unknown) as Auto);

    const commit = makeCommitFromMsg(
        "normal commit with no bump (#123) closes #100",
        { pullRequest: { number: 123 } },
    );
    await autoHooks.afterRelease.promise({
      lastRelease: "0.1.0",
      newVersion: "1.0.0-canary",
      commits: await log.normalizeCommits([commit]),
      releaseNotes: "",
      response: [{ data: { prerelease: true } } as RestEndpointMethodTypes["repos"]["createRelease"]["response"]],
    });

    expect(lockIssue).not.toHaveBeenCalled();
  });
});
