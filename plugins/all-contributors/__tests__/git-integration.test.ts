/**
 * Runs the plugin's commit step against a real git repository, through the
 * real (shell-based) execPromise. The unit tests mock execPromise, so they
 * can't catch problems with how the shell and git interpret the pathspecs.
 */
import * as Auto from "@auto-it/core";
import { makeHooks } from "@auto-it/core/dist/utils/make-hooks";
import { dummyLog } from "@auto-it/core/dist/utils/logger";
import { execSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

import AllContributors from "../src";

// Avoid shelling out to `npx lerna`; only the root package matters here
jest.mock(
  "../../../packages/core/dist/utils/get-lerna-packages",
  () => () => Promise.resolve([])
);

const COMMIT_MESSAGE = "Update contributors [skip ci]";

describe("All Contributors Plugin - git integration", () => {
  const originalCwd = process.cwd();
  let tmp: string;
  let repo: string;

  const git = (cmd: string) =>
    execSync(`git ${cmd}`, { cwd: repo, encoding: "utf8" }).trim();

  const write = (file: string, content: string) => {
    const full = path.join(repo, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };

  const append = (file: string) =>
    fs.appendFileSync(path.join(repo, file), "changed\n");

  /** Files in the most recent commit, if it was made by the plugin */
  const pluginCommitFiles = () => {
    if (git("log -1 --format=%s") !== COMMIT_MESSAGE) {
      return undefined;
    }

    return git("show --name-only --format= HEAD").split("\n").sort();
  };

  const runAfterChangelog = async () => {
    const plugin = new AllContributors();
    const hooks = makeHooks();

    plugin.apply({ hooks, logger: dummyLog() } as Auto.Auto);

    await hooks.afterChangelog.promise({
      bump: Auto.SEMVER.patch,
      currentVersion: "0.0.0",
      lastRelease: "0.0.0",
      releaseNotes: "",
      commits: [],
    });
  };

  beforeEach(() => {
    tmp = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "all-contributors-"))
    );
    repo = path.join(tmp, "repo");
    fs.mkdirSync(repo);

    git("init -q");
    git("config user.email test@example.com");
    git("config user.name Test");
    git("config commit.gpgsign false");

    write("README.md", "root\n");
    write(".all-contributorsrc", "{}\n");
    write("VERSION", "1.0.0\n");
    write("pkg/README.md", "pkg\n");
    write("pkg/.all-contributorsrc", "{}\n");
    write("a/b/README.md", "nested\n");
    git("add .");
    git("commit -q -m init");

    process.chdir(repo);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  test("should not commit when only an unrelated file is modified", async () => {
    // e.g. version-file writes VERSION during a `next` release
    append("VERSION");

    await runAfterChangelog();

    expect(pluginCommitFiles()).toBeUndefined();
    expect(git("status --porcelain")).toBe("M VERSION");
  });

  test("should commit a changed root README", async () => {
    append("README.md");
    append("VERSION");

    await runAfterChangelog();

    expect(pluginCommitFiles()).toStrictEqual(["README.md"]);
    // Unrelated changes are left out of the commit
    expect(git("status --porcelain")).toBe("M VERSION");
  });

  test("should commit contributor files nested more than one level deep", async () => {
    // Only the deep file changes, so the change check itself must find it
    append("a/b/README.md");

    await runAfterChangelog();

    expect(pluginCommitFiles()).toStrictEqual(["a/b/README.md"]);
  });

  test("should commit a nested .all-contributorsrc", async () => {
    append("pkg/.all-contributorsrc");

    await runAfterChangelog();

    expect(pluginCommitFiles()).toStrictEqual(["pkg/.all-contributorsrc"]);
  });

  test("should commit nested files when a symlinked directory exists", async () => {
    // Like Bazel's `bazel-<workspace>` convenience symlinks
    const external = path.join(tmp, "external");
    fs.mkdirSync(external);
    fs.writeFileSync(path.join(external, "README.md"), "external\n");
    fs.writeFileSync(path.join(external, ".all-contributorsrc"), "{}\n");
    fs.symlinkSync(external, path.join(repo, "bazel-repo"));
    write(".gitignore", "bazel-*\n");
    git("add .gitignore");
    git("commit -q -m ignore");

    append("pkg/README.md");

    await runAfterChangelog();

    expect(pluginCommitFiles()).toStrictEqual(["pkg/README.md"]);
  });
});
