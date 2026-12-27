import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const rootDir = process.cwd();
const pkgPath = path.join(rootDir, 'package.json');
const cjsBundlePath = path.join(rootDir, 'dist', 'index.cjs');
const esmBundlePath = path.join(rootDir, 'dist', 'index.mjs');

describe('Package CJS and ESM entrypoints', () => {
  beforeAll(() => {
    if (!fs.existsSync(cjsBundlePath) || !fs.existsSync(esmBundlePath)) {
      const rollupBin = path.join(rootDir, 'node_modules', 'rollup', 'dist', 'bin', 'rollup');
      execFileSync(process.execPath, [rollupBin, '-c'], {
        cwd: rootDir,
        stdio: 'pipe',
      });
    }
  }, 120000);

  test('package.json entrypoints match built CJS and ESM artifacts under type: module', () => {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    expect(pkg.type).toBe('module');
    expect(pkg.main).toBe('dist/index.cjs');
    expect(pkg.module).toBe('dist/index.mjs');
    expect(pkg.exports['.']).toEqual({
      types: './dist/index.d.ts',
      import: './dist/index.mjs',
      require: './dist/index.cjs',
    });
    expect(fs.existsSync(cjsBundlePath)).toBe(true);
    expect(fs.existsSync(esmBundlePath)).toBe(true);
  });

  test('CommonJS require() loads ethio-intl and returns working exports', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ethio-intl-cjs-'));
    const scriptPath = path.join(tmpDir, 'check.cjs');

    try {
      fs.writeFileSync(
        scriptPath,
        [
          "const path = require('path');",
          "const { createRequire } = require('module');",
          "const pkgDir = process.env.ETHIO_INTL_ROOT;",
          "const pkgRequire = createRequire(path.join(pkgDir, 'package.json'));",
          "const byName = pkgRequire('ethio-intl');",
          "const byPath = require(pkgDir);",
          'console.log(JSON.stringify({',
          "  byNameDate: byName.toEthDate(new Date(2025, 8, 11), 'en'),",
          '  byNameNumber: byName.toEthNumber(2025),',
          '  byNameMap: byName.amharicMap.h.a,',
          '  byNameProvider: typeof byName.EthioProvider,',
          "  byPathDate: byPath.toEthDate(new Date(2025, 8, 11), 'en'),",
          '  byPathNumber: byPath.toEthNumber(2025),',
          '}));',
        ].join('\n'),
        'utf8'
      );

      const output = execFileSync(process.execPath, [scriptPath], {
        env: { ...process.env, ETHIO_INTL_ROOT: rootDir },
        encoding: 'utf8',
      });

      expect(JSON.parse(output.trim())).toEqual({
        byNameDate: 'Meskerem 1, 2018',
        byNameNumber: '፳፻፳፭',
        byNameMap: 'ሃ',
        byNameProvider: 'function',
        byPathDate: 'Meskerem 1, 2018',
        byPathNumber: '፳፻፳፭',
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('ESM import() loads ethio-intl and returns working exports', () => {
    const script = [
      "import { toEthDate, toEthNumber, amharicMap, EthioProvider } from 'ethio-intl';",
      'console.log(JSON.stringify({',
      "  date: toEthDate(new Date(2025, 8, 11), 'en'),",
      '  number: toEthNumber(2025),',
      '  map: amharicMap.h.a,',
      '  provider: typeof EthioProvider,',
      '}));',
    ].join('\n');

    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: rootDir,
      encoding: 'utf8',
    });

    expect(JSON.parse(output.trim())).toEqual({
      date: 'Meskerem 1, 2018',
      number: '፳፻፳፭',
      map: 'ሃ',
      provider: 'function',
    });
  });
});
