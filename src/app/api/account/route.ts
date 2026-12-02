// DELETE /api/account: removes the signed-in user's photos and account. The database rows
// (profile, encounters, cards, usage) go with the account (on delete cascade).

import { NextResponse } from "next/server";
import { photoBucket } from "../../supabaseClient";
import { createAdminClient, createUserClient } from "../../supabaseServer";
import { translateForRequest } from "../../i18n/server";

export async function DELETE() {
  try {
    const { data: { user } } = await createUserClient().auth.getUser();
    if (!user) return NextResponse.json({ error: translateForRequest("errors.signInAgain") }, { status: 401 });

    const admin = createAdminClient();
    // The photos are not part of the database, so they are removed first, page by page.
    for (;;) {
      const { data: files, error } = await admin.storage.from(photoBucket).list(user.id, { limit: 1000 });
      if (error) throw new Error(error.message);
      if (!files || files.length === 0) break;
      const { error: removeError } = await admin.storage.from(photoBucket).remove(files.map((file) => `${user.id}/${file.name}`));
      if (removeError) throw new Error(removeError.message);
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The account could not be deleted.";
    console.error("Account deletion failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
