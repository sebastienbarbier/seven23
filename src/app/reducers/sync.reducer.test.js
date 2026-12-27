import {
  CATEGORIES_CREATE_REQUEST,
  CATEGORIES_DELETE_REQUEST,
  CATEGORIES_UPDATE_REQUEST,
  CHANGES_CREATE_REQUEST,
  CHANGES_DELETE_REQUEST,
  CHANGES_UPDATE_REQUEST,
  RESET,
  SERVER_SYNC,
  SERVER_SYNCED,
  TRANSACTIONS_CREATE_REQUEST,
  TRANSACTIONS_DELETE_REQUEST,
  TRANSACTIONS_UPDATE_REQUEST,
  USER_LOGOUT,
} from "../constants";
import sync from "./sync.reducer";

const lists = () => ({ create: [], update: [], delete: [] });
const empty = () => ({
  counter: 0,
  transactions: lists(),
  changes: lists(),
  categories: lists(),
});
const run = (state, ...actions) => actions.reduce(sync, state);

const KINDS = [
  {
    name: "transactions",
    create: TRANSACTIONS_CREATE_REQUEST,
    update: TRANSACTIONS_UPDATE_REQUEST,
    remove: TRANSACTIONS_DELETE_REQUEST,
    payload: (id) => ({ id, transactions: [{ id }] }),
  },
  {
    name: "changes",
    create: CHANGES_CREATE_REQUEST,
    update: CHANGES_UPDATE_REQUEST,
    remove: CHANGES_DELETE_REQUEST,
    payload: (id) => ({ id, change: { id } }),
  },
  {
    name: "categories",
    create: CATEGORIES_CREATE_REQUEST,
    update: CATEGORIES_UPDATE_REQUEST,
    remove: CATEGORIES_DELETE_REQUEST,
    payload: (id) => ({ id, category: { id } }),
  },
];

describe.each(KINDS)("$name", ({ name, create, update, remove, payload }) => {
  const act = (type, id, extra) => ({ type, ...payload(id), ...extra });

  test("queues each edit once", () => {
    const state = run(
      empty(),
      act(create, "new"),
      act(update, "new"),
      act(update, 7),
      act(update, 7),
      act(remove, 8)
    );
    expect(state[name]).toEqual({ create: ["new"], update: [7], delete: [8] });
    expect(state.counter).toBe(3);
  });

  test("deleting an item that was never sent leaves nothing to send", () => {
    const state = run(empty(), act(create, "new"), act(remove, "new"));
    expect(state[name]).toEqual(lists());
    expect(state.counter).toBe(0);
  });

  test("deleting an edited item only sends the deletion", () => {
    const state = run(empty(), act(update, 7), act(remove, 7));
    expect(state[name]).toEqual({ create: [], update: [], delete: [7] });
    expect(state.counter).toBe(1);
  });

  test("editing an item without a server id sends it as new", () => {
    const state = run(empty(), act(update, "uuid"));
    expect(state[name]).toEqual({ create: ["uuid"], update: [], delete: [] });
  });

  test("ignores local accounts", () => {
    const local = { isLocal: true };
    const state = run(
      empty(),
      act(create, "a", local),
      act(update, "a", local),
      act(remove, "a", local)
    );
    expect(state).toEqual(empty());
  });

  test("a sync sends an unknown id as a new item", () => {
    const state = empty();
    state[name] = { create: [], update: ["uuid", 7], delete: ["uuid", 8] };
    expect(sync(state, { type: SERVER_SYNC })[name]).toEqual({
      create: ["uuid"],
      update: [7],
      delete: [8],
    });
  });

  test("a refresh from this device keeps edits that were never sent", () => {
    const state = run(empty(), act(create, "new"), {
      type: SERVER_SYNCED,
      isLocal: true,
    });
    expect(state[name].create).toEqual(["new"]);
    expect(state.counter).toBe(1);
  });

  test.each([SERVER_SYNCED, USER_LOGOUT, RESET])("%s empties it", (type) => {
    expect(run(empty(), act(create, "new"), { type })).toEqual(empty());
  });
});

test("other actions change nothing", () => {
  const state = empty();
  expect(sync(state, { type: "OTHER" })).toBe(state);
});
