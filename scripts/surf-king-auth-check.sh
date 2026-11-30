#!/usr/bin/env bash
# Standalone provider smoke test; not part of the Surf King app.
set -euo pipefail
linking=false
case "${1:-}" in
  "") ;;
  --linking) linking=true ;;
  *) echo "Usage: bash scripts/surf-king-auth-check.sh [--linking]"; exit 1 ;;
esac
if [ "$#" -gt 1 ]; then exit 1; fi
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Node.js 22+ and npm are required.'; exit 1; }
node -e 'if (+process.versions.node.split(".")[0] < 22) process.exit(1)' || { echo 'Node.js 22+ is required.'; exit 1; }
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
cd "$work"
cp "$script_dir/auth-link-outcome.cjs" link-outcome.js
printf "globalThis.SK_AUTH_LINKING = %s;\n" "$linking" > config.js
echo 'Installing pinned Supabase SDK in a temporary directory (no repository changes)...'
npm install --ignore-scripts --no-audit --no-fund --save-exact @supabase/supabase-js@2.119.2
sdk="$(node -e 'const fs=require("node:fs"),path=require("node:path");const root=path.resolve("node_modules/@supabase/supabase-js");const p=JSON.parse(fs.readFileSync(path.join(root,"package.json")));for(const v of [p.unpkg,p.jsdelivr,"dist/umd/supabase.js"]){if(typeof v!=="string")continue;const f=path.resolve(root,v);if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){console.log(f);process.exit(0)}}process.exit(1)')" || { echo 'Could not locate the SDK browser bundle.'; exit 1; }
export SK_TEST_SDK="$sdk"
cat > index.html <<'HTML'
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Surf King — Auth check</title><style>body{font:16px system-ui;max-width:680px;margin:32px auto;padding:0 16px;color:#153a43;background:#f3f8f8}section{border:1px solid #aac3c7;border-radius:12px;padding:18px;margin:18px 0;background:white}button,input{font:inherit;padding:10px;margin:5px 0;border:1px solid #7d969c;border-radius:7px}input{width:95%;box-sizing:border-box}button{background:#086f7a;color:white;cursor:pointer}button:disabled{opacity:.45}#status{white-space:pre-wrap;overflow-wrap:anywhere}small{display:block;color:#43616a}</style>
<h1>Surf King — Auth check</h1><p>Local diagnostic, not the game. Development project surf-king-dev. Do not enter secrets.</p>
<section><label for="key">Publishable key (sb_publishable_...)</label><input id="key" type="password" autocomplete="off" placeholder="sb_publishable_..."><button id="connect">Connect</button><small>Find API keys in the Supabase dashboard. Never use a secret key, service_role or Google Client Secret.</small></section>
<section><label for="name">Test nickname</label><input id="name" maxlength="40" value="AuthTest"><button id="guest" disabled>Test Guest</button> <button id="google" disabled>Test Google</button> <button id="verify" disabled>Verify session</button> <button id="refresh" disabled>Refresh session</button> <button id="logout" disabled>Sign out</button><small>Guest creates a real test user. Use a private browser profile for the second Guest. Signing out loses access to that Guest; it does not delete the test account.</small></section>
<section id="link-panel" hidden><strong>Guest-to-Google diagnostic</strong><p>Use disposable development identities only. Linking changes an actual Auth account. A Google account already used for sign-in here is a collision fixture, not a success fixture.</p><button id="link" disabled>Link Google to current Guest</button> <button id="finish" disabled>Check abandoned attempt</button><small>Never close or restart the local server during consent. If the flow is interrupted, close the consent page before checking an abandoned attempt. No account merge or deletion.</small></section>
<section><strong>Result (no tokens)</strong><p id="status" role="status">Waiting for configuration.</p></section><script src="/sdk.js"></script><script src="/config.js"></script><script src="/link-outcome.js"></script><script src="/app.js"></script></html>
HTML
cat > app.js <<'JS'
'use strict';
const url='https://eamxnvgmdnxsafpnqaiz.supabase.co';
const linking=globalThis.SK_AUTH_LINKING===true;
const prefix=linking?'surfking-auth-link-check-v1':'surfking-auth-check-v1';
const attemptKey=prefix+'-expected-subject';
const pending=()=>linking?localStorage.getItem(attemptKey):null;
const clearAttempt=()=>localStorage.removeItem(attemptKey);
const $=id=>document.getElementById(id);
let client=null,busy=false,user=null,unknown=true;
const report=text=>{$('status').textContent=text;};
const errLabel=e=>String(e?.code||e?.name||'request_failed').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
function controls(){const ready=!!client&&!busy;const expected=pending();for(const id of ['verify','refresh'])$(id).disabled=!ready;$('logout').disabled=!ready||!!expected;for(const id of ['guest','google'])$(id).disabled=!ready||unknown||!!user||!!expected;$('connect').disabled=!!client||busy;$('link-panel').hidden=!linking;$('link').disabled=!linking||!ready||unknown||!!expected||user?.is_anonymous!==true;$('finish').disabled=!linking||!ready||unknown||!expected||user?.id!==expected||user?.is_anonymous!==true;}
async function verify(label,rejected=false){
    const s=await client.auth.getSession();
    if(s.error)throw s.error;
    user=null;
    if(s.data.session){
        const r=await client.auth.getUser();
        if(r.error||!r.data.user)throw r.error||new Error('no_user');
        user=r.data.user;
    }
    const expected=pending();
    let result='';
    if(expected){
        const outcome=globalThis.classifyLink(expected,user,rejected);
        if(outcome==='blocked'){
            unknown=true;
            report(label+': BLOCKED. Original identity is missing, different or inconsistent. No conversion confirmed. Do not sign in again or transfer ownership.');
            return;
        }
        if(outcome==='linked'){
            clearAttempt();
            result='LINKED: same verified subject, permanent account, Google identity present.';
        }else if(outcome==='preserved'){
            clearAttempt();
            result='NOT LINKED: original Guest subject preserved after rejected or abandoned attempt.';
        }else{
            result='PENDING: original Guest preserved; conversion not confirmed. Close any outstanding consent flow before checking an abandoned attempt.';
        }
    }
    unknown=false;
    if(!user){report(label+': no session.');return;}
    report([label+': session verified by the server.',result,'Type: '+(user.is_anonymous?'Guest':'Authenticated account'),'Identity: '+user.id,'Google linked: '+(user.identities?.some(x=>x.provider==='google')?'yes':'no'),'Compare the UUID after reload or refresh. Do not share tokens or UUIDs.'].filter(Boolean).join('\n'));
}
async function run(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){unknown=true;report('Failure: '+errLabel(e)+'. Check configuration, connectivity or consent. No successful authentication is claimed.');}finally{busy=false;controls();}}
async function connect(){const key=$('key').value.trim();if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){report('Enter only a modern publishable key.');return;}sessionStorage.setItem(prefix+'-key',key);$('key').value='';const callback=new URL(location.href);
    const params=new URLSearchParams(callback.hash.slice(1));
    const failed=callback.searchParams.has('error')||callback.searchParams.has('error_code')||params.has('error')||params.has('error_code');
    const code=callback.searchParams.get('error_code')||params.get('error_code')||'oauth_error';
    const wasLink=!!pending();
    client=window.supabase.createClient(url,key,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storageKey:prefix+'-session'}});
    try{
        await verify(failed?'OAuth callback error: '+errLabel({code}):'Connection',failed);
        if(failed&&!wasLink)report('OAuth cancelled or denied. Google login was not confirmed.');
    }finally{if(callback.search||callback.hash)history.replaceState(null,'','/');}}
