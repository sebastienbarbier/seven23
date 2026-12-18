import { replaceSlots } from "./replaceSlots";

const stepUp = {
  response: {
    status: 403,
    data: { detail: "A recent sign-in is required for this action." },
  },
};

test("a new recovery key is removed when deleting the previous one needs a recent sign-in", async () => {
  const removed = [];
  const result = await replaceSlots({
    previous: [{ id: 4, kind: "recovery_key" }],
    create: async () => ({ id: 9, kind: "recovery_key" }),
    remove: async (id) => {
      removed.push(id);
      if (id === 4) {
        throw stepUp;
      }
    },
  });

  expect(removed).toEqual([4, 9]);
  expect(result.ok).toBe(false);
  expect(result.cleaned).toBe(true);
  expect(result.created).toBe(null);
  expect(result.failure.stepUp).toBe(true);
  expect(result.failure.reauth).toMatch(/Sign in again/);
});

test("the new key is kept when cleanup also needs a recent sign-in", async () => {
  const result = await replaceSlots({
    previous: [{ id: 4, kind: "recovery_key" }],
    create: async () => ({ id: 9, kind: "recovery_key" }),
    remove: async () => {
      throw stepUp;
    },
  });

  expect(result.ok).toBe(false);
  expect(result.cleaned).toBe(false);
  expect(result.created).toEqual({ id: 9, kind: "recovery_key" });
  expect(result.failure.stepUp).toBe(true);
});

test("a successful replacement reports the new slot", async () => {
  const removed = [];
  const result = await replaceSlots({
    previous: [{ id: 4, kind: "recovery_key" }],
    create: async () => ({ id: 9 }),
    remove: async (id) => {
      removed.push(id);
    },
  });

  expect(result.ok).toBe(true);
  expect(removed).toEqual([4]);
  expect(result.created.id).toBe(9);
});

test("the first recovery key does not delete anything", async () => {
  const result = await replaceSlots({
    previous: [],
    create: async () => ({ id: 1 }),
    remove: async () => {
      throw new Error("should not delete");
    },
  });
  expect(result.ok).toBe(true);
  expect(result.created.id).toBe(1);
});

test("a failed create does not pretend a slot was stored", async () => {
  const result = await replaceSlots({
    previous: [{ id: 4 }],
    create: async () => {
      throw new Error("offline");
    },
    remove: async () => {
      throw new Error("should not delete");
    },
  });
  expect(result.ok).toBe(false);
  expect(result.created).toBe(null);
  expect(result.failure.stepUp).toBe(false);
});

test("a new slot without an id cannot be cleaned up", async () => {
  const result = await replaceSlots({
    previous: [{ id: 4 }],
    create: async () => ({}),
    remove: async () => {
      throw {
        response: {
          status: 400,
          data: { detail: "Cannot delete the last key slot." },
        },
      };
    },
  });
  expect(result.cleaned).toBe(false);
  expect(result.created).toEqual({});
  expect(result.failure.detail).toBe("Cannot delete the last key slot.");
});

test("cleanup that fails for another reason keeps the new slot", async () => {
  const result = await replaceSlots({
    previous: [{ id: 4 }],
    create: async () => ({ id: 9 }),
    remove: async (id) => {
      throw {
        response: {
          status: 400,
          data: { detail: id === 9 ? "Cleanup refused." : "Delete refused." },
        },
      };
    },
  });
  expect(result.cleaned).toBe(false);
  expect(result.created).toEqual({ id: 9 });
  expect(result.failure.detail).toBe("Delete refused.");
});
test("a non step-up delete still tries to drop the new slot", async () => {
  const removed = [];
  const result = await replaceSlots({
    previous: [{ id: 2 }],
    create: async () => ({ id: 3 }),
    remove: async (id) => {
      removed.push(id);
      if (id === 2) {
        throw {
          response: {
            status: 400,
            data: { detail: "Cannot delete the last key slot." },
          },
        };
      }
    },
  });
  expect(removed).toEqual([2, 3]);
  expect(result.cleaned).toBe(true);
  expect(result.failure.stepUp).toBe(false);
  expect(result.failure.detail).toBe("Cannot delete the last key slot.");
});
