import { isScreenLockMissing, RELOCK_GRACE_MS, shouldRelock } from "@/lib/appLock";

describe("shouldRelock", () => {
  const now = 1_000_000;

  it("tidak pernah ke background -> tidak dikunci", () => {
    expect(shouldRelock(null, now)).toBe(false);
  });

  it("ditinggal sebentar (30 detik) -> tidak dikunci", () => {
    expect(shouldRelock(now - 30_000, now)).toBe(false);
  });

  it("ditinggal tepat 60 detik -> dikunci", () => {
    expect(shouldRelock(now - RELOCK_GRACE_MS, now)).toBe(true);
  });

  it("ditinggal 2 menit -> dikunci", () => {
    expect(shouldRelock(now - 120_000, now)).toBe(true);
  });

  it("batas waktu bisa diatur", () => {
    expect(shouldRelock(now - 5_000, now, 3_000)).toBe(true);
  });
});

describe("isScreenLockMissing", () => {
  it("HP tanpa kunci layar -> true (aplikasi dibuka supaya tidak terkunci selamanya)", () => {
    expect(isScreenLockMissing("not_enrolled")).toBe(true);
    expect(isScreenLockMissing("passcode_not_set")).toBe(true);
    expect(isScreenLockMissing("not_available")).toBe(true);
  });

  it("batal / gagal / lockout -> false (tetap terkunci)", () => {
    expect(isScreenLockMissing("user_cancel")).toBe(false);
    expect(isScreenLockMissing("authentication_failed")).toBe(false);
    expect(isScreenLockMissing("lockout")).toBe(false);
  });
});
