import { destroySession } from "./fixtures/session";

export default async function globalTeardown() {
  await destroySession();
}
