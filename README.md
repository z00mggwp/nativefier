> **Note:** This fork is no longer actively maintained. The code and releases stay available.

# Nativefier

[![CI](https://github.com/z00mggwp/nativefier/actions/workflows/ci.yml/badge.svg)](https://github.com/z00mggwp/nativefier/actions/workflows/ci.yml)

> The [original project](https://github.com/nativefier/nativefier) has been unmaintained since 2023, and its apps come with a browser from that time. This fork continues it:
>
> - **Electron 45** (Chrome 156) instead of Electron 25
> - **Find in page** with Ctrl+F, and zoom with Ctrl and the mouse wheel
> - Windows that a site opens empty and fills later work now, which many sign-in and print windows need
> - The window opens **where you closed it**
> - A PNG is enough as an icon for Windows, **without ImageMagick and without Wine**
> - On Linux, `create-shortcut.sh` next to the app adds it to the application menu
>
> All old options still work. Old apps can be brought up to date with `nativefier --upgrade <path to the app>`.

![Example of Nativefier app in the macOS dock](.github/dock-screenshot.png)

You want to make a native-looking wrapper for WhatsApp Web (or any web page).

```bash
nativefier 'web.whatsapp.com'
```

![Walkthrough animation](.github/nativefier-walkthrough.gif)

You're done.

## Introduction

Nativefier is a command-line tool to easily create a “desktop app” for any web site
with minimal fuss. Apps are wrapped by [Electron](https://www.electronjs.org/)
(which uses Chromium under the hood) in an OS executable (`.app`, `.exe`, etc)
usable on Windows, macOS and Linux.

I built this because I grew tired of having to Alt-Tab to my browser and then search
through numerous open tabs when using Messenger or
Whatsapp Web ([HN thread](https://news.ycombinator.com/item?id=10930718)). Nativefier features:

- Automatically retrieval of app icon / name
- Injection of custom JS & CSS
- Many more, see the [API docs](API.md) or `nativefier --help`

## Installation

This fork is not on npm (the package there is the old version). Install it from the release:

```bash
npm install -g https://github.com/z00mggwp/nativefier/releases/latest/download/nativefier.tgz
```

Requirements:

- macOS 12+ / Windows / Linux
- [Node.js](https://nodejs.org/) ≥ 20.15

Optional dependencies:

- [ImageMagick](http://www.imagemagick.org/) or [GraphicsMagick](http://www.graphicsmagick.org/) to convert icons for macOS and Linux.
  Be sure `convert` + `identify` or `gm` are in your `$PATH`.


<details>
  <summary>Or install with Snap & AUR (click to expand)</summary>

  These repos are *not* managed by Nativefier maintainers; use at your own risk.
  If using them, for your security, please inspect the build script.

  - [Snap](https://snapcraft.io/nativefier)
  - [AUR](https://aur.archlinux.org/packages/nodejs-nativefier)
</details>

## Usage

To create an app for medium.com, simply `nativefier 'medium.com'`

Nativefier will try to determine the app name, and well as other options that you
can override. For example, to override the name, `nativefier --name 'My Medium App' 'medium.com'`

**Read the [API docs](API.md) or run `nativefier --help`**
to learn about command-line flags and configure your app.

## Troubleshooting

**See [CATALOG.md](CATALOG.md) for site-specific ideas & workarounds contributed by the community**.

If this doesn’t help, go look at our [issue tracker](https://github.com/z00mggwp/nativefier/issues).

## Development

Help welcome on [bugs](https://github.com/z00mggwp/nativefier/issues?q=is%3Aopen+is%3Aissue+label%3Abug) and
[feature requests](https://github.com/z00mggwp/nativefier/issues?q=is%3Aopen+is%3Aissue+label%3Afeature-request)!

Docs: [Developer / build / hacking](HACKING.md), [API / flags](API.md),
[Changelog](CHANGELOG.md).

License: [MIT](LICENSE.md).
