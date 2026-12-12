/**
 * JUnit class names for SDP, following docs/conventions/testing.md:
 * <type>.<extension>.<layer>
 *
 * - packages/sdk/**              -> platform.sdk.<layer>
 * - tests/platform/**            -> platform.repo-safety.<layer>
 * - extensions/<kind>/<name>/**  -> <kind>.<name>.<layer>
 *
 * The layer comes from the file name: *.api.test.ts -> api, *.ui.test.ts -> ui,
 * anything else -> component.
 */
export function junitClassname(filename: string): string {
  const path = filename.replaceAll('\\', '/');
  const layer = /\.api\.test\.[cm]?[jt]sx?$/.test(path)
    ? 'api'
    : /\.ui\.test\.[cm]?[jt]sx?$/.test(path)
      ? 'ui'
      : 'component';

  const extension = /(?:^|\/)extensions\/([^/]+)\/([^/]+)\//.exec(path);
  if (extension) {
    return `${extension[1]}.${extension[2]}.${layer}`;
  }
  if (/(?:^|\/)packages\/sdk\//.test(path)) {
    return `platform.sdk.${layer}`;
  }
  if (/(?:^|\/)tests\/platform\//.test(path)) {
    return `platform.repo-safety.${layer}`;
  }
  return `platform.unclassified.${layer}`;
}
