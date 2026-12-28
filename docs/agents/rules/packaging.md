## Public surface and package delivery

Load this rule for exports, imports, dependencies, bundle closure, tree-shaking,
source maps, package files, or third-party replacement.

- Prefer focused subpath exports. Do not add compatibility barrels or aggregate
  exports unless the task explicitly requires them.
- Import the narrow owning subpath. Avoid root imports that pull unrelated
  runtime families into a consumer closure.
- Keep modules side-effect free. The build marks every value that a module makes
  while it loads as pure when `sideEffects` lists no JavaScript, so a value that
  must run for its effect belongs in a function. The consumer-bundle check fails
  when a module keeps code that nothing uses.
- Fetch code that only one setting needs once it is turned on. Until it arrives
  the component shows the same content at the same size, keeps the focus, and
  works with the keyboard where it can. In Opus `laterPart` does this.
- Public host APIs expose Sectile-owned vocabulary, not implementation-library
  types, callbacks, middleware, or escape hatches.
- Removing a third party means removing public type references, runtime imports,
  manifest entries, lockfile closure, and isolated-install requirements.
- A zero-third-party-dependency claim excludes workspace packages but includes
  runtime and optional peer closure.
- Keep source maps for published JavaScript when they map to shipped source and
  contain no private paths or unintended sources. Verify declarations and maps
  resolve from packed artifacts.

Any public export, dependency, or closure change adds its breaking mapping and
consumer fixtures with the implementation. Close runs two-bundler evidence,
raw/gzip/brotli impact, tarball and installed footprint, isolated import/install
coverage, declaration coverage, and source-map checks.

Do not increase bundle or install ceilings merely to follow the current output.
After implementation and validation stabilize, a ceiling may be adjusted without
separate approval when evidence justifies the increase. Record the old ceiling,
measured delta, contributors, alternatives considered, and replacement as a
separate decision.
