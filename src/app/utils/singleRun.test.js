import { createSingleRun } from "./singleRun";

function setup(...results) {
  const run = createSingleRun();
  const state = { running: false };
  const ends = [];
  const task = jest.fn(() => {
    state.running = true;
    return new Promise((resolve) => {
      ends.push(() => {
        state.running = false;
        resolve(results.shift());
      });
    });
  });
  const start = (insist) =>
    run({ task, isRunning: () => state.running, insist });
  return { start, task, ends, state };
}

describe("createSingleRun", () => {
  it("gives overlapping callers the same run", async () => {
    const { start, task, ends } = setup("done");
    const first = start();
    const second = start(true);
    ends[0]();
    expect(await Promise.all([first, second])).toEqual(["done", "done"]);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("starts again for a caller that insists when the run it joined failed", async () => {
    const { start, task, ends } = setup(false, "done");
    const first = start();
    const second = start(true);
    ends[0]();
    expect(await first).toBe(false);
    await Promise.resolve();
    ends[1]();
    expect(await second).toBe("done");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("starts a new run once the last one is over", async () => {
    const { start, task, ends } = setup("one", "two");
    const first = start();
    ends[0]();
    expect(await first).toBe("one");
    const second = start();
    ends[1]();
    expect(await second).toBe("two");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("does not join a run that a logout ended", () => {
    const { start, task, state } = setup();
    start();
    state.running = false;
    start();
    expect(task).toHaveBeenCalledTimes(2);
  });
});
