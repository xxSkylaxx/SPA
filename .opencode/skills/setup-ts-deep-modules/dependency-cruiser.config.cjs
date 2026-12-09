// @ts-check
// dependency-cruiser 的深層模組（deep module）約束。
//
// packages 根目錄下的每個套件都是深層模組：以小介面承載大量行為。
// 套件的公開介面就是它的進入點：套件根目錄下的檔案。
// 實作放在子目錄中且為私有（慣例上 `lib/` 放實作、`tests/` 放測試，
// 但任何子目錄都算私有）。一個套件可以暴露多個小型進入點
// （index.ts、client.ts、server.ts…）；優先採用這種方式，而不是單一巨大的
// 桶指數。
//
// 這裡唯一需要修改的通常只有 PACKAGES_ROOT。

/** 套件所在位置。每個套件對應一個直屬子目錄（扁平，不巢狀）。 */
const PACKAGES_ROOT = "src/packages";

// --- 衍生的樣式（無需修改） -------------------------------------
const R = PACKAGES_ROOT;
/**
 * 套件的私有內部：任何嵌套在套件子目錄裡的檔案。
 * 套件根目錄的檔案是進入點，不會被此處匹配：
 * 它們仍可從外部匯入。
 */
const PACKAGE_INTERNALS = `^${R}/[^/]+/[^/]+/`;

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "entrypoint-boundary-from-app",
      comment:
        "App/root code may import a package's entry points (its root files), but nothing inside its subfolders.",
      severity: "error",
      from: { pathNot: `^${R}/` }, // 匯入端不在任何套件內
      to: { path: PACKAGE_INTERNALS },
    },
    {
      name: "entrypoint-boundary-across-packages",
      comment:
        "A package's own files import each other freely, but may reach OTHER packages only through their entry points, never their internals.",
      severity: "error",
      // 匯入端位於套件（$1）內，但不是測試檔
      from: { path: `^${R}/([^/]+)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/`, // 同一個套件 → 套件內部可自由匯入
      },
    },
    {
      name: "tests-through-entrypoints",
      comment:
        "A package's tests exercise it through its entry points like everyone else: they may import any package's entry points and their own tests/ fixtures, but never any package's internals, not even their own.",
      severity: "error",
      from: { path: `^${R}/([^/]+)/tests/` }, // 測試檔，位於套件 $1
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/tests/`, // 自己的 tests/ fixture → 允許
      },
    },
    {
      name: "tests-folder-is-private",
      comment:
        "A package's tests/ folder is reachable only from tests: nothing else may import fixtures.",
      severity: "error",
      from: { pathNot: `^${R}/[^/]+/tests/` }, // 匯入端本身不是測試
      to: { path: `^${R}/[^/]+/tests/` },
    },
    {
      name: "no-circular",
      comment: "No dependency cycles. Scope to `^${R}/` if you want to allow cycles outside packages.",
      severity: "error",
      from: {},
      to: { circular: true },
    },

    // --- 分層（選用，預設關閉） ----------------------------------
    // 介面隱藏控制「如何」匯入（只能透過進入點）。
    // 分層控制「哪些」套件可以依賴哪些套件。在這裡加入你自己的規則，
    // 例如：
    //
    // {
    //   名稱：“用戶界面可能不依賴於計費”，
    //   嚴重性：“錯誤”，
    //   來自：{路徑：`^${R}/ui/`}，
    //   到：{路徑：`^${R}/billing/`}，
    // },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    },
  },
};