$('connect').onclick=()=>run(connect);
$('guest').onclick=()=>run(async()=>{if(user||unknown||pending())return;const nickname=$('name').value.trim();if(!nickname){report('Enter a test nickname.');return;}const r=await client.auth.signInAnonymously({options:{data:{nickname}}});if(r.error)throw r.error;await verify('Guest');if(!user?.is_anonymous)throw new Error('unexpected_identity');});
$('google').onclick=()=>run(async()=>{if(user||unknown||pending())return;const r=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:'http://localhost:3002/'}});if(r.error)throw r.error;});
$('link').onclick=()=>run(async()=>{
    if(!linking||pending()||unknown||user?.is_anonymous!==true)return;
    const expected=user.id;
    if(!confirm('Link a disposable Guest to a Google account you control? This changes the real development identity.'))return;
    await verify('Pre-link');
    if(unknown||pending()||user?.id!==expected||user?.is_anonymous!==true)throw new Error('subject_changed');
    localStorage.setItem(attemptKey,expected);
    const r=await client.auth.linkIdentity({provider:'google',options:{redirectTo:'http://localhost:3002/'}});
    if(r.error){await verify('Link request rejected: '+errLabel(r.error),true);return;}
    report('Link requested. Complete Google consent; success must be verified on return.');
});
$('finish').onclick=()=>run(async()=>{
    if(!pending()||!confirm('Confirm that the earlier consent flow is closed. Recheck the original Guest without retrying OAuth?'))return;
    // Do not infer rejection just from an absent callback: observe the current verified identity.
    await verify('Abandoned attempt');
    if(!unknown&&pending()&&user?.is_anonymous===true&&user.id===pending())await verify('Abandoned attempt',true);
});
$('verify').onclick=()=>run(()=>verify('Verification'));
$('refresh').onclick=()=>run(async()=>{const r=await client.auth.refreshSession();if(r.error)throw r.error;await verify('Refresh');});
$('logout').onclick=()=>run(async()=>{if(pending())return;if(!confirm('Sign out of the test session in this browser? A Guest cannot recover this identity.'))return;const r=await client.auth.signOut({scope:'local'});if(r.error)throw r.error;await verify('Logout');});
controls();const stored=sessionStorage.getItem(prefix+'-key');if(stored){$('key').value=stored;run(connect);}
JS
cat > server.cjs <<'JS'
'use strict';
const http=require('node:http'),fs=require('node:fs');
const routes={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','application/javascript'],'/config.js':['config.js','application/javascript'],'/link-outcome.js':['link-outcome.js','application/javascript'],'/sdk.js':[process.env.SK_TEST_SDK,'application/javascript']};
const server=http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src https://eamxnvgmdnxsafpnqaiz.supabase.co; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");if(req.headers.host!=='localhost:3002'||req.method!=='GET'){res.writeHead(403);return res.end();}const route=routes[req.url.split('?')[0]];if(!route){res.writeHead(404);return res.end();}res.setHeader('Content-Type',route[1]);fs.createReadStream(route[0]).on('error',()=>{res.destroy();}).pipe(res);});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 3002 is busy. Stop the local app first.':'Local server error: '+e.code);process.exitCode=1;});
server.listen(3002,'127.0.0.1',()=>console.log('Open http://localhost:3002/ in your browser. Ctrl+C to stop.'));
JS
node --check app.js
node --check link-outcome.js
node --check config.js
node --check server.cjs
node server.cjs
