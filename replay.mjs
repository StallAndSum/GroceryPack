import {readFileSync as read, writeFileSync as write, mkdirSync, mkdtempSync, rmSync, copyFileSync} from 'node:fs';
import {execFileSync, spawn} from 'node:child_process';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const dir = mkdtempSync(resolve('replay-'));
const save = process.argv.includes('--save');
const env = { ...process.env, HOME: dir, USERPROFILE:dir };
const bin = (pkg,cmd) => resolve('node_modules','@knolo',pkg,'bin',cmd+'.mjs');
const run = (pkg,cmd,...args) => execFileSync(process.execPath,[bin(pkg,cmd),...args],{encoding:'utf8',env});
const cli = (...args) => run('cli','knolo','receipt',...args);
const json = path => JSON.parse(read(path,'utf8'));
const src = join(dir,'skills'), managed=join(dir,'managed'), config=join(dir,'box.json');
const out = join(dir,'.knolo','box');
const image = join(out,'skills.v5');
const serverConfig = join(dir,'server.json');
let server;
try {
  mkdirSync(managed);
  for (const [key,body] of Object.entries(json('rules.json'))) {
    if (!/^[a-z-]+$/.test(key)) throw Error('Invalid topic');
    mkdirSync(join(src,key),{recursive:true});
    write(join(src,key,'SKILL.md'), body+'\n');
  }
  run('box','knolo-box','init','--config',config,'--skills',src,'--managed-skills',managed,'--agent','publisher');
  run('box','knolo-box','build','--config',config);
  const {sha256,stateRoot} = json(join(out,'pins.json')).scopes.skills;
  const pin = {sha256,stateRoot};
  if(save){
    write('pin.json',JSON.stringify(pin,null,2)+'\n');
    copyFileSync(image,'grocery.v5');
  } else {
    assert.deepEqual(pin,json('pin.json'));
    assert.ok(read('grocery.v5').equals(read(image)));
    cli('verify','receipt.json','--pack','grocery.v5');
    cli('cite','receipt.json','--pack','grocery.v5');
  }
  write(serverConfig, JSON.stringify({agentId:'mcp',auditDir:join(dir,'audit'),mounts:[
    {id:'pantry',path:image,...pin,policyPath:join(out,'policy.json'),agents:['mcp'],principal:'box:reader'}
  ]}));
  server = spawn(process.execPath,[bin('mcp','knolo-mcp'),'--config',serverConfig],{env,stdio:['pipe','pipe','inherit'],timeout:15000});
  const lines=createInterface({input:server.stdout})[Symbol.asyncIterator]();
  async function call(id,method,params){
    server.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
    if(id===undefined) return;
    for (;;) {
      const {value,done} = await lines.next();
      if(done) throw Error('Unexpected server exit');
      const msg=JSON.parse(value);
      if(msg.id!==id) continue;
      if(msg.error || msg.result?.isError) throw Error(JSON.stringify(msg));
      return msg.result;
    }
  }
  await call(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'pantry',version:'1.0.0'}});
  await call(undefined,'notifications/initialized',{});
  const result=await call(2,'tools/call',{name:'knolo_search',arguments:{query:'basket proof whole tins',limit:1}});
  const text=JSON.stringify(result);
  assert.ok(text.includes('basket-proof'),text);
  const id=text.match(/qr_[0-9a-f]+/)[0];
  const path=join(dir,'receipt.json');
  cli('export',id,'--config',serverConfig,'--out',path,'--redact');
  const verify=cli('verify',path,'--pack',image);
  const cite=cli('cite',path,'--pack',image);
  if(save){
    copyFileSync(path,'receipt.json');
    write('verify.txt',verify);
    write('cite.txt',cite);
  }
  console.log(pin,verify,cite);
} finally {
  server?.kill();
  rmSync(dir,{force:true,recursive:true});
}
