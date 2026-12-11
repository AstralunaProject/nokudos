import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildTrack, haversine, HIDDEN_END, hideEnds, trimEnds } from "../src/geo.js";
import { straightTrack } from "./fixtures.js";

/** @param {number[]} c */
const length = (c) => {
  let meters = 0;
  for (let i = 2; i < c.length; i += 2) meters += haversine(c[i - 2], c[i - 1], c[i], c[i + 1]);
  return meters;
};

/**
 * @template T
 * @param {T | null} value
 * @returns {T}
 */
const must = (value) => {
  if (value === null) throw new Error("expected a track");
  return value;
};

/** 3 km north at 3 m/s from the same corner, starting at `start`. @param {number} start */
const run = (start) => must(buildTrack(straightTrack({ start, seconds: 1000, speed: 3 }), "run"));

describe("share card privacy", () => {
  test("trimEnds removes the given meters from each end", () => {
    const track = run(Date.UTC(2025, 3, 1));
    const trimmed = must(trimEnds(track, 400, 350));
    const [lat0, lon0] = track.coords;
    const [lat1, lon1] = trimmed.coords;
    assert.ok(Math.abs(haversine(lat0, lon0, lat1, lon1) - 400) < 2);
    const lastOriginal = track.coords.slice(-2);
    const lastTrimmed = trimmed.coords.slice(-2);
    assert.ok(Math.abs(haversine(lastOriginal[0], lastOriginal[1], lastTrimmed[0], lastTrimmed[1]) - 350) < 2);
    assert.ok(Math.abs(length(track.coords) - length(trimmed.coords) - 750) < 3);
    assert.equal(trimmed.start, track.start);
  });

  test("a route shorter than both cuts is left out", () => {
    const short = must(buildTrack(straightTrack({ start: 0, seconds: 180, speed: 3 }), "run"));
    assert.equal(trimEnds(short, 300, 300), null);
    assert.deepEqual(hideEnds([short], 7), []);
  });

  test("hideEnds cuts 300 to 500 m, the same way for the same seed", () => {
    const tracks = Array.from({ length: 40 }, (_, i) => run(Date.UTC(2025, 0, 1 + i, 7)));
    const once = hideEnds(tracks, 12345);
    assert.deepEqual(hideEnds(tracks, 12345), once);
    assert.notDeepEqual(hideEnds(tracks, 54321), once);
    const cuts = once.map((t, i) => haversine(tracks[i].coords[0], tracks[i].coords[1], t.coords[0], t.coords[1]));
    for (const cut of cuts) assert.ok(cut >= HIDDEN_END.min - 2 && cut <= HIDDEN_END.max + 2, `cut ${cut}`);
    assert.ok(new Set(cuts.map(Math.round)).size > 20, "cuts should differ from route to route");
  });
});
