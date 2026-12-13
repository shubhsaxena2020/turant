/** Both stores commit the callback as one operation and serialize matching lock keys. */
export interface AccountStore {
  transaction<T>(keys: string[], work: (tx: AccountTransaction) => Promise<T>): Promise<T>;
}
type Result<T> = T | Promise<T>;
interface User {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  token_version: number;
  created_at: Date;
  recent_signins?: { at: string; device: string }[];
}
interface ProfileRow {
  phone: string;
  state: string;
  city: string;
  bank: string;
  speech_lang: string;
  voice_on: boolean;
  updated_at: Date;
}
interface RefreshRow {
  id: string;
  user_id: string;
  family_id: string;
  token_hash: string;
  expires_at: Date;
  used_at?: Date | null;
  revoked_at?: Date | null;
}
export interface AccountTransaction {
  byEmail(email: string): Result<User | undefined>;
  user(id: string): Result<User | undefined>;
  create(user: User, profile: ProfileRow): Result<void>;
  profile(id: string): Result<ProfileRow>;
  saveSignins(id: string, entries: NonNullable<User['recent_signins']>): Result<void>;
  save(id: string, name: string, profile: ProfileRow): Result<void>;
  remove(id: string): Result<void>;
  insertToken(token: RefreshRow): Result<void>;
  token(hash: string): Result<RefreshRow | undefined>;
  use(hash: string, now: Date): Result<void>;
  revoke(family: string, now: Date): Result<void>;
  invalidate(id: string, now: Date): Result<void>;
  count(bucket: string, since: Date): Result<number>;
  hit(bucket: string, now: Date): Result<void>;
}
