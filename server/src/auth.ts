import { LOCKOUT_ATTEMPTS, LOCKOUT_MINUTES, type AuthStatus } from "@fieldnotes/shared";
import { parse, serialize } from "cookie";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import { z } from "zod";
import { COOKIE_NAME } from "./config.js";
import { getDb, getIdleMinutes, getSqlite } from "./db.js";
import { HttpError, asyncRoute, nowIso, parseBody } from "./http.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { authCredentials, sessions } from "./schema.js";

const credentialsSchema = z.object({
  username: z.string().trim().max(80).optional().default(""),
  passphrase: z.string().min(4, "Use at least 4 characters.").max(200),
});

const passwordSchema = z.object({
  currentPassphrase: z.string().min(1, "Enter the current passphrase."),
  nextPassphrase: z.string().min(4, "Use at least 4 characters.").max(200),
});

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function writeCookie(res: Response, token: string, idleMinutes: number): void {
  res.setHeader(
    "Set-Cookie",
    serialize(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: idleMinutes * 60,
    }),
  );
}

function clearCookie(res: Response): void {
  res.setHeader(
    "Set-Cookie",
    serialize(COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    }),
  );
}

function readToken(req: Request): string | null {
  return parse(req.headers.cookie ?? "")[COOKIE_NAME] ?? null;
}

function credentialRow() {
  return getDb().select().from(authCredentials).get();
}

function createSession(res: Response): void {
  const token = randomBytes(32).toString("hex");
  const idle = getIdleMinutes();
  getDb()
    .insert(sessions)
    .values({
      id: randomUUID(),
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + idle * 60_000).toISOString(),
      createdAt: nowIso(),
    })
    .run();
  writeCookie(res, token, idle);
}

function formatLockout(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = readToken(req);
    if (!token) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const session = getDb().select().from(sessions).where(eq(sessions.tokenHash, tokenHash(token))).get();
    if (!session || session.expiresAt < new Date().toISOString()) {
      if (session) getDb().delete(sessions).where(eq(sessions.id, session.id)).run();
      clearCookie(res);
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const idle = getIdleMinutes();
    getDb()
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + idle * 60_000).toISOString() })
      .where(eq(sessions.id, session.id))
      .run();
    writeCookie(res, token, idle);
    req.sessionId = session.id;
    req.username = credentialRow()?.username ?? "admin";
    next();
  } catch (error) {
    next(error);
  }
}

export function clearSessionCookie(res: Response): void {
  clearCookie(res);
}

export const authRouter = Router();

authRouter.get(
  "/status",
  asyncRoute(async (req, res) => {
    const credential = credentialRow();
    const token = readToken(req);
    let authenticated = false;
    if (token && credential) {
      const session = getDb().select().from(sessions).where(eq(sessions.tokenHash, tokenHash(token))).get();
      authenticated = Boolean(session && session.expiresAt >= new Date().toISOString());
    }
    const body: AuthStatus = {
      needsSetup: !credential,
      authenticated,
      ...(authenticated && credential ? { username: credential.username, idleMinutes: getIdleMinutes() } : {}),
    };
    res.json(body);
  }),
);

authRouter.post(
  "/setup",
  asyncRoute(async (req, res) => {
    if (credentialRow()) throw new HttpError(409, "This workspace already has an admin passphrase.");
    const body = parseBody(credentialsSchema, req.body);
    const username = (body.username ?? "").trim() || "admin";
    getDb()
      .insert(authCredentials)
      .values({
        id: randomUUID(),
        username,
        passwordHash: await hashPassword(body.passphrase),
        failedAttempts: 0,
        updatedAt: nowIso(),
      })
      .run();
    createSession(res);
    res.status(201).json({ username });
  }),
);

authRouter.post(
  "/login",
  asyncRoute(async (req, res) => {
    const body = parseBody(credentialsSchema, req.body);
    const credential = credentialRow();
    if (!credential) throw new HttpError(409, "Set up the workspace before signing in.");
    if (credential.lockedUntil && credential.lockedUntil > new Date().toISOString()) {
      throw new HttpError(429, `Too many attempts. Try again after ${formatLockout(credential.lockedUntil)}.`);
    }
    const suppliedName = (body.username ?? "").trim();
    const usernameOk = !suppliedName || suppliedName.toLowerCase() === credential.username.toLowerCase();
    const passwordOk = usernameOk && (await verifyPassword(body.passphrase, credential.passwordHash));
    if (!passwordOk) {
      const attempts = credential.failedAttempts + 1;
      if (attempts >= LOCKOUT_ATTEMPTS) {
        const lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString();
        getDb()
          .update(authCredentials)
          .set({ failedAttempts: 0, lockedUntil, updatedAt: nowIso() })
          .where(eq(authCredentials.id, credential.id))
          .run();
        throw new HttpError(429, `Too many attempts. Try again after ${formatLockout(lockedUntil)}.`);
      }
      getDb()
        .update(authCredentials)
        .set({ failedAttempts: attempts, updatedAt: nowIso() })
        .where(eq(authCredentials.id, credential.id))
        .run();
      throw new HttpError(401, "Those credentials don't match.");
    }
    getDb()
      .update(authCredentials)
      .set({ failedAttempts: 0, lockedUntil: null, updatedAt: nowIso() })
      .where(eq(authCredentials.id, credential.id))
      .run();
    createSession(res);
    res.json({ username: credential.username });
  }),
);

authRouter.post("/logout", requireAuth, (req, res) => {
  if (req.sessionId) getDb().delete(sessions).where(eq(sessions.id, req.sessionId)).run();
  clearCookie(res);
  res.status(204).end();
});

authRouter.post(
  "/password",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = parseBody(passwordSchema, req.body);
    const credential = credentialRow();
    if (!credential) throw new HttpError(409, "Set up the workspace before changing the passphrase.");
    if (!(await verifyPassword(body.currentPassphrase, credential.passwordHash))) {
      throw new HttpError(401, "The current passphrase doesn't match.");
    }
    getDb()
      .update(authCredentials)
      .set({ passwordHash: await hashPassword(body.nextPassphrase), updatedAt: nowIso() })
      .where(eq(authCredentials.id, credential.id))
      .run();
    res.json({ ok: true });
  }),
);

authRouter.post("/lock", requireAuth, (_req, res) => {
  getSqlite().prepare("DELETE FROM sessions").run();
  clearCookie(res);
  res.status(204).end();
});
