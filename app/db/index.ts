import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb() {
  if (!env.DB) {
    throw new Error(
      "로컬 D1 데이터베이스 바인딩(DB)을 찾을 수 없습니다. '추억 길드 포털 시작.cmd'로 실행해 주세요."
    );
  }
  return drizzle(env.DB, { schema });
}

export function getRawD1(): D1Database {
  if (!env.DB) {
    throw new Error("로컬 D1 바인딩(DB)이 없습니다.");
  }
  return env.DB;
}
