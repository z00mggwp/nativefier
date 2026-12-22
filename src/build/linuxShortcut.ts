import * as fs from 'fs';
import * as path from 'path';

const SCRIPT_NAME = 'create-shortcut.sh';

const quote = (text: string): string => `'${text.replace(/'/g, `'\\''`)}'`;

/**
 * The app can be moved after it was built, so the shortcut cannot be made now.
 * Instead, a script goes next to the app, and it uses the place where it is.
 */
export function linuxShortcutScript(
  title: string,
  executable: string,
  windowClass: string,
): string {
  const oneLine = title.replace(/[\r\n]+/g, ' ').replace(/\\/g, '\\\\');
  return `#!/bin/sh
# Adds this app to the application menu. "${SCRIPT_NAME} --remove" takes it out again.
# Run it again after you have moved the app.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
name=${quote(executable)}
menu="\${XDG_DATA_HOME:-$HOME/.local/share}/applications"
file="$menu/$name.desktop"

if [ "\${1:-}" = "--remove" ]; then
  rm -f -- "$file"
  echo "Removed $file"
  exit 0
fi

# In Exec, these characters need a backslash, and the backslash itself is doubled in the file
program=$(printf '%s' "$here/$name" | sed -e 's/\\\\/\\\\\\\\\\\\\\\\/g' -e 's/["\`$]/\\\\\\\\&/g' -e 's/%/%%/g')
mkdir -p -- "$menu"
{
  echo "[Desktop Entry]"
  echo "Type=Application"
  printf 'Name=%s\\n' ${quote(oneLine)}
  printf 'Exec="%s" %%U\\n' "$program"
  if [ -f "$here/resources/app/icon.png" ]; then
    printf 'Icon=%s\\n' "$here/resources/app/icon.png"
  fi
  printf 'StartupWMClass=%s\\n' ${quote(windowClass)}
  echo "Categories=Network;"
  echo "Terminal=false"
} > "$file"
echo "Created $file"
`;
}

export function writeLinuxShortcutScript(
  appPath: string,
  title: string,
  executable: string,
  windowClass: string,
): string {
  const file = path.join(appPath, SCRIPT_NAME);
  fs.writeFileSync(file, linuxShortcutScript(title, executable, windowClass), {
    mode: 0o755,
  });
  return file;
}
