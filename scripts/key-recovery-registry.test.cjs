const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const sourcePath = path.join(__dirname, "..", "src", "lib", "keyRecoveryRegistry.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});

let secureRead = async () => null;
let secureReadCount = 0;
let supabaseCalls = 0;
const supabaseMock = { supabase: null };
let asyncReads = new Map();
class File {}
class Directory {
  constructor(uri) {
    this.uri = uri;
    this.name = uri.split("/").pop();
    this.exists = true;
  }
  list() {
    if (this.uri === "documents") return [new Directory("documents/oneos-private-snaps")];
    if (this.uri === "documents/oneos-private-snaps") {
      return [new Directory("documents/oneos-private-snaps/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")];
    }
    return [];
  }
}
const mocks = {
  "@react-native-async-storage/async-storage": {
    __esModule: true,
    default: { getItem: key => asyncReads.has(key) ? asyncReads.get(key)() : Promise.resolve(null) },
  },
  "expo-secure-store": { getItemAsync: key => secureRead(key) },
  "expo-file-system": { Directory, File, Paths: { document: "documents" } },
  "@noble/curves/ed25519.js": { x25519: { getPublicKey: () => new Uint8Array(32) } },
  "@/lib/supabase": supabaseMock,
};
const moduleObject = { exports: {} };
vm.runInNewContext(compiled.outputText, {
  module: moduleObject,
  exports: moduleObject.exports,
  require: name => {
    if (!(name in mocks)) throw new Error("Unexpected test dependency: " + name);
    return mocks[name];
  },
});
const { inspectLocalEncryptedData, inspectLegacyDeviceKey } = moduleObject.exports;
const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("inventory preserves successful observations when SecureStore is inaccessible", async () => {
  secureRead = async () => { throw new Error("SecureStore unavailable"); };
  asyncReads = new Map([
    ["one-os-v2:" + userId, async () => null],
    ["one-os-v1", async () => null],
    ["one-os-snap-index-v1:" + userId, async () => "enc1:record"],
  ]);

  const result = await inspectLocalEncryptedData(userId);
  assert.equal(result.status, "unknown");
  assert.equal(result.dataKey, "unknown");
  assert.equal(result.appStoreRecord, "absent");
  assert.equal(result.legacyUnscopedAppStoreRecord, "absent");
  assert.equal(result.snapIndex, "encrypted");
  assert.equal(result.snapVault, "empty-visible");
});

test("inventory preserves a valid key observation when one AsyncStorage read fails", async () => {
  secureRead = async () => "ab".repeat(32);
  asyncReads = new Map([
    ["one-os-v2:" + userId, async () => { throw new Error("AsyncStorage unavailable"); }],
    ["one-os-v1", async () => null],
    ["one-os-snap-index-v1:" + userId, async () => null],
  ]);

  const result = await inspectLocalEncryptedData(userId);
  assert.equal(result.status, "unknown");
  assert.equal(result.dataKey, "present-valid");
  assert.equal(result.appStoreRecord, "unknown");
  assert.equal(result.legacyUnscopedAppStoreRecord, "absent");
  assert.equal(result.snapIndex, "absent");
});

test("an inaccessible document root remains unknown, never an empty vault", async () => {
  secureRead = async () => null;
  asyncReads = new Map([
    ["one-os-v2:" + userId, async () => null],
    ["one-os-v1", async () => null],
    ["one-os-snap-index-v1:" + userId, async () => null],
  ]);
  const originalExists = Directory.prototype;
  const list = Directory.prototype.list;
  Directory.prototype.list = function () {
    if (this.uri === "documents") throw new Error("Document root inaccessible");
    return list.call(this);
  };

  try {
    const result = await inspectLocalEncryptedData(userId);
    assert.equal(result.status, "unknown");
    assert.equal(result.snapVault, "unknown");
    assert.equal(result.snapVaultFileCount, null);
  } finally {
    Directory.prototype.list = list;
  }
});


function setLegacyAliases(deviceId = "a".repeat(32), secretHex = "ab".repeat(32)) {
  const values = new Map([
    ["one-os-snap-device:" + userId, deviceId],
    ["one-os-snap-x25519:" + userId, secretHex],
  ]);
  secureReadCount = 0;
  secureRead = async key => {
    secureReadCount += 1;
    return values.has(key) ? values.get(key) : null;
  };
}

function setServerResult(result) {
  supabaseCalls = 0;
  supabaseMock.supabase = {
    from(table) {
      assert.equal(table, "device_crypto_keys");
      supabaseCalls += 1;
      const query = {
        select(columns) {
          assert.equal(columns, "public_key,revoked_at");
          return query;
        },
        eq() { return query; },
        async maybeSingle() { return result; },
      };
      return query;
    },
  };
}

test("legacy device-key inspection reports both aliases absent without contacting Supabase", async () => {
  secureReadCount = 0;
  secureRead = async () => { secureReadCount += 1; return null; };
  supabaseCalls = 0;
  supabaseMock.supabase = {
    from() { supabaseCalls += 1; throw new Error("must not query Supabase"); },
  };

  const result = await inspectLegacyDeviceKey(userId);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    status: "absent",
    deviceIdPresent: false,
    secretPresent: false,
  });
  assert.equal(secureReadCount, 2);
  assert.equal(supabaseCalls, 0);
});

