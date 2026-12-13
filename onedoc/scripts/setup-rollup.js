import fs from 'fs';
import path from 'path';

const nativeFilePath = path.resolve('node_modules/rollup/dist/native.js');

if (fs.existsSync(nativeFilePath)) {
  let content = fs.readFileSync(nativeFilePath, 'utf8');
  if (!content.includes('@rollup/wasm-node/dist/native.js')) {
    content = content.replace(
      /const nativeModule = requireWithFriendlyError\([\s\S]*?\);/,
      `let nativeModule;
try {
  nativeModule = requireWithFriendlyError(
    existsSync(path.join(__dirname, localName)) ? localName : \`@rollup/rollup-\${packageBase}\`
  );
} catch {
  nativeModule = require('@rollup/wasm-node/dist/native.js');
}`
    );
    fs.writeFileSync(nativeFilePath, content, 'utf8');
    console.log('[setup-rollup] Configured Rollup WASM compatibility.');
  }
}
