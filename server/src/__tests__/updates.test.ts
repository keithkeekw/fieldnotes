import assert from "node:assert/strict";
import test from "node:test";
import { checkForUpdates, compareVersions, parseVersion } from "../updates.js";

test("parseVersion accepts v-prefixed and prerelease semver tags", () => {
  assert.deepEqual(parseVersion("v0.1.0-alpha"), { major: 0, minor: 1, patch: 0, prerelease: ["alpha"] });
  assert.equal(parseVersion("Alpha 0.1"), null);
});

test("compareVersions follows semver precedence including prereleases", () => {
  assert.equal(compareVersions("v0.2.0", "0.1.0"), 1);
  assert.equal(compareVersions("0.1.1", "0.1.0"), 1);
  assert.equal(compareVersions("0.1.0-alpha.2", "0.1.0-alpha.1"), 1);
  assert.equal(compareVersions("0.1.0", "0.1.0-alpha"), 1);
  assert.equal(compareVersions("v0.1.0-alpha", "0.1.0-alpha"), 0);
  assert.equal(compareVersions("0.1.0-alpha", "0.1.0"), -1);
});

test("checkForUpdates reports newer GitHub releases and ignores drafts", async () => {
  const fetchMock = (async () =>
    new Response(
      JSON.stringify([
        { tag_name: "v0.2.0", draft: true, html_url: "https://example.test/draft" },
        {
          tag_name: "v0.2.0-alpha",
          name: "Alpha 0.2",
          html_url: "https://example.test/release",
          published_at: "2026-12-20T00:00:00Z",
          draft: false,
        },
      ]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;
  const status = await checkForUpdates(fetchMock);
  assert.equal(status.updateAvailable, true);
  assert.equal(status.latestVersion, "0.2.0-alpha");
  assert.equal(status.releaseUrl, "https://example.test/release");
  assert.equal(status.releaseName, "Alpha 0.2");
});

test("checkForUpdates treats the current release as up to date", async () => {
  const fetchMock = (async () =>
    new Response(
      JSON.stringify([
        { tag_name: "v0.1.0-alpha", html_url: "https://example.test/release", draft: false },
      ]),
      { status: 200 },
    )) as typeof fetch;
  const status = await checkForUpdates(fetchMock);
  assert.equal(status.updateAvailable, false);
  assert.equal(status.latestVersion, "0.1.0-alpha");
});

test("checkForUpdates fails silently when GitHub is unreachable", async () => {
  const fetchMock = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  const status = await checkForUpdates(fetchMock);
  assert.equal(status.updateAvailable, false);
  assert.equal(status.latestVersion, null);
});