test("legacy device-key inspection reports one-sided aliases as partial and preserves them", async () => {
  const values = new Map([["one-os-snap-device:" + userId, "a".repeat(32)]]);
  secureReadCount = 0;
  secureRead = async key => {
    secureReadCount += 1;
    return values.has(key) ? values.get(key) : null;
  };
  supabaseCalls = 0;
  supabaseMock.supabase = null;

  const result = await inspectLegacyDeviceKey(userId);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    status: "partial",
    deviceIdPresent: true,
    secretPresent: false,
  });
  assert.equal(values.get("one-os-snap-device:" + userId), "a".repeat(32));
  assert.equal(supabaseCalls, 0);
});

test("legacy device-key inspection rejects malformed aliases before server access", async () => {
  setLegacyAliases("not-a-device-id", "ab".repeat(32));
  supabaseCalls = 0;
  supabaseMock.supabase = {
    from() { supabaseCalls += 1; throw new Error("must not query Supabase"); },
  };

  const result = await inspectLegacyDeviceKey(userId);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    status: "malformed",
    deviceIdPresent: true,
    secretPresent: true,
  });
  assert.equal(supabaseCalls, 0);
});

test("legacy device-key inspection defers when Supabase is not configured", async () => {
  setLegacyAliases();
  supabaseMock.supabase = null;

  const result = await inspectLegacyDeviceKey(userId);
  assert.equal(result.status, "server-unavailable");
  assert.equal(result.deviceIdPresent, true);
  assert.equal(result.secretPresent, true);
});

test("legacy device-key inspection reports server errors without exposing key material", async () => {
  setLegacyAliases();
  setServerResult({ data: null, error: { message: "network unavailable" } });

  const result = await inspectLegacyDeviceKey(userId);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    status: "server-error",
    deviceIdPresent: true,
    secretPresent: true,
  });
  assert.equal(Object.hasOwn(result, "deviceId"), false);
  assert.equal(Object.hasOwn(result, "privateKey"), false);
  assert.equal(Object.hasOwn(result, "publicKey"), false);
});

test("legacy device-key inspection detects a server public-key mismatch", async () => {
  setLegacyAliases();
  setServerResult({ data: { public_key: "ff".repeat(32), revoked_at: null }, error: null });

  const result = await inspectLegacyDeviceKey(userId);
  assert.equal(result.status, "server-mismatch");
  assert.equal(Object.hasOwn(result, "deviceId"), false);
});

test("legacy device-key inspection accepts a matching active key and keeps revocation explicit", async () => {
  setLegacyAliases();

  setServerResult({ data: { public_key: "00".repeat(32), revoked_at: null }, error: null });
  const active = await inspectLegacyDeviceKey(userId);
  assert.deepEqual(JSON.parse(JSON.stringify(active)), {
    status: "valid",
    deviceIdPresent: true,
    secretPresent: true,
    revoked: false,
  });

  setServerResult({ data: { public_key: "00".repeat(32), revoked_at: "2026-12-01T00:00:00.000Z" }, error: null });
  const revoked = await inspectLegacyDeviceKey(userId);
  assert.equal(revoked.status, "valid");
  assert.equal(revoked.revoked, true);
  assert.equal(Object.hasOwn(revoked, "deviceId"), false);
  assert.equal(Object.hasOwn(revoked, "privateKey"), false);
});
