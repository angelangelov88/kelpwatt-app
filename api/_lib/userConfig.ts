import { z } from "zod";
import { createGrowattClient } from "../../src/lib/growattApi";
import type { Provider } from "../../src/types/Server";
import { decryptSecret, encryptSecret } from "./crypto";
import { withUser } from "./db";

const GROWATT_BASE = "https://server.growatt.com";
// Growatt ends a session about 15 minutes after its login, whether it's used
// or not, so a saved one is only reused for this long.
const SESSION_REUSE_MINUTES = 12;

// What each provider's encrypted secret holds, as JSON. Checked on the way out,
// so a bad row fails loudly instead of sending junk to Growatt or Octopus.
const secretSchemas = {
  growatt: z.object({
    user: z.string().min(1),
    // Growatt's login only needs MD5(password), so the password itself is never stored.
    passwordMd5: z.string().regex(/^[0-9a-f]{32}$/),
  }),
  octopus: z.object({ apiKey: z.string().min(1) }),
};

type Secrets = { [P in Provider]: z.infer<(typeof secretSchemas)[P]> };

type CredentialsRow = {
  ciphertext: Uint8Array;
  iv: Uint8Array;
  auth_tag: Uint8Array;
  key_version: number;
  identifier: string;
};

// Encrypts a provider's secret for saving. Bound to the user and provider.
const sealSecret = <P extends Provider>(
  userId: string,
  provider: P,
  secret: Secrets[P],
) => encryptSecret(JSON.stringify(secret), userId, provider);

// Loads and decrypts one provider's credentials, or null if none are saved.
// identifier is the Growatt serial or the Octopus account number.
const loadCredentials = async <P extends Provider>(
  userId: string,
  provider: P,
): Promise<{ identifier: string; secret: Secrets[P] } | null> => {
  const rows = await withUser(
    userId,
    (tx) => tx<CredentialsRow[]>`
      select ciphertext, iv, auth_tag, key_version, identifier
      from private.user_credentials where provider = ${provider}`,
  );
  const row = rows.at(0);
  if (!row) return null;
  const plaintext = decryptSecret(
    {
      ciphertext: row.ciphertext,
      iv: row.iv,
      authTag: row.auth_tag,
      keyVersion: row.key_version,
    },
    userId,
    provider,
  );
  const secret = secretSchemas[provider].parse(JSON.parse(plaintext));
  return { identifier: row.identifier, secret: secret as Secrets[P] };
};

// The user's Growatt session if one was saved in the last
// SESSION_REUSE_MINUTES, else "". One that can't be read is skipped, as the
// client can always log in instead.
const loadSession = async (userId: string) => {
  try {
    const rows = await withUser(
      userId,
      (tx) => tx<Omit<CredentialsRow, "identifier">[]>`
        select ciphertext, iv, auth_tag, key_version
        from private.growatt_sessions
        where saved_at > now() - make_interval(mins => ${SESSION_REUSE_MINUTES})`,
    );
    const row = rows.at(0);
    if (!row) return "";
    return decryptSecret(
      {
        ciphertext: row.ciphertext,
        iv: row.iv,
        authTag: row.auth_tag,
        keyVersion: row.key_version,
      },
      userId,
      "growatt_session",
    );
  } catch {
    console.warn(`growatt session: couldn't read for ${userId.slice(0, 8)}`);
    return "";
  }
};

// Saves the session from a login, encrypted, for the user's next requests.
// Never throws: a request whose session isn't saved still works.
// hadSaved: a saved session was tried first, so Growatt had ended it.
const saveSession = async (
  userId: string,
  session: string,
  hadSaved: boolean,
) => {
  console.info(
    `growatt login for ${userId.slice(0, 8)} (${hadSaved ? "saved session ended" : "none saved"})`,
  );
  try {
    const sealed = encryptSecret(session, userId, "growatt_session");
    await withUser(
      userId,
      (tx) => tx`
        insert into private.growatt_sessions
          (user_id, ciphertext, iv, auth_tag, key_version, saved_at)
        values (${userId}, ${sealed.ciphertext}, ${sealed.iv},
          ${sealed.authTag}, ${sealed.keyVersion}, now())
        on conflict (user_id) do update set ciphertext = excluded.ciphertext,
          iv = excluded.iv, auth_tag = excluded.auth_tag,
          key_version = excluded.key_version, saved_at = excluded.saved_at`,
    );
  } catch {
    console.warn(`growatt session: couldn't save for ${userId.slice(0, 8)}`);
  }
};

// A Growatt client for one user. Its session lives only in this client, so it
// is never shared with another user's requests. deadline: when it stops
// calling Growatt (epoch ms). userId: start from the user's saved session and
// save the new one after each login; left out, it always logs in.
const growattClientFor = (
  secret: Secrets["growatt"],
  deadline?: number,
  saved?: { userId: string; session: string },
) =>
  createGrowattClient({
    user: secret.user,
    passwordMd5: secret.passwordMd5,
    buildUrl: (path) => `${GROWATT_BASE}${path}`,
    deadline,
    ...(saved && {
      session: saved.session,
      onSession: (session) =>
        saveSession(saved.userId, session, saved.session !== ""),
    }),
  });

// The user's Growatt client and inverter serial, or null if not set up.
const loadGrowatt = async (userId: string, deadline?: number) => {
  const [creds, session] = await Promise.all([
    loadCredentials(userId, "growatt"),
    loadSession(userId),
  ]);
  if (!creds) return null;
  return {
    serial: creds.identifier,
    client: growattClientFor(creds.secret, deadline, { userId, session }),
  };
};

// The user's Octopus API key and account number, or null if not set up.
const loadOctopus = async (userId: string) => {
  const creds = await loadCredentials(userId, "octopus");
  if (!creds) return null;
  return { account: creds.identifier, apiKey: creds.secret.apiKey };
};

export { sealSecret, growattClientFor, loadGrowatt, loadOctopus };
export type { Secrets };
