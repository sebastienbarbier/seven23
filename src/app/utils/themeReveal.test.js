import { themeReveal } from "./themeReveal";

let classes;
let styles;

function click(detail = 1) {
  return {
    nativeEvent: { detail, clientX: 12, clientY: 34 },
    currentTarget: {
      getBoundingClientRect: () => ({
        left: 100,
        top: 200,
        width: 40,
        height: 20,
      }),
    },
  };
}

function setup({ reduced = false, transitions = true } = {}) {
  classes = new Set();
  styles = {};
  global.window = { matchMedia: () => ({ matches: reduced }) };
  global.document = {
    documentElement: {
      style: { setProperty: (key, value) => (styles[key] = value) },
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
      },
    },
    startViewTransition: transitions
      ? jest.fn((update) => {
          update();
          return { finished: Promise.resolve() };
        })
      : undefined,
  };
}

afterEach(() => {
  delete global.window;
  delete global.document;
});

describe("themeReveal", () => {
  it("opens from the pointer and cleans up", async () => {
    setup();
    const apply = jest.fn(() => expect(classes.has("theme-reveal")).toBe(true));
    await themeReveal(click(), apply);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(styles["--reveal-x"]).toBe("12px");
    expect(styles["--reveal-y"]).toBe("34px");
    expect(classes.has("theme-reveal")).toBe(false);
  });

  it("opens from the middle of the button with the keyboard", async () => {
    setup();
    await themeReveal(click(0), jest.fn());
    expect(styles["--reveal-x"]).toBe("120px");
    expect(styles["--reveal-y"]).toBe("210px");
  });

  it.each([{ reduced: true }, { transitions: false }])(
    "changes at once with %p",
    async (options) => {
      setup(options);
      const start = document.startViewTransition;
      const apply = jest.fn();
      await themeReveal(click(), apply);
      expect(apply).toHaveBeenCalledTimes(1);
      if (start) {
        expect(start).not.toHaveBeenCalled();
      }
    }
  );
});
