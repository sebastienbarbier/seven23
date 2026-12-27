import { slotDeleteFailure } from "../shell/errors";

/**
 * Create a replacement slot, then delete the previous ones.
 * A 403 step-up on the delete must not leave a new recovery key that the
 * screen never shows. Cleanup deletes the new slot when the server allows
 * it. If that delete also needs a recent sign-in, the new slot is returned
 * so the caller can show the secret.
 */
export async function replaceSlots({ previous, create, remove }) {
  let created;
  try {
    created = await create();
  } catch (error) {
    return {
      ok: false,
      created: null,
      cleaned: false,
      failure: slotDeleteFailure(error),
    };
  }

  const old = (previous || []).filter((slot) => slot && slot.id != null);
  if (!old.length) {
    return { ok: true, created, cleaned: false, failure: null };
  }

  try {
    await Promise.all(old.map((slot) => remove(slot.id)));
    return { ok: true, created, cleaned: false, failure: null };
  } catch (error) {
    const failure = slotDeleteFailure(error);
    if (created && created.id != null) {
      try {
        await remove(created.id);
        return { ok: false, created: null, cleaned: true, failure };
      } catch (cleanupError) {
        if (slotDeleteFailure(cleanupError).stepUp) {
          return {
            ok: false,
            created,
            cleaned: false,
            failure: slotDeleteFailure(cleanupError),
          };
        }
      }
    }
    return { ok: false, created, cleaned: false, failure };
  }
}
