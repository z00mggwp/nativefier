import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { writeLinuxShortcutScript } from './linuxShortcut';

const onLinux = process.platform === 'linux' ? test : test.skip;

describe('create-shortcut.sh', () => {
  let folder: string;
  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nativefier-shortcut-'));
  });
  afterEach(() => fs.rmSync(folder, { recursive: true }));

  onLinux('uses the place where it is, and can remove it again', () => {
    const app = path.join(folder, 'my $app 100%');
    fs.mkdirSync(path.join(app, 'resources', 'app'), { recursive: true });
    fs.writeFileSync(path.join(app, 'resources', 'app', 'icon.png'), '');
    const script = writeLinuxShortcutScript(
      app,
      'Bob\'s "mail"; $(touch hacked)',
      "Bob's",
      'bobs-nativefier-123456',
    );
    const run = (...args: string[]): string => {
      const { status, stderr } = spawnSync('sh', [script, ...args], {
        cwd: folder,
        env: { PATH: process.env.PATH, XDG_DATA_HOME: folder },
      });
      return `${status ?? 'killed'}${stderr.toString()}`;
    };

    expect(run()).toBe('0');
    const file = path.join(folder, 'applications', "Bob's.desktop");
    expect(fs.readFileSync(file, 'utf8').split('\n')).toEqual([
      '[Desktop Entry]',
      'Type=Application',
      'Name=Bob\'s "mail"; $(touch hacked)',
      `Exec="${folder}/my \\\\$app 100%%/Bob's" %U`,
      `Icon=${folder}/my $app 100%/resources/app/icon.png`,
      'StartupWMClass=bobs-nativefier-123456',
      'Categories=Network;',
      'Terminal=false',
      '',
    ]);
    expect(fs.existsSync(path.join(folder, 'hacked'))).toBe(false);

    expect(run('--remove')).toBe('0');
    expect(fs.existsSync(file)).toBe(false);
  });
});
