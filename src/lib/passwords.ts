import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const SCRYPT_KEY_LENGTH = 64;

function isScryptHash(hash: string) {
  return hash.startsWith("scrypt$");
}

function isLegacyBcryptHash(hash: string) {
  return hash.startsWith("$2a$") || hash.startsWith("$2b$") || hash.startsWith("$2y$");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(password, salt, SCRYPT_KEY_LENGTH)) as Buffer;
  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
}

async function verifyScryptPassword(password: string, hash: string) {
  const [, salt, expectedHex] = hash.split("$");

  if (!salt || !expectedHex) {
    return false;
  }

  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;

  if (actual.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(actual, expected);
}

async function verifyLegacyBcryptPassword(password: string, hash: string) {
  const bcrypt = await import("bcryptjs");
  return bcrypt.compare(password, hash);
}

export async function verifyPassword(password: string, hash: string) {
  if (isScryptHash(hash)) {
    return verifyScryptPassword(password, hash);
  }

  if (isLegacyBcryptHash(hash)) {
    return verifyLegacyBcryptPassword(password, hash);
  }

  return false;
}
