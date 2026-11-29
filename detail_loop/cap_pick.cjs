// node cap_pick.cjs <outdir> name1,name2  - capture only the named exterior/interior views from capture.cjs's list
const fs=require('fs');const src=fs.readFileSync(__dirname+'/capture.cjs','utf8');
const names=(process.argv[3]||'').split(',');
let s=src.replace(/for\(const \[n,x,z,y,yaw,pitch\] of EXT\)\{/,"for(const [n,x,z,y,yaw,pitch] of EXT){if(!NAMES.includes(n))continue;").replace(/for\(const \[n,x,y?,?[^\]]*\] of INT\)\{/,m=>m+"if(!NAMES.includes(n))continue;");
s=s.replace("const OUT=","const NAMES="+JSON.stringify(names)+";const OUT=").replace(/__dirname/g,JSON.stringify(__dirname));
if(!names.some(n=>n.startsWith('int_')))s=s.replace(/await p\.evaluate\(\(\)=>__snd\.inside\(\)\);[\s\S]*?\nfor\(const \[n,x,z,y,lx/,"await b.close();return;\nfor(const [n,x,z,y,lx");
fs.writeFileSync('/tmp/cap_tmp.cjs',s);require('child_process').execFileSync('node',['/tmp/cap_tmp.cjs',process.argv[2]].concat(process.argv[4]?['raw']:[]),{stdio:'inherit',env:{...process.env,NODE_PATH:'/opt/node-tools/node_modules'}});
