// Workers Builds runs `npx opennextjs-cloudflare build` with a fixed command.
// esbuild minification of the OpenNext server bundle exceeds the 8 GB build
// limit, so default that CLI's build command to --noMinify. The deploy step
// still runs `wrangler deploy --minify`, so the upload stays compressed.
const entry = process.argv[1] ?? "";
const isOpenNextCli =
  /(?:^|[\\/])opennextjs-cloudflare$/.test(entry) ||
  /[\\/]@opennextjs[\\/]cloudflare[\\/]dist[\\/]cli[\\/]index\.js$/.test(entry);

if (
  isOpenNextCli &&
  process.argv[2] === "build" &&
  !process.argv.includes("--noMinify")
) {
  process.argv.splice(3, 0, "--noMinify");
}
