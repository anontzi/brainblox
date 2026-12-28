// Bundles tools/bounty-app.mjs into bounty.js.
// Needs esbuild (npm i -g esbuild, or any node_modules above this folder) and, next to this repo, a checkout of
// anontzi/bloxvault-bounty (the SDK; or BLOXVAULT_SDK=/path/to/sdk/index.mjs) with `npm install` run in it.
// @wallet-standard/app is looked up in the SDK checkout's node_modules too (or in WALLET_STANDARD_MODULES).
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const sdk = process.env.BLOXVAULT_SDK || resolve(here, '../../bloxvault-bounty/sdk/index.mjs')
const paths = [resolve(sdk, '..', '..', 'node_modules'), resolve(here, '../node_modules')]
if (process.env.WALLET_STANDARD_MODULES) paths.push(process.env.WALLET_STANDARD_MODULES)
await build({ entryPoints: [resolve(here, 'bounty-app.mjs')], bundle: true, format: 'esm', target: 'es2022', minify: true, outfile: resolve(here, '../bounty.js'),
  alias: { '@bloxvault-v2': sdk }, nodePaths: paths, logLevel: 'info' })
