import { isSafeWorkspacePath, type WorkspaceFile } from "./storage";

const encoder = new TextEncoder();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function write16(view: DataView, offset: number, value: number) { view.setUint16(offset, value, true); }
function write32(view: DataView, offset: number, value: number) { view.setUint32(offset, value >>> 0, true); }

function dosDateTime(date: Date): { date: number; time: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  };
}

/** Create a standards-compliant, uncompressed ZIP archive in memory. */
export function createWorkspaceZip(files: WorkspaceFile[], now = new Date()): Uint8Array {
  if (!Array.isArray(files) || files.length < 1 || files.length > 302) throw new Error("A ZIP export must contain 1–302 files.");
  const seen = new Set<string>();
  let totalBytes = 0;
  const stamp = dosDateTime(now);
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const file of files) {
    if (!file || typeof file.path !== "string" || !isSafeWorkspacePath(file.path)) throw new Error("ZIP export contains an unsafe file path.");
    const normalized = file.path.toLowerCase();
    if (seen.has(normalized)) throw new Error("ZIP export contains duplicate file paths.");
    seen.add(normalized);
    if (typeof file.content !== "string") throw new Error("ZIP export contains invalid file content.");
    const name = encoder.encode(file.path);
    const data = encoder.encode(file.content);
    if (data.byteLength > 1024 * 1024) throw new Error("A file exceeds the 1 MB ZIP export limit.");
    totalBytes += data.byteLength;
    if (totalBytes > 5.1 * 1024 * 1024) throw new Error("Project exceeds the 5 MB ZIP export limit.");
    const crc = crc32(data);

    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    write32(lv, 0, 0x04034b50);
    write16(lv, 4, 20);
    write16(lv, 6, 0x0800);
    write16(lv, 8, 0);
    write16(lv, 10, stamp.time);
    write16(lv, 12, stamp.date);
    write32(lv, 14, crc);
    write32(lv, 18, data.length);
    write32(lv, 22, data.length);
    write16(lv, 26, name.length);
    write16(lv, 28, 0);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    localParts.push(local);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    write32(cv, 0, 0x02014b50);
    write16(cv, 4, 20);
    write16(cv, 6, 20);
    write16(cv, 8, 0x0800);
    write16(cv, 10, 0);
    write16(cv, 12, stamp.time);
    write16(cv, 14, stamp.date);
    write32(cv, 16, crc);
    write32(cv, 20, data.length);
    write32(cv, 24, data.length);
    write16(cv, 28, name.length);
    write16(cv, 30, 0);
    write16(cv, 32, 0);
    write16(cv, 34, 0);
    write16(cv, 36, 0);
    write32(cv, 38, 0);
    write32(cv, 42, localOffset);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  write32(ev, 0, 0x06054b50);
  write16(ev, 4, 0);
  write16(ev, 6, 0);
  write16(ev, 8, files.length);
  write16(ev, 10, files.length);
  write32(ev, 12, centralSize);
  write32(ev, 16, localOffset);
  write16(ev, 20, 0);

  const output = new Uint8Array(localOffset + centralSize + end.length);
  let offset = 0;
  for (const part of localParts) { output.set(part, offset); offset += part.length; }
  for (const part of centralParts) { output.set(part, offset); offset += part.length; }
  output.set(end, offset);
  return output;
}

const BUILD_WORKFLOW = "name: ARCHITECT Build\non:\n  workflow_dispatch:\n    inputs:\n      run_tests:\n        description: Run tests when a test script exists\n        required: true\n        type: boolean\n        default: true\npermissions:\n  contents: read\nconcurrency:\n  group: architect-build-${{ github.ref }}\n  cancel-in-progress: true\njobs:\n  build:\n    runs-on: ubuntu-latest\n    timeout-minutes: 15\n    steps:\n      - uses: actions/checkout@v4\n        with:\n          persist-credentials: false\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 20\n      - name: Validate Node project\n        run: |\n          test -f package.json || { echo \"package.json is required\"; exit 1; }\n          node -e \"const p=require('./package.json'); if(!p.scripts?.build) process.exit(1)\"\n      - name: Install dependencies\n        run: |\n          if [ -f package-lock.json ]; then npm ci --ignore-scripts --no-audit --no-fund; else npm install --ignore-scripts --no-audit --no-fund; fi\n        timeout-minutes: 5\n      - name: Run tests\n        if: inputs.run_tests\n        run: |\n          if node -e \"process.exit(require('./package.json').scripts?.test ? 0 : 1)\"; then npm test; else echo \"No test script; skipping.\"; fi\n        timeout-minutes: 5\n      - name: Build\n        run: npm run build\n        timeout-minutes: 5\n      - name: Upload build output\n        if: success()\n        uses: actions/upload-artifact@v4\n        with:\n          name: architect-build-${{ github.run_number }}\n          path: |\n            dist/\n            build/\n            out/\n            .next/\n          if-no-files-found: warn\n          retention-days: 3\n";
const BUILD_GUIDE = "# Build this project with GitHub Actions\n\nThis export includes a manually triggered GitHub Actions workflow at\n`.github/workflows/architect-build.yml`.\n\n1. Create or open a GitHub repository you own.\n2. Upload the contents of this ZIP to the repository root and commit them.\n3. Open the repository's Actions tab.\n4. Select **ARCHITECT Build**, choose your branch, and select **Run workflow**.\n5. Review the test/build logs and download the artifact if one is produced.\n\nThis starter currently supports Node.js projects with package.json and a build script.\nTests are optional. The workflow runs only when manually started, uses read-only\nrepository permissions, does not receive secrets, and has a 15-minute job timeout.\n\nGitHub Actions quotas and availability apply. This is not an ARCHITECT-managed\ncloud runner and does not automatically report logs back to ARCHITECT. Projects\nthat need private registry credentials, signing keys, or deployment secrets need\nseparate careful configuration by the repository owner.\n";

/** Export project files plus a manually triggered, secret-free GitHub build workflow. */
export function createBuildReadyWorkspaceZip(files: WorkspaceFile[], now = new Date()): Uint8Array {
  const additions: WorkspaceFile[] = [
    { path: ".github/workflows/architect-build.yml", content: BUILD_WORKFLOW, updatedAt: now.toISOString() },
    { path: "ARCHITECT_BUILD_GUIDE.md", content: BUILD_GUIDE, updatedAt: now.toISOString() }
  ];
  return createWorkspaceZip([...files, ...additions], now);
}
