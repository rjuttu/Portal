# Dependencies

The lockfile pins the install graph. See each package for its license and notices.

| Package | Use |
| --- | --- |
| @fontsource-variable/dm-sans and @fontsource-variable/manrope | Self-hosted Latin variable fonts with SIL Open Font License notices |
| [fflate](https://www.npmjs.com/package/fflate) | Browser ZIP creation and archive verification |
| [jsQR](https://www.npmjs.com/package/jsqr) | Local QR decoding |
| [qrcode](https://www.npmjs.com/package/qrcode) | Invitation code generation |
| [esbuild](https://www.npmjs.com/package/esbuild) | Bundling browser modules |
| [Drizzle ORM](https://www.npmjs.com/package/drizzle-orm) and [Drizzle Kit](https://www.npmjs.com/package/drizzle-kit) | Schema definitions and migration generation |
| [Playwright](https://www.npmjs.com/package/playwright) | Isolated browser verification |

The manifest overrides the legacy esbuild dependency under the Drizzle development loader to use the project’s pinned build tool. Recheck schema generation, the audit and both test suites when changing it.
