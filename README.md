# Stillroom — Screenshot Inbox

A small private library for image screenshots. Import by file picker or drag-and-drop, search image names and notes, add tags or an image description, star favorites, sort, and download an original.

## Preview

![Stillroom desktop preview](assets/preview-desktop.jpg)

![Stillroom mobile preview](assets/preview-mobile.jpg)

## Run

Requires Node.js 18 or later. No packages to install.

```sh
npm start
```

Open the loopback URL printed by the server. Images and metadata live in this browser's IndexedDB. The app does not upload them. Clearing browser site data removes the library, so download images you need to keep elsewhere. Each image is limited to 25 MB. OCR is not included; search uses filenames, tags, notes, and the optional image-description field.

## Check

```sh
npm test
```
