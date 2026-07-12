import { eq } from "drizzle-orm";
import { db } from "../db";
import { userTable } from "../db/schema";
import type { EmailAddress } from "../email";
import {
  getTransaction,
  withNewTransaction,
} from "../utils/transaction-context";
import type { RecipientAccount } from "./magic-link-policy";

export interface UserAccountRepository {
  /** Whether an account already exists for this address. */
  lookupAccount(email: EmailAddress): Promise<RecipientAccount>;
}

export class DatabaseUserAccountRepository implements UserAccountRepository {
  async lookupAccount(email: EmailAddress): Promise<RecipientAccount> {
    // Better Auth stores emails lowercased; the sign-in form normalises before
    // submitting, so an exact match is the same comparison Better Auth itself makes.
    const existing = await withNewTransaction(db, async () =>
      getTransaction()
        .select({ id: userTable.id })
        .from(userTable)
        .where(eq(userTable.email, email))
        .limit(1),
    );

    return existing.length > 0 ? "account-exists" : "no-account";
  }
}
