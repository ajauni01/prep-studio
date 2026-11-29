const fs=require('node:fs');const path=require('node:path');
const base=path.resolve(__dirname,'..');const dist=path.join(base,'node_modules','sql.js','dist');
// Copy the SQL runtime and WebAssembly binary into the browser’s public assets after installation.
for(const file of ['sql-wasm.js','sql-wasm.wasm']){
 const src=path.join(dist,file);if(!fs.existsSync(src)){console.warn(`Missing ${src}; run npm install to install SQL playground assets.`);continue;}
 fs.copyFileSync(src,path.join(base,'public',file));console.log(`Copied ${file}`);
}
