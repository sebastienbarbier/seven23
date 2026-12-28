import { createAnimationLoop } from "./animationLoop";

describe("createAnimationLoop", () => {
  let hidden;
  let loop;

  beforeEach(() => {
    jest.useFakeTimers();
    hidden = false;
    loop = createAnimationLoop(4000, () => hidden);
  });

  afterEach(() => {
    loop.stop();
    jest.useRealTimers();
  });

  test("runs at once, then after each duration", () => {
    const step = jest.fn();
    loop.start(step);
    expect(step).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(8000);
    expect(step).toHaveBeenCalledTimes(3);
  });

  test("adds no step while the tab is hidden, and resumes after", () => {
    const step = jest.fn();
    loop.start(step);
    hidden = true;
    jest.advanceTimersByTime(3600 * 1000);
    expect(step).toHaveBeenCalledTimes(1);
    hidden = false;
    jest.advanceTimersByTime(4000);
    expect(step).toHaveBeenCalledTimes(2);
  });

  test("starting again replaces the previous loop", () => {
    const first = jest.fn();
    const second = jest.fn();
    loop.start(first);
    loop.start(second);
    expect(jest.getTimerCount()).toBe(1);
    jest.advanceTimersByTime(4000);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });

  test("stop leaves no timer", () => {
    loop.start(jest.fn());
    loop.stop();
    expect(jest.getTimerCount()).toBe(0);
  });
});
