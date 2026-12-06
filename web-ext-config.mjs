// Configuration for Mozilla's web-ext tool.
// https://extensionworkshop.com/documentation/develop/web-ext-command-reference/
export default {
  sourceDir: 'extension',
  artifactsDir: 'web-ext-artifacts',
  run: {
    // Open the new tab page on launch so changes to it are visible immediately.
    startUrl: ['about:newtab'],
  },
};
